// 特定しやすさのメーター。抜き出しも人数を数えるのも、このブラウザの中。
// サーバーからは「5人未満を伏せた人数の表」をページを開いたときに1回だけ取る。打っている途中は何も送らない。
// AI の補い（assist）だけは本文を /api に送る。本人がボタンを押したときだけ。
import {
  applyRewrite,
  cluesAfterRewrite,
  extractByRules,
  kFromTable,
  level,
  mergeLLM,
  toRosterQueries,
  type Clue,
  type LlmClue,
  type MeterTable,
  type Rewrite,
} from '@nip/meter'
import { UserError } from '../i18n/errors'
import { backend, backendError } from './backend'

export type { Clue, MeterTable, Rewrite }
export type Level = 'red' | 'yellow' | 'green'
export interface Assist {
  clues: LlmClue[]
  rewrites: Rewrite[]
}

export const clueId = (c: Clue) => `${c.kind}:${c.start}:${c.end}`

/** 規則の手がかり ＋ AI の手がかり（足すだけ）。本人が「自分のことではない」と言ったものは数えない */
export function cluesOf(text: string, assist: Assist | null, notMe: ReadonlySet<string> = new Set()): Clue[] {
  const merged = mergeLLM(text, extractByRules(text), assist?.clues).clues
  return merged.map((c) => (notMe.has(clueId(c)) ? { ...c, counted: false } : c))
}

export function measure(table: MeterTable, clues: Clue[]): { k: number | null; level: Level } {
  const k = kFromTable(table, toRosterQueries(clues))
  return { k, level: level(k, clues) }
}

const RANK: Record<Level, number> = { red: 0, yellow: 1, green: 2 }
const keys = (cs: Clue[]) => new Set(cs.filter((c) => c.counted).map((c) => `${c.kind}|${c.value}`))

export interface CheckedRewrite {
  rewrite: Rewrite
  text: string
  k: number | null
  level: Level
}

/**
 * 言い換えの候補を、当てはめた後の本文で数え直して選ぶ。AI はもう一度呼ばない（規則 ＋ 先にもらった AI の手がかり）。
 * 出す条件：人数が増える・段階が良くなる、または、手がかりが本当に1つ以上消えて新しい手がかりが増えない。
 * （手がかりが重なった文では、1つ消しても人数は変わらないことが多い。それでも消す価値はある）
 * AI が「まだ分かる値」と答えたものは、消えたと見なさない（cluesAfterRewrite）。
 */
export function checkedRewrites(text: string, assist: Assist, table: MeterTable, now: { k: number | null; level: Level }) {
  const before = cluesOf(text, assist)
  const beforeKeys = keys(before)
  const ok: CheckedRewrite[] = []
  for (const r of assist.rewrites) {
    const next = applyRewrite(text, r)
    if (next === null) continue
    const after = cluesAfterRewrite(text, r, before, cluesOf(next, assist))
    const afterKeys = keys(after)
    const removes = [...beforeKeys].some((k) => !afterKeys.has(k))
    const adds = [...afterKeys].some((k) => !beforeKeys.has(k))
    const m = measure(table, after)
    if (RANK[m.level] > RANK[now.level] || (m.k ?? 0) > (now.k ?? 0) || (removes && !adds)) ok.push({ rewrite: r, text: next, ...m })
  }
  return ok
}

/** 選んだ候補を全部当てはめた本文と、そのときの人数。AI が「まだ分かる」と答えた手がかりは残して数える */
export function applyAll(text: string, assist: Assist, table: MeterTable, chosen: CheckedRewrite[]) {
  let cur = text
  const kept: Clue[] = []
  for (const c of chosen) {
    const next = applyRewrite(cur, c.rewrite)
    if (next === null) continue
    const k = cluesAfterRewrite(cur, c.rewrite, cluesOf(cur, assist), [])
    kept.push(...k)
    cur = next
  }
  return { text: cur, ...measure(table, [...cluesOf(cur, assist), ...kept]) }
}

let tablePromise: Promise<MeterTable> | null = null
export function loadMeterTable(): Promise<MeterTable> {
  tablePromise ??= (async () => {
    const { data, error } = await backend.rpc('meter_table')
    if (error) throw backendError(error)
    const t = data as MeterTable
    return { total: Number(t.total), cells: t.cells.map((c) => ({ ...c, k: c.k === null ? null : Number(c.k) })) }
  })().catch((e) => {
    tablePromise = null
    throw e
  })
  return tablePromise
}

export async function askAssist(text: string): Promise<Assist> {
  let r: Response
  try {
    r = await fetch('/api/meter/assist', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text }),
      cache: 'no-store',
    })
  } catch {
    throw new UserError('err.offline')
  }
  if (r.status === 429) throw new UserError('err.rateLimited')
  if (r.status === 413) throw new UserError('meter.ai.tooLong')
  if (!r.ok) throw new UserError('meter.ai.unavailable')
  const o = (await r.json()) as Partial<Assist>
  return { clues: Array.isArray(o.clues) ? o.clues : [], rewrites: Array.isArray(o.rewrites) ? o.rewrites : [] }
}

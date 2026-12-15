// 特定しやすさのメーター。抜き出しも人数を数えるのも、このブラウザの中。
// サーバーからは「5人未満を伏せた人数の表」をページを開いたときに1回だけ取る。打っている途中は何も送らない。
// AI の補い（assist）だけは本文を /api に送る。本人がボタンを押したときだけ。
import { applyAll, carryClues, checkedRewrites, clueId, cluesOf, measure, type Assist, type CheckedRewrite, type Clue, type Level, type MeterTable, type Rewrite } from '@nip/meter'
import { UserError } from '../i18n/errors'
import { backend, backendError } from './backend'

export type { Assist, CheckedRewrite, Clue, Level, MeterTable, Rewrite }
export { applyAll, carryClues, checkedRewrites, clueId, cluesOf, measure }

let tablePromise: Promise<MeterTable> | null = null
export function loadMeterTable(): Promise<MeterTable> {
  tablePromise ??= (async () => {
    const { data, error } = await backend.rpc('meter_table')
    if (error) throw backendError(error)
    const t = data as MeterTable
    return { total: Number(t.total), bands: t.bands, cells: t.cells.map((c) => ({ ...c, k: c.k === null ? null : Number(c.k) })) }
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

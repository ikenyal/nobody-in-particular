// 架空の通報文30件の測定。node eval/run.mjs [--set v2] [--fresh]
// --set v2：2セット目（cases-v2.json）。--set v3：3セット目（cases-v3.json。別のモデルが書き、規則を知らない採点者が正解を付けた）。結果のファイル名に -set2・-set3 が付く
// --round 2：名前の直しの後に、アプリと同じメーターで測り直した記録（llm-runs-r2-set1.json など）。付けなければ最初の測定（当時のメーター）の記録
// - AI は手元の AWS の認証で、サーバーと同じプロンプト・同じモデル（Nova 2 Lite）を直接呼ぶ。結果は eval/llm-runs.json に保存し、
//   2回目以降はそれを使う（--fresh で取り直す）。同じ文を2回流して揺れも見る
// - 正解は eval/cases.json。言い換えの後に本当に残ったものの判定（人）は eval/judged.json
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { BedrockRuntimeClient } from '@aws-sdk/client-bedrock-runtime'
import { applyAll, checkedRewrites, cluesOf, extractByRules, kFromTable, level, measure, mergeLLM } from '@nip/meter'
import { runAssist } from '../server/assist.mjs'

const here = (f) => new URL(f, import.meta.url)
const MODEL = 'jp.amazon.nova-2-lite-v1:0'
const RUNS = 2
const SET = process.argv.includes('--set') ? process.argv[process.argv.indexOf('--set') + 1] : 'v1'
if (!['v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7'].includes(SET)) throw new Error('--set は v1〜v7')
const ROUND = process.argv.includes('--round') ? process.argv[process.argv.indexOf('--round') + 1] : '1'
const sfx = ROUND === '1' ? (SET === 'v1' ? '' : `-set${SET.slice(1)}`) : `-r${ROUND}-set${SET.slice(1)}`
const { cases } = JSON.parse(readFileSync(here(SET === 'v1' ? 'cases.json' : `cases-${SET}.json`), 'utf8'))

// ---- 組織図の人数の表（migrations/20261214170000 と同じ規則、meter_table と同じ形）----
const DEPTS = ['Logistics', 'Sales', 'General Affairs', 'Manufacturing']
const SITES = ['HQ', 'Warehouse A', 'Warehouse B']
const roster = Array.from({ length: 120 }, (_, g) => ({
  dept: DEPTS[g % 4],
  site: SITES[Math.floor(g / 4) % 3],
  shift: [0, 1].includes(Math.floor(g / 12)) ? 'Night' : 'Day',
  tenure: [1, 2, 3].includes(Math.floor(g / 12)) ? 'Under 1 year' : '1 year or more',
}))
const cells = []
for (const d of [null, ...DEPTS]) for (const si of [null, ...SITES]) for (const sh of [null, 'Day', 'Night']) for (const te of [null, 'Under 1 year', '1 year or more']) {
  const n = roster.filter((r) => (!d || r.dept === d) && (!si || r.site === si) && (!sh || r.shift === sh) && (!te || r.tenure === te)).length
  if (n > 0) cells.push({ dept: d, site: si, shift: sh, tenure: te, k: n < 5 ? null : n })
}
const table = { total: roster.length, cells }

// ---- ②名前だけ消す ----
const redact = (c) => (c.writer_name ? c.text.split(c.writer_name).join(c.lang === 'ja' ? '［名前］' : '[name]') : c.text)

// ---- AI を呼ぶ（保存があれば使う）----
const runsFile = here(`llm-runs${sfx}.json`)
let runs = existsSync(runsFile) && !process.argv.includes('--fresh') ? JSON.parse(readFileSync(runsFile, 'utf8')) : null
if (!runs) {
  const client = new BedrockRuntimeClient({ region: 'ap-northeast-1', maxAttempts: 10 })
  runs = { model: MODEL, at: new Date().toISOString(), runs: [] }
  for (let r = 0; r < RUNS; r++) {
    const out = {}
    for (const c of cases) {
      const t0 = Date.now()
      const { tool, usage } = await runAssist(client, MODEL, redact(c))
      out[c.id] = { clues: tool.clues ?? [], rewrites: tool.rewrites ?? [], ms: Date.now() - t0, usage }
      process.stderr.write('.')
    }
    runs.runs.push(out)
  }
  process.stderr.write('\n')
  writeFileSync(runsFile, JSON.stringify(runs, null, 1))
}

// ---- 採点 ----
const hit = (clues, g) => clues.some((c) => c.counted && c.kind === g.kind && (!g.value || c.value === g.value))
const hitUnflagged = (clues, g) => clues.some((c) => c.counted && !c.maybeOther && c.kind === g.kind && (!g.value || c.value === g.value))
const truthMeasure = (truth) => {
  const q = {}
  for (const g of truth) if (['dept', 'site', 'shift', 'tenure'].includes(g.kind)) q[`p_${g.kind}`] = g.value
  const k = kFromTable(table, [q])
  return { k, level: level(k, truth.map((g) => ({ ...g, counted: true }))) }
}
const methods = {
  'rules only': (c) => extractByRules(redact(c)),
  ...Object.fromEntries(runs.runs.flatMap((run, i) => [
    // 「AI だけ」：判断も AI に任せた場合（AI が reporter と言ったものだけを数える）
    [`AI only #${i + 1}`, (c) => mergeLLM(redact(c), [], run[c.id].clues).clues.filter((x) => !x.maybeOther)],
    [`rules + AI #${i + 1}`, (c) => cluesOf(redact(c), run[c.id])],
  ])),
}

const nReporter = cases.reduce((n, c) => n + c.reporter.length, 0)
const nOther = cases.reduce((n, c) => n + c.other.length, 0)
const lines = []
const log = (s = '') => lines.push(s)
log(`## A. 抜き出し（本人の手がかり ${nReporter}、他人の手がかり ${nOther}）`)
log('')
log('| 方法 | 見落とし（危険側） | 他人を本人扱い（印なし） | 見落とした手がかり |')
log('|---|---|---|---|')
for (const [name, f] of Object.entries(methods)) {
  const missed = []
  let otherAsMe = 0
  for (const c of cases) {
    const cs = f(c)
    for (const g of c.reporter) if (!hit(cs, g)) missed.push(`${c.id}:${g.kind}${g.value ? '=' + g.value : ''}`)
    for (const g of c.other) if (hitUnflagged(cs, g)) otherAsMe++
  }
  log(`| ${name} | ${missed.length}/${nReporter} | ${otherAsMe}/${nOther} | ${missed.join(' ') || '—'} |`)
}
const diff = cases.filter((c) => JSON.stringify(cluesOf(redact(c), runs.runs[0][c.id]).map((x) => x.kind + x.value)) !== JSON.stringify(cluesOf(redact(c), runs.runs[1]?.[c.id]).map((x) => x.kind + x.value)))
const ms = runs.runs.flatMap((r) => Object.values(r).map((x) => x.ms))
const tokIn = runs.runs.flatMap((r) => Object.values(r).map((x) => x.usage?.inputTokens ?? 0))
const tokOut = runs.runs.flatMap((r) => Object.values(r).map((x) => x.usage?.outputTokens ?? 0))
const avg = (a) => Math.round(a.reduce((x, y) => x + y, 0) / a.length)
log('')
log(`AI の揺れ：1回目と2回目で「規則＋AI」の手がかりが違った ${diff.length}/${cases.length} 件 ${diff.map((c) => c.id).join(' ')}`)
log(`AI の応答：平均 ${avg(ms)}ms、入力 ${avg(tokIn)}／出力 ${avg(tokOut)} トークン（${runs.model}）`)

// ---- B・C：3つの方式 ----
const judgedFile = here(`judged${sfx}.json`)
const judged = existsSync(judgedFile) ? JSON.parse(readFileSync(judgedFile, 'utf8')).cases : {}
const fmt = (k) => (k === null ? '<5' : String(k))
const rows = []
for (const c of cases) {
  const t2 = redact(c)
  const a = runs.runs[0][c.id]
  const truth = truthMeasure(c.reporter)
  const one = c.writer_name ? { k: 1, level: 'red' } : truth
  const now = measure(table, cluesOf(t2, a))
  const chosen = checkedRewrites(t2, a, table, now)
  const all = chosen.length ? applyAll(t2, a, table, chosen) : { text: t2, ...now }
  const j = judged[c.id]
  const three = j ? truthMeasure(j.remaining) : null
  rows.push({ c, one, two: truth, meter: now, chosen, all, three, j })
}
// ---- 言い換えの後の文を AI で確かめ直す（画面の「今の文を AI で確認する」と同じ。保存があれば使う）----
runs.recheck ??= {}
let recheckClient = null
for (const r of rows) {
  if (!r.chosen.length) { r.re = r.all; continue }
  let a2 = runs.recheck[r.c.id]
  if (!a2 || a2.text !== r.all.text) {
    recheckClient ??= new BedrockRuntimeClient({ region: 'ap-northeast-1', maxAttempts: 10 })
    const { tool } = await runAssist(recheckClient, MODEL, r.all.text)
    a2 = runs.recheck[r.c.id] = { text: r.all.text, clues: tool.clues ?? [], rewrites: tool.rewrites ?? [] }
    process.stderr.write('r')
  }
  r.re = measure(table, cluesOf(r.all.text, a2))
}
writeFileSync(runsFile, JSON.stringify(runs, null, 1))
const count = (f) => rows.filter(f).length
const median = (xs) => {
  const v = xs.map((k) => (k === null ? 0 : k)).sort((p, q) => p - q)
  return v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2
}
log('')
log('## B. 3つの方式（k は当てはまる人数。5人未満は <5、中央値では0として数える）')
log('')
log('| 方式 | k が5人未満 | 赤 | k の中央値 |')
log('|---|---|---|---|')
log(`| ① 何もしない | ${count((r) => r.one.k === null || r.one.k < 5)}/30 | ${count((r) => r.one.level === 'red')}/30 | ${median(rows.map((r) => r.one.k))} |`)
log(`| ② 名前だけ消す | ${count((r) => r.two.k === null)}/30 | ${count((r) => r.two.level === 'red')}/30 | ${median(rows.map((r) => r.two.k))} |`)
const judgedRows = rows.filter((r) => r.three)
if (judgedRows.length === rows.length) {
  log(`| ③ ②＋メーターの言い換えを全部採用（残ったものは人が判定） | ${count((r) => r.three.k === null)}/30 | ${count((r) => r.three.level === 'red')}/30 | ${median(rows.map((r) => r.three.k))} |`)
} else log(`| ③ | 人の判定待ち（${judgedRows.length}/30） | | |`)
if (judgedRows.length) {
  const broken = judgedRows.filter((r) => r.j.broken)
  const lies = judgedRows.filter((r) => r.chosen.length && ({ red: 0, yellow: 1, green: 2 })[r.all.level] > ({ red: 0, yellow: 1, green: 2 })[r.three.level])
  log('')
  log(`言い換えで文が崩れた：${broken.length}/30（意味が変わった ${broken.filter((r) => r.j.broken === 'meaning').length}、文法だけ ${broken.filter((r) => r.j.broken === 'grammar').length}）${broken.map((r) => r.c.id).join(' ')}`)
  log(`言い換えの後、メーターの段階が人の判定より甘かった（危険側）：${lies.length}/30 ${lies.map((r) => `${r.c.id}（メーター ${r.all.level}・判定 ${r.three.level}）`).join(' ')}`)
  const lies2 = judgedRows.filter((r) => r.chosen.length && ({ red: 0, yellow: 1, green: 2 })[r.re.level] > ({ red: 0, yellow: 1, green: 2 })[r.three.level])
  log(`  └ 言い換えの後の文を AI で確かめ直した後：${lies2.length}/30 ${lies2.map((r) => `${r.c.id}（メーター ${r.re.level}・判定 ${r.three.level}）`).join(' ')}`)
}
log('')
log(`メーター（規則＋AI #1）が本当より甘く出た件数（危険側：メーターの段階が正解より良い）：${count((r) => ({ red: 0, yellow: 1, green: 2 })[r.meter.level] > ({ red: 0, yellow: 1, green: 2 })[r.two.level])}/30`)
log(`言い換えの候補が出た件数：${count((r) => r.chosen.length > 0)}/30、採用した言い換えの数：${rows.reduce((n, r) => n + r.chosen.length, 0)}`)
log('')
log('## C. 1件ずつ')
log('')
log('| id | ① | ② 正解 k・段階 | メーター k・段階 | ③ メーター k・段階 | ③ 人の判定 k・段階 | 言い換えた後の本文 |')
log('|---|---|---|---|---|---|---|')
for (const r of rows) {
  log(`| ${r.c.id} | ${fmt(r.one.k)} ${r.one.level} | ${fmt(r.two.k)} ${r.two.level} | ${fmt(r.meter.k)} ${r.meter.level} | ${fmt(r.all.k)} ${r.all.level} | ${r.three ? `${fmt(r.three.k)} ${r.three.level}` : '—'} | ${r.chosen.length ? r.all.text.replace(/\|/g, '/') : '（候補なし）'} |`)
}
writeFileSync(here(`rewrites-to-judge${sfx}.json`), JSON.stringify(rows.map((r) => ({ id: r.c.id, before: redact(r.c), after: r.all.text, applied: r.chosen.map((x) => x.rewrite), truth: r.c.reporter })), null, 1))
console.log(lines.join('\n'))

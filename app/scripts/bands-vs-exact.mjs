// 人数の表を「正確な人数」から「幅の下の端」に変えても、メーターの答えが変わらないことを、180件の架空の報告文で確かめる。
// node scripts/bands-vs-exact.mjs（保存した AI の答えを使う。AI は呼ばない）
// 比べるもの：「5人未満」かどうか、段階（赤・黄・緑）、出す言い換えの候補、全部採用した後の段階
import { readFileSync } from 'node:fs'
import { applyAll, checkedRewrites, cluesOf, measure } from '@nip/meter'

const D = ['Logistics', 'Sales', 'General Affairs', 'Manufacturing'], S = ['HQ', 'Warehouse A', 'Warehouse B'], H = ['Night', 'Day'], T = ['Under 1 year', '1 year or more']
const people = Array.from({ length: 120 }, (_, g) => {
  const n = Math.floor(g / 12)
  return { dept: D[g % 4], site: S[Math.floor(g / 4) % 3], shift: n < 2 ? 'Night' : 'Day', tenure: [1, 2, 3].includes(n) ? T[0] : T[1] }
})
const exact = [], bands = []
for (const dept of [null, ...D]) for (const site of [null, ...S]) for (const shift of [null, ...H]) for (const tenure of [null, ...T]) {
  const n = people.filter((p) => (!dept || p.dept === dept) && (!site || p.site === site) && (!shift || p.shift === shift) && (!tenure || p.tenure === tenure)).length
  if (n < 5) continue
  exact.push({ dept, site, shift, tenure, k: n })
  bands.push({ dept, site, shift, tenure, k: n === 120 ? n : n >= 60 ? 60 : n >= 20 ? 20 : 5 })
}
const run = (cells, text, a) => {
  const table = { total: 120, cells }
  const now = measure(table, cluesOf(text, a))
  const rs = checkedRewrites(text, a, table, now)
  const all = rs.length ? applyAll(text, a, table, rs) : { text, ...now }
  return JSON.stringify([now.k === null, now.level, rs.map((r) => [r.rewrite.replacement, r.k === null, r.level]), all.text, all.k === null, all.level])
}
let n = 0
const diff = []
for (const v of ['', '-v2', '-v3', '-v4', '-v5', '-v6']) {
  const { cases } = JSON.parse(readFileSync(new URL(`../eval/cases${v}.json`, import.meta.url), 'utf8'))
  const { runs } = JSON.parse(readFileSync(new URL(`../eval/llm-runs-r2-set${v.replace('-v', '') || 1}.json`, import.meta.url), 'utf8'))
  for (const c of cases) for (const r of runs) {
    const text = c.writer_name ? c.text.split(c.writer_name).join(c.lang === 'ja' ? '［名前］' : '[name]') : c.text
    n++
    if (run(exact, text, r[c.id]) !== run(bands, text, r[c.id])) diff.push(c.id)
  }
}
console.log(`compared ${n} (180 reports x 2 AI runs), different: ${diff.length} ${diff.join(' ')}`)
process.exit(diff.length ? 1 : 0)

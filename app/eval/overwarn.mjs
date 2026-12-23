// Counts both kinds of mistake the meter makes, from the saved result tables (section C of report*.md). No AI calls.
//   node eval/overwarn.mjs [--round 2] [--list]    --round 2: measured again with the meter of the current app
// "marked"  : the level that follows from the clues the grader marked as being about the writer (name already removed)
// "meter"   : the level the meter showed for the same text (rules + AI, first run), as measured on the day
// too strict: meter level is worse than the marked level. too lax: the opposite.
import { readFileSync } from 'node:fs'

const ROUND2 = process.argv.includes('--round') && process.argv[process.argv.indexOf('--round') + 1] === '2'
const FILES = ROUND2 ? Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [n, `report-r2-set${n}.md`])) : { 1: 'report-v1.md', 2: 'report-set2.md', 3: 'report-set3.md', 4: 'report-set4.md', 5: 'report-set5.md', 6: 'report-set6.md' }
const CASES = { 1: 'cases.json', 2: 'cases-v2.json', 3: 'cases-v3.json', 4: 'cases-v4.json', 5: 'cases-v5.json', 6: 'cases-v6.json' }
const rank = { red: 0, yellow: 1, green: 2 }
const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8')
const cell = (s) => { const [k, level] = s.trim().split(' '); return { k: k === '<5' ? 0 : Number(k), level } }

const rows = []
for (const [set, f] of Object.entries(FILES)) {
  const md = read(f)
  const ambiguous = Object.fromEntries(JSON.parse(read(CASES[set])).cases.map((c) => [c.id, (c.ambiguous ?? []).length > 0]))
  const found = [...md.slice(md.indexOf('## C.')).matchAll(/^\| ([a-z]\d\d) \|([^|]+)\|([^|]+)\|([^|]+)\|/gm)]
  if (found.length !== 30) throw new Error(`${f}: ${found.length} rows, expected 30`)
  for (const m of found) rows.push({ set: Number(set), id: m[1], marked: cell(m[3]), meter: cell(m[4]), ambiguous: ambiguous[m[1]] })
}

const stat = (rs) => {
  const strict = rs.filter((r) => rank[r.meter.level] < rank[r.marked.level])
  const green = rs.filter((r) => r.marked.level === 'green')
  const wide = rs.filter((r) => r.marked.k >= 20)
  return {
    reports: rs.length,
    'too lax': rs.filter((r) => rank[r.meter.level] > rank[r.marked.level]).length,
    'too strict': strict.length,
    'marked green': green.length,
    'green -> amber': green.filter((r) => r.meter.level === 'yellow').length,
    'green -> red': green.filter((r) => r.meter.level === 'red').length,
    'amber -> red': strict.filter((r) => r.marked.level === 'yellow').length,
    'marked 20+': wide.length,
    '20+ -> amber/red': wide.filter((r) => r.meter.level !== 'green').length,
    '20+ -> red': wide.filter((r) => r.meter.level === 'red').length,
    'strict with an ambiguous clue': strict.filter((r) => r.ambiguous).length,
  }
}
const out = Object.fromEntries([1, 2, 3, 4, 5, 6].map((s) => [`set ${s}`, stat(rows.filter((r) => r.set === s))]))
out['sets 3-6'] = stat(rows.filter((r) => r.set >= 3))
out['all'] = stat(rows)
for (const [name, s] of Object.entries(out)) console.log(name.padEnd(9), Object.entries(s).map(([k, v]) => `${k}: ${v}`).join(' | '))
if (process.argv.includes('--list')) for (const r of rows) if (rank[r.meter.level] < rank[r.marked.level]) console.log(r.set, r.id, JSON.stringify(r.marked), '->', JSON.stringify(r.meter), r.ambiguous ? 'ambiguous clue' : '')

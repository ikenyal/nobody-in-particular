// Measures which clues the meter misses, and which it wrongly picks up, in reports written by people:
// de-identified NASA ASRS reports (30 from maintenance staff, 30 from flight attendants).
// The report texts are NOT in this repository. See docs/evidence/29-human-reports.md for the source and how to fetch them.
//   node eval/asrs.mjs extract <mechanic.txt> <flt_attendant.txt> <texts.json>   text of the two report-set PDFs -> 60 narratives
//   node eval/asrs.mjs extract2 <mechanic.txt> <flt_attendant.txt> <com_fatigue.txt> <texts2.json>   second batch: reports 31-50 of both sets, and the first 20 of the commuter and corporate flight crew fatigue set
//   node eval/asrs.mjs score <texts.json> [--gold asrs-gold-2.json] [--ai <runs.json>] [--local <details.json>]
//     --ai: also adds clues from Amazon Bedrock (Nova 2 Lite), as in the app. Answers are kept in runs.json, outside this repository
//     --local: writes the matching words of each mistake to a local file. They are never printed
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { cluesOf } from '@nip/meter'

const [cmd, ...args] = process.argv.slice(2)
const opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : null)

if (cmd === 'extract' || cmd === 'extract2') {
  const out = []
  const parts = cmd === 'extract' ? [['m', args[0], 1, 30], ['f', args[1], 1, 30]] : [['m', args[0], 31, 50], ['f', args[1], 31, 50], ['c', args[2], 1, 20]]
  for (const [prefix, file, from, to] of parts) {
    const s = readFileSync(file, 'utf8').replace(/^#### p\d+$/gm, '').replace(/\uFFFC/g, '')
    for (let i = from; i <= to; i++) {
      const head = new RegExp(`ACN: (\\d+) \\(${i} of 50\\)`, 'g')
      const hits = [...s.matchAll(head)]
      if (hits.length !== 2) throw new Error(`${file} #${i}: ${hits.length} headings`)
      const next = s.indexOf(`(${i + 1} of 50)`, hits[1].index)
      const rec = s.slice(hits[1].index, next < 0 ? undefined : next)
      const m = rec.match(/Narrative: 1\s*\n([\s\S]*?)(?=\nNarrative: 2|\nCallback: |\nSynopsis\s*\n)/)
      if (!m) throw new Error(`${file} #${i}: no narrative`)
      const text = m[1].replace(/\s+/g, ' ').trim()
      out.push({ id: `${prefix}${String(i).padStart(2, '0')}`, acn: hits[1][1], sha: createHash('sha256').update(text).digest('hex').slice(0, 12), text })
    }
  }
  writeFileSync(args[parts.length], JSON.stringify(out, null, 1))
  const len = out.map((x) => x.text.split(' ').length).sort((a, b) => a - b)
  console.log(`${out.length} narratives, words: min ${len[0]}, median ${len[30]}, max ${len[59]}`)
}

if (cmd === 'score') {
  const texts = JSON.parse(readFileSync(args[0], 'utf8'))
  const gold = JSON.parse(readFileSync(new URL(`./${opt('--gold') ?? 'asrs-gold.json'}`, import.meta.url), 'utf8')).cases
  for (const t of texts) if (gold[t.id]?.sha !== t.sha) throw new Error(`${t.id}: the text is not the one that was marked`)
  const methods = { 'rules only': (t) => cluesOf(t.text, null) }
  const runsFile = opt('--ai')
  if (runsFile) {
    const runs = existsSync(runsFile) ? JSON.parse(readFileSync(runsFile, 'utf8')) : {}
    const todo = texts.filter((t) => !runs[t.id])
    if (todo.length) {
      const { BedrockRuntimeClient } = await import('@aws-sdk/client-bedrock-runtime')
      const { runAssist } = await import('../server/assist.mjs')
      const client = new BedrockRuntimeClient({ region: 'ap-northeast-1' })
      const work = async () => { for (let t; (t = todo.shift()); ) runs[t.id] = { clues: (await runAssist(client, 'jp.amazon.nova-2-lite-v1:0', t.text)).tool.clues ?? [] } }
      await Promise.all(Array.from({ length: 4 }, work))
      writeFileSync(runsFile, JSON.stringify(runs, null, 1))
    }
    methods['rules + AI'] = (t) => cluesOf(t.text, runs[t.id])
  }
  const key = (c) => (['datetime', 'alone'].includes(c.kind) ? c.kind : `${c.kind}=${c.value}`)
  const KINDS = ['shift', 'tenure', 'datetime', 'alone']
  const details = []
  for (const [name, f] of Object.entries(methods)) {
    const n = Object.fromEntries([...KINDS, 'dept', 'site', 'name'].map((k) => [k, { clues: 0, missed: 0, picked: 0, extra: 0 }]))
    const extraReports = new Set()
    for (const t of texts) {
      const g = gold[t.id]
      const found = f(t).filter((c) => c.counted)
      const keys = new Set(found.map(key))
      for (const c of g.writer) { n[c.split('=')[0]].clues++; if (!keys.has(c)) { n[c.split('=')[0]].missed++; details.push({ method: name, id: t.id, missed: c }) } }
      for (const k of keys) {
        const kind = k.split('=')[0]
        n[kind].picked++
        if (g.writer.includes(k) || g.unclear.includes(k)) continue
        n[kind].extra++; extraReports.add(t.id)
        details.push({ method: name, id: t.id, extra: k, quotes: found.filter((c) => key(c) === k).map((c) => c.quote) })
      }
    }
    console.log(`\n${name}\n| kind | clues marked | missed | picked up | wrongly picked up |\n|---|---|---|---|---|`)
    for (const [k, v] of Object.entries(n)) console.log(`| ${k} | ${KINDS.includes(k) ? v.clues : '-'} | ${KINDS.includes(k) ? v.missed : '-'} | ${v.picked} | ${v.extra} |`)
    const sum = (x, ks) => ks.reduce((a, k) => a + n[k][x], 0)
    console.log(`| total of the 4 kinds | ${sum('clues', KINDS)} | ${sum('missed', KINDS)} | ${sum('picked', KINDS)} | ${sum('extra', KINDS)} |`)
    console.log(`reports with at least one wrong pick (all kinds): ${extraReports.size} of ${texts.length}`)
  }
  if (opt('--local')) writeFileSync(opt('--local'), JSON.stringify(details, null, 1))
}

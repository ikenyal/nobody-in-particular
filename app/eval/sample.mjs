// The sample in the 60-second tour: asks the live AI ten times about each language.
//   AWS_PROFILE=… node eval/sample.mjs --ask    asks again and writes results/sample-10-runs.json
//   node eval/sample.mjs                        counts the saved answers, no AI calls
// The tour uses the FIRST answer of each language, decided before asking. No answer is picked.
import { readFileSync, writeFileSync } from 'node:fs'
import { applyAll, checkedRewrites, cluesOf, measure } from '@nip/meter'
import { SAMPLE, SAMPLE_ASSIST } from '../src/lib/demo.ts'

const file = new URL('../../results/sample-10-runs.json', import.meta.url)
if (process.argv.includes('--ask')) {
  const { BedrockRuntimeClient } = await import('@aws-sdk/client-bedrock-runtime')
  const { runAssist } = await import('../server/assist.mjs')
  const client = new BedrockRuntimeClient({ region: 'ap-northeast-1', maxAttempts: 10 })
  const out = []
  for (const lang of ['en', 'ja']) for (let i = 0; i < 10; i++) {
    const { tool } = await runAssist(client, 'jp.amazon.nova-2-lite-v1:0', SAMPLE[lang])
    out.push({ lang, i, assist: { clues: tool.clues ?? [], rewrites: tool.rewrites ?? [] } })
  }
  writeFileSync(file, JSON.stringify({ at: new Date().toISOString(), sample: SAMPLE, out }, null, 1) + '\n')
}

// The headcount table in ranges, the same one that the app gets (as in scripts/bands-vs-exact.mjs)
const D = ['Logistics', 'Sales', 'General Affairs', 'Manufacturing'], S = ['HQ', 'Warehouse A', 'Warehouse B']
const roster = Array.from({ length: 120 }, (_, g) => ({ dept: D[g % 4], site: S[Math.floor(g / 4) % 3], shift: Math.floor(g / 12) < 2 ? 'Night' : 'Day', tenure: [1, 2, 3].includes(Math.floor(g / 12)) ? 'Under 1 year' : '1 year or more' }))
const cells = []
for (const dept of [null, ...D]) for (const site of [null, ...S]) for (const shift of [null, 'Day', 'Night']) for (const tenure of [null, 'Under 1 year', '1 year or more']) {
  const n = roster.filter((p) => (!dept || p.dept === dept) && (!site || p.site === site) && (!shift || p.shift === shift) && (!tenure || p.tenure === tenure)).length
  if (n >= 5) cells.push({ dept, site, shift, tenure, k: n === 120 ? n : n >= 60 ? 60 : n >= 20 ? 20 : 5 })
}
const table = { total: 120, bands: [5, 20, 60], cells }

const saved = JSON.parse(readFileSync(file, 'utf8'))
for (const { lang, i, assist } of saved.out) {
  const text = saved.sample[lang]
  const now = measure(table, cluesOf(text, assist))
  const chosen = checkedRewrites(text, assist, table, now)
  const all = chosen.length ? applyAll(text, assist, table, chosen) : { text, ...now }
  console.log(lang, i, `${now.k ?? '<5'} ${now.level} -> ${all.k ?? '<5'} ${all.level} |`, all.text)
}
const first = Object.fromEntries(['en', 'ja'].map((l) => [l, saved.out.find((r) => r.lang === l && r.i === 0).assist]))
console.log('the tour uses the first answers:', JSON.stringify(first) === JSON.stringify(SAMPLE_ASSIST))

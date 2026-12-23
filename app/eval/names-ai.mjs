// Checks the current AI prompt on the 180 fictional reports: does it call something a "name" when the report has no name?
// The stored answers (llm-runs*.json) were taken before the prompt asked for names, so they cannot show this.
//   node eval/names-ai.mjs <answers.json>    asks Amazon Bedrock only for reports that are not in the file yet
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { BedrockRuntimeClient } from '@aws-sdk/client-bedrock-runtime'
import { cluesOf } from '@nip/meter'
import { runAssist } from '../server/assist.mjs'

const file = process.argv[2]
const sets = ['cases.json', 'cases-v2.json', 'cases-v3.json', 'cases-v4.json', 'cases-v5.json', 'cases-v6.json']
const all = sets.flatMap((f, i) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8')).cases.map((c) => ({
  key: `${i + 1}:${c.id}`, set: i + 1, lang: c.lang, named: Boolean(c.writer_name),
  text: c.writer_name ? c.text.split(c.writer_name).join(c.lang === 'ja' ? '［名前］' : '[name]') : c.text,
})))
const runs = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
const todo = all.filter((c) => !runs[c.key])
const client = new BedrockRuntimeClient({ region: 'ap-northeast-1', maxAttempts: 6 })
const work = async () => { for (let c; (c = todo.shift()); ) runs[c.key] = { clues: (await runAssist(client, 'jp.amazon.nova-2-lite-v1:0', c.text)).tool.clues ?? [] } }
try { await Promise.all(Array.from({ length: 8 }, work)) } finally { writeFileSync(file, JSON.stringify(runs, null, 1)) }

const count = (cs) => {
  const hit = cs.map((c) => cluesOf(c.text, runs[c.key]).filter((x) => x.kind === 'name')).filter((n) => n.length)
  return `| ${cs.length} | ${hit.length} | ${hit.filter((n) => n.some((x) => !x.maybeOther)).length} |`
}
console.log('| reports without a name | count | a "name" was found | shown as red because of it |\n|---|---|---|---|')
console.log(`| never had a name ${count(all.filter((c) => !c.named))}\n| name replaced by the mark [name] ${count(all.filter((c) => c.named))}`)
const q = {}
for (const c of all) for (const x of cluesOf(c.text, runs[c.key])) if (x.kind === 'name') q[x.quote.slice(0, 40)] = (q[x.quote.slice(0, 40)] ?? 0) + 1
console.log(Object.entries(q).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, n]) => `${k} x${n}`).join(' / '))

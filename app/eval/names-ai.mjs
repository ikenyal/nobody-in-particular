// Checks the "name" clue on the 180 fictional reports, with the AI prompt the app uses.
// The answers saved for the first measurement (llm-runs*.json) were taken before the prompt asked for names, so they cannot show this.
//   - reports without a name (name never there, or replaced by [name]): is something called a "name"?
//   - the 24 reports with the writer's name left in: is the name found?
//   node eval/names-ai.mjs --new      the same for set 7, which was written after the name check was fixed (names-ai-runs-new.json)
//   node eval/names-ai.mjs [answers.json]    default: names-ai-runs.json. Asks Amazon Bedrock only for what is not in the file yet
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { BedrockRuntimeClient } from '@aws-sdk/client-bedrock-runtime'
import { cluesOf } from '@nip/meter'
import { runAssist } from '../server/assist.mjs'

const file = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? new URL(process.argv.includes('--new') ? 'names-ai-runs-new.json' : 'names-ai-runs.json', import.meta.url)
const sets = process.argv.includes('--new') ? ['cases-v7.json'] : ['cases.json', 'cases-v2.json', 'cases-v3.json', 'cases-v4.json', 'cases-v5.json', 'cases-v6.json']
const all = sets.flatMap((f, i) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8')).cases.flatMap((c) => {
  const key = `${sets.length === 1 ? 7 : i + 1}:${c.id}`
  if (!c.writer_name) return [{ key, group: 'never had a name', text: c.text }]
  return [
    { key, group: 'name replaced by the mark [name]', text: c.text.split(c.writer_name).join(c.lang === 'ja' ? '［名前］' : '[name]') },
    { key: `${key}:named`, group: 'named', name: c.writer_name, text: c.text },
  ]
}))
const runs = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
const todo = all.filter((c) => !runs[c.key])
if (todo.length) {
  const client = new BedrockRuntimeClient({ region: 'ap-northeast-1', maxAttempts: 6 })
  const work = async () => { for (let c; (c = todo.shift()); ) runs[c.key] = { clues: (await runAssist(client, 'jp.amazon.nova-2-lite-v1:0', c.text)).tool.clues ?? [] } }
  try { await Promise.all(Array.from({ length: 8 }, work)) } finally { writeFileSync(file, JSON.stringify(runs, null, 1)) }
}

const namesIn = (c, assist = runs[c.key]) => cluesOf(c.text, assist).filter((x) => x.kind === 'name')
console.log('| reports without a name | count | a "name" was found |\n|---|---|---|')
for (const g of ['never had a name', 'name replaced by the mark [name]']) {
  const cs = all.filter((c) => c.group === g)
  const hit = cs.filter((c) => namesIn(c).length)
  console.log(`| ${g} | ${cs.length} | ${hit.length} |${hit.length && process.argv.includes('--list') ? ' ' + hit.map((c) => `${c.key} ${JSON.stringify(namesIn(c).map((x) => x.quote))}`).join(' ') : ''}`)
}
const named = all.filter((c) => c.group === 'named')
const found = (c, assist) => namesIn(c, assist).some((x) => x.quote.includes(c.name) || c.name.includes(x.quote))
console.log(`\n| reports with a name | count | found: rules only | found: rules + AI |\n|---|---|---|---|\n| | ${named.length} | ${named.filter((c) => found(c, null)).length} | ${named.filter((c) => found(c)).length} |`)
const missed = named.filter((c) => !found(c))
if (missed.length) console.log('missed:', missed.map((c) => c.key).join(' '))

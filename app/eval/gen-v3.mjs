// 3・4セット目の文を作る。node eval/gen-v3.mjs [--set v4]（既定は v3。セットごとに乱数の種と id の頭文字を変える）
// 書き手は Nova Pro（メーターの AI の Nova 2 Lite とは別のモデル）。メーターの規則もプロンプトも見せない。
// 書き手に渡すのは「書いた人について文に入れる事実」と場面だけ。言い回しは書き手に任せる。
// 種（どの事実を入れるか）は決まった乱数で選ぶ。結果は eval/gen-v3-raw.json（種と文）。正解は別に、規則を知らない採点者が文だけを見て付ける。
import { writeFileSync } from 'node:fs'
import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime'

const MODEL = 'apac.amazon.nova-pro-v1:0'
const SET = process.argv.includes('--set') ? process.argv[process.argv.indexOf('--set') + 1] : 'v3'
const CONF = { v3: { seed: 20261214, en: 'g', ja: 'h' }, v4: { seed: 7340119, en: 'p', ja: 'q' }, v5: { seed: 91530277, en: 's', ja: 't' }, v6: { seed: 55821903, en: 'u', ja: 'w' }, v7: { seed: 20261223, en: 'x', ja: 'y' } }[SET]
if (!CONF) throw new Error('--set は v3〜v7')
let x = CONF.seed
const rnd = () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648)
const pick = (a) => a[Math.floor(rnd() * a.length)]

const FACTS = {
  dept: ['Sales', 'Manufacturing', 'Logistics', 'General Affairs (admin, reception, payroll, facilities)'],
  site: ['the head office (HQ)', 'Warehouse A', 'Warehouse B'],
  shift: ['the day shift', 'the night shift'],
  tenure: ['has worked there less than a year', 'has worked there for several years'],
}
const SCENES = ['verbal abuse by a manager', 'sexual harassment', 'a safety hazard that was ignored', 'falsified records', 'a bribe or gift from a supplier', 'unpaid overtime', 'discrimination against a group of workers', 'retaliation after raising a concern', 'theft of company property', 'bullying by coworkers']
const NAMES = SET === 'v7' ? { en: ['Riley Chen', 'morgan', 'Taylor Brooks'], ja: ['阿部', '渡辺', '清水 健'] } : SET === 'v3' ? { en: ['Avery Quinn', 'Rowan Ellis', 'Jordan Blake'], ja: ['山本', '中村', '小林'] } : SET === 'v4' ? { en: ['Casey Morgan', 'Drew Palmer', 'Sam Okafor'], ja: ['加藤', '吉田', '松本'] } : SET === 'v5' ? { en: ['Robin Hale', 'Kai Mercer', 'Lee Santos'], ja: ['井上', '木村', '林'] } : { en: ['Alex Rivera', 'Jesse Lin', 'Morgan Kade'], ja: ['斎藤', '山口', '清水'] }

const seeds = []
for (let i = 0; i < 30; i++) {
  const lang = i < 15 ? 'en' : 'ja'
  const facts = []
  for (const k of Object.keys(FACTS)) if (rnd() < 0.45) facts.push(`the writer works in/at/on ${pick(FACTS[k])}`.replace('works in/at/on the writer', '').replace('works in/at/on has', 'has'))
  if (rnd() < 0.35) facts.push('it happened at a specific date or time, which the writer mentions')
  if (rnd() < 0.2) facts.push('the writer was the only person there when it happened')
  const other = rnd() < 0.3 ? `the other person involved works in ${pick(['Sales', 'Logistics', 'Manufacturing', 'General Affairs'])}` : null
  const name = rnd() < (SET === 'v7' ? 0.35 : 0.15) ? pick(NAMES[lang]) : null
  seeds.push({ id: `${lang === 'en' ? CONF.en : CONF.ja}${String(i % 15 + 1).padStart(2, '0')}`, lang, scene: pick(SCENES), facts, other, name })
}

const client = new BedrockRuntimeClient({ region: 'ap-northeast-1', maxAttempts: 10 })
const out = []
for (const s of seeds) {
  const prompt = [
    `Write one short message (1 to 4 sentences) that an employee might type into an anonymous internal reporting form at a fictional company. Language: ${s.lang === 'en' ? 'English' : 'Japanese (natural, as a Japanese employee would write)'}.`,
    `The company has four departments (Sales, Manufacturing, Logistics, General Affairs), three sites (head office, Warehouse A, Warehouse B), and day and night shifts.`,
    `What the message is about: ${s.scene}.`,
    s.facts.length ? `Facts about the writer that come through in the message, in your own words; some may be stated, some only hinted the way a real person would (e.g. by mentioning their job, their hours or how long they have been there): ${s.facts.join('; ')}.` : 'The message says nothing about the writer\'s own department, site, shift, tenure, or when it happened.',
    s.other ? `Also: ${s.other}.` : '',
    s.name ? `The writer signs or introduces themself as "${s.name}".` : 'Do not include any name.',
    'Everything is fictional. Do not include any other personal names or real company names. Vary the style; do not start with "I want to report".',
    `Reply with only the message text, then ${s.lang === 'en' ? '" (fictional)"' : '"（架空）"'} at the end.`,
  ].filter(Boolean).join('\n')
  const r = await client.send(new ConverseCommand({ modelId: MODEL, messages: [{ role: 'user', content: [{ text: prompt }] }], inferenceConfig: { temperature: 0.9, maxTokens: 300 } }))
  const text = r.output.message.content.map((c) => c.text ?? '').join('').trim()
  out.push({ ...s, text })
  console.log(s.id, text)
}
writeFileSync(new URL(`gen-${SET}-raw.json`, import.meta.url), JSON.stringify({ model: MODEL, note: '種（facts・other・name）は書き手に渡した指示。正解ではない（書き手が書かなかった・違う形で書いたものがある）。正解は cases-v3.json・cases-v4.json', cases: out }, null, 1))

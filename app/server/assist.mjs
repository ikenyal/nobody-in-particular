// メーターの AI 補い：Bedrock に渡すプロンプトと構造化出力の形。
// サーバー（index.mjs）と測定（eval/run.mjs）で同じものを使う。
import { ConverseCommand } from '@aws-sdk/client-bedrock-runtime'
import { ROSTER_VALUES } from '@nip/meter'

export const schema = {
  type: 'object',
  properties: {
    clues: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          kind: { type: 'string', enum: ['dept', 'site', 'shift', 'tenure', 'datetime', 'alone', 'name'] },
          about: { type: 'string', enum: ['reporter', 'other'], description: 'Is this about the writer, or about someone else?' },
          quote: { type: 'string', description: 'The exact words copied from the text, unchanged' },
          roster_value: {
            type: 'string',
            enum: [...ROSTER_VALUES, 'none'],
            description: 'For dept, site, shift and tenure: which org-chart value this means, even when worded differently (e.g. "late shift" or "夜中" means Night; "just joined" means Under 1 year). "none" if no value matches.',
          },
        },
        required: ['kind', 'about', 'quote'],
      },
    },
    rewrites: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          quote: {
            type: 'string',
            description: 'One whole sentence of the text that contains a detail about the writer, copied exactly, including its final punctuation.',
          },
          replacement: {
            type: 'string',
            description: 'The same sentence rewritten: natural and grammatical on its own, same language, the same events, every detail about the writer less specific or removed, nothing new added. An empty string "" means: delete this sentence (only for a sentence that just introduces the writer).',
          },
          still_reveals: {
            type: 'array',
            description: 'Org-chart values a reader could still work out from the rewritten sentence (with the rest of the text). Naming the category is fine; only list a value if the replacement still points to it. "あるシフト" / "a shift": []. "最近入った" / "recently joined": [{kind: tenure, value: Under 1 year}]. "夜の作業中": [{kind: shift, value: Night}]. Usually empty.',
            items: {
              type: 'object',
              properties: {
                kind: { type: 'string', enum: ['dept', 'site', 'shift', 'tenure', 'datetime', 'alone'] },
                value: { type: 'string', enum: [...ROSTER_VALUES, 'specific date or time', 'only the writer was there'] },
              },
              required: ['kind', 'value'],
            },
          },
        },
        required: ['quote', 'replacement'],
      },
    },
  },
  required: ['clues', 'rewrites'],
}

export const SYSTEM = [
  'You help someone write a workplace report without revealing who they are.',
  'Find every phrase that could narrow down who the writer is: department, location, shift, time at the company, date or time, being the only one present, and the writer\'s own name (kind "name": only when the writer names themself, e.g. a signature or "this is …"; names of other people are not clues about the writer). A placeholder such as [name] or ［名前］ is not a name.',
  'Copy each phrase exactly as written. Mark whether it is about the writer or about someone else; when unsure, say "reporter".',
  'Then suggest safer wordings, one sentence at a time: for each sentence that contains a detail about the writer, give exactly one suggestion whose quote is that whole sentence copied exactly (from its first character up to and including its final punctuation, such as "." or "。"), and whose replacement is the whole sentence rewritten so that every detail about the writer in it is less specific or gone, while what happened stays the same (for example "Last Tuesday on the night shift my manager shouted at me." -> "Recently my manager shouted at me during a shift.").',
  'Write the replacement as a natural, grammatical sentence on its own: do not leave connecting words hanging (no dangling "but", "because", "ため", "が"), do not stack vague words (not "あるシフトのある部署で働いていますが"); if a detail is not needed for the report, drop it.',
  'Never add a detail that was not in the original sentence (do not turn "若手" into "最近入った", or "a while ago" into "last week"). Keep the time frame: you may make it vaguer ("先月" -> "最近") but never move it (not "先月" -> "数年前"). Keep who did what to whom (keep "my manager" as the person who did it). Always write in the same language as the sentence.',
  'A sentence that only introduces the writer (a greeting, their name or the placeholder [name]/［名前］, their department, site or shift, e.g. "夜勤の［名前］です。", "Hi, this is [name] from Sales.") carries nothing about what happened: suggest deleting it by giving an empty replacement "". Never turn it into a different sentence such as a request. If such a sentence also says something about what happened, rewrite it instead and leave out the introduction.',
  'Do not quote the same sentence twice, and do not quote the final "(fictional)"/"（架空）" note.',
  'In still_reveals, judge the whole rewritten sentence and the rest of the text: if the job, tasks, equipment or hours still point to a department, shift or tenure (e.g. "production targets at the plant" still means Manufacturing), list it. Usually empty.',
  'Do not judge the report and do not rewrite anything else.',
].join(' ')

/** 1回呼んで、ツールの入力（{ clues, rewrites }）をそのまま返す */
export async function runAssist(client, modelId, text) {
  const out = await client.send(
    new ConverseCommand({
      modelId,
      system: [{ text: SYSTEM }],
      messages: [{ role: 'user', content: [{ text }] }],
      toolConfig: { tools: [{ toolSpec: { name: 'report_clues', description: 'Identifying phrases and safer wordings', inputSchema: { json: schema } } }], toolChoice: { tool: { name: 'report_clues' } } },
      inferenceConfig: { maxTokens: 1200, temperature: 0 },
    }),
  )
  return { tool: out.output?.message?.content?.find((c) => c.toolUse)?.toolUse?.input ?? {}, usage: out.usage }
}

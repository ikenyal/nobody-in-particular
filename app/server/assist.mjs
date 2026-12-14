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
          kind: { type: 'string', enum: ['dept', 'site', 'shift', 'tenure', 'datetime', 'alone'] },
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
            description: 'The whole phrase to replace, copied exactly from the text, including the words around the identifying detail that the replacement takes over (e.g. "my team lead in Sales", not just "Sales"; "倉庫Aで夜勤をしています", not just "夜勤").',
          },
          replacement: {
            type: 'string',
            description: 'Text that goes exactly where the quote was, so the sentence still reads naturally with the words before and after it (same language, same grammar role). Less specific, keeps what happened.',
          },
          still_reveals: {
            type: 'array',
            description: 'Org-chart values a reader could still work out from the replacement alone. Naming the category is fine; only list a value if the replacement still points to it. "あるシフト" / "a shift": []. "最近入った" / "recently joined": [{kind: tenure, value: Under 1 year}]. "夜の作業中": [{kind: shift, value: Night}]. Usually empty.',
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
  'Find every phrase that could narrow down who the writer is: department, location, shift, time at the company, date or time, and being the only one present.',
  'Copy each phrase exactly as written. Mark whether it is about the writer or about someone else; when unsure, say "reporter".',
  'For each phrase about the writer, suggest a less specific wording in the same language as the text that keeps what happened (for example "last Tuesday on the night shift" -> "recently, during a shift").',
  'Each suggestion is a drop-in: the replacement is put exactly where the quote was. So quote the whole phrase you are rewriting, and write the replacement to fit between the words before and after it. Before answering, read the sentence with the replacement in place and check it is grammatical and says the same thing.',
  'In still_reveals, judge the whole sentence after the replacement, not just the replaced words: if the job, tasks, equipment or hours mentioned elsewhere still point to a department, shift or tenure (e.g. "production targets at the plant" still means Manufacturing), list it.',
  'Do not stack vague words (not "あるシフトのある部署で働いていますが", not "a shift in some department"). If a detail is not needed for the report, drop it and keep the sentence natural (e.g. "働いていますが", "I work here").',
  'A good replacement removes the detail itself, not just the wording: "recently joined" is no better than "a few weeks after I joined". For each suggestion, list the kinds whose value can still be worked out from the replacement (usually none).',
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

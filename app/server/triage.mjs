// 振り分けの下書き：通報者が「窓口向けの下書きを作る」を選んだとき、送る直前に1回だけ Bedrock に渡す。
// 返すのは、種類の案・加えるとよい役割・急ぎの印・短い理由だけ。決めるのは担当者。
// 結果は通報者のブラウザが本文の鍵で暗号化して案件に付ける（サーバーには残らない）。
import { ConverseCommand } from '@aws-sdk/client-bedrock-runtime'

export const KINDS = ['safety', 'harassment', 'fraud', 'other']
export const ROLES = ['hr', 'legal', 'compliance', 'info_security', 'workplace_safety', 'finance']
export const FLAGS = ['personal_data_leak', 'imminent_danger', 'retaliation_risk', 'ongoing']

export const schema = {
  type: 'object',
  properties: {
    kind: { type: 'string', enum: KINDS, description: 'The best-fitting kind of report' },
    kind_reason: { type: 'string', description: 'One short sentence: why this kind. Do not repeat names, places, dates or other details that could identify anyone.' },
    involve: {
      type: 'array',
      description: 'Functions the intake staff may want to bring in, most relevant first. At most 3. Empty if none is clearly needed.',
      items: {
        type: 'object',
        properties: {
          role: { type: 'string', enum: ROLES },
          reason: { type: 'string', description: 'One short sentence, without identifying details.' },
        },
        required: ['role', 'reason'],
      },
    },
    flags: {
      type: 'array',
      description: 'Only flags the text clearly supports. personal_data_leak: personal data of customers or staff may have leaked or been accessed without authorisation. imminent_danger: someone may be hurt soon. retaliation_risk: the writer fears or describes retaliation. ongoing: the problem is still happening.',
      items: { type: 'string', enum: FLAGS },
    },
  },
  required: ['kind', 'kind_reason', 'involve', 'flags'],
}

export const SYSTEM = [
  'You draft a first triage note for the intake staff of a workplace whistleblowing desk.',
  'Read the report and suggest its kind, which functions to involve, and any urgent flags. This is only a draft: the staff decide.',
  'Base everything on the text only. Do not guess facts that are not written. When unsure, choose "other" and leave lists empty.',
  'Write every reason in the same language as the report, in one short neutral sentence, and never copy names, departments, places, shifts, dates or other details that could identify the writer or anyone else.',
  'Do not judge whether the report is true, and do not give legal advice.',
].join(' ')

/** モデルの答えを、決めた値だけに絞る（知らない値・長すぎる文は捨てる） */
export function cleanTriage(tool) {
  const str = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '')
  const kind = KINDS.includes(tool?.kind) ? tool.kind : 'other'
  const seen = new Set()
  const involve = (Array.isArray(tool?.involve) ? tool.involve : [])
    .filter((x) => ROLES.includes(x?.role) && !seen.has(x.role) && seen.add(x.role))
    .slice(0, 3)
    .map((x) => ({ role: x.role, reason: str(x.reason, 200) }))
  const flags = [...new Set((Array.isArray(tool?.flags) ? tool.flags : []).filter((f) => FLAGS.includes(f)))]
  return { kind, kind_reason: str(tool?.kind_reason, 200), involve, flags }
}

export async function runTriage(client, modelId, text) {
  const out = await client.send(
    new ConverseCommand({
      modelId,
      system: [{ text: SYSTEM }],
      messages: [{ role: 'user', content: [{ text }] }],
      toolConfig: { tools: [{ toolSpec: { name: 'triage_draft', description: 'A first triage draft for the intake staff', inputSchema: { json: schema } } }], toolChoice: { tool: { name: 'triage_draft' } } },
      inferenceConfig: { maxTokens: 600, temperature: 0 },
    }),
  )
  return cleanTriage(out.output?.message?.content?.find((c) => c.toolUse)?.toolUse?.input ?? {})
}

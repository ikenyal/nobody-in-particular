// /api/meter/assist：通報文を Bedrock に渡し、規則で拾えない手がかりと、言い換えの候補をもらう。
// - 本人がボタンを押したときだけ呼ばれる（打っている途中には呼ばない）
// - 本文を保存しない・ログに書かない。返すのは手がかりと候補だけ
// - LLM の答えは、ブラウザ側の mergeLLM が「本文にそのまま有るか・組織図の値か」を確かめてから足す（減らせない）
// - Bedrock は Amplify の連携（環境の IAM ロール、鍵なし）。BEDROCK_REGION / BEDROCK_MODEL_ID
// それ以外のパスは dist の静的ファイル（アダプターが配る）
import http from 'node:http'
import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime'
import { ROSTER_VALUES } from '@nip/meter'

const MAX_TEXT = 4000
const region = process.env.BEDROCK_REGION
const modelId = process.env.BEDROCK_MODEL_ID
const backendUrl = process.env.AMPLIFY_BACKEND_URL
const backendKey = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
const quotaToken = process.env.LLM_QUOTA_TOKEN // 秘密の変数。llm_take はこれが無いと呼べない
const client = region ? new BedrockRuntimeClient({ region }) : null

const schema = {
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
          quote: { type: 'string', description: 'The exact identifying words copied from the text' },
          replacement: { type: 'string', description: 'A less specific wording in the same language that keeps what happened' },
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

const SYSTEM = [
  'You help someone write a workplace report without revealing who they are.',
  'Find every phrase that could narrow down who the writer is: department, location, shift, time at the company, date or time, and being the only one present.',
  'Copy each phrase exactly as written. Mark whether it is about the writer or about someone else; when unsure, say "reporter".',
  'For each phrase about the writer, suggest a less specific wording in the same language as the text that keeps what happened (for example "last Tuesday on the night shift" -> "recently, during a shift").',
  'A good replacement removes the detail itself, not just the wording: "recently joined" is no better than "a few weeks after I joined". For each suggestion, list the kinds whose value can still be worked out from the replacement (usually none).',
  'Do not judge the report and do not rewrite anything else.',
].join(' ')

async function takeQuota() {
  if (!backendUrl || !backendKey || !quotaToken) return false
  const r = await fetch(`${backendUrl}/rest/rpc/llm_take`, {
    method: 'POST',
    headers: { apikey: backendKey, 'content-type': 'application/json' },
    body: JSON.stringify({ p_token: quotaToken }),
  })
  return r.ok
}

// 相手ごとの小さな上限（ふつうの使い方で1人が全体の上限を使い切らないように）。
// メモリの中だけで数え、どこにも保存しない・ログに書かない。インスタンスごと、かつ x-forwarded-for は
// 送り手が書き換えられるので、あくまで目安。費用の上限は DB の llm_take（全体・合言葉つき）が受け持つ
const perClient = new Map()
const PER_MINUTE = 5
const PER_HOUR = 20
function clientKey(req) {
  const xff = String(req.headers['x-forwarded-for'] ?? '')
  const last = xff.split(',').map((v) => v.trim()).filter(Boolean).pop() // 手前のプロキシが足した値
  return last || req.socket.remoteAddress || 'unknown'
}
function takeClient(req) {
  const now = Date.now()
  const key = clientKey(req)
  const hits = (perClient.get(key) ?? []).filter((t) => now - t < 3_600_000)
  perClient.delete(key) // Map は入れた順なので、消して入れ直すと「最近使った順」になる
  // 表の大きさに上限（偽の送り手を大量に作られてもメモリを食いつぶさない）。古い順に捨てる
  while (perClient.size >= 5000) perClient.delete(perClient.keys().next().value)
  if (hits.filter((t) => now - t < 60_000).length >= PER_MINUTE || hits.length >= PER_HOUR) {
    perClient.set(key, hits)
    return false
  }
  hits.push(now)
  perClient.set(key, hits)
  return true
}

const server = http.createServer(async (req, res) => {
  const send = (code, body) => {
    res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' })
    res.end(JSON.stringify(body))
  }
  if (req.url !== '/api/meter/assist') return send(404, { error: 'not_found' })
  if (req.method !== 'POST') return send(405, { error: 'method' })
  if (!String(req.headers['content-type'] ?? '').startsWith('application/json')) return send(415, { error: 'content_type' })
  let raw = ''
  for await (const c of req) {
    raw += c
    if (raw.length > 32_000) return send(413, { error: 'too_large' })
  }
  let text
  try {
    text = JSON.parse(raw).text
  } catch {
    return send(400, { error: 'bad_json' })
  }
  if (typeof text !== 'string' || text.trim().length === 0) return send(400, { error: 'no_text' })
  if (text.length > MAX_TEXT) return send(413, { error: 'too_long' })
  if (!client || !modelId) return send(503, { error: 'not_configured' })
  if (!takeClient(req)) return send(429, { error: 'rate_limited' })
  try {
    if (!(await takeQuota())) return send(429, { error: 'rate_limited' })
  } catch {
    return send(503, { error: 'quota_unreachable' })
  }
  const t0 = Date.now()
  try {
    const out = await client.send(
      new ConverseCommand({
        modelId,
        system: [{ text: SYSTEM }],
        messages: [{ role: 'user', content: [{ text }] }],
        toolConfig: { tools: [{ toolSpec: { name: 'report_clues', description: 'Identifying phrases and safer wordings', inputSchema: { json: schema } } }], toolChoice: { tool: { name: 'report_clues' } } },
        inferenceConfig: { maxTokens: 1200, temperature: 0 },
      }),
    )
    const tool = out.output?.message?.content?.find((c) => c.toolUse)?.toolUse?.input ?? {}
    send(200, {
      clues: Array.isArray(tool.clues) ? tool.clues.slice(0, 40) : [],
      rewrites: Array.isArray(tool.rewrites) ? tool.rewrites.slice(0, 20) : [],
      model: modelId,
      ms: Date.now() - t0,
    })
  } catch (e) {
    // 本文は出さない。種類だけ
    console.error('bedrock error', e?.name)
    send(502, { error: 'model_error' })
  }
})
server.listen(Number(process.env.PORT ?? 3000), process.env.HOST ?? '127.0.0.1')

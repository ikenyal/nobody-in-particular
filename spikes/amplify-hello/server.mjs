// スパイク (d)：Amplify の Bedrock 連携（環境の IAM ロール、鍵なし）でサーバーから Bedrock を呼ぶ
import http from "node:http";
import { timingSafeEqual } from "node:crypto";
import { BedrockRuntimeClient, ConverseCommand } from "@aws-sdk/client-bedrock-runtime";

// 連携ごとに変数が入る：既定（Claude Haiku 4.5）は BEDROCK_*、--prefix NOVA の連携は NOVA_BEDROCK_*
const targets = {
  claude: { region: process.env.BEDROCK_REGION, model: process.env.BEDROCK_MODEL_ID },
  nova: { region: process.env.NOVA_BEDROCK_REGION, model: process.env.NOVA_BEDROCK_MODEL_ID },
};

const schema = {
  type: "object",
  properties: {
    clues: {
      type: "array",
      items: {
        type: "object",
        properties: {
          kind: { type: "string", enum: ["dept", "site", "shift", "role", "tenure", "datetime", "alone"] },
          about: { type: "string", enum: ["reporter", "other"], description: "報告した本人についての手がかりか、他人か" },
          value: { type: "string" },
          quote: { type: "string", description: "本文からそのまま抜いた部分" },
          roster_value: {
            type: "string",
            // 架空の組織図の値。本番では組織図から作る
            enum: ["物流", "営業", "総務", "製造", "本社", "倉庫A", "倉庫B", "夜勤", "日勤", "1年未満", "1年以上", "該当なし"],
            description: "dept・site・shift・tenure のとき、組織図の値のどれに当たるか。言い方が違っても意味が同じなら選ぶ（例：夜中の作業→夜勤）。当たらなければ 該当なし",
          },
        },
        required: ["kind", "about", "value", "quote"],
      },
    },
  },
  required: ["clues"],
};

function allowed(req) {
  const want = Buffer.from(process.env.SPIKE_TOKEN ?? "");
  const got = Buffer.from(req.headers["x-spike-token"] ?? "");
  return want.length > 0 && got.length === want.length && timingSafeEqual(want, got);
}

const server = http.createServer(async (req, res) => {
  const send = (code, body) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
  if (req.url !== "/api/extract" || req.method !== "POST") return send(404, { error: "not found" });
  if (!allowed(req)) return send(401, { error: "unauthorized" });
  let raw = ""; for await (const c of req) { raw += c; if (raw.length > 8000) return send(413, { error: "too large" }); }
  const parsed = JSON.parse(raw || "{}");
  const text = String(parsed.text ?? "").slice(0, 2000);
  const target = targets[parsed.model === "nova" ? "nova" : "claude"];
  if (!target.model) return send(500, { error: "model not configured" });
  const client = new BedrockRuntimeClient({ region: target.region });
  const MODEL = target.model;
  const t0 = Date.now();
  try {
    const out = await client.send(new ConverseCommand({
      modelId: MODEL,
      system: [{ text: "あなたは職場の報告文から、書いた人を絞り込む手がかりだけを抜き出す。判断や言い換えはしない。" }],
      messages: [{ role: "user", content: [{ text }] }],
      toolConfig: { tools: [{ toolSpec: { name: "clues", description: "抜き出した手がかり", inputSchema: { json: schema } } }], toolChoice: { tool: { name: "clues" } } },
      inferenceConfig: { maxTokens: 800, temperature: 0 },
    }));
    const tool = out.output?.message?.content?.find((c) => c.toolUse)?.toolUse?.input;
    send(200, { model: MODEL, region: target.region, ms: Date.now() - t0, usage: out.usage, clues: tool?.clues ?? null });
  } catch (e) {
    send(502, { error: e.name, message: String(e.message).slice(0, 300) });
  }
});
server.listen(Number(process.env.PORT ?? 3000), process.env.HOST ?? "127.0.0.1");

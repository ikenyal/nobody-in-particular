# 証拠：Bedrock（スパイク (d)）

- 日時：2026-12-13（UTC 06:40〜07:05）。リージョン ap-northeast-1。アカウント ID は伏せ字
- 報告文はすべて架空：「先週の火曜の夜勤で、倉庫Aの物流の同僚から怒鳴られた。異動してきたばかりの私しかその場にいなかった。」

## 1. 管理者ロールから直接（`aws bedrock-runtime converse`、tool を強制）

```text
jp.anthropic.claude-haiku-5-5   → AccessDeniedException: anthropic.claude-haiku-5-5 is not available for this account.
jp.anthropic.claude-sonnet-5-5  → AccessDeniedException: anthropic.claude-sonnet-5-5 is not available for this account.
global.anthropic.claude-haiku-5-5 → AccessDeniedException（同上）
jp.anthropic.claude-haiku-4-5-20251001-v1:0 → stop=tool_use, in=870, out=316, 1339 ms
jp.anthropic.claude-sonnet-4-6  → stop=tool_use, in=829, out=333, 1942 ms
jp.amazon.nova-2-lite-v1:0      → stop=tool_use, in=1041, out=194, 1013 ms
```

## 2. 連携をつないで再デプロイ

```console
$ aws amplifygen3 integration connect bedrock --name spike_ai --env preview --arn arn:aws:bedrock:ap-northeast-1:<ACCOUNT_ID>:inference-profile/jp.anthropic.claude-haiku-4-5-20251001-v1:0
✓ Created Bedrock integration 'spike_ai'
  Model:      jp.anthropic.claude-haiku-4-5-20251001-v1:0
✓ Connected to preview

Note: this integration's environment variables and session policy are not
available to the app until the environment is deployed again.

Next:
  Deploy preview to apply it:
    aws amplifygen3 deploy --env preview
(exit 0)

$ aws amplifygen3 integration connect bedrock --name spike_ai_nova --prefix NOVA --env preview --arn arn:aws:bedrock:ap-northeast-1:<ACCOUNT_ID>:inference-profile/jp.amazon.nova-2-lite-v1:0
✓ Created Bedrock integration 'spike_ai_nova'
  Model:      jp.amazon.nova-2-lite-v1:0
  Env vars (renamed):
    BEDROCK_REGION → NOVA_BEDROCK_REGION
    BEDROCK_MODEL_ID → NOVA_BEDROCK_MODEL_ID
✓ Connected to preview

Note: this integration's environment variables and session policy are not
available to the app until the environment is deployed again.

Next:
  Deploy preview to apply it:
    aws amplifygen3 deploy --env preview
(exit 0)
$ aws amplifygen3 deploy
  ✓ Migrations applied in 23s (0 applied, 1 skipped)
  ✓ Built in 4.0s
  ✓ Deployed in 7.4s
  ✓ Deployment succeeded! (37s)
✓ Backend READY on branch source-upload: no new migrations, 1 already applied; /health answers 200
✓ https://preview-hrhk--nip-spike.amplify.app answers 200 after 1s
(exit 0)
```

## 3. デプロイしたサーバー（`/api/extract`）を呼ぶ

合言葉のヘッダーなし → `{"error":"unauthorized"} 401`

```text
== nova #1
{"model":"jp.amazon.nova-2-lite-v1:0","region":"ap-northeast-1","ms":1143,"usage":{"in":1099,"out":219},"clues":["shift/reporter=夜勤","datetime/reporter=先週の火曜","site/reporter=倉庫A","role/other=物流の同僚","tenure/reporter=異動してきたばかり","alone/reporter=私しかその場にいなかった"],"error":null}
== nova #2
{"model":"jp.amazon.nova-2-lite-v1:0","region":"ap-northeast-1","ms":720,"usage":{"in":1099,"out":151},"clues":["shift/reporter=夜勤","site/reporter=倉庫A","tenure/reporter=異動してきたばかり","alone/reporter=私しかその場にいなかった"],"error":null}
== claude #1
{"model":null,"region":null,"ms":null,"usage":{"in":null,"out":null},"clues":[],"error":"ResourceNotFoundException"}
== claude #2
{"model":null,"region":null,"ms":null,"usage":{"in":null,"out":null},"clues":[],"error":"ResourceNotFoundException"}
```

`claude` の `ResourceNotFoundException` の本文：`Model use case details have not been submitted for this account. Fill out the Anthropic use case details form before using the model.`

確認：`aws bedrock get-use-case-for-model-access` → `You have not filled out the request form.`、`get-foundation-model-availability`（Haiku 4.5）→ `agreementAvailability: NOT_AVAILABLE`, `authorizationStatus: AUTHORIZED`

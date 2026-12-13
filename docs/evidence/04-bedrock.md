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

## 4. use case form の提出後（2026-12-13）

- UTC 07:0x ごろ Kento がコンソールで form を提出（業種 Software as a Service、利用者は社内と社外の両方）。提出後 `get-use-case-for-model-access` が内容を返すようになった
- 提出直後はアプリ経由で 1回成功（#1）したあと、アプリからも管理者ロールからも `AccessDeniedException`（`aws-marketplace:ViewSubscriptions, aws-marketplace:Subscribe` が無い、購読は今は完了できない、5分後に再試行）
- UTC 07:12 に AWS Marketplace の契約が成立（販売者 Anthropic, PBC、製品 Claude Haiku 4.5 (Amazon Bedrock Edition)。通知メールで確認）。07:14 に `agreementAvailability` が `AVAILABLE` になった

管理者ロールからの再試行（2分おき）：

```text
07:10 AccessDeniedException agreement=NOT_AVAILABLE
07:12 AccessDeniedException agreement=NOT_AVAILABLE
07:14 OK agreement=AVAILABLE
07:16 OK agreement=AVAILABLE
07:18 OK agreement=AVAILABLE
```

アプリ経由（`/api/extract`、`model: claude`）：

```text
== claude #1（再試行で成功、UTC 07:06）
{"model":"jp.anthropic.claude-haiku-4-5-20251001-v1:0","region":"ap-northeast-1","ms":1449,"usage":{"in":1035,"out":367},"clues":["datetime/reporter=先週の火曜の夜勤","site/reporter=倉庫A","shift/reporter=夜勤","role/reporter=物流","tenure/reporter=異動してきたばかり","alone/reporter=その場にいたのは報告者のみ"]}
== claude #2
{"model":null,"region":null,"ms":null,"usage":{"in":null,"out":null},"clues":[],"error":"AccessDeniedException"}
== claude #3
{"model":null,"region":null,"ms":null,"usage":{"in":null,"out":null},"clues":[],"error":"AccessDeniedException"}
== claude #4（アプリ経由、購読成立後）
{"model":"jp.anthropic.claude-haiku-4-5-20251001-v1:0","region":"ap-northeast-1","ms":1487,"usage":{"in":1035,"out":367},"clues":["datetime/reporter=先週の火曜の夜勤","site/reporter=倉庫A","shift/reporter=夜勤","role/reporter=物流","tenure/reporter=異動してきたばかり","alone/reporter=その場にいたのは報告者のみ"],"error":null}
== claude #5（アプリ経由、購読成立後）
{"model":"jp.anthropic.claude-haiku-4-5-20251001-v1:0","region":"ap-northeast-1","ms":1437,"usage":{"in":1035,"out":367},"clues":["datetime/reporter=先週の火曜の夜勤","site/reporter=倉庫A","shift/reporter=夜勤","role/reporter=物流","tenure/reporter=異動してきたばかり","alone/reporter=その場にいたのは報告者のみ"],"error":null}
== claude #6（アプリ経由、購読成立後）
{"model":"jp.anthropic.claude-haiku-4-5-20251001-v1:0","region":"ap-northeast-1","ms":1304,"usage":{"in":1035,"out":367},"clues":["datetime/reporter=先週の火曜の夜勤","site/reporter=倉庫A","shift/reporter=夜勤","role/reporter=物流","tenure/reporter=異動してきたばかり","alone/reporter=その場にいたのは報告者のみ"],"error":null}
```

読み取り：成立後の3回は**同じ出力**（揺れなし）で、**3回とも「物流」（同僚の部署）を本人の手がかり（`role/reporter`）にした**。揺れが無くても誤りが安定することがある。

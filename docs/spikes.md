# スパイクの結果（依頼 01）

更新：2026-12-13。計画は `ikenyal-ai-agents/tasks/external/amplify-your-ideas/PLAN.md`。

判定の書き方：**できた**＝この手で動かして確かめた／**できない**＝試して失敗した／**分からない**＝確かめきれていない。

環境：検証用アカウント（プロファイル `aws-profile`、SSO の AdministratorAccess）、**ap-northeast-1（東京）**（2026-12-13 Kento が決定）、AWS CLI 2.43.3、Basic（無料）プラン。検証アプリは `spikes/amplify-hello/`（アプリ名 `nip-spike`、preview だけにデプロイ。production には出していない）。

| # | 確かめること | 判定 | 一言 |
|---|---|---|---|
| (a) | Gen 3 でアプリを作り、バックエンドつきでプレビューにデプロイ | **できた** | `create` → `local backend add` → `deploy` で 29 秒。マイグレーションも同じデプロイで当たる |
| (b) | 本人の行だけ返す／anon は特定のテーブルだけ | **できた** | 本人は `(select auth.uid())`。anon は grant したテーブルだけ読め、他は `42501` |
| (c) | 中身を読めない組織図を、関数経由で人数だけ返す | **できた** | security definer の関数を `/rest/rpc/roster_k` で呼び、人数のバケットだけ返る。表は誰も直接読めない |
| (d) | サーバーから Amplify の Bedrock 連携で呼ぶ、構造化出力、モデル、費用 | **できた** | 連携経由でサーバーから Claude Haiku 4.5 と Nova 2 Lite を呼べた（鍵なし、1〜1.5秒）。構造化出力も動く。Claude は use case form と Marketplace の購読が先に要った。抜き出しの誤りが出たため、抜き出しはロジックを主にする |
| (e) | WebCrypto（AES-GCM・RSA-OAEP・PBKDF2・PRF） | **できた**（PRF は環境しだい） | 1〜4 はすべて動いた。PRF は試した環境では無効 |

---

## (a) アプリの作成とプレビューへのデプロイ

**判定：できた**　証拠：`docs/evidence/02-amplifygen3-preview.md`

- `aws amplifygen3` は AWS CLI の中にある。2.40.4 には無く（`invalid choice`）、Homebrew で 2.43.3 に更新した
- 手順：`aws amplifygen3 create --name nip-spike --yes` → `aws amplifygen3 local backend add` → `aws amplifygen3 deploy`
  - `create` で IAM ロールと `preview`・`production` の2環境ができる
  - `local backend add` は `amplify.jsonc` に `"backend": {}` と、何もしない `deploy` ブロック（`public/` をそのまま出す）を書く。`.secrets/`・`amplify.local.json`・`migrations/` もできる。**Docker が無くてもこの段階は動く**
  - `deploy`：`App "nip-spike" has no backend; creating it from amplify.jsonc...` → マイグレーション 24 秒 → 全体 29 秒。`/health` が 200
- 2回目のデプロイ（Node.js のサーバーを足したもの）は 41 秒。適用済みのマイグレーションは飛ばす
- **Docker も Finch も無い**ため、`local run` と、デプロイ時の自動の RLS 検査（`db lint`）は動かない（デプロイの出力に `Security lint NOT run` の警告）。→ あとで `brew install libpq` の psql 18 を `--psql` で指し、コンテナなしで preview に `db lint` をかけられた（警告は、わざと誰も読めなくした `roster` の1件だけ。`docs/evidence/05-lint-rls-check-rules.md`）

### 使えるリージョン（資料では 9 つ）

us-east-1、us-east-2、us-west-2、ap-south-1、ap-southeast-2、**ap-northeast-1**、eu-west-1、eu-west-2、eu-north-1

出典：https://aws.amazon.com/about-aws/whats-new/2026/11/reintroducing-aws-amplify-for-web-apps/ 、https://docs.aws.amazon.com/amplify/latest/userguide/ssr-supported-features.html

- 「無料プランはアカウントを1つのリージョンに固定する」は、料金の資料では確かめられなかった（資料にあるのは「月の枠はすべてのリージョンの合計」「クォータはリージョンごと」）。東京に決めたので、実害はない

## (b) 行レベルセキュリティ

**判定：できた**　証拠：`docs/evidence/03-rls-tests.md`、マイグレーション `spikes/amplify-hello/migrations/20261213063500_spike_rls_and_roster.sql`

| 試したこと | 期待 | 結果 |
|---|---|---|
| 未ログインで `public_notices` を読む | 見える | 200、1行 |
| 未ログインで `cases`・`case_members`・`roster` を読む | 見えない | 401 `42501`（grant が無い） |
| A が案件を作り、自分をメンバーに足す | できる | 201 |
| B が A の案件を読む・メンバー表を読む | 見えない | 200 `[]` |
| B が A の案件に自分を足す | 拒否 | 409 `WRITE_CONFLICT` |
| B が補助関数 `private.my_case_ids` を rpc で呼ぶ | 出ない | 404 `PGRST202` |
| A が B を足した後、B が案件とメンバー表を読む | 見える。再帰しない | 200、メンバー2行 |

- 今ログインしている人：**`(select auth.uid())`**（`text` を返す）。ロールは `authenticated` と `anon`
- 「anon には特定のテーブルしか見せない」は、**anon に grant するテーブルを絞る**だけで書ける（新しいテーブルは anon にも authenticated にも既定で grant が無い。RLS は既定で有効）
- 案件のメンバー同士が見える形は、`/rest/rpc` に出ない `private` スキーマの security definer 関数で `case_members` を読むと、無限再帰（`42P17`）にならない
- SQL（`db query`）は `amplify_admin` で RLS を素通りするので、権限テストは Data API で行う必要がある

## (c) 組織図から人数だけ返す

**判定：できた**　証拠：同上

- `public.roster` には grant も policy も付けない → 未ログインは 401、ログイン済みでも 403（いずれも `42501`）
- `public.roster_k(p_dept, p_site, p_shift, p_tenure)`：`language sql stable security definer set search_path = ''`。人数を `lt5`／`5-19`／`20+` のバケットにまとめ、5人未満は人数を 0 で返す
- `revoke execute ... from public` → `grant execute ... to anon, authenticated`。Data API から `POST /rest/rpc/roster_k` で呼べた
- 架空の 40 人で：物流だけ → `5-19`（10人）、物流×倉庫A → `lt5`、条件なし → `20+`（40人）
- スキルの規則は「アクセスの問題を security definer で直すな」。今回は資料が認める「非公開の行から数だけ返す」型。ただしこの関数は **anon に開いているので、回数の制限が別に要る**（Basic の firewall にはレート制限が無い）

## (d) Bedrock

**判定：できた**　証拠：`docs/evidence/04-bedrock.md`

### 使えるモデル（東京、2026-12-13）

`aws bedrock list-inference-profiles --type-equals SYSTEM_DEFINED` には、`jp.`（日本の中だけで処理）に Claude Haiku 5.5・Sonnet 5.5・Opus 5.5・Haiku 4.5・Sonnet 4.6、Nova 2 Lite などが並ぶ。ただし実際に呼ぶと：

| モデル（推論プロファイル） | 結果 |
|---|---|
| `jp.anthropic.claude-haiku-5-5`・`jp.anthropic.claude-sonnet-5-5`・`global.anthropic.claude-haiku-5-5` | **できない**：`AccessDeniedException ... is not available for this account` |
| `jp.anthropic.claude-haiku-4-5-20251001-v1:0` | できた（管理者ロールから） |
| `jp.anthropic.claude-sonnet-4-6` | できた（管理者ロールから） |
| `jp.amazon.nova-2-lite-v1:0` | できた（管理者ロールから） |

### 構造化出力

Converse API の tool を1つだけ定義し、`toolChoice` でその tool を強制すると、JSON スキーマの形で返る（`stopReason: tool_use`）。架空の報告文「先週の火曜の夜勤で、倉庫Aの物流の同僚から怒鳴られた。異動してきたばかりの私しかその場にいなかった。」での結果：

| モデル | 入力／出力トークン | 時間 | 1回の費用の目安（東京、`jp.` の単価） | 気づき |
|---|---|---|---|---|
| Haiku 4.5 | 870／316 | 1.3 秒 | 約 0.0027 ドル | 手がかり6つ。**「物流」は同僚の部署なのに、本人の部署として拾った** |
| Sonnet 4.6 | 829／333 | 1.9 秒 | 約 0.0082 ドル | 同じ誤り |
| Nova 2 Lite | 1,041／194 | 1.0 秒 | 約 0.0007 ドル以下 | 「倉庫Aの物流」を拠点として1つにまとめた |

単価は AWS Pricing API（`AmazonBedrockFoundationModels`、ap-northeast-1、`Regional`）：Haiku 4.5 は入力 1.10／出力 5.50 ドル（100万トークンあたり）、Sonnet 4.6 は 3.30／16.50 ドル。Nova 2 Lite は単価の行の区別がつかず、高いほうで計算した。

→ 30件の報告文を3つの方式で測っても、Haiku 4.5 なら 1 ドル未満。

### Amplify の Bedrock 連携を通したサーバーからの呼び出し

- `aws amplifygen3 integration connect bedrock --name spike_ai --env preview --arn <jp.anthropic.claude-haiku-4-5 の推論プロファイルの ARN>` → 再デプロイで `BEDROCK_REGION`・`BEDROCK_MODEL_ID` がサーバーに入る
- サーバー：`spikes/amplify-hello/server.mjs`（Node.js アダプター、`/api` だけサーバー、他は `public/`）。`@aws-sdk/client-bedrock-runtime` の Converse を、環境の IAM ロールで呼ぶ（鍵なし）
- 公開 URL から叩かれて課金されないよう、秘密の変数 `SPIKE_TOKEN`（`var set --secret`）と同じヘッダーが無い呼び出しは 401 にした → 401 を確認
- 結果（2026-12-13）：
  - **Nova 2 Lite（`--prefix NOVA` の2つ目の連携）：できた**。2回とも 200、0.7〜1.1 秒、入力 1,099 トークン
  - **Claude Haiku 4.5：最初はできなかった → form の提出と購読のあとでできた**。最初は `Model use case details have not been submitted`。Kento が Anthropic の use case form をコンソールから提出（UTC 07:0x）→ 直後に1回成功したあと `AccessDeniedException`（Marketplace の購読が途中）→ UTC 07:12 に Marketplace の契約が成立 → 以後はアプリ経由で毎回成功（1.3〜1.5 秒、入力 1,035／出力 367 トークン、約 0.0032 ドル）
  - 注意：Marketplace で売られるモデルは最初の呼び出しで購読が作られ、それには `aws-marketplace:Subscribe` が要る。アプリの環境ロール（scoped）には無いので、**新しいモデルは最初に人か管理者ロールで呼ぶ**（スキルの資料どおり）
- サーバーでは `about`（報告した本人か、他人か）の欄をスキーマに足した。Nova は「物流の同僚」を `other` に分け、管理者ロールでの試し（`about` なし）の誤りが消えた
- **Nova は同じ入力・temperature 0 でも、2回目は日時と勤務帯の一部を落とした**（6件 → 4件）
- **Haiku 4.5 は `about` の欄があっても、3回とも同じ出力で、3回とも「物流」（同僚の部署）を本人の手がかりにした**。揺れが無くても誤りが安定することがある
- → 抜き出しは辞書と規則を主にし、LLM は見落としを足すだけにする（`docs/HANDOFF.md` の「計画に影響すること」5、PLAN.md 5章）
- 架空の12件で比べると、ルール＋LLM（組織図の値を選ばせる欄つき）は見落とし 0/25、LLM だけは 1/25 以上（`docs/evidence/06-extract-compare.md`）

## (e) WebCrypto

**判定：1〜4 はできた。PRF は試した環境ではできない**

試験ページ：`spikes/webcrypto/index.html`（`python3 -m http.server 8787 --bind 127.0.0.1 --directory spikes/webcrypto`。localhost なので secure context）

環境 A：Claude デスクトップアプリの内蔵ブラウザ（Chromium 156、macOS）

| 項目 | 結果 | 数字 |
|---|---|---|
| 1. AES-GCM 256 で暗号化・復号、改ざん検知 | できた | 暗号文＝本文＋16バイトのタグ。1バイト変えると `OperationError` |
| 2. RSA-OAEP 3072（SHA-256）で案件の鍵を包む・開く | できた | 鍵の組の生成 151 ms、包んだ鍵 384 バイト。公開鍵の指紋（SPKI の SHA-256）も出せた |
| 3. PBKDF2-SHA256 60万回で合言葉から鍵、秘密鍵を AES-GCM で包む | できた | 導出 44 ms、包んだ秘密鍵 1,809 バイト |
| 4. HKDF-SHA256 で PRF の出力（に見立てた32バイト）から包む鍵 | できた | |
| 5a. パスキー作成時に PRF を要求 | **できない** | 作成自体は通ったが `prf.enabled=false` |
| 5b. 認証で PRF の値を取り出す | 未実施 | 5a が無効のため |

まだ試していない環境（生体認証が要るので人の操作が要る）：macOS の Chrome、macOS の Safari、iPhone の Safari、Windows Hello。

---

## 作ったもの・残っているもの（AWS）

- Amplify のアプリ `nip-spike`（東京）：preview にバックエンド・Bedrock の連携 `spike_ai`（Haiku 4.5）と `spike_ai_nova`（Nova 2 Lite）・秘密の変数 `SPIKE_TOKEN`。URL は `https://preview-hrhk--nip-spike.amplify.app`（`/api/extract` は合言葉なしだと 401）。production は空
- preview のバックエンドのテスト用利用者2人（`nip-spike-a@example.com`、`nip-spike-b@example.com`）と、架空の案件1件
- 予算 `nobody-in-particular-guard`：月 10 ドル。実額 80%・100%、予測 100% でメール通知
- 消していない（消すのは人の OK を待つ決まりのため）

# 画面（app/）の作り

2026-12-14 決定：**Vite＋React（TypeScript）の静的な SPA**。Kento と相談し「保守とセキュリティで一番なら」で決めた。

## なぜ静的な SPA か

- 暗号化と復号はすべてブラウザで行う。サーバー側で画面を作る仕組み（SSR）を持たなければ、平文に触れうる場所がブラウザだけになり、「サーバーは読めない」と言い切りやすい
- React は表示する文字を既定でエスケープする。`dangerouslySetInnerHTML` は使わない（下の Trusted Types で、使えば壊れるようにしてある）
- 依存は少なく保つ：`react`・`react-dom`・`react-router`（宣言的な書き方）・`@aws-amplifygen3/backend-client-js`・`@nip/case-crypto`（自前・依存なし）。`npm audit` は 0 件（2026-12-14）

## 置き場所

| 場所 | 中身 |
|---|---|
| `app/src/lib/backend.ts` | Data API の client。ログインは `sessionStorage`（タブを閉じると消える。共有の端末に残さない） |
| `app/src/lib/cases.ts` | 出す・読む処理（届く先の指紋の計算、`submit_case`、`reporter_case`、担当者の鍵の作成・解錠、案件の復号） |
| `app/src/pages/` | トップ、報告する、自分の報告を見る、窓口の担当者 |
| `app/packages/case-crypto/` | 暗号化（`docs/crypto.md`）。画面と `scripts/rls-check.mjs` が同じものを使う |

- デプロイは `app/` だけを上げる。`app/` の外へのディレクトリのリンクは黙って落ちるため、暗号化の package は `app/packages/` に置き、npm の workspaces でつなぐ
- 担当者の開けた秘密鍵は React の状態（メモリ）にだけ置き、保存しない。「鍵を閉じる」・ログアウト・再読み込みで消える

## CSP とヘッダー

Amplify の設定ファイルにはレスポンスヘッダーを書く場所が無い。そこで、`vite.config.ts` のプラグインがビルドのときに `<meta http-equiv="Content-Security-Policy">` を `<head>` の先頭に入れる。

```
default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self';
connect-src 'self' <バックエンドの URL>; manifest-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none';
require-trusted-types-for 'script'; trusted-types
```

- `connect-src` には、ビルド時に Amplify が渡す `AMPLIFY_BACKEND_URL` の origin だけを足す。仕込まれたスクリプトが、他所へ平文を送れない
- `require-trusted-types-for 'script'` と空の `trusted-types` で、`innerHTML` などへの文字列の代入を止める（Chromium 系）
- 開発サーバーには入れない（React の再読み込みがインラインのスクリプトを使う）
- CDN が `Strict-Transport-Security` と `X-Content-Type-Options: nosniff` を足す（curl で確認）
- `<meta name="referrer" content="no-referrer">`、`<meta name="robots" content="noindex">`

**`<meta>` では効かないもの（守れないものに書く）**：`frame-ancestors`（他のサイトの iframe に入れられるのを止める）、`X-Frame-Options`、`report-to`。この画面を他のサイトが透明な iframe で重ねる「クリックジャッキング」は、今の作りでは止められない。止めるには、ヘッダーを付けられる仕組み（Next.js などのフレームワーク、または CloudFront を前に置く）が要る。

## 開発サーバー

ローカルの DB は動かない（Docker が無い）ので、preview のバックエンドにつなぐ。

```bash
cd app
eval "$(aws amplifygen3 backend info -e preview --output json | node -e 'const j=JSON.parse(require("fs").readFileSync(0));console.log(`export AMPLIFY_BACKEND_URL=${j.BackendUrl} AMPLIFY_BACKEND_PUBLISHABLE_KEY=${j.PublishableKey}`)')"
npm run dev
```

publishable key は公開してよい値（anon の権限しかない）。

## 言語（英語が主、日本語に切り替え）

2026-12-14 Kento：提出の審査が英語なので、**既定は英語**、ヘッダーのボタンで日本語に切り替える。

- 文言は `app/src/i18n/messages.ts`。英語（`en`）が正本で、日本語（`ja`）は `Record<キー, string>` の型なので、キーの抜けは型の確認で止まる
- 選んだ言語だけを `localStorage` に覚える（`nip.lang`）。`?lang=ja`・`?lang=en` で開いても切り替わり、覚える（審査員に言語つきのリンクを渡せる）。`<html lang>` も切り替える
- ライブラリは使わない（文言の差し込みは `{name}` だけで足りる。依存を増やさない）
- 画面に出す失敗は `UserError(キー)` で投げ、表示のときに今の言語で引く。サーバーの返すエラーはそのまま出す
- 太字を文言の中に HTML で書かない（Trusted Types で `innerHTML` を止めているため）。強調はキーを分ける
- 架空の担当者の名前は英語（`Intake A (fictional)`）。`rls-check.mjs` が毎回入れ直す

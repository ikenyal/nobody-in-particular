# 08 画面の土台（Vite＋React）を preview に出す

2026-12-14。本番用アプリ `nobody-in-particular` の **preview だけ**。production には出していない。

## やったこと

- `packages/case-crypto` を `app/packages/case-crypto` に移した（デプロイは `app/` だけを上げるため）。参照を直し、テストは20件すべて通る（受付番号・合言葉の作り方を1件足した）
- 受付番号・合言葉の作り方を case-crypto に寄せた（`newReceiptNo`・`newPassphrase`・`normalizeReceiptNo`・`receiptHash`）。画面と `rls-check.mjs` が同じものを使う
- Vite 8・React 19・React Router 8・TypeScript 7。`tsc -b`・`oxlint`・`vite build` とも警告なし
- `amplify.jsonc`：`npm ci` → `npm run build` → `dist`。`spa_fallback` で `/report` などを直接開ける

## 確認

| 確認 | 結果 |
|---|---|
| `npm test`（case-crypto） | 20 / 20 |
| `rls-check.mjs preview`（受付番号の作り方を変えた後） | 40 PASS / 0 FAIL |
| デプロイ | 32 秒で成功（マイグレーションは 0 件適用・2件済み） |
| `/report` を直接開く | 開ける。届く先2人と、ブラウザで計算した指紋が出る |
| 画面から架空の報告を出す（内蔵ブラウザ） | 受付番号と合言葉が出た |
| 画面から出した案件を Node で開く | 報告者（受付番号＋合言葉）と窓口 A（秘密鍵）の両方で本文を復号できた。ブラウザの暗号化と Node の復号が合う |
| CSP が効いているか（ページの中で試す） | `innerHTML` への代入は TypeError で止まる。`https://example.com/` への fetch も止まる |
| コンソールのエラー | 4画面とも無し |
| レスポンスヘッダー | `strict-transport-security`・`x-content-type-options: nosniff` は CDN が付ける。CSP は `<meta>` |

## 確かめていないこと

- **担当者の画面のログインから先**（鍵を開ける → 案件の一覧）と、**自分の報告を見る**画面に打ち込んで開くところは、ブラウザでは確かめていない。テスト用のパスワードや合言葉を、デプロイ先のページに打ち込まないため。同じ関数は Node で確かめてある。人の作業に入れた（HANDOFF）
- Safari・iPhone

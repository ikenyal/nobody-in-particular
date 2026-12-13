# 10 報告者の証明と回数の制限

2026-12-14。preview だけ。

## 作ったもの

- `app/migrations/20261214140000_reporter_proof_rate_limits.sql`
  - `cases.reporter_verifier`（証明の SHA-256。担当者には列を見せない）
  - `private.rate_hits` と `private.take()`：回数を数えて、上限を超えたら `NIP02` で止める
  - `private.reporter_check()`：受付番号のハッシュと証明を確かめる。間違いを記録し、15分で10回を超えたら `NIP01`
  - `reporter_case`・`reporter_messages`・`reporter_post_message`・`submit_case` を、証明つきの引数に入れ替えた
- `app/packages/case-crypto`：`reporterProof()` とテスト（21件 PASS）
- 画面：報告者の呼び出しに証明を付けた。`NIP01`・`NIP02` は「待ってから試して」と画面の言語で出す。報告者の画面の説明文を「送るのはハッシュと証明だけ」に直した

考え方と上限の表は `docs/crypto.md` の最後の節。

## 確認

| 確認 | 結果 |
|---|---|
| `rls-check.mjs preview` | **69 PASS / 0 FAIL**（11件を追加） |
| `db lint` | 意図した `staff` の no_api_grant だけ |
| デプロイ | 成功（マイグレーション1件を適用） |

追加した確認：証明の無い報告は入らない／受付番号のハッシュだけでは呼べない／合言葉が違う証明では、案件もやり取りも返らず、書き込みもできない／正しい証明では読めて書ける／10回間違えた受付番号は正しい証明でも止まる（別の案件で確かめた）が、ほかの受付番号は止まらない／`private.take` は上限を超えた呼び出しを止める／DB には証明でなくその SHA-256 だけがある／担当者には `reporter_verifier` の列が見えない

## 確かめていないこと

- ブラウザでの報告者の画面（人の作業：この変更より前の案件 5B592029 を開くと、そのときの証明が登録される）
- 全体の上限（1分30件）を実際に超えたときの画面。権限テストでは `private.take` を直接呼んで確かめた

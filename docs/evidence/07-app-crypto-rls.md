# 証拠：本番用アプリの土台（暗号化つきの権限テスト）

2026-12-14。アプリ `nobody-in-particular`（`nip-spike` とは別）を作り、preview だけに出した。production には出していない。

## 作ったもの

- `aws amplifygen3 create --name nobody-in-particular --yes` → `local backend add`（画面は仮の `app/public/index.html`）
- マイグレーション2件
  - `20261213202809_case_crypto_foundation.sql`：`staff`・`member_keys`・`recovery_key`・`cases`・`case_members`・`case_grants`、関数 `intake_keys`・`submit_case`・`reporter_case`、`private.is_intake`・`private.my_case_ids`
  - `20261213203225_fix_public_key_checks.sql`：公開鍵の検査 `{400,800}` が Postgres の正規表現の上限（繰り返し 255 回）を超えて 2201B になっていたのを、`length()` と正規表現に分けて直した（当てたマイグレーションは書き換えず、新しいファイルで直す）
- `aws amplifygen3 deploy`（preview）：1回目 26 秒、2回目 29 秒。`db lint`：警告1件（`staff` に誰も触れない＝意図どおり）

## 権限テスト（`app/scripts/rls-check.mjs`）

`app/packages/case-crypto` で本当に暗号化した報告を、未ログインの報告者が `submit_case` で出し、担当者 A（振り分け先）・B（振り分け先でない窓口）・C（担当者でない利用者）・管理者（`db query`）の立場で確かめる。

1回目は 38 PASS / 3 FAIL。3件ともテストの想定違いで、穴ではなかった。

- `select=*` で `cases` を読むと、見せていない `receipt_hash` の列も頼むことになり、行が0件でも 403（42501）になる → 列を指定する形に直し、「`select=*` でも受付番号のハッシュは出ない」を確認項目にした
- RLS の with check で拒まれた INSERT は 409（WRITE_CONFLICT）で返る（スパイクと同じ）

直したあと：

```console
$ node scripts/rls-check.mjs
== 報告者（未ログイン）が出す
PASS  anon: 窓口の公開鍵の一覧を読める
PASS  anon: 一覧の公開鍵の指紋が、A が登録した鍵と一致
PASS  anon: 復旧用の公開鍵を読める
PASS  anon: 担当者でない人を振り分け先にできない
PASS  anon: 配布の案件 ID が合わない報告は入らない
PASS  anon: 報告を出せる
PASS  anon: 同じ案件 ID では二重に出せない
== 未ログインが直接触れないもの
PASS  anon: cases を読めない
PASS  anon: case_members を読めない
PASS  anon: case_grants を読めない
PASS  anon: member_keys を読めない
PASS  anon: staff を読めない
PASS  anon: cases に直接書けない
PASS  anon: private.my_case_ids は出ない
PASS  anon: private.is_intake は出ない
== 振り分け先の A
PASS  A: 案件を読める（暗号文）
PASS  A: 自分あての配布だけが見える
PASS  A: 本文を復号できる
PASS  A: 報告者の名前を復号できる（full）
PASS  A: select=* でも受付番号のハッシュは出ない（列の権限で 403）
PASS  A: 受付番号のハッシュの列は読めない
PASS  A: 自分の公開鍵を黙って差し替えられない（UPDATE 権限なし）
== 振り分け先でない B・担当者でない C
PASS  B: この案件の cases は 0 行
PASS  B: この案件の case_members は 0 行
PASS  B: この案件の case_grants は 0 行
PASS  B: A の鍵の記録（包んだ秘密鍵）は読めない
PASS  C: この案件の cases は 0 行
PASS  C: この案件の case_members は 0 行
PASS  C: この案件の case_grants は 0 行
PASS  C: A の鍵の記録（包んだ秘密鍵）は読めない
PASS  B: 自分をこの案件のメンバーに足せない
PASS  B: 自分あての配布を置けない
PASS  C: 担当者でないので鍵を登録できない
PASS  B: A あての配布を手に入れても、B の秘密鍵では開かない
== 報告者が受付番号と合言葉で読む
PASS  anon: 受付番号のハッシュで自分の案件だけが返る
PASS  anon: 合言葉で本文を復号できる
PASS  anon: 合言葉が違うと開かない
PASS  anon: 違う受付番号では何も返らない
== 管理者（amplify_admin、RLS を素通り）から見えるもの
PASS  admin: DB の行に本文・名前・受付番号・合言葉の平文が無い
PASS  復旧用の秘密鍵（紙の想定）があれば本文を戻せる

PASS 40 / FAIL 0
```

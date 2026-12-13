# 05：db lint・権限テストのスクリプト・ルールでの抜き出し（2026-12-13、依頼 01 の追加）

Docker・Finch が無いままでできることを広げるための確認。AWS のリソースは増やしていない（テスト用の案件が1件増えただけ）。

## 1. `db lint`（Homebrew の libpq に入っている psql 18 を指定）

```text
$ aws amplifygen3 db lint --env preview --schema public,private --psql /opt/homebrew/opt/libpq/bin/psql
Warning: plpgsql_check extension not installed; skipping plpgsql function checks (catalog and security checks still run)
schema  object  line  level    lint          message
------  ------  ----  -------  ------------  ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
public  roster        warning  no_api_grant  neither anon nor authenticated has a privilege on it, so every Data API request on it fails with permission denied (42501); GRANT SELECT, INSERT, UPDATE, DELETE ON public.roster TO authenticated (with row level security policies), or ignore this if the Data API is not meant to reach it
(1 row)
(exit 0)
```

読み取り：

- psql があれば、コンテナなしで preview の DB を検査できた（`brew install libpq` で入る psql 18.7）
- 出た警告は `roster` の `no_api_grant` の1件だけ。これは「Data API から誰も読めない」という意味で、**わざとそうしている**（人数は `roster_k` だけで返す）。本番の土台では、この警告を「意図どおり」として扱う一覧を持つ
- `plpgsql_check` が無いので、関数の中身の検査は飛ばされた。`roster_k` のような関数は、テストで確かめる

## 2. 権限テストのスクリプト（`spikes/amplify-hello/scripts/rls-check.sh`）

`03-rls-tests.md` の手作業を、何度でも回せるスクリプトにした。

- テスト用の利用者2人のパスワードは `.secrets/rls-check/`（git に入れない）
- 期待と違えば終了コード 1。出力に鍵・JWT・パスワードは出さない
- 2回目からは既存の案件を使い、行を増やさない

1回目は 15 件合格・1 件不合格だった。不合格は「B が A の案件を書き換えられない」で、期待を「200 で 0 件」と書いていたのに 403 が返った。`cases` には UPDATE の権限そのものを渡していないので、RLS より手前で止まる。拒否としてはより強いので、期待のほうを直した。直したあと（2回目、案件は作り直さない）：

```text
== 未ログイン（anon）
PASS  anon: public_notices は読める                    200
PASS  anon: cases は読めない                          401
PASS  anon: case_members は読めない                   401
PASS  anon: roster は読めない                         401
PASS  anon: cases に書けない                          401
== A の案件（B はメンバーでない）
PASS  A: 自分の案件は読める                       200
PASS  B: A の案件は読めない                        200
PASS  B: A の案件のメンバー表は読めない      200
PASS  B: A の案件に自分を足せない               409
PASS  B: A の案件を書き換えられない（UPDATE 権限なし） 403
PASS  B: 補助関数 private.my_case_ids は出ない     404
== 組織図（人数だけ）
PASS  anon: roster_k は人数のバケットだけ返す  200
PASS  anon: 5人未満は人数を出さない             200
PASS  A: roster は直接読めない                      403

PASS 14 / FAIL 0
```

## 3. ルールでの抜き出し（`spikes/extract-rules/`）

「抜き出しはロジックが主、LLM は足すだけ」（HANDOFF の「計画に影響すること」5）が形になるかを、小さく試した。

- `extract.mjs`：組織図の値の辞書＋言い換え、在籍の長さ・日時・「私しかいなかった」の正規表現。値の後ろに「の同僚」「の上司」などが続けば `maybeOther` の印を付けるが、**数えるのはやめない**
- `mergeLLM`：LLM の手がかりは、本文にそのまま有り、組織図の値に対応するときだけ足す。LLM の「他人」は印になるだけ
- `toRosterQueries`：同じ種類に値が2つあれば（本人の部署か同僚の部署か分からない）、組み合わせを全部返し、呼ぶ側はいちばん小さい k を使う

```text
$ node --test spikes/extract-rules/test.mjs
ok 1 - S1：スパイクで LLM に渡した文。6種類を拾い、同僚の部署には印だけ付ける
ok 2 - 同じ文なら毎回同じ結果
ok 3 - 辞書の言い換え：夜のシフト・A倉庫・入って2週間
ok 4 - 本人の部署は印なし
ok 5 - LLM は足すだけ：Haiku 4.5 の実際の出力（物流を本人扱い）を混ぜても、ルールの結果は減らない
ok 6 - LLM の「他人」は印になるだけで、数えるのはやめない
ok 7 - LLM の追加は本文にそのまま有り、組織図に対応するときだけ採る
ok 8 - 部署が2つ出たら、組み合わせを全部数えて小さいほうを使う（片方を捨てない）
# tests 8
# pass 8
# fail 0
```

読み取り：

- スパイクで LLM に渡した文で、ルールは Haiku 4.5 と同じ6つを拾い、そのうえで「物流」「倉庫A」に「他人かもしれない」の印を付けた。Haiku 4.5 は3回とも物流を本人扱いにした
- 1回目の実行で、日時の正規表現が「先週の火曜の夜勤」を「先週の火曜の夜」で切った（選択肢の順番で短いほうが先に当たった）。テストで見つけて直した。規則は誤っても**同じ誤りが毎回出る**ので、テストで固定できる
- 「倉庫Aの物流の同僚」の倉庫Aは、本人の拠点か同僚の拠点か、文だけでは決まらない。だから自動で外さず、本人に聞く

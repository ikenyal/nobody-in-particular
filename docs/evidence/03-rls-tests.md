# 証拠：権限テスト（スパイク (b)(c)）

- 日時：2026-12-13（UTC 06:33）。preview のバックエンドに、Data API で未ログイン・利用者 A・利用者 B の3通りで当てた
- テスト用の利用者2人は `aws amplifygen3 backend user create --email-verified` で作成（パスワードはランダムに作り、表示していない）。メールは `example.com` の架空
- マイグレーション：`spikes/amplify-hello/migrations/20261213063500_spike_rls_and_roster.sql`
- 書式：`説明  HTTP ステータス  本文の先頭`

```text
backend: <preview の BackendUrl>  key: <publishable key、伏せる>
users: A, B を作成してログイン（JWT 取得）

== (b-1) 未ログイン（anon）
anon: public_notices を読む（見えてよい）        200  [{"body":"（架空）報告窓口のお知らせ"}]
anon: cases を読む（見えてはいけない）        401  {"code":"42501","details":null,"hint":"The current role has no SELECT privilege on public.\"cases\". If this role should not reach it (private data), there is n
anon: case_members を読む（見えてはいけない） 401  {"code":"42501","details":null,"hint":"The current role has no SELECT privilege on public.\"case_members\". If this role should not reach it (private data), the
anon: roster を直接読む（見えてはいけない） 401  {"code":"42501","details":null,"hint":"The current role has no SELECT privilege on public.\"roster\". If this role should not reach it (private data), there is 

== (b-2) A が案件を作り、A だけがメンバー
A: 案件を作る                                         201  [{"id":1,"created_by":"5POh7rkFqbYukIMxbS1b22H5BeW3Vuz9","kind":"harassment","title":"（架空）spike case","created_at":"2026-12-13T06:33:40.048225+00:00"}]
A: 自分をメンバーに足す                          201  [{"case_id":1,"user_id":"5POh7rkFqbYukIMxbS1b22H5BeW3Vuz9","scope":"full"}]
A: 案件を読む（見えてよい）                    200  [{"id":1,"title":"（架空）spike case"}]
B: A の案件を読む（[] のはず）                  200  []
B: A の案件のメンバー表を読む（[] のはず） 200  []
B: 自分を A の案件に足す（拒否のはず）     409  {"code":"WRITE_CONFLICT","details":null,"hint":null,"message":"the write was refused: it conflicts with an existing row or a constraint, or a row-level security
B: rpc private.my_case_ids（出ないはず）            404  {"code":"PGRST202","details":"Searched for the function public.my_case_ids without parameters or with a single unnamed json/jsonb parameter, but no matches were
A: B をメンバーに足す                              201  [{"case_id":1,"user_id":"IropxTpRoUm2OdD4xkFvZiMNXIS5Llk6","scope":"summary"}]
B: 足された後に A の案件を読む（見えてよい） 200  [{"id":1,"title":"（架空）spike case"}]
B: 足された後にメンバー表を読む（再帰しない） 200  [{"case_id":1,"scope":"full"},   {"case_id":1,"scope":"summary"}]

== (c) 組織図から人数だけ
anon: roster_k(部署=物流)                              200  [{"k_bucket":"5-19","k_min":10}]
anon: roster_k(物流, 倉庫A)                            200  [{"k_bucket":"lt5","k_min":0}]
anon: roster_k(物流, 倉庫A, 夜勤)                    200  [{"k_bucket":"lt5","k_min":0}]
A: roster_k(条件なし)                                  200  [{"k_bucket":"20+","k_min":40}]
A: roster を直接読む（見えてはいけない）    403  {"code":"42501","details":null,"hint":"The current role has no SELECT privilege on public.\"roster\". If this role should not reach it (private data), there is 
CASE_ID=1
```

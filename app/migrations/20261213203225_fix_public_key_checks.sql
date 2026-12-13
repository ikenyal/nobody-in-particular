-- 20261213202809 の公開鍵の形の検査が、Postgres の正規表現の繰り返し回数の上限（255）を超えていて、
-- どの行を入れても 2201B で失敗していた。長さは length() で、文字の種類は正規表現で分けて確かめる。
alter table public.member_keys drop constraint member_keys_public_key_check;
alter table public.member_keys add constraint member_keys_public_key_check
  check (length(public_key) between 400 and 800 and public_key ~ '^[A-Za-z0-9_-]+$');
alter table public.recovery_key drop constraint recovery_key_public_key_check;
alter table public.recovery_key add constraint recovery_key_public_key_check
  check (length(public_key) between 400 and 800 and public_key ~ '^[A-Za-z0-9_-]+$');

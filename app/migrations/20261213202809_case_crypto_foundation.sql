-- 依頼 02 の土台：案件ごとの暗号化（packages/case-crypto）の鍵と暗号文を置くテーブル。
-- サーバーに置くのは、暗号文・包んだ鍵（配布）・公開鍵・受付番号のハッシュだけ。平文と平文の鍵は置かない。
-- 権限の決まり：
--   anon（報告者）      ：窓口の公開鍵と復旧用の公開鍵を読む、submit_case で出す、reporter_case で自分の案件を読む
--   authenticated（担当者）：自分の鍵の登録、メンバーになっている案件・メンバー表・自分あての配布だけを読む
--   どちらも、テーブルへの直接の INSERT・UPDATE・DELETE はできない（担当者の鍵の登録を除く）

create schema private;
grant usage on schema private to anon, authenticated;

-- ---------- 担当者 ----------
-- 誰が担当者かは管理者が入れる（db query / admin SDK）。Data API からは直接見えない
create table public.staff (
  user_id      text primary key references auth."user"(id) on delete cascade,
  display_name text not null check (length(display_name) between 1 and 80),
  role         text not null check (role in ('intake', 'exec')),
  created_at   timestamptz not null default now()
);
alter table public.staff enable row level security;

create function private.is_intake() returns boolean
  language sql stable security definer set search_path = ''
  as $$ select exists (select 1 from public.staff where user_id = (select auth.uid()) and role = 'intake') $$;
revoke execute on function private.is_intake() from public;
grant execute on function private.is_intake() to authenticated;

-- ---------- 担当者の鍵 ----------
-- 公開鍵（SPKI の base64url）と、合言葉かパスキーの PRF で包んだ秘密鍵。
-- 指紋は置かない：開く側が公開鍵から自分で計算する（サーバーの言う指紋を信じない）
create table public.member_keys (
  user_id            text primary key default auth.uid() references auth."user"(id) on delete cascade,
  public_key         text not null check (public_key ~ '^[A-Za-z0-9_-]{400,800}$'),
  private_key_record jsonb not null check (
    jsonb_typeof(private_key_record) = 'object'
    and private_key_record ->> 'v' = 'v1'
    and private_key_record ->> 'kdf' in ('pbkdf2-sha256', 'prf-hkdf-sha256')),
  created_at         timestamptz not null default now()
);
alter table public.member_keys enable row level security;
create policy "member_keys_select_own" on public.member_keys for select to authenticated
  using (user_id = (select auth.uid()));
-- 登録は窓口の担当者が自分の分を1回だけ（作り直しは後で別の仕組みにする。黙って差し替えられないように UPDATE は許さない）
create policy "member_keys_insert_own" on public.member_keys for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.is_intake()));
grant select on public.member_keys to authenticated;
grant insert (public_key, private_key_record) on public.member_keys to authenticated;

-- ---------- 復旧用の公開鍵（会社に1つ） ----------
create table public.recovery_key (
  id         smallint primary key default 1 check (id = 1),
  public_key text not null check (public_key ~ '^[A-Za-z0-9_-]{400,800}$'),
  created_at timestamptz not null default now()
);
alter table public.recovery_key enable row level security;
create policy "recovery_key_read_all" on public.recovery_key for select to anon, authenticated using (true);
grant select on public.recovery_key to anon, authenticated;

-- 報告者が振り分け先を選ぶための、窓口の担当者の公開鍵の一覧（鍵を登録した人だけ）
create function public.intake_keys()
  returns table (user_id text, display_name text, public_key text)
  language sql stable security definer set search_path = ''
  as $$
    select s.user_id, s.display_name, k.public_key
    from public.staff s join public.member_keys k on k.user_id = s.user_id
    where s.role = 'intake'
    order by s.display_name, s.user_id
  $$;
revoke execute on function public.intake_keys() from public;
grant execute on function public.intake_keys() to anon, authenticated;

-- ---------- 案件 ----------
-- 暗号文の形は case-crypto の「v1.<世代>.<iv>.<暗号文>」。案件の欄の行ID（AAD）は案件の id
create table public.cases (
  id               uuid primary key,
  kind             text not null check (kind in ('harassment', 'safety', 'fraud', 'other')),
  status           text not null default 'new' check (status in ('new', 'triage', 'investigating', 'closed')),
  key_gen          int  not null default 1 check (key_gen >= 1),
  receipt_hash     text not null unique check (receipt_hash ~ '^[0-9a-f]{64}$'),
  report_body_ct   text not null check (report_body_ct   ~ '^v1\.[0-9]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$'),
  summary_ct       text          check (summary_ct       ~ '^v1\.[0-9]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$'),
  reporter_name_ct text          check (reporter_name_ct ~ '^v1\.[0-9]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$'),
  created_at       timestamptz not null default now()
);
alter table public.cases enable row level security;

create table public.case_members (
  case_id  uuid not null references public.cases (id) on delete cascade,
  user_id  text not null references public.staff (user_id) on delete cascade,
  scope    text not null check (scope in ('full', 'summary', 'redacted')),
  added_at timestamptz not null default now(),
  primary key (case_id, user_id)
);
create index case_members_user_idx on public.case_members (user_id);
alter table public.case_members enable row level security;

-- 配布：鍵の組を相手ごとに包んだもの。member は user_id あり、recovery と secret は無し
create table public.case_grants (
  id         bigint generated always as identity primary key,
  case_id    uuid not null references public.cases (id) on delete cascade,
  gen        int  not null check (gen >= 1),
  kind       text not null check (kind in ('member', 'recovery', 'secret')),
  user_id    text references public.staff (user_id) on delete cascade,
  scope      text not null check (scope in ('full', 'summary', 'redacted')),
  grant_data jsonb not null check (jsonb_typeof(grant_data) = 'object'),
  created_at timestamptz not null default now(),
  check ((kind = 'member') = (user_id is not null)),
  unique nulls not distinct (case_id, gen, kind, user_id)
);
create index case_grants_user_idx on public.case_grants (user_id);
alter table public.case_grants enable row level security;

-- policy の中で case_members を読むと再帰になるので、/rest/rpc に出ない private の関数で読む
create function private.my_case_ids() returns setof uuid
  language sql stable security definer set search_path = ''
  as $$ select case_id from public.case_members where user_id = (select auth.uid()) $$;
revoke execute on function private.my_case_ids() from public;
grant execute on function private.my_case_ids() to authenticated;

create policy "cases_select_member" on public.cases for select to authenticated
  using (id in (select private.my_case_ids()));
grant select (id, kind, status, key_gen, report_body_ct, summary_ct, reporter_name_ct, created_at)
  on public.cases to authenticated;   -- receipt_hash は担当者にも見せない

create policy "members_select_same_case" on public.case_members for select to authenticated
  using (case_id in (select private.my_case_ids()));
grant select on public.case_members to authenticated;

-- 配布は自分あての分だけ（他の人の配布や、復旧用・報告者用の配布は見えない）
create policy "grants_select_own" on public.case_grants for select to authenticated
  using (kind = 'member' and user_id = (select auth.uid()));
grant select on public.case_grants to authenticated;

-- ---------- 報告を出す（anon / authenticated） ----------
-- 案件・メンバー・配布を1回でまとめて入れる。未ログインの報告者は「自分が作った案件」を証明できないため、
-- テーブルへの直接の INSERT を許さず、ここで中身の整合を確かめる。
-- p_members：[{ "user_id", "scope", "grant" }]。grant は case-crypto の grantToPublicKey の結果。
-- サーバーは、配布が本当にその人の公開鍵で包まれているかは確かめられない（偽の配布の限界は docs/crypto.md）
create function public.submit_case(
  p_id uuid, p_kind text, p_receipt_hash text,
  p_report_body_ct text, p_summary_ct text, p_reporter_name_ct text,
  p_members jsonb, p_secret_grant jsonb, p_recovery_grant jsonb
) returns uuid
  language plpgsql security definer set search_path = ''
  as $$
declare
  m jsonb;
  n int;
  has_recovery boolean;
begin
  if p_members is null or jsonb_typeof(p_members) <> 'array' then
    raise exception '振り分け先が要ります' using errcode = '22023';
  end if;
  n := jsonb_array_length(p_members);
  if n < 1 or n > 10 then
    raise exception '振り分け先は1〜10人です' using errcode = '22023';
  end if;

  insert into public.cases (id, kind, receipt_hash, report_body_ct, summary_ct, reporter_name_ct)
  values (p_id, p_kind, p_receipt_hash, p_report_body_ct, p_summary_ct, p_reporter_name_ct);

  for m in select * from jsonb_array_elements(p_members) loop
    if not exists (select 1 from public.staff s join public.member_keys k on k.user_id = s.user_id
                   where s.user_id = m ->> 'user_id' and s.role = 'intake') then
      raise exception '振り分け先が窓口の担当者ではありません' using errcode = '22023';
    end if;
    if m -> 'grant' ->> 'kind' is distinct from 'member'
       or m -> 'grant' ->> 'caseId' is distinct from p_id::text
       or (m -> 'grant' ->> 'gen')::int is distinct from 1
       or m -> 'grant' ->> 'scope' is distinct from m ->> 'scope' then
      raise exception '配布の中身が案件と合いません' using errcode = '22023';
    end if;
    insert into public.case_members (case_id, user_id, scope) values (p_id, m ->> 'user_id', m ->> 'scope');
    insert into public.case_grants (case_id, gen, kind, user_id, scope, grant_data)
    values (p_id, 1, 'member', m ->> 'user_id', m ->> 'scope', m -> 'grant');
  end loop;

  if p_secret_grant ->> 'kind' is distinct from 'secret'
     or p_secret_grant ->> 'caseId' is distinct from p_id::text
     or (p_secret_grant ->> 'gen')::int is distinct from 1 then
    raise exception '報告者用の配布が要ります' using errcode = '22023';
  end if;
  insert into public.case_grants (case_id, gen, kind, scope, grant_data) values (p_id, 1, 'secret', 'full', p_secret_grant);

  select exists (select 1 from public.recovery_key) into has_recovery;
  if has_recovery then
    if p_recovery_grant ->> 'kind' is distinct from 'recovery'
       or p_recovery_grant ->> 'caseId' is distinct from p_id::text
       or (p_recovery_grant ->> 'gen')::int is distinct from 1
       or p_recovery_grant ->> 'scope' is distinct from 'full' then
      raise exception '復旧用の配布が要ります' using errcode = '22023';
    end if;
    insert into public.case_grants (case_id, gen, kind, scope, grant_data) values (p_id, 1, 'recovery', 'full', p_recovery_grant);
  end if;

  return p_id;
end
$$;
revoke execute on function public.submit_case(uuid, text, text, text, text, text, jsonb, jsonb, jsonb) from public;
grant execute on function public.submit_case(uuid, text, text, text, text, text, jsonb, jsonb, jsonb) to anon, authenticated;

-- ---------- 報告者が自分の案件を読む ----------
-- 受付番号そのものはサーバーに送らない（SHA-256 のハッシュだけ）。受付番号は合言葉と一緒に鍵の材料になるため、
-- サーバーが知らなければ、そのぶん合言葉の総当たりが難しくなる。返すのは暗号文と報告者用の配布だけ。
-- 回数の制限はまだ無い（HANDOFF の「計画に影響すること」4）
create function public.reporter_case(p_receipt_hash text)
  returns table (id uuid, kind text, status text, created_at timestamptz,
                 report_body_ct text, summary_ct text, reporter_name_ct text, secret_grant jsonb)
  language sql stable security definer set search_path = ''
  as $$
    select c.id, c.kind, c.status, c.created_at, c.report_body_ct, c.summary_ct, c.reporter_name_ct, g.grant_data
    from public.cases c
    join public.case_grants g on g.case_id = c.id and g.kind = 'secret' and g.gen = 1
    where c.receipt_hash = p_receipt_hash
  $$;
revoke execute on function public.reporter_case(text) from public;
grant execute on function public.reporter_case(text) to anon, authenticated;

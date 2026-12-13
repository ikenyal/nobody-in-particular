-- スパイク (b)(c)：案件ごとの部屋の最小形と、組織図から人数だけ返す関数。データはすべて架空。

-- (b-1) 未ログイン（anon）にも見せてよいテーブルは、これ1つだけ
create table public.public_notices (
  id   bigint generated always as identity primary key,
  body text not null
);
alter table public.public_notices enable row level security;
create policy "notices_read_all" on public.public_notices for select to anon, authenticated using (true);
grant select on public.public_notices to anon, authenticated;
insert into public.public_notices (body) values ('（架空）報告窓口のお知らせ');

-- (b-2) 案件と、案件ごとのメンバー
create table public.cases (
  id         bigint generated always as identity primary key,
  created_by text not null default auth.uid(),
  kind       text not null,
  title      text not null,
  created_at timestamptz not null default now()
);
create index cases_created_by_idx on public.cases (created_by);
alter table public.cases enable row level security;

create table public.case_members (
  case_id bigint not null references public.cases (id) on delete cascade,
  user_id text not null,
  scope   text not null default 'full' check (scope in ('full', 'summary', 'redacted')),
  primary key (case_id, user_id)
);
create index case_members_user_idx on public.case_members (user_id);
alter table public.case_members enable row level security;

-- policy の中で case_members を読むと 42P17（無限再帰）になるため、/rest/rpc に出ない private の補助関数で読む
create schema private;
create function private.my_case_ids() returns setof bigint
  language sql stable security definer set search_path = ''
  as $$ select case_id from public.case_members where user_id = (select auth.uid()) $$;
grant usage on schema private to authenticated;
grant execute on function private.my_case_ids() to authenticated;

-- 案件：作った本人か、その案件のメンバーだけが読める
create policy "cases_select_member" on public.cases for select to authenticated
  using (created_by = (select auth.uid()) or id in (select private.my_case_ids()));
create policy "cases_insert_own" on public.cases for insert to authenticated
  with check (created_by = (select auth.uid()));
grant select on public.cases to authenticated;
grant insert (kind, title) on public.cases to authenticated;

-- メンバー表：同じ案件のメンバーだけが見える。追加は案件を作った本人だけ
create policy "members_select_same_case" on public.case_members for select to authenticated
  using (case_id in (select private.my_case_ids())
         or case_id in (select c.id from public.cases c where c.created_by = (select auth.uid())));
create policy "members_insert_by_creator" on public.case_members for insert to authenticated
  with check (case_id in (select c.id from public.cases c where c.created_by = (select auth.uid())));
grant select, insert on public.case_members to authenticated;

-- (c) 組織図：grant も policy も付けない。誰も Data API から直接は読めない
create table public.roster (
  id         bigint generated always as identity primary key,
  dept       text not null,
  site       text not null,
  shift      text not null,
  tenure     text not null
);
alter table public.roster enable row level security;

-- 架空の組織 40 人（部署 × 拠点 × 勤務帯 × 在籍の長さ を決まった規則で割り振る）
insert into public.roster (dept, site, shift, tenure)
select (array['物流','営業','総務','製造'])[1 + (g % 4)],
       (array['本社','倉庫A','倉庫B'])[1 + (g % 3)],
       case when g % 7 = 0 then '夜勤' else '日勤' end,
       case when g % 9 = 0 then '1年未満' else '1年以上' end
from generate_series(1, 40) as g;

-- 手がかりで絞り込んだ人数だけを返す。名前も行も返さない。5人未満はまとめる
create function public.roster_k(p_dept text default null, p_site text default null,
                                p_shift text default null, p_tenure text default null)
  returns table (k_bucket text, k_min int)
  language sql stable security definer set search_path = ''
  as $$
    with n as (
      select count(*)::int as k from public.roster r
      where (p_dept   is null or r.dept   = p_dept)
        and (p_site   is null or r.site   = p_site)
        and (p_shift  is null or r.shift  = p_shift)
        and (p_tenure is null or r.tenure = p_tenure)
    )
    select case when k < 5 then 'lt5' when k < 20 then '5-19' else '20+' end,
           case when k < 5 then 0 else k end
    from n
  $$;
revoke execute on function public.roster_k(text, text, text, text) from public;
grant execute on function public.roster_k(text, text, text, text) to anon, authenticated;

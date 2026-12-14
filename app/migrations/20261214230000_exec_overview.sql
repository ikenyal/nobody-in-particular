-- 役員の画面（exec_overview）
--
-- 役員（staff.role = 'exec'）は案件のメンバーにならない。cases の行は RLS で1件も見えず、中身は暗号文なので鍵も無い。
-- 役員に返すのは、この関数が数えた数字だけ。本文・要約・名前・受付番号・案件の id・日時は返さない。
--
-- 数字から通報者が分かることを防ぐ決め：
--   - 種類別の件数と、月ごとの受付件数は「前月末（日本時間）までに受け付けた分」だけ数える。
--     見るたびに今の件数を出すと、前回との差で「この数日にハラスメントの通報が1件来た」と分かってしまう。
--   - 今の状況（対応中の件数、期限の超過・注意）は、種類と組み合わせず合計だけ出す。
--   - 種類と月は組み合わせない（「3月のハラスメント1件」のような細かいマスを作らない）。
-- 担当者（intake）も呼べない。担当者は自分が入っていない案件の件数も見えない決まり（計画 4.B）を守るため。

create function private.is_exec() returns boolean
  language sql stable security definer set search_path = ''
  as $$ select exists (select 1 from public.staff where user_id = (select auth.uid()) and role = 'exec') $$;
revoke execute on function private.is_exec() from public;
grant execute on function private.is_exec() to authenticated;

create function public.exec_overview() returns jsonb
  language plpgsql stable security definer set search_path = ''
  as $$
declare
  today date := (now() at time zone 'Asia/Tokyo')::date;
  -- 前月末までに受け付けた分（日本時間の月の1日より前）
  cutoff date := date_trunc('month', (now() at time zone 'Asia/Tokyo'))::date;
  kinds jsonb;
  months jsonb;
  now_counts jsonb;
  dl jsonb;
  notice jsonb;
begin
  if not private.is_exec() then
    raise exception 'executives only' using errcode = '42501';
  end if;

  -- 種類別（前月末まで）：受け付けた件数と、そのうち閉じた件数
  select coalesce(jsonb_object_agg(k.kind, jsonb_build_object('received', coalesce(x.received, 0), 'closed', coalesce(x.closed, 0))), '{}')
    into kinds
  from (values ('harassment'), ('safety'), ('fraud'), ('other')) as k(kind)
  left join (
    select c.kind, count(*)::int as received, count(*) filter (where c.status = 'closed')::int as closed
    from public.cases c
    where (c.created_at at time zone 'Asia/Tokyo')::date < cutoff
    group by c.kind
  ) x on x.kind = k.kind;

  -- 月ごとの受付件数（前月までの12か月。種類とは組み合わせない）
  select coalesce(jsonb_agg(jsonb_build_object('month', to_char(m.month, 'YYYY-MM'), 'received', coalesce(x.n, 0)) order by m.month), '[]')
    into months
  from generate_series((cutoff - interval '12 months')::date, (cutoff - interval '1 month')::date, interval '1 month') as m(month)
  left join (
    select date_trunc('month', c.created_at at time zone 'Asia/Tokyo')::date as month, count(*)::int as n
    from public.cases c
    where (c.created_at at time zone 'Asia/Tokyo')::date < cutoff
    group by 1
  ) x on x.month = m.month::date;

  -- 今の状況（合計だけ）
  select jsonb_build_object(
           'open', count(*) filter (where c.status <> 'closed')::int,
           'new', count(*) filter (where c.status = 'new')::int,
           'triage', count(*) filter (where c.status = 'triage')::int,
           'investigating', count(*) filter (where c.status = 'investigating')::int,
           'closed', count(*) filter (where c.status = 'closed')::int)
    into now_counts
  from public.cases c;

  -- 期限：済んでいないものを、超過・注意・余裕で数える（閉じた案件は除く）。種類と組み合わせない
  select coalesce(jsonb_object_agg(s.milestone, jsonb_build_object('overdue', s.overdue, 'warn', s.warn, 'ok', s.ok)), '{}')
    into dl
  from (
    select ms.milestone,
           count(*) filter (where d.due_on < today)::int as overdue,
           count(*) filter (where d.due_on >= today and today >= d.warn_on)::int as warn,
           count(*) filter (where today < d.warn_on)::int as ok
    from (values ('notice'), ('pi_prelim'), ('pi_final')) as ms(milestone)
    left join (
      select d.*
      from public.cases c
      cross join lateral private.case_deadlines_of(c.id) d
      where c.status <> 'closed' and d.done_at is null
    ) d on d.milestone = ms.milestone
    group by ms.milestone
  ) s;

  -- 通知（20日）を期限内に済ませた割合（前月末までに受け付けた分）
  select jsonb_build_object(
           'due', count(*)::int,
           'on_time', count(*) filter (where d.done_at is not null and (d.done_at at time zone 'Asia/Tokyo')::date <= d.due_on)::int,
           'late', count(*) filter (where (d.done_at is not null and (d.done_at at time zone 'Asia/Tokyo')::date > d.due_on)
                                       or (d.done_at is null and d.due_on < today))::int)
    into notice
  from public.cases c
  cross join lateral private.case_deadlines_of(c.id) d
  where d.milestone = 'notice' and (c.created_at at time zone 'Asia/Tokyo')::date < cutoff;

  return jsonb_build_object(
    'today', today,
    'counted_until', cutoff - 1,
    'by_kind', kinds,
    'by_month', months,
    'now', now_counts,
    'deadlines', dl,
    'notice', notice);
end
$$;
revoke execute on function public.exec_overview() from public;
grant execute on function public.exec_overview() to authenticated;

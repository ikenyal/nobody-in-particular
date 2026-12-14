-- 役員の画面の直し（3回目、自動のセキュリティレビューの指摘）
--
-- 期限の 超過／もうすぐ／余裕 は「通知」の期限だけで数える。前回は案件ごとのいちばん悪い状態にしたが、
-- 漏えいの期限が案件の状態を悪くすると、今の数に漏えいの印の有無が効いた。
-- 漏えいの報告の遅れは、案件のメンバー（担当者）の画面で見える。役員には出さない。

create or replace function public.exec_overview() returns jsonb
  language plpgsql stable security definer set search_path = ''
  as $$
declare
  today date := (now() at time zone 'Asia/Tokyo')::date;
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

  select coalesce(jsonb_object_agg(k.kind, coalesce(x.received, 0)), '{}')
    into kinds
  from (values ('harassment'), ('safety'), ('fraud'), ('other')) as k(kind)
  left join (
    select c.kind, count(*)::int as received
    from public.cases c
    where (c.created_at at time zone 'Asia/Tokyo')::date < cutoff
    group by c.kind
  ) x on x.kind = k.kind;

  select coalesce(jsonb_agg(jsonb_build_object('month', to_char(m.month, 'YYYY-MM'), 'received', coalesce(x.n, 0)) order by m.month), '[]')
    into months
  from generate_series((cutoff - interval '12 months')::date, (cutoff - interval '1 month')::date, interval '1 month') as m(month)
  left join (
    select date_trunc('month', c.created_at at time zone 'Asia/Tokyo')::date as month, count(*)::int as n
    from public.cases c
    where (c.created_at at time zone 'Asia/Tokyo')::date < cutoff
    group by 1
  ) x on x.month = m.month::date;

  select jsonb_build_object(
           'open', count(*) filter (where c.status <> 'closed')::int,
           'closed', count(*) filter (where c.status = 'closed')::int)
    into now_counts
  from public.cases c;

  -- 通知（20日）の期限だけを、案件ごとに1つ数える。漏えいの期限（速報・確報）は役員の数に入れない
  -- （入れると、漏えいの印があるかどうかが今の数に効き、漏えいの案件があると分かる）
  select jsonb_build_object(
           'overdue', count(*) filter (where w.worst = 3)::int,
           'warn', count(*) filter (where w.worst = 2)::int,
           'ok', count(*) filter (where w.worst = 1)::int)
    into dl
  from (
    select c.id,
           max(case when d.due_on < today then 3 when today >= d.warn_on then 2 else 1 end) as worst
    from public.cases c
    cross join lateral private.case_deadlines_of(c.id) d
    where c.status <> 'closed' and d.done_at is null and d.milestone = 'notice'
    group by c.id
  ) w;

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

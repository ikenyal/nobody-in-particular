-- 役員の画面の直し：返す数字をもっと粗くする（自動のセキュリティレビューの指摘）
--
-- 1. 種類別の「完了」は今の状態で数えていたので、前月の案件が今日閉じると「どの種類が閉じたか」が差で分かった。
--    状態が変わった日時を持っていないので、種類別は受付件数だけにする（完了は全体の合計だけ）。
-- 2. 速報・確報の期限は漏えいの印を付けた案件にしか出ないので、期限ごとに分けると漏えいの案件がその場で分かった。
--    期限は種類を分けず、すべての期限を合わせた 超過／もうすぐ／余裕 の合計だけにする。
-- 3. 今の状況は「対応中」と「完了」の合計だけ（状態ごとの内訳は出さない）。
--    対応中が1増えれば最近1件届いたことは分かるが、種類は分からない（画面の注に書く）。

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

  select jsonb_build_object(
           'overdue', count(*) filter (where d.due_on < today)::int,
           'warn', count(*) filter (where d.due_on >= today and today >= d.warn_on)::int,
           'ok', count(*) filter (where today < d.warn_on)::int)
    into dl
  from public.cases c
  cross join lateral private.case_deadlines_of(c.id) d
  where c.status <> 'closed' and d.done_at is null;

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

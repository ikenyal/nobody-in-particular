-- 閲覧の記録（access_log）
--
-- 担当者が案件の中身（本文・要約・名前の暗号文）を取り出すたびに、誰がいつ開いたかを残す。
-- 記録を画面任せにすると、改造した画面は記録を飛ばせる。そこで、中身の列の直接の SELECT をやめ、
-- 取り出しは記録を書く関数（open_case）だけにする。一覧に要る列（種類・状態・日時）はこれまでどおり読める。
--
-- 記録は private スキーマに置き、API から直接は読み書きできない（足すだけで、直す・消す口が無い）。
-- 担当者を消しても記録は残すため、user_id に外部キーを付けず、そのときの表示名も写しておく。
-- 読めるのは：同じ案件のメンバー（case_access_log）と、報告者（最初に開かれた日時だけ。reporter_seen）。

create table private.access_log (
  id           bigint generated always as identity primary key,
  case_id      uuid not null references public.cases (id) on delete cascade,
  user_id      text not null,
  display_name text not null,
  action       text not null check (action in ('open')),
  at           timestamptz not null default now()
);
create index access_log_case_idx on private.access_log (case_id, at);
alter table private.access_log enable row level security;   -- 方針なし：定義者の関数からだけ触る
revoke all on private.access_log from public, anon, authenticated;

-- 中身の列は、担当者が直接読めないようにする（20261213202809 の列ごとの付与から外す）
revoke select (report_body_ct, summary_ct, reporter_name_ct) on public.cases from authenticated;

-- ---------- 担当者が案件を開く（記録を書いてから、中身を返す） ----------
create function public.open_case(p_case_id uuid)
  returns table (id uuid, kind text, status text, key_gen int, created_at timestamptz,
                 report_body_ct text, summary_ct text, reporter_name_ct text)
  language plpgsql security definer set search_path = ''
  as $$
declare
  me text := (select auth.uid());
  who text;
begin
  if me is null or p_case_id not in (select private.my_case_ids()) then
    return;   -- メンバーでなければ何も返さず、記録もしない
  end if;
  select s.display_name into who from public.staff s where s.user_id = me;
  insert into private.access_log (case_id, user_id, display_name, action)
  values (p_case_id, me, coalesce(who, '?'), 'open');
  return query
    select c.id, c.kind, c.status, c.key_gen, c.created_at, c.report_body_ct, c.summary_ct, c.reporter_name_ct
    from public.cases c where c.id = p_case_id;
end
$$;
revoke execute on function public.open_case(uuid) from public;
grant execute on function public.open_case(uuid) to authenticated;

-- ---------- 同じ案件のメンバーが、閲覧の記録を見る ----------
create function public.case_access_log(p_case_id uuid)
  returns table (display_name text, is_me boolean, action text, at timestamptz)
  language sql stable security definer set search_path = ''
  as $$
    select l.display_name, l.user_id = (select auth.uid()), l.action, l.at
    from private.access_log l
    where l.case_id = p_case_id and p_case_id in (select private.my_case_ids())
    order by l.at desc
    limit 100
  $$;
revoke execute on function public.case_access_log(uuid) from public;
grant execute on function public.case_access_log(uuid) to authenticated;

-- ---------- 報告者が「窓口の担当者が最初に開いた日時」を見る ----------
-- 誰が開いたかは見せない（担当者の名前は報告者に出さない）。証明と回数の制限は reporter_check と同じ
create function public.reporter_seen(p_receipt_hash text, p_proof text)
  returns timestamptz
  language plpgsql security definer set search_path = ''
  as $$
declare
  c_id uuid := private.reporter_check(p_receipt_hash, p_proof);
begin
  if c_id is null then
    return null;
  end if;
  return (select min(l.at) from private.access_log l where l.case_id = c_id);
end
$$;
revoke execute on function public.reporter_seen(text, text) from public;
grant execute on function public.reporter_seen(text, text) to anon, authenticated;

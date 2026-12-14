-- 期限の時計の直し：漏えいの設定の記録に、送られた値ではなく保存された値を書く
--
-- 知った日は早めることだけできる（least）。遅い日を送ると値は変わらないのに、記録には送った日が残り、
-- 操作履歴と実際の期限がずれていた（自動のセキュリティレビューの指摘）。

create or replace function public.set_case_pi_leak(p_case_id uuid, p_malicious boolean, p_aware_on date) returns void
  language plpgsql security definer set search_path = ''
  as $$
declare
  who text := private.full_member_name(p_case_id);
  received date := (select (c.created_at at time zone 'Asia/Tokyo')::date from public.cases c where c.id = p_case_id);
  today date := (now() at time zone 'Asia/Tokyo')::date;
  d date := coalesce(p_aware_on, received);
  stored_on date;
  stored_mal boolean;
begin
  if who is null then
    raise exception 'not a full member of this case' using errcode = '42501';
  end if;
  -- 知った日は、受け付けた日より後にはできない（遅らせると期限が延びる）。未来の日も入れられない
  if d > received or d > today or d < received - 365 then
    raise exception 'aware_on must be on or before the day the case was received' using errcode = '22023';
  end if;
  insert into private.case_pi_leak (case_id, malicious, aware_on) values (p_case_id, coalesce(p_malicious, false), d)
    on conflict (case_id) do update
      -- 知った日は早めることだけ（遅らせると期限が延びる）。「不正の目的」は法律の区分なので付け外しできる
      -- （付けると確報の期限が60日になる）。どちらも変えるたびに閲覧の記録に残る
      set aware_on = least(private.case_pi_leak.aware_on, excluded.aware_on),
          malicious = excluded.malicious,
          set_at = now()
    returning aware_on, malicious into stored_on, stored_mal;
  -- 記録には、送られた値ではなく保存された値を書く（遅い日を送っても知った日は変わらないため）
  insert into private.access_log (case_id, user_id, display_name, action, detail)
  values (p_case_id, (select auth.uid()), who, 'deadline',
          'pi:' || to_char(stored_on, 'YYYY-MM-DD') || case when stored_mal then ':malicious' else '' end);
end
$$;

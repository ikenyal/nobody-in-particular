-- 要約（summary）を書く
--
-- 「要約だけ」のメンバーには要約の鍵しか配らない。ところが要約を書く口が無く、summary_ct は通報のときの null のままで、
-- 「要約だけ」で足した人には何も見えなかった。全文のメンバーが要約を書けるようにする。
--   ・要約は、全文のメンバーがブラウザで書き、今の世代の要約の鍵で暗号化して送る（サーバーは中身を見ない）
--   ・書けるのは全文のメンバーだけ（氏名を伏せる・要約だけのメンバーは書けない）
--   ・暗号文の世代は今の世代（key_gen）でなければ拒む（外した人が持つ古い鍵で書かせない）
--   ・書いたことは操作履歴に残す（中身は残さない）

alter table private.access_log drop constraint access_log_action_check;
alter table private.access_log add constraint access_log_action_check
  check (action in ('open', 'messages', 'member_add', 'member_remove', 'deadline', 'attachment', 'name_share', 'summary'));

create function public.set_case_summary(p_case_id uuid, p_summary_ct text)
  returns void
  language plpgsql security definer set search_path = ''
  as $$
declare
  c_gen int;
begin
  if private.my_scope(p_case_id) is distinct from 'full' then
    raise exception 'only full members can write the summary' using errcode = '42501';
  end if;
  select c.key_gen into c_gen from public.cases c where c.id = p_case_id for update;
  if p_summary_ct is not null then
    if length(p_summary_ct) > 8000 or p_summary_ct !~ '^v1\.[0-9]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$' then
      raise exception 'summary must be an encrypted field' using errcode = '22023';
    end if;
    if split_part(p_summary_ct, '.', 2)::int <> c_gen then
      raise exception 'summary must be encrypted with the current key generation' using errcode = '22023';
    end if;
  end if;
  update public.cases set summary_ct = p_summary_ct where id = p_case_id;
  insert into private.access_log (case_id, user_id, display_name, action, detail)
  select p_case_id, s.user_id, s.display_name, 'summary', case when p_summary_ct is null then 'cleared' else 'written' end
  from public.staff s where s.user_id = (select auth.uid());
end
$$;
revoke execute on function public.set_case_summary(uuid, text) from public;
grant execute on function public.set_case_summary(uuid, text) to authenticated;

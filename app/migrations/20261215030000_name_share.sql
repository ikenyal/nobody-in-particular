-- 通報者の氏名を誰に明かすか（name_share）
--
-- 通報する画面の選択肢：明かさない／窓口担当者にだけ明かす（intake）／案件の関係者にも明かす（members）。
--   intake  ：通報を出したときの送信先（そのとき一覧に出ていた窓口担当者）だけが氏名の鍵を持つ。
--             後から足す人には氏名の鍵を配らない＝全文（full）では足せず、「氏名を伏せる」（redacted）まで。
--   members ：後から全文で足された人にも氏名の鍵を配ってよい（これまでの動き）。
-- 氏名を見せるかどうかは画面の表示ではなく、配る鍵で決まる。add_case_member が全文での追加を拒む。
--
-- 既定は intake（いちばん狭い）。通報を受け付けた後、報告者が reporter_name_share で members に変えられる。
-- 変えられるのはこれから足す人の扱いだけ。すでに氏名の鍵を配った人から取り上げることはできない（画面にもそう書く）。
-- 変えたことは操作履歴に残し、案件のメンバーが見られる。

alter table public.cases add column name_share text not null default 'intake' check (name_share in ('intake', 'members'));
grant select (name_share) on public.cases to authenticated;

alter table private.access_log drop constraint access_log_action_check;
alter table private.access_log add constraint access_log_action_check
  check (action in ('open', 'messages', 'member_add', 'member_remove', 'deadline', 'attachment', 'name_share'));

-- ---------- 報告者：今の設定を読む・変える（p_share が null なら読むだけ） ----------
create function public.reporter_name_share(p_receipt_hash text, p_proof text, p_share text default null)
  returns text
  language plpgsql security definer set search_path = ''
  as $$
declare
  c_id uuid := private.reporter_check(p_receipt_hash, p_proof);
  cur text;
begin
  if c_id is null then
    return null;
  end if;
  select c.name_share into cur from public.cases c where c.id = c_id;
  if p_share is null or p_share = cur then
    return cur;
  end if;
  if p_share not in ('intake', 'members') then
    raise exception 'unknown name_share' using errcode = '22023';
  end if;
  if not exists (select 1 from public.cases c where c.id = c_id and c.reporter_name_ct is not null) then
    raise exception 'no name was given' using errcode = '22023';
  end if;
  perform private.take('reporter_name_share', c_id::text, 10, interval '1 hour');
  update public.cases set name_share = p_share where id = c_id;
  insert into private.access_log (case_id, user_id, display_name, action, detail)
  values (c_id, 'reporter', 'reporter', 'name_share', p_share);
  return p_share;
end
$$;
revoke execute on function public.reporter_name_share(text, text, text) from public;
grant execute on function public.reporter_name_share(text, text, text) to anon, authenticated;

-- ---------- 人を足す：氏名を窓口担当者にだけと選んだ案件では、全文で足せない ----------
create or replace function public.add_case_member(p_case_id uuid, p_user_id text, p_scope text, p_grants jsonb)
  returns void
  language plpgsql security definer set search_path = ''
  as $$
declare
  c_gen int;
  who text;
  g int;
begin
  if private.my_scope(p_case_id) is distinct from 'full' then
    raise exception '本文まで見られるメンバーだけが人を足せます' using errcode = '42501';
  end if;
  if p_scope not in ('full', 'summary', 'redacted') then
    raise exception '見せる範囲が違います' using errcode = '22023';
  end if;
  select c.key_gen into c_gen from public.cases c where c.id = p_case_id for update;
  -- 通報者が氏名を「窓口担当者にだけ」と選んだ案件では、後から足す人に氏名の鍵を配らない（全文は不可、氏名を伏せる範囲まで）
  if p_scope = 'full' and exists (select 1 from public.cases c
                                  where c.id = p_case_id and c.reporter_name_ct is not null and c.name_share <> 'members') then
    raise exception 'the reporter chose to show their name to the intake staff only' using errcode = '22023';
  end if;
  select s.display_name into who from public.staff s join public.member_keys k on k.user_id = s.user_id where s.user_id = p_user_id;
  if who is null then
    raise exception '鍵を登録した担当者ではありません' using errcode = '22023';
  end if;
  if exists (select 1 from public.case_members m where m.case_id = p_case_id and m.user_id = p_user_id) then
    raise exception 'すでにメンバーです' using errcode = '22023';
  end if;
  if jsonb_typeof(p_grants) is distinct from 'array' or jsonb_array_length(p_grants) <> c_gen then
    raise exception '世代ごとの配布が要ります' using errcode = '22023';
  end if;
  for g in 1..c_gen loop
    if (select count(*) from jsonb_array_elements(p_grants) x
        where private.grant_matches(x, p_case_id, g, 'member', p_scope)) <> 1 then
      raise exception '世代 % の配布が合いません', g using errcode = '22023';
    end if;
  end loop;

  insert into public.case_members (case_id, user_id, scope) values (p_case_id, p_user_id, p_scope);
  insert into public.case_grants (case_id, gen, kind, user_id, scope, grant_data)
  select p_case_id, (x ->> 'gen')::int, 'member', p_user_id, p_scope, x from jsonb_array_elements(p_grants) x;
  insert into private.access_log (case_id, user_id, display_name, action, detail)
  select p_case_id, s.user_id, s.display_name, 'member_add', who || ' · ' || p_scope
  from public.staff s where s.user_id = (select auth.uid());
end
$$;

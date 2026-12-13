-- メンバーの追加と、鍵の作り直し（メンバーを外す）
--
-- 追加：本文の鍵まで持つメンバー（見せる範囲 full）が、自分のブラウザで全世代の鍵の組を新しい人の公開鍵で包み、
--       add_case_member に渡す。サーバーは包んだ鍵しか見ない。
-- 外す：残る人のブラウザが新しい世代の鍵の組を作り（rotateKeyset）、残るメンバー・復旧用・報告者に包んで
--       remove_case_member に渡す。案件の key_gen が上がり、以後の書き込みは新しい世代でしかできない
--       （messages の insert の方針と reporter_post_message が key_gen と比べる）。外れた人は、外れる前の
--       内容を読めるまま（docs/crypto.md の限界）。
-- 報告者：世代1は受付番号＋合言葉で包む（secret）。担当者は合言葉を知らないので、世代2以降を報告者に配れない。
--       そこで報告者にも鍵の組を持たせる（公開鍵と、受付番号＋合言葉で包んだ秘密鍵を案件に置く）。
--       報告を出した直後と、報告者が開いたときに、まだ無ければ登録する（reporter_register_key）。
-- 追加と外すことは、閲覧の記録（private.access_log）にも残す。
-- あわせて、やり取り（messages）の直接の SELECT も担当者から外す（20261214150000 へのセキュリティレビューの指摘：
-- 案件の中身は記録つきでしか取り出せないのに、やり取りの暗号文は記録なしで読めていた）。読むのは staff_messages だけ。

alter table public.cases
  add column reporter_public_key text
    check (length(reporter_public_key) between 400 and 800 and reporter_public_key ~ '^[A-Za-z0-9_-]+$'),
  add column reporter_key_record jsonb
    check (jsonb_typeof(reporter_key_record) = 'object' and reporter_key_record ->> 'v' = 'v1'
           and reporter_key_record ->> 'kdf' = 'pbkdf2-sha256'),
  add constraint cases_reporter_key_pair check ((reporter_public_key is null) = (reporter_key_record is null));
-- 公開鍵は、鍵を作り直す担当者が報告者あてに包むために読む。包んだ秘密鍵は担当者に見せない
grant select (reporter_public_key) on public.cases to authenticated;

alter table public.case_grants drop constraint case_grants_kind_check;
alter table public.case_grants add constraint case_grants_kind_check
  check (kind in ('member', 'recovery', 'secret', 'reporter'));

alter table private.access_log drop constraint access_log_action_check;
alter table private.access_log add constraint access_log_action_check
  check (action in ('open', 'messages', 'member_add', 'member_remove'));
alter table private.access_log add column detail text check (length(detail) <= 200);

-- 配布の JSON が、案件・世代・種類・見せる範囲と合っているか
create function private.grant_matches(g jsonb, p_case uuid, p_gen int, p_kind text, p_scope text) returns boolean
  language sql immutable set search_path = ''
  as $$
    select jsonb_typeof(g) = 'object'
       and g ->> 'v' = 'v1'
       and g ->> 'kind' = p_kind
       and g ->> 'caseId' = p_case::text
       and (g ->> 'gen') ~ '^[0-9]+$' and (g ->> 'gen')::int = p_gen
       and g ->> 'scope' = p_scope
       and jsonb_typeof(g -> 'wrapped') = 'object'
  $$;
revoke execute on function private.grant_matches(jsonb, uuid, int, text, text) from public;

-- 呼んだ人が、その案件の full のメンバーか
create function private.my_scope(p_case uuid) returns text
  language sql stable security definer set search_path = ''
  as $$ select m.scope from public.case_members m where m.case_id = p_case and m.user_id = (select auth.uid()) $$;
revoke execute on function private.my_scope(uuid) from public;

-- ---------- 報告者の鍵の組を登録する（まだ無いときだけ） ----------
create function public.reporter_register_key(p_receipt_hash text, p_proof text, p_public_key text, p_key_record jsonb)
  returns boolean
  language plpgsql security definer set search_path = ''
  as $$
declare
  c_id uuid := private.reporter_check(p_receipt_hash, p_proof);
begin
  if c_id is null then
    return false;
  end if;
  update public.cases set reporter_public_key = p_public_key, reporter_key_record = p_key_record
  where id = c_id and reporter_public_key is null;
  return found;
end
$$;
revoke execute on function public.reporter_register_key(text, text, text, jsonb) from public;
grant execute on function public.reporter_register_key(text, text, text, jsonb) to anon, authenticated;

-- ---------- 報告者が読む：全世代の自分あての配布と、包んだ秘密鍵も返す ----------
drop function public.reporter_case(text, text);
create function public.reporter_case(p_receipt_hash text, p_proof text)
  returns table (id uuid, kind text, status text, key_gen int, created_at timestamptz,
                 report_body_ct text, summary_ct text, reporter_name_ct text,
                 grants jsonb, reporter_key_record jsonb)
  language plpgsql security definer set search_path = ''
  as $$
declare
  c_id uuid := private.reporter_check(p_receipt_hash, p_proof);
begin
  return query
    select c.id, c.kind, c.status, c.key_gen, c.created_at, c.report_body_ct, c.summary_ct, c.reporter_name_ct,
           coalesce((select jsonb_agg(jsonb_build_object('gen', g.gen, 'grant', g.grant_data) order by g.gen)
                     from public.case_grants g
                     where g.case_id = c.id and g.kind in ('secret', 'reporter')), '[]'::jsonb),
           c.reporter_key_record
    from public.cases c
    where c.id = c_id;
end
$$;
revoke execute on function public.reporter_case(text, text) from public;
grant execute on function public.reporter_case(text, text) to anon, authenticated;

-- ---------- 案件の人：メンバーと、足せる人（鍵を登録した担当者） ----------
create function public.case_people(p_case_id uuid)
  returns table (user_id text, display_name text, role text, public_key text, in_case boolean, scope text, is_me boolean)
  language sql stable security definer set search_path = ''
  as $$
    select s.user_id, s.display_name, s.role, k.public_key, m.user_id is not null, m.scope, s.user_id = (select auth.uid())
    from public.staff s
    join public.member_keys k on k.user_id = s.user_id
    left join public.case_members m on m.case_id = p_case_id and m.user_id = s.user_id
    where p_case_id in (select private.my_case_ids())
    order by m.user_id is null, s.display_name
  $$;
revoke execute on function public.case_people(uuid) from public;
grant execute on function public.case_people(uuid) to authenticated;

-- ---------- メンバーを足す ----------
-- p_grants：世代1〜key_gen の配布を1つずつ（kind member、見せる範囲は p_scope）
create function public.add_case_member(p_case_id uuid, p_user_id text, p_scope text, p_grants jsonb)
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
revoke execute on function public.add_case_member(uuid, text, text, jsonb) from public;
grant execute on function public.add_case_member(uuid, text, text, jsonb) to authenticated;

-- ---------- メンバーを外して、鍵を作り直す ----------
-- p_grants：[{ "kind": "member", "user_id", "grant" } | { "kind": "recovery", "grant" } | { "kind": "reporter", "grant" }]
--   残るメンバー全員に1つずつ（それぞれの見せる範囲で）、復旧用の鍵があれば復旧用に1つ、報告者の鍵があれば報告者に1つ。
--   すべて新しい世代（p_new_gen = 今の key_gen + 1）。
create function public.remove_case_member(p_case_id uuid, p_user_id text, p_new_gen int, p_grants jsonb)
  returns void
  language plpgsql security definer set search_path = ''
  as $$
declare
  c_gen int;
  c_rep text;
  who text;
  m record;
  expected int := 0;
begin
  if private.my_scope(p_case_id) is distinct from 'full' then
    raise exception '本文まで見られるメンバーだけが人を外せます' using errcode = '42501';
  end if;
  select c.key_gen, c.reporter_public_key into c_gen, c_rep from public.cases c where c.id = p_case_id for update;
  if p_new_gen is distinct from c_gen + 1 then
    raise exception '世代が合いません（ほかの人が先に作り直しました）' using errcode = '40001';
  end if;
  select s.display_name into who from public.staff s join public.case_members cm on cm.user_id = s.user_id
  where cm.case_id = p_case_id and cm.user_id = p_user_id;
  if who is null then
    raise exception 'メンバーではありません' using errcode = '22023';
  end if;
  if not exists (select 1 from public.case_members cm where cm.case_id = p_case_id and cm.user_id <> p_user_id) then
    raise exception '最後のメンバーは外せません' using errcode = '22023';
  end if;
  if jsonb_typeof(p_grants) is distinct from 'array' then
    raise exception '配布が要ります' using errcode = '22023';
  end if;

  for m in select cm.user_id, cm.scope from public.case_members cm where cm.case_id = p_case_id and cm.user_id <> p_user_id loop
    if (select count(*) from jsonb_array_elements(p_grants) x
        where x ->> 'kind' = 'member' and x ->> 'user_id' = m.user_id
          and private.grant_matches(x -> 'grant', p_case_id, p_new_gen, 'member', m.scope)) <> 1 then
      raise exception '残るメンバーへの配布が合いません' using errcode = '22023';
    end if;
    expected := expected + 1;
  end loop;
  if exists (select 1 from public.recovery_key) then
    if (select count(*) from jsonb_array_elements(p_grants) x
        where x ->> 'kind' = 'recovery' and private.grant_matches(x -> 'grant', p_case_id, p_new_gen, 'recovery', 'full')) <> 1 then
      raise exception '復旧用の配布が要ります' using errcode = '22023';
    end if;
    expected := expected + 1;
  end if;
  if c_rep is not null then
    if (select count(*) from jsonb_array_elements(p_grants) x
        where x ->> 'kind' = 'reporter' and private.grant_matches(x -> 'grant', p_case_id, p_new_gen, 'reporter', 'full')) <> 1 then
      raise exception '報告者への配布が要ります' using errcode = '22023';
    end if;
    expected := expected + 1;
  end if;
  if jsonb_array_length(p_grants) <> expected then
    raise exception '余分な配布があります' using errcode = '22023';
  end if;

  delete from public.case_grants g where g.case_id = p_case_id and g.user_id = p_user_id;
  delete from public.case_members cm where cm.case_id = p_case_id and cm.user_id = p_user_id;
  insert into public.case_grants (case_id, gen, kind, user_id, scope, grant_data)
  select p_case_id, p_new_gen, x ->> 'kind', case when x ->> 'kind' = 'member' then x ->> 'user_id' end,
         x -> 'grant' ->> 'scope', x -> 'grant'
  from jsonb_array_elements(p_grants) x;
  update public.cases set key_gen = p_new_gen where id = p_case_id;
  insert into private.access_log (case_id, user_id, display_name, action, detail)
  select p_case_id, s.user_id, s.display_name, 'member_remove', who
  from public.staff s where s.user_id = (select auth.uid());
end
$$;
revoke execute on function public.remove_case_member(uuid, text, int, jsonb) from public;
grant execute on function public.remove_case_member(uuid, text, int, jsonb) to authenticated;

-- ---------- 閲覧の記録に、何をしたか（detail）も出す ----------
drop function public.case_access_log(uuid);
create function public.case_access_log(p_case_id uuid)
  returns table (display_name text, is_me boolean, action text, detail text, at timestamptz)
  language sql stable security definer set search_path = ''
  as $$
    select l.display_name, l.user_id = (select auth.uid()), l.action, l.detail, l.at
    from private.access_log l
    where l.case_id = p_case_id and p_case_id in (select private.my_case_ids())
    order by l.at desc
    limit 100
  $$;
revoke execute on function public.case_access_log(uuid) from public;
grant execute on function public.case_access_log(uuid) to authenticated;

-- reporter_seen は「最初に開いた日時」なので open だけを見る
create or replace function public.reporter_seen(p_receipt_hash text, p_proof text)
  returns timestamptz
  language plpgsql security definer set search_path = ''
  as $$
declare
  c_id uuid := private.reporter_check(p_receipt_hash, p_proof);
begin
  if c_id is null then
    return null;
  end if;
  return (select min(l.at) from private.access_log l where l.case_id = c_id and l.action = 'open');
end
$$;

-- ---------- やり取りを読む（記録つき） ----------
revoke select on public.messages from authenticated;

create function public.staff_messages(p_case_id uuid)
  returns table (id uuid, sender text, author_id text, gen int, body_ct text, created_at timestamptz)
  language plpgsql security definer set search_path = ''
  as $$
declare
  me text := (select auth.uid());
begin
  if me is null or p_case_id not in (select private.my_body_case_ids()) then
    return;   -- 本文の鍵を持つメンバーでなければ何も返さず、記録もしない
  end if;
  -- 書いた直後の読み直しなどで記録が増えすぎないよう、同じ人・同じ案件は10分に1件
  if not exists (select 1 from private.access_log l
                 where l.case_id = p_case_id and l.user_id = me and l.action = 'messages'
                   and l.at > now() - interval '10 minutes') then
    insert into private.access_log (case_id, user_id, display_name, action)
    select p_case_id, me, coalesce((select s.display_name from public.staff s where s.user_id = me), '?'), 'messages';
  end if;
  return query
    select m.id, m.sender, m.author_id, m.gen, m.body_ct, m.created_at
    from public.messages m where m.case_id = p_case_id
    order by m.created_at, m.id;
end
$$;
revoke execute on function public.staff_messages(uuid) from public;
grant execute on function public.staff_messages(uuid) to authenticated;

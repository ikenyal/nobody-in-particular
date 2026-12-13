-- やり取り（報告者と窓口の担当者）。本文は案件の body の鍵で暗号化した文だけを置く。
-- 暗号文の AAD の行ID はメッセージの id（クライアントが作る uuid）。別の行に差し替えると復号できない。
-- 権限の決まり：
--   authenticated：本文の鍵を持つ見せる範囲（full・redacted）のメンバーだけが、その案件のやり取りを読み書きできる。
--                  summary のメンバーには行ごと見せない（鍵が無く読めないうえ、件数や時刻も漏らさない）
--   anon（報告者）：受付番号のハッシュを知っていることを鍵に、関数だけで読み書きする

create table public.messages (
  id         uuid primary key,
  case_id    uuid not null references public.cases (id) on delete cascade,
  sender     text not null default 'staff' check (sender in ('reporter', 'staff')),
  author_id  text default auth.uid() references public.staff (user_id) on delete set null,
  gen        int  not null check (gen >= 1),
  body_ct    text not null check (body_ct ~ '^v1\.[0-9]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$' and length(body_ct) <= 60000),
  created_at timestamptz not null default now(),
  check ((sender = 'staff') = (author_id is not null))
);
create index messages_case_idx on public.messages (case_id, created_at);
alter table public.messages enable row level security;

-- 本文の鍵を持つ（full・redacted）案件だけ。policy の中で case_members を読むと再帰になるので private の関数で
create function private.my_body_case_ids() returns setof uuid
  language sql stable security definer set search_path = ''
  as $$ select case_id from public.case_members where user_id = (select auth.uid()) and scope in ('full', 'redacted') $$;
revoke execute on function private.my_body_case_ids() from public;
grant execute on function private.my_body_case_ids() to authenticated;

create policy "messages_select_body_member" on public.messages for select to authenticated
  using (case_id in (select private.my_body_case_ids()));
-- 書けるのは担当者として自分の名前でだけ。世代は案件の今の世代に合わせる（古い鍵で書かせない）
create policy "messages_insert_body_member" on public.messages for insert to authenticated
  with check (
    sender = 'staff'
    and author_id = (select auth.uid())
    and case_id in (select private.my_body_case_ids())
    and gen = (select c.key_gen from public.cases c where c.id = case_id)
  );
grant select (id, case_id, sender, author_id, gen, body_ct, created_at) on public.messages to authenticated;
grant insert (id, case_id, gen, body_ct) on public.messages to authenticated;   -- sender と author_id は既定値で決まる

-- ---------- 報告者 ----------
create function public.reporter_messages(p_receipt_hash text)
  returns table (id uuid, sender text, gen int, body_ct text, created_at timestamptz)
  language sql stable security definer set search_path = ''
  as $$
    select m.id, m.sender, m.gen, m.body_ct, m.created_at
    from public.messages m join public.cases c on c.id = m.case_id
    where c.receipt_hash = p_receipt_hash
    order by m.created_at, m.id
  $$;
revoke execute on function public.reporter_messages(text) from public;
grant execute on function public.reporter_messages(text) to anon, authenticated;

create function public.reporter_post_message(p_receipt_hash text, p_id uuid, p_gen int, p_body_ct text)
  returns uuid
  language plpgsql security definer set search_path = ''
  as $$
declare
  c_id uuid;
  c_gen int;
  c_status text;
begin
  select c.id, c.key_gen, c.status into c_id, c_gen, c_status from public.cases c where c.receipt_hash = p_receipt_hash;
  if c_id is null then
    raise exception '案件が見つかりません' using errcode = '22023';
  end if;
  if c_status = 'closed' then
    raise exception '終了した案件には書けません' using errcode = '22023';
  end if;
  if p_gen is distinct from c_gen then
    raise exception '鍵の世代が合いません' using errcode = '22023';
  end if;
  insert into public.messages (id, case_id, sender, author_id, gen, body_ct)
  values (p_id, c_id, 'reporter', null, p_gen, p_body_ct);
  return p_id;
end
$$;
revoke execute on function public.reporter_post_message(text, uuid, int, text) from public;
grant execute on function public.reporter_post_message(text, uuid, int, text) to anon, authenticated;

-- 添付の画像（attachments）
--
-- 画像は報告者のブラウザの中で、撮影情報（位置・機種・日時など）を消すために描き直して JPEG にし、
-- 案件の body の鍵で暗号化してから送る（packages/image-clean、@nip/case-crypto の 'attachment'）。サーバーには暗号文だけが届く。
-- ファイルの置き場は新しく作らず、データベースに暗号文の文字列として置く（1枚 約1.5MB まで、1案件3枚まで）。
--
-- 表は private スキーマに置き、API から直接は読み書きできない。出し入れは次の関数だけ：
--   報告者：reporter_add_attachment（足す）、reporter_attachments（自分の案件の分を読む）
--   担当者：staff_attachment_list（一覧。暗号文なし）、staff_attachment（1枚。開くたびに操作履歴に残る）
-- 担当者で読めるのは本文の鍵を持つメンバー（full・redacted）だけ。summary のメンバーには一覧も返さない。

create table private.case_attachments (
  id         uuid primary key,
  case_id    uuid not null references public.cases (id) on delete cascade,
  gen        int  not null check (gen >= 1),
  mime       text not null check (mime = 'image/jpeg'),
  size       int  not null check (size between 1 and 1500000),       -- 暗号化する前の大きさ（バイト）
  body_ct    text not null check (length(body_ct) <= 2100000
                                  and body_ct ~ '^v1\.[0-9]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$'),
  created_at timestamptz not null default now()
);
create index case_attachments_case_idx on private.case_attachments (case_id, created_at);
alter table private.case_attachments enable row level security;   -- 方針なし：定義者の関数からだけ触る
revoke all on private.case_attachments from public, anon, authenticated;

alter table private.access_log drop constraint access_log_action_check;
alter table private.access_log add constraint access_log_action_check
  check (action in ('open', 'messages', 'member_add', 'member_remove', 'deadline', 'attachment'));

-- ---------- 報告者が足す（受付番号のハッシュと証明。回数の制限つき） ----------
create function public.reporter_add_attachment(p_receipt_hash text, p_proof text, p_id uuid, p_gen int, p_size int, p_body_ct text)
  returns uuid
  language plpgsql security definer set search_path = ''
  as $$
declare
  c_id uuid := private.reporter_check(p_receipt_hash, p_proof);
  c_gen int;
  c_status text;
begin
  if c_id is null then
    return null;   -- 間違いの記録を残すため、例外にせず null を返す（reporter_post_message と同じ）
  end if;
  select c.key_gen, c.status into c_gen, c_status from public.cases c where c.id = c_id;
  if c_status = 'closed' then
    raise exception 'closed case' using errcode = '22023';
  end if;
  if p_gen is distinct from c_gen then
    raise exception 'key generation mismatch' using errcode = '22023';
  end if;
  if (select count(*) from private.case_attachments a where a.case_id = c_id) >= 3 then
    raise exception 'too many attachments' using errcode = '22023';
  end if;
  perform private.take('reporter_attach', c_id::text, 10, interval '1 hour');
  insert into private.case_attachments (id, case_id, gen, mime, size, body_ct)
  values (p_id, c_id, p_gen, 'image/jpeg', p_size, p_body_ct);
  return p_id;
end
$$;
revoke execute on function public.reporter_add_attachment(text, text, uuid, int, int, text) from public;
grant execute on function public.reporter_add_attachment(text, text, uuid, int, int, text) to anon, authenticated;

-- ---------- 報告者が自分の案件の添付を読む ----------
create function public.reporter_attachments(p_receipt_hash text, p_proof text)
  returns table (id uuid, gen int, size int, body_ct text, created_at timestamptz)
  language plpgsql security definer set search_path = ''
  as $$
declare
  c_id uuid := private.reporter_check(p_receipt_hash, p_proof);
begin
  return query
    select a.id, a.gen, a.size, a.body_ct, a.created_at
    from private.case_attachments a where a.case_id = c_id
    order by a.created_at, a.id;
end
$$;
revoke execute on function public.reporter_attachments(text, text) from public;
grant execute on function public.reporter_attachments(text, text) to anon, authenticated;

-- ---------- 担当者：一覧（暗号文なし。記録しない） ----------
create function public.staff_attachment_list(p_case_id uuid)
  returns table (id uuid, size int, created_at timestamptz)
  language sql stable security definer set search_path = ''
  as $$
    select a.id, a.size, a.created_at
    from private.case_attachments a
    where a.case_id = p_case_id and p_case_id in (select private.my_body_case_ids())
    order by a.created_at, a.id
  $$;
revoke execute on function public.staff_attachment_list(uuid) from public;
grant execute on function public.staff_attachment_list(uuid) to authenticated;

-- ---------- 担当者：1枚を開く（開くたびに操作履歴に残る） ----------
create function public.staff_attachment(p_case_id uuid, p_id uuid)
  returns table (id uuid, gen int, body_ct text)
  language plpgsql security definer set search_path = ''
  as $$
declare
  me text := (select auth.uid());
begin
  if me is null or p_case_id not in (select private.my_body_case_ids())
     or not exists (select 1 from private.case_attachments a where a.id = p_id and a.case_id = p_case_id) then
    return;   -- 本文の鍵を持つメンバーでなければ何も返さず、記録もしない
  end if;
  insert into private.access_log (case_id, user_id, display_name, action, detail)
  values (p_case_id, me, coalesce((select s.display_name from public.staff s where s.user_id = me), '?'),
          'attachment', upper(left(p_id::text, 8)));
  return query
    select a.id, a.gen, a.body_ct from private.case_attachments a where a.id = p_id and a.case_id = p_case_id;
end
$$;
revoke execute on function public.staff_attachment(uuid, uuid) from public;
grant execute on function public.staff_attachment(uuid, uuid) to authenticated;

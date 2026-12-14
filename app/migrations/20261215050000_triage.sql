-- 振り分けの下書き（AI）
--
-- 通報者が「窓口向けの下書きを作る」を選んだときだけ、送る直前に AI に1回渡して下書きをもらう（/api/triage）。
-- 下書きは通報者のブラウザが本文の鍵（世代1）で暗号化し、通報を受け付けた後にここへ置く。サーバーは中身を見ない。
-- 読めるのは本文の鍵を持つメンバー（全文・氏名を伏せる）。要約のみ・メンバーでない人・役員には返さない。
-- 決めるのは担当者。下書きは案件の種類や期限を変えない。

create table private.case_triage (
  case_id    uuid primary key references public.cases (id) on delete cascade,
  gen        int not null,
  triage_ct  text not null check (length(triage_ct) <= 8000 and triage_ct ~ '^v1\.[0-9]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$'),
  created_at timestamptz not null default now()
);
alter table private.case_triage enable row level security;   -- 方針なし：定義者の関数からだけ触る
revoke all on private.case_triage from public, anon, authenticated;

-- 通報者：1案件に1回だけ置ける（置き直せない）。置けたら true
create function public.reporter_set_triage(p_receipt_hash text, p_proof text, p_triage_ct text)
  returns boolean
  language plpgsql security definer set search_path = ''
  as $$
declare
  c_id uuid := private.reporter_check(p_receipt_hash, p_proof);
  c_gen int;
begin
  if c_id is null then
    return false;
  end if;
  select c.key_gen into c_gen from public.cases c where c.id = c_id;
  if split_part(p_triage_ct, '.', 2) !~ '^[0-9]+$' or split_part(p_triage_ct, '.', 2)::int <> c_gen then
    raise exception 'triage must be encrypted with the current key generation' using errcode = '22023';
  end if;
  insert into private.case_triage (case_id, gen, triage_ct) values (c_id, c_gen, p_triage_ct)
  on conflict (case_id) do nothing;
  return found;
end
$$;
revoke execute on function public.reporter_set_triage(text, text, text) from public;
grant execute on function public.reporter_set_triage(text, text, text) to anon, authenticated;

-- 担当者：本文の鍵を持つメンバーだけ。案件を開いたことは open_case で記録済みなので、ここでは記録しない
create function public.staff_triage(p_case_id uuid)
  returns table (triage_ct text, created_at timestamptz)
  language sql stable security definer set search_path = ''
  as $$
    select t.triage_ct, t.created_at from private.case_triage t
    where t.case_id = p_case_id and t.case_id in (select private.my_body_case_ids())
  $$;
revoke execute on function public.staff_triage(uuid) from public;
grant execute on function public.staff_triage(uuid) to authenticated;

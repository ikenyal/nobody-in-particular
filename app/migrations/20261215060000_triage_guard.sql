-- 振り分けの下書きの受け付けを絞る（セキュリティレビューの指摘）
--   ・閉じた案件には付けられない（reporter_add_attachment と同じ）
--   ・通報を受け付けてから 10 分以内だけ（送信の直後に付ける前提。後から差し替えた下書きを混ぜさせない）
--   ・回数の上限（案件ごと 1時間 10 回）
create or replace function public.reporter_set_triage(p_receipt_hash text, p_proof text, p_triage_ct text)
  returns boolean
  language plpgsql security definer set search_path = ''
  as $$
declare
  c_id uuid := private.reporter_check(p_receipt_hash, p_proof);
  c_gen int;
  c_status text;
  c_created timestamptz;
begin
  if c_id is null then
    return false;
  end if;
  perform private.take('reporter_triage', c_id::text, 10, interval '1 hour');
  select c.key_gen, c.status, c.created_at into c_gen, c_status, c_created from public.cases c where c.id = c_id;
  if c_status = 'closed' then
    raise exception 'case is closed' using errcode = '22023';
  end if;
  if now() > c_created + interval '10 minutes' then
    raise exception 'the triage draft can only be attached right after sending' using errcode = '22023';
  end if;
  if split_part(p_triage_ct, '.', 2) !~ '^[0-9]+$' or split_part(p_triage_ct, '.', 2)::int <> c_gen then
    raise exception 'triage must be encrypted with the current key generation' using errcode = '22023';
  end if;
  insert into private.case_triage (case_id, gen, triage_ct) values (c_id, c_gen, p_triage_ct)
  on conflict (case_id) do nothing;
  return found;
end
$$;

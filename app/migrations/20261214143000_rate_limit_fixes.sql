-- 回数の制限の直し（20261214140000 へのセキュリティレビュー、2026-12-14）
--
-- 1) 証明の間違いによる締め出し：受付番号を知る人がわざと10回間違えると、本物の報告者も15分止まっていた。
--    合言葉は 100bit の乱数なので、締め出しは守りにならない。正しい証明はいつも通し、
--    間違いが続いたときに止めるのは「間違った証明の呼び出し」だけにする。
--    受付番号ごとの1分60回も、証明が合った呼び出しだけで数える（間違いで本物の枠を食わせない）。
-- 2) 報告を出す全体の上限（1分30件・1時間300件）は、荒らしが使い切ると本物の報告も出せなくなる。
--    費用と荒らしの歯止めとして残しつつ、1分120件・1時間2000件に上げる。

create or replace function private.reporter_check(p_receipt_hash text, p_proof text) returns uuid
  language plpgsql security definer set search_path = ''
  as $$
declare
  c_id uuid;
  v text;
  given text;
begin
  if p_receipt_hash is null or p_receipt_hash !~ '^[0-9a-f]{64}$'
     or p_proof is null or p_proof !~ '^[0-9a-f]{64}$' then
    return null;
  end if;

  select c.id, c.reporter_verifier into c_id, v from public.cases c where c.receipt_hash = p_receipt_hash;
  if c_id is null then
    return null;
  end if;
  given := encode(sha256(convert_to(p_proof, 'UTF8')), 'hex');
  if v is null then
    update public.cases set reporter_verifier = given where id = c_id;   -- 20261214140000 より前の案件だけ
    v := given;
  end if;

  if v = given then
    -- 正しい証明：間違いの記録に関係なく通す。数えるのは証明が合った呼び出しだけ
    perform private.take('reporter', p_receipt_hash, 60, interval '1 minute');
    return c_id;
  end if;

  -- 間違った証明：続いていれば止める（止まるのは間違った呼び出しだけ）
  if (select count(*) from private.rate_hits h
      where h.bucket = 'reporter_fail' and h.k = p_receipt_hash and h.at > now() - interval '15 minutes') >= 10 then
    raise exception 'locked for a while' using errcode = 'NIP01';
  end if;
  insert into private.rate_hits (bucket, k) values ('reporter_fail', p_receipt_hash);
  return null;
end
$$;
revoke execute on function private.reporter_check(text, text) from public;

create or replace function public.submit_case(
  p_id uuid, p_kind text, p_receipt_hash text, p_reporter_proof text,
  p_report_body_ct text, p_summary_ct text, p_reporter_name_ct text,
  p_members jsonb, p_secret_grant jsonb, p_recovery_grant jsonb
) returns uuid
  language plpgsql security definer set search_path = ''
  as $$
declare
  m jsonb;
  n int;
  has_recovery boolean;
begin
  -- 全体の上限は、費用と荒らしの歯止めとして高めに置く（本物の報告を止めにくくする）。
  -- 呼び出し元ごとの制限は WAF の役目（docs/crypto.md）
  perform private.take('submit', 'all', 120, interval '1 minute');
  perform private.take('submit_hour', 'all', 2000, interval '1 hour');

  if p_reporter_proof is null or p_reporter_proof !~ '^[0-9a-f]{64}$' then
    raise exception '報告者の証明が要ります' using errcode = '22023';
  end if;
  if p_members is null or jsonb_typeof(p_members) <> 'array' then
    raise exception '振り分け先が要ります' using errcode = '22023';
  end if;
  n := jsonb_array_length(p_members);
  if n < 1 or n > 10 then
    raise exception '振り分け先は1〜10人です' using errcode = '22023';
  end if;

  insert into public.cases (id, kind, receipt_hash, reporter_verifier, report_body_ct, summary_ct, reporter_name_ct)
  values (p_id, p_kind, p_receipt_hash, encode(sha256(convert_to(p_reporter_proof, 'UTF8')), 'hex'),
          p_report_body_ct, p_summary_ct, p_reporter_name_ct);

  for m in select * from jsonb_array_elements(p_members) loop
    if not exists (select 1 from public.staff s join public.member_keys k on k.user_id = s.user_id
                   where s.user_id = m ->> 'user_id' and s.role = 'intake') then
      raise exception '振り分け先が窓口の担当者ではありません' using errcode = '22023';
    end if;
    if m -> 'grant' ->> 'kind' is distinct from 'member'
       or m -> 'grant' ->> 'caseId' is distinct from p_id::text
       or (m -> 'grant' ->> 'gen')::int is distinct from 1
       or m -> 'grant' ->> 'scope' is distinct from m ->> 'scope' then
      raise exception '配布の中身が案件と合いません' using errcode = '22023';
    end if;
    insert into public.case_members (case_id, user_id, scope) values (p_id, m ->> 'user_id', m ->> 'scope');
    insert into public.case_grants (case_id, gen, kind, user_id, scope, grant_data)
    values (p_id, 1, 'member', m ->> 'user_id', m ->> 'scope', m -> 'grant');
  end loop;

  if p_secret_grant ->> 'kind' is distinct from 'secret'
     or p_secret_grant ->> 'caseId' is distinct from p_id::text
     or (p_secret_grant ->> 'gen')::int is distinct from 1 then
    raise exception '報告者用の配布が要ります' using errcode = '22023';
  end if;
  insert into public.case_grants (case_id, gen, kind, scope, grant_data) values (p_id, 1, 'secret', 'full', p_secret_grant);

  select exists (select 1 from public.recovery_key) into has_recovery;
  if has_recovery then
    if p_recovery_grant ->> 'kind' is distinct from 'recovery'
       or p_recovery_grant ->> 'caseId' is distinct from p_id::text
       or (p_recovery_grant ->> 'gen')::int is distinct from 1
       or p_recovery_grant ->> 'scope' is distinct from 'full' then
      raise exception '復旧用の配布が要ります' using errcode = '22023';
    end if;
    insert into public.case_grants (case_id, gen, kind, scope, grant_data) values (p_id, 1, 'recovery', 'full', p_recovery_grant);
  end if;

  return p_id;
end
$$;

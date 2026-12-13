-- 報告者の証明と回数の制限
--
-- 1) これまで報告者の呼び出し（reporter_case / reporter_messages / reporter_post_message）は、
--    受付番号のハッシュだけで通っていた。受付番号を知る人（画面をのぞいた人、メモを拾った人）は、
--    合言葉を知らなくても暗号文と書き込みの口に届いた（docs/crypto.md の最後の節）。
--    これからは、受付番号と合言葉から作る「証明」（case-crypto の reporterProof）も送り、
--    サーバーはその SHA-256（reporter_verifier）と照らし合わせる。サーバーは証明そのものを持たない。
-- 2) 回数の制限：DB の中では呼び出し元のアドレスが分からないため、
--    ・報告者の呼び出しは受付番号ごと（1分に60回）、証明の間違いは受付番号ごとに15分で10回まで
--    ・報告者の書き込みは案件ごとに1時間30件
--    ・報告を出すのは全体で1分30件・1時間300件（費用と荒らしの歯止め。アドレスごとの制限は WAF の役目）
--
-- この変更より前に出した案件は reporter_verifier が空。最初に開いた人の証明を登録する（preview の試験データ用）。
-- 本番にはこの変更より前の案件が無いので、この扱いは本番では起きない。

alter table public.cases
  add column reporter_verifier text check (reporter_verifier ~ '^[0-9a-f]{64}$');
-- 担当者には見せない（cases の SELECT は列ごとの付与で、この列は付与しない）

-- ---------- 回数の記録 ----------
create table private.rate_hits (
  bucket text not null,
  k      text not null,
  at     timestamptz not null default now()
);
create index rate_hits_lookup_idx on private.rate_hits (bucket, k, at);
alter table private.rate_hits enable row level security;   -- 方針なし：定義者の関数からだけ触る
revoke all on private.rate_hits from public, anon, authenticated;

-- p_max 回を超えていれば止める。超えていなければ1回を記録する。
create function private.take(p_bucket text, p_key text, p_max int, p_window interval) returns void
  language plpgsql security definer set search_path = ''
  as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(p_bucket || ':' || p_key, 0));
  if (select count(*) from private.rate_hits h
      where h.bucket = p_bucket and h.k = p_key and h.at > now() - p_window) >= p_max then
    raise exception 'rate limited: %', p_bucket using errcode = 'NIP02';
  end if;
  insert into private.rate_hits (bucket, k) values (p_bucket, p_key);
  -- 古い記録はときどき消す（全部の呼び出しで消すと遅くなるため）
  if random() < 0.02 then
    delete from private.rate_hits h where h.at < now() - interval '1 day';
  end if;
end
$$;
revoke execute on function private.take(text, text, int, interval) from public;

-- ---------- 報告者の確かめ ----------
-- 合えば案件 ID、合わなければ null。間違いは記録する（そのため例外にしない：例外だと記録も取り消される）。
create function private.reporter_check(p_receipt_hash text, p_proof text) returns uuid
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
  if (select count(*) from private.rate_hits h
      where h.bucket = 'reporter_fail' and h.k = p_receipt_hash and h.at > now() - interval '15 minutes') >= 10 then
    raise exception 'locked for a while' using errcode = 'NIP01';
  end if;
  perform private.take('reporter', p_receipt_hash, 60, interval '1 minute');

  select c.id, c.reporter_verifier into c_id, v from public.cases c where c.receipt_hash = p_receipt_hash;
  if c_id is null then
    return null;
  end if;
  given := encode(sha256(convert_to(p_proof, 'UTF8')), 'hex');
  if v is null then
    update public.cases set reporter_verifier = given where id = c_id;   -- この変更より前の案件だけ
    return c_id;
  end if;
  if v = given then
    return c_id;
  end if;
  insert into private.rate_hits (bucket, k) values ('reporter_fail', p_receipt_hash);
  return null;
end
$$;
revoke execute on function private.reporter_check(text, text) from public;

-- ---------- 報告者の呼び出しを、証明つきのものに入れ替える ----------
drop function public.reporter_case(text);
drop function public.reporter_messages(text);
drop function public.reporter_post_message(text, uuid, int, text);

create function public.reporter_case(p_receipt_hash text, p_proof text)
  returns table (id uuid, kind text, status text, created_at timestamptz,
                 report_body_ct text, summary_ct text, reporter_name_ct text, secret_grant jsonb)
  language plpgsql security definer set search_path = ''
  as $$
declare
  c_id uuid := private.reporter_check(p_receipt_hash, p_proof);
begin
  return query
    select c.id, c.kind, c.status, c.created_at, c.report_body_ct, c.summary_ct, c.reporter_name_ct, g.grant_data
    from public.cases c
    join public.case_grants g on g.case_id = c.id and g.kind = 'secret' and g.gen = 1
    where c.id = c_id;
end
$$;
revoke execute on function public.reporter_case(text, text) from public;
grant execute on function public.reporter_case(text, text) to anon, authenticated;

create function public.reporter_messages(p_receipt_hash text, p_proof text)
  returns table (id uuid, sender text, gen int, body_ct text, created_at timestamptz)
  language plpgsql security definer set search_path = ''
  as $$
declare
  c_id uuid := private.reporter_check(p_receipt_hash, p_proof);
begin
  return query
    select m.id, m.sender, m.gen, m.body_ct, m.created_at
    from public.messages m
    where m.case_id = c_id
    order by m.created_at, m.id;
end
$$;
revoke execute on function public.reporter_messages(text, text) from public;
grant execute on function public.reporter_messages(text, text) to anon, authenticated;

create function public.reporter_post_message(p_receipt_hash text, p_proof text, p_id uuid, p_gen int, p_body_ct text)
  returns uuid
  language plpgsql security definer set search_path = ''
  as $$
declare
  c_id uuid := private.reporter_check(p_receipt_hash, p_proof);
  c_gen int;
  c_status text;
begin
  if c_id is null then
    -- 間違いの記録を残すため、例外にせず null を返す
    return null;
  end if;
  select c.key_gen, c.status into c_gen, c_status from public.cases c where c.id = c_id;
  if c_status = 'closed' then
    raise exception '終了した案件には書けません' using errcode = '22023';
  end if;
  if p_gen is distinct from c_gen then
    raise exception '鍵の世代が合いません' using errcode = '22023';
  end if;
  perform private.take('reporter_post', c_id::text, 30, interval '1 hour');
  insert into public.messages (id, case_id, sender, author_id, gen, body_ct)
  values (p_id, c_id, 'reporter', null, p_gen, p_body_ct);
  return p_id;
end
$$;
revoke execute on function public.reporter_post_message(text, text, uuid, int, text) from public;
grant execute on function public.reporter_post_message(text, text, uuid, int, text) to anon, authenticated;

-- ---------- 報告を出す：証明の登録と、全体の回数の制限 ----------
-- 中身の確かめは 20261213202809 の submit_case と同じ。引数に p_reporter_proof を足した。
drop function public.submit_case(uuid, text, text, text, text, text, jsonb, jsonb, jsonb);

create function public.submit_case(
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
  perform private.take('submit', 'all', 30, interval '1 minute');
  perform private.take('submit_hour', 'all', 300, interval '1 hour');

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
revoke execute on function public.submit_case(uuid, text, text, text, text, text, text, jsonb, jsonb, jsonb) from public;
grant execute on function public.submit_case(uuid, text, text, text, text, text, text, jsonb, jsonb, jsonb) to anon, authenticated;

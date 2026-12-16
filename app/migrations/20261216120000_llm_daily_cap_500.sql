-- AI の1日の上限を 1500 → 500 に下げる。
-- 無料プランのサーバーの計算の枠（アカウント全体で月 5 vCPU 時間、ビルドと共用）は、使い切ると翌月まで止まる。
-- 1回の呼び出しは実測で約 0.5 秒の CPU。1500回が毎日続くと月 6 時間を超えるが、500回なら約 2 時間で済む（docs/evidence/24-keepalive.md）。
create or replace function public.llm_take(p_token text) returns void
  language plpgsql security definer set search_path = ''
  as $$
begin
  if p_token is null or length(p_token) > 200
     or encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
        is distinct from (select t.sha256_hex from private.server_tokens t where t.name = 'llm_quota') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  perform private.take('llm', 'minute', 30, interval '1 minute');
  perform private.take('llm', 'hour', 300, interval '1 hour');
  perform private.take('llm', 'day', 500, interval '1 day');
end
$$;

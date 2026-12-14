-- llm_take はサーバー（/api/meter/assist）だけが呼べるようにする（セキュリティレビューの指摘）。
-- 公開の鍵で直接呼ぶと、Bedrock を呼ばずに1日の上限を使い切れたため。
-- サーバーは秘密の変数 LLM_QUOTA_TOKEN を送る。DB に置くのはそのハッシュだけ（値そのものはどこにも書かない）。
create table private.server_tokens (
  name text primary key,
  sha256_hex text not null check (sha256_hex ~ '^[0-9a-f]{64}$')
);
insert into private.server_tokens (name, sha256_hex) values ('llm_quota', 'bc1020e6c141977811ca594d0d1fc8ef6f5aa41f3e9e63a76ffab8e07900c408');

drop function public.llm_take();
create function public.llm_take(p_token text) returns void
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
  perform private.take('llm', 'day', 1500, interval '1 day');
end
$$;
revoke execute on function public.llm_take(text) from public;
grant execute on function public.llm_take(text) to anon;

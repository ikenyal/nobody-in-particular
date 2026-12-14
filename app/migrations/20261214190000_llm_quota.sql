-- メーターの AI 補い（/api/meter/assist）の回数の上限。サーバーの口が Bedrock を呼ぶ前に呼ぶ。
-- 誰が呼んだか（IP など）は記録しない：「この IP が何時に AI を使った」が残ると、通報の時刻と突き合わせられるため。
-- 全体の上限だけ。あふれても規則だけの判定に戻るだけで、通報は止まらない。費用の上限も兼ねる。
create function public.llm_take() returns void
  language plpgsql security definer set search_path = ''
  as $$
begin
  perform private.take('llm', 'minute', 30, interval '1 minute');
  perform private.take('llm', 'hour', 300, interval '1 hour');
  perform private.take('llm', 'day', 1500, interval '1 day');
end
$$;
revoke execute on function public.llm_take() from public;
grant execute on function public.llm_take() to anon, authenticated;

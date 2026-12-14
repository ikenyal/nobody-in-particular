-- メーターの人数は、ブラウザの中で数える（打っている途中の手がかりをサーバーに送らないため）。
-- 代わりに「5人未満を伏せた、全組み合わせの人数の表」を1回で返す。
-- 180 通り（部署5×拠点4×勤務帯3×在籍3、それぞれ「指定なし」を含む）。meter_k を全部呼べば同じものが集まるので、
-- 表を渡しても meter_k より多くは漏れない。meter_k は手がかりを送る形なので、呼べないようにする。

revoke execute on function public.meter_k(jsonb) from anon, authenticated;

create function public.meter_table() returns jsonb
  language plpgsql security definer set search_path = ''
  as $$
declare
  out jsonb;
begin
  -- ページを開いたときに1回だけ呼ばれる。全体の上限は保険（あふれてもメーターが出ないだけで、通報は止まらない）
  perform private.take('meter_table', 'all', 20000, interval '1 minute');
  with cells as (
    select dept, site, shift, tenure, count(*)::int as n
    from private.roster
    group by cube (dept, site, shift, tenure)
  )
  select jsonb_build_object(
           'total', (select count(*) from private.roster),
           'cells', jsonb_agg(jsonb_build_object(
             'dept', dept, 'site', site, 'shift', shift, 'tenure', tenure,
             'k', case when n < 5 then null else n end)))
    into out
  from cells;
  return out;
end
$$;
revoke execute on function public.meter_table() from public;
grant execute on function public.meter_table() to anon, authenticated;

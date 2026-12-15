-- 人数の表から、5人未満の組の人数を引き算で戻せないようにする。
--
-- これまでの表（20261214180000）は、5人未満だけを null にし、ほかは正確な人数で返していた。
-- 合計から引くと、伏せた 74 か所がすべて1つの値に決まった（線形計画で確認。docs/evidence/25-review.md）。
-- 直し方：
--   1) 5人未満の行は返さない（0人の組と区別できないようにする。null の行があるだけで「1人以上いる」と分かるため）
--   2) 残りは正確な人数でなく幅（5〜19、20〜59、60以上）の下の端を返す。全体の人数だけは正確
-- メーターの段階（赤・黄・緑）の境目は5人と20人なので、段階は変わらない。
-- 幅で足りるかは組織図しだい。組織図を入れ替えたら scripts/table-attack.py で確かめ直す。

create or replace function public.meter_table() returns jsonb
  language plpgsql security definer set search_path = ''
  as $$
declare
  out jsonb;
begin
  perform private.take('meter_table', 'all', 20000, interval '1 minute');
  with cells as (
    select dept, site, shift, tenure, count(*)::int as n,
           grouping(dept, site, shift, tenure) = 15 as is_total
    from private.roster
    group by cube (dept, site, shift, tenure)
  )
  select jsonb_build_object(
           'total', (select count(*) from private.roster),
           'bands', jsonb_build_array(5, 20, 60),
           'cells', jsonb_agg(jsonb_build_object(
             'dept', dept, 'site', site, 'shift', shift, 'tenure', tenure,
             'k', case when is_total then n when n >= 60 then 60 when n >= 20 then 20 else 5 end)))
    into out
  from cells
  where n >= 5;
  return out;
end
$$;

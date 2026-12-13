-- 特定しやすさのメーター：架空の組織図と、手がかりで絞り込んだ人数だけを返す関数。
-- 組織図はすべて架空（120人）。名前も行も外に出さない。5人未満は null（「5人未満」）にまとめる。
-- 値は英語が正本（@nip/meter の ROSTER と同じ）。

create table private.roster (
  id     int primary key,
  dept   text not null check (dept in ('Logistics', 'Sales', 'General Affairs', 'Manufacturing')),
  site   text not null check (site in ('HQ', 'Warehouse A', 'Warehouse B')),
  shift  text not null check (shift in ('Day', 'Night')),
  tenure text not null check (tenure in ('Under 1 year', '1 year or more'))
);
-- private スキーマには Data API から届かない。grant も付けない

-- 架空の組織 120 人。部署4 × 拠点3 の12通りに10人ずつ。各10人のうち2人が夜勤、3人が在籍1年未満（1人は両方）。
-- 決まった規則なので、同じ migration なら毎回同じ組織図になる
insert into private.roster (id, dept, site, shift, tenure)
select g + 1,
       (array['Logistics', 'Sales', 'General Affairs', 'Manufacturing'])[1 + (g % 4)],
       (array['HQ', 'Warehouse A', 'Warehouse B'])[1 + ((g / 4) % 3)],
       case when g / 12 in (0, 1) then 'Night' else 'Day' end,
       case when g / 12 in (1, 2, 3) then 'Under 1 year' else '1 year or more' end
from generate_series(0, 119) as g;

-- 組み合わせ（最大16件）をまとめて受け取り、いちばん小さい人数を返す。
-- 返すのは { "k": 人数 or null(5人未満), "total": 全体の人数 } だけ
create function public.meter_k(p_queries jsonb) returns jsonb
  language plpgsql security definer set search_path = ''
  as $$
declare
  q jsonb;
  n int;
  k_min int := null;
  total int;
begin
  if p_queries is null or jsonb_typeof(p_queries) <> 'array'
     or jsonb_array_length(p_queries) < 1 or jsonb_array_length(p_queries) > 16 then
    raise exception 'bad queries' using errcode = '22023';
  end if;
  for q in select * from jsonb_array_elements(p_queries) loop
    if jsonb_typeof(q) <> 'object'
       or exists (select 1 from jsonb_object_keys(q) key where key not in ('p_dept', 'p_site', 'p_shift', 'p_tenure'))
       or exists (select 1 from jsonb_each(q) e where jsonb_typeof(e.value) <> 'string' or length(e.value #>> '{}') > 40) then
      raise exception 'bad query' using errcode = '22023';
    end if;
  end loop;
  perform private.take('meter', 'all', 3000, interval '1 minute');

  select count(*)::int into total from private.roster;
  for q in select * from jsonb_array_elements(p_queries) loop
    select count(*)::int into n from private.roster r
    where (q->>'p_dept'   is null or r.dept   = q->>'p_dept')
      and (q->>'p_site'   is null or r.site   = q->>'p_site')
      and (q->>'p_shift'  is null or r.shift  = q->>'p_shift')
      and (q->>'p_tenure' is null or r.tenure = q->>'p_tenure');
    if k_min is null or n < k_min then k_min := n; end if;
  end loop;
  return jsonb_build_object('k', case when k_min < 5 then null else k_min end, 'total', total);
end
$$;
revoke execute on function public.meter_k(jsonb) from public;
grant execute on function public.meter_k(jsonb) to anon, authenticated;

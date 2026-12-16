// 2つの環境の DB から権限の定義を取り出して比べる：node scripts/permission-diff.mjs preview production
// production には権限テスト（rls-check.mjs。試験用の利用者と案件を作る）を流さない。代わりに、定義が preview と同じことを示す。
// 読むだけ。比べるもの：行ごとの制限（有効か・方針）、表と列の許可、関数（中身・実行権限・所有者の権限で動くか）、制約、トリガー
import { execFileSync } from 'node:child_process'
const Q = {
  tables: `select n.nspname s, c.relname t, c.relkind::text kind, c.relrowsecurity rls, c.relforcerowsecurity force, coalesce((select string_agg(a::text, ',' order by a::text) from unnest(c.relacl) a), '') acl from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname in ('public','private') and c.relkind in ('r','v','m','S') order by 1,2`,
  columns: `select n.nspname s, c.relname t, a.attname col, coalesce((select string_agg(x::text, ',' order by x::text) from unnest(a.attacl) x), '') acl from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace where n.nspname in ('public','private') and c.relkind = 'r' and a.attnum > 0 and not a.attisdropped order by 1,2,3`,
  policies: `select schemaname, tablename, policyname, permissive, roles::text roles, cmd, qual, with_check from pg_policies where schemaname in ('public','private') order by 1,2,3`,
  functions: `select n.nspname s, p.oid::regprocedure::text f, p.prosecdef secdef, p.proconfig::text cfg, md5(p.prosrc) body, coalesce((select string_agg(a::text, ',' order by a::text) from unnest(p.proacl) a), '') acl from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public','private') order by 1,2`,
  constraints: `select conrelid::regclass::text t, conname, pg_get_constraintdef(oid) def from pg_constraint where connamespace in ('public'::regnamespace,'private'::regnamespace) order by 1,2`,
  triggers: `select tgrelid::regclass::text t, tgname, pg_get_triggerdef(oid) def from pg_trigger where not tgisinternal order by 1,2`,
  schemas: `select nspname, coalesce((select string_agg(a::text, ',' order by a::text) from unnest(nspacl) a), '') acl from pg_namespace where nspname in ('public','private') order by 1`,
}
const [a, b] = process.argv.slice(2)
const read = (env, q) => JSON.parse(execFileSync('aws', ['amplifygen3', 'db', 'query', q, '--env', env, '--output', 'json'], { encoding: 'utf8', maxBuffer: 1 << 26 }).trim() || '[]')
let bad = 0
for (const [name, q] of Object.entries(Q)) {
  const [x, y] = [a, b].map((e) => read(e, q).map((r) => JSON.stringify(r)))
  const only = [...x.filter((r) => !y.includes(r)).map((r) => `  only ${a}: ${r}`), ...y.filter((r) => !x.includes(r)).map((r) => `  only ${b}: ${r}`)]
  console.log(`${only.length ? 'DIFF' : 'SAME'}  ${name}: ${x.length} / ${y.length}`)
  if (only.length) { bad++; console.log(only.slice(0, 10).join('\n').slice(0, 3000)) }
}
process.exit(bad ? 1 : 0)

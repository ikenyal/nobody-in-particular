// Does "rewriting leaves fewer reports that point to under 5 people" hold in companies of other shapes?
// Counts the same 180 reports (sets 1-6) in companies with random group sizes. No AI calls.
//   node eval/companies.mjs --check   the company of the app only: must give 34 and 4. Also checks the generator, without counting reports
//   node eval/companies.mjs           the measurement: 200 companies each of 50, 120 and 300 people -> eval/companies-result.json
// Everything below was fixed and committed before the first run: docs/evidence/30-company-shapes.md
import { readFileSync, writeFileSync } from 'node:fs'

const SEED = 20261223
const SIZES = [50, 120, 300]
const COMPANIES = 200
const DEPTS = ['Logistics', 'Sales', 'General Affairs', 'Manufacturing']
const SITES = ['HQ', 'Warehouse A', 'Warehouse B']
const KINDS = ['dept', 'site', 'shift', 'tenure']

const read = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'))
// "name removed": the clues marked as being about the writer. "rewritten": the clues the judge still found after the rewrites.
const reports = [1, 2, 3, 4, 5, 6].flatMap((set) => {
  const judged = read(`judged-r2-set${set}.json`).cases
  return read(set === 1 ? 'cases.json' : `cases-v${set}.json`).cases.map((c) => {
    if (!judged[c.id]) throw new Error(`set ${set} ${c.id}: no judgement`)
    return { set, removed: c.reporter, rewritten: judged[c.id].remaining }
  })
})
if (reports.length !== 180) throw new Error(`${reports.length} reports, expected 180`)

const people = (roster, clues) => {
  const groups = clues.filter((g) => KINDS.includes(g.kind))
  return roster.filter((p) => groups.every((g) => p[g.kind] === g.value)).length
}
const count = (roster, rs = reports) => {
  const removed = rs.map((r) => people(roster, r.removed))
  const rewritten = rs.map((r) => people(roster, r.rewritten))
  const under5 = (ks) => ks.filter((k) => k < 5).length
  const nobody = (ks) => ks.filter((k) => k === 0).length
  return { removed: under5(removed), rewritten: under5(rewritten), removedNobody: nobody(removed), rewrittenNobody: nobody(rewritten) }
}

// The company of the app: the same rule as in run.mjs
const appCompany = Array.from({ length: 120 }, (_, g) => ({
  dept: DEPTS[g % 4],
  site: SITES[Math.floor(g / 4) % 3],
  shift: [0, 1].includes(Math.floor(g / 12)) ? 'Night' : 'Day',
  tenure: [1, 2, 3].includes(Math.floor(g / 12)) ? 'Under 1 year' : '1 year or more',
}))

// mulberry32: a small random number generator, so that a seed gives the same companies everywhere
const generator = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
// Gamma with shape 3 = the sum of three exponential draws
const gamma3 = (rnd) => -Math.log((1 - rnd()) * (1 - rnd()) * (1 - rnd()))
const shares = (rnd, n) => {
  const w = Array.from({ length: n }, () => gamma3(rnd))
  const sum = w.reduce((a, b) => a + b, 0)
  return w.map((x) => x / sum)
}
const pick = (rnd, values, share) => {
  let u = rnd()
  for (let i = 0; i < values.length - 1; i++) { if (u < share[i]) return values[i]; u -= share[i] }
  return values.at(-1)
}
const makeCompany = (rnd, size) => {
  const dept = shares(rnd, DEPTS.length)
  const site = shares(rnd, SITES.length)
  const night = 0.1 + 0.3 * rnd()
  const recent = 0.1 + 0.25 * rnd()
  const roster = Array.from({ length: size }, () => ({
    dept: pick(rnd, DEPTS, dept),
    site: pick(rnd, SITES, site),
    shift: rnd() < night ? 'Night' : 'Day',
    tenure: rnd() < recent ? 'Under 1 year' : '1 year or more',
  }))
  return { roster, dept, site, night, recent }
}

const app = count(appCompany)
const bySet = [1, 2, 3, 4, 5, 6].map((s) => count(appCompany, reports.filter((r) => r.set === s)))
console.log(`The company of the app: ${app.removed} -> ${app.rewritten} of 180 (by set: ${bySet.map((x) => `${x.removed}->${x.rewritten}`).join(' ')})`)
if (app.removed !== 34 || app.rewritten !== 4) throw new Error('expected 34 -> 4')

if (process.argv.includes('--check')) {
  // Another seed, and only the shape of the companies: no report is counted here
  const rnd = generator(99)
  const cs = Array.from({ length: 4000 }, () => makeCompany(rnd, 120))
  const mean = (f) => cs.reduce((n, c) => n + f(c), 0) / cs.length
  const near = (name, got, want, tolerance) => {
    console.log(`${name}: ${got.toFixed(4)} (expected ${want.toFixed(4)})`)
    if (Math.abs(got - want) > tolerance) throw new Error(name)
  }
  // Shares from gamma(3) weights have mean 1/n and variance (1/n)(1-1/n)/(3n+1)
  near('department share, mean', mean((c) => c.dept[0]), 1 / 4, 0.01)
  near('department share, variance', mean((c) => (c.dept[0] - 1 / 4) ** 2), (1 / 4) * (3 / 4) / 13, 0.001)
  near('site share, mean', mean((c) => c.site[2]), 1 / 3, 0.01)
  near('site share, variance', mean((c) => (c.site[2] - 1 / 3) ** 2), (1 / 3) * (2 / 3) / 10, 0.0015)
  near('people on nights', mean((c) => c.roster.filter((p) => p.shift === 'Night').length / 120), 0.25, 0.01)
  near('people under 1 year', mean((c) => c.roster.filter((p) => p.tenure === 'Under 1 year').length / 120), 0.225, 0.01)
  near('people in the first department minus its share', mean((c) => c.roster.filter((p) => p.dept === DEPTS[0]).length / 120 - c.dept[0]), 0, 0.005)
  near('people in the last site minus its share', mean((c) => c.roster.filter((p) => p.site === SITES[2]).length / 120 - c.site[2]), 0, 0.005)
  if (Math.min(...cs.map((c) => c.night)) < 0.1 || Math.max(...cs.map((c) => c.night)) > 0.4) throw new Error('night range')
  if (Math.min(...cs.map((c) => c.recent)) < 0.1 || Math.max(...cs.map((c) => c.recent)) > 0.35) throw new Error('tenure range')
  process.exit(0)
}

// ---- The measurement ----
// Percentile with linear interpolation between the two nearest companies
const percentile = (xs, p) => {
  const v = [...xs].sort((a, b) => a - b)
  const at = (v.length - 1) * p
  return v[Math.floor(at)] + (v[Math.ceil(at)] - v[Math.floor(at)]) * (at - Math.floor(at))
}
const spread = (xs) => ({ p5: percentile(xs, 0.05), median: percentile(xs, 0.5), p95: percentile(xs, 0.95), min: Math.min(...xs), max: Math.max(...xs) })
const place = (xs, x) => ({ lower: xs.filter((v) => v < x).length, same: xs.filter((v) => v === x).length, higher: xs.filter((v) => v > x).length })
const drop = (c) => (c.removed === 0 ? null : 1 - c.rewritten / c.removed)
const pct = (x) => `${(100 * x).toFixed(1)}%`
const show = (s) => `median ${s.median} (${pct(s.median / 180)}), 5th-95th percentile ${s.p5.toFixed(1)}-${s.p95.toFixed(1)} (${pct(s.p5 / 180)}-${pct(s.p95 / 180)}), range ${s.min}-${s.max}`

const result = { seed: SEED, companiesPerSize: COMPANIES, reports: 180, app, sizes: {} }
SIZES.forEach((size, i) => {
  const rnd = generator(SEED + i) // each size has its own series
  const companies = Array.from({ length: COMPANIES }, () => count(makeCompany(rnd, size).roster))
  const removed = companies.map((c) => c.removed)
  const rewritten = companies.map((c) => c.rewritten)
  const drops = companies.map(drop).filter((d) => d !== null)
  const s = {
    removed: spread(removed), rewritten: spread(rewritten), drop: spread(drops),
    notFewer: companies.filter((c) => c.rewritten >= c.removed).length,
    nobodyMatches: { removed: spread(companies.map((c) => c.removedNobody)), rewritten: spread(companies.map((c) => c.rewrittenNobody)) },
    ...(size === 120 ? { appPlace: { removed: place(removed, app.removed), rewritten: place(rewritten, app.rewritten), drop: place(drops, drop(app)) } } : {}),
    companies: companies.map((c) => [c.removed, c.rewritten]),
  }
  result.sizes[size] = s
  console.log(`\n${size} people, ${COMPANIES} companies`)
  console.log(`  name removed: ${show(s.removed)}`)
  console.log(`  rewritten:    ${show(s.rewritten)}`)
  console.log(`  companies where rewriting did not lower the number: ${s.notFewer}; smallest drop ${pct(s.drop.min)}, median drop ${pct(s.drop.median)}`)
  console.log(`  of these, nobody at all matches (median): ${s.nobodyMatches.removed.median} -> ${s.nobodyMatches.rewritten.median}`)
  if (s.appPlace) for (const [k, p] of Object.entries(s.appPlace)) console.log(`  the company of the app, ${k}: ${p.lower} companies lower, ${p.same} the same, ${p.higher} higher`)
})
writeFileSync(new URL('companies-result.json', import.meta.url), JSON.stringify(result) + '\n')

// 抜き出し方の比較（スパイク）：ルールだけ／LLM だけ／ルール＋LLM
//   node spikes/extract-rules/eval.mjs --fetch   … preview の /api/extract を呼んで llm-runs.json に保存（要 SPIKE_URL・SPIKE_TOKEN）
//   node spikes/extract-rules/eval.mjs           … 保存済みの結果で採点だけする（呼び出しなし）
//   --v2 … サーバーのスキーマに roster_value（組織図の値を選ばせる欄）を足したあとの結果（llm-runs-v2.json）
// 採点：
//   見落とし（危険側）＝本人の手がかりが「数える」側に入っていない
//   本人扱い（安全側）＝他人の手がかりが、印なしで数えられている
//   印つき          ＝他人の手がかりが、数えられつつ「他人かも」の印が付いている（本人に聞ける）
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { extractByRules, mergeLLM, ROSTER_DICT } from './extract.mjs';

const dir = new URL('.', import.meta.url);
const { cases } = JSON.parse(readFileSync(new URL('cases.json', dir)));
const TAG = process.argv.includes('--v2') ? '-v2' : '';
const RUNS = new URL(`llm-runs${TAG}.json`, dir);
const MODELS = ['claude', 'nova'];
const N = 2;

if (process.argv.includes('--fetch')) {
  const url = process.env.SPIKE_URL, token = process.env.SPIKE_TOKEN;
  if (!url || !token) throw new Error('SPIKE_URL と SPIKE_TOKEN が要る');
  const runs = existsSync(RUNS) ? JSON.parse(readFileSync(RUNS)) : {};
  for (const m of MODELS) for (const c of cases) for (let i = 0; i < N; i++) {
    const key = `${m}/${c.id}/${i}`;
    if (runs[key]) continue;
    const r = await fetch(`${url}/api/extract`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-spike-token': token }, body: JSON.stringify({ model: m, text: c.text }) });
    const j = await r.json();
    if (!r.ok) throw new Error(`${key}: ${r.status} ${j.error}`);
    runs[key] = { model: j.model, ms: j.ms, usage: j.usage, clues: j.clues };
    process.stderr.write(`${key} ${j.ms}ms\n`);
  }
  writeFileSync(RUNS, JSON.stringify(runs, null, 1));
}

const runs = existsSync(RUNS) ? JSON.parse(readFileSync(RUNS)) : {};

/** 手がかりを照合用のキーにする。dept/site/shift/tenure は値まで、datetime/alone は種類だけ */
function norm(c) {
  let kind = c.kind === 'role' ? 'dept' : c.kind;
  let value = c.value;
  if (ROSTER_DICT[kind]) {
    const hit = Object.entries(ROSTER_DICT[kind]).find(([v]) => v === c.roster_value)
      ?? Object.entries(ROSTER_DICT[kind]).find(([v, ws]) => v === value || ws.includes(value) || ws.some((w) => (c.quote ?? '').includes(w)));
    if (!hit) return null;
    value = hit[0];
  } else if (kind === 'tenure' && ['1年未満', '1年以上'].includes(c.roster_value)) {
    value = c.roster_value;
  } else if (kind === 'tenure') {
    const t = extractByRules(`${c.quote ?? ''} ${c.value ?? ''}`).find((x) => x.kind === 'tenure');
    value = t ? t.value : '?';
  } else if (kind === 'datetime' || kind === 'alone') {
    value = undefined;
  } else return null;
  return { key: value === undefined ? kind : `${kind}=${value}`, kind, value, maybeOther: !!c.maybeOther };
}
const goldKey = (g) => (g.value === undefined ? g.kind : `${g.kind}=${g.value}`);
const tenureMatch = (counted, g) => g.kind === 'tenure' && counted.some((k) => k.kind === 'tenure' && k.value === '?');

function score(c, counted) {
  const keys = new Set(counted.map((k) => k.key));
  const has = (g) => keys.has(goldKey(g)) || tenureMatch(counted, g);
  const missed = c.reporter.filter((g) => !has(g)).map(goldKey);
  const others = c.other.filter(has);
  const flagged = others.filter((g) => counted.find((k) => k.key === goldKey(g))?.maybeOther).map(goldKey);
  const asReporter = others.map(goldKey).filter((k) => !flagged.includes(k));
  return { missed, asReporter, flagged };
}

const methods = {
  'ルールだけ': (c) => extractByRules(c.text).filter((x) => x.counted).map(norm).filter(Boolean),
};
for (const m of MODELS) for (let i = 0; i < N; i++) {
  methods[`${m}#${i + 1} だけ`] = (c) => {
    const r = runs[`${m}/${c.id}/${i}`]; if (!r) return null;
    // LLM だけ：LLM が「本人」と言ったものだけを数える（LLM に判断を任せた場合）
    return r.clues.filter((x) => x.about === 'reporter').map(norm).filter(Boolean);
  };
  methods[`ルール＋${m}#${i + 1}`] = (c) => {
    const r = runs[`${m}/${c.id}/${i}`]; if (!r) return null;
    return mergeLLM(c.text, extractByRules(c.text), r.clues).clues.filter((x) => x.counted).map(norm).filter(Boolean);
  };
}

const goldTotal = cases.reduce((n, c) => n + c.reporter.length, 0);
const otherTotal = cases.reduce((n, c) => n + c.other.length, 0);
console.log(`件数 ${cases.length}、本人の手がかり ${goldTotal}、他人の手がかり ${otherTotal}\n`);
console.log('方法\t見落とし（危険側）\t他人を本人扱い（安全側）\t他人に印つき\t見落とした手がかり');
for (const [name, f] of Object.entries(methods)) {
  let miss = 0, asR = 0, flg = 0, list = [], skipped = false;
  for (const c of cases) {
    const counted = f(c); if (!counted) { skipped = true; break; }
    const s = score(c, counted);
    miss += s.missed.length; asR += s.asReporter.length; flg += s.flagged.length;
    list.push(...s.missed.map((k) => `${c.id}:${k}`));
  }
  if (skipped) continue;
  console.log(`${name}\t${miss}/${goldTotal}\t${asR}/${otherTotal}\t${flg}/${otherTotal}\t${list.join(' ')}`);
}

// 揺れ：同じモデルの1回目と2回目で、本人扱いの手がかりの集合が違った件数
for (const m of MODELS) {
  const a = methods[`${m}#1 だけ`], b = methods[`${m}#2 だけ`];
  if (!runs[`${m}/${cases[0].id}/1`]) continue;
  const diff = cases.filter((c) => JSON.stringify(a(c).map((k) => k.key).sort()) !== JSON.stringify(b(c).map((k) => k.key).sort())).map((c) => c.id);
  const ms = cases.flatMap((c) => [0, 1].map((i) => runs[`${m}/${c.id}/${i}`].ms));
  const tin = cases.flatMap((c) => [0, 1].map((i) => runs[`${m}/${c.id}/${i}`].usage?.inputTokens ?? 0));
  const tout = cases.flatMap((c) => [0, 1].map((i) => runs[`${m}/${c.id}/${i}`].usage?.outputTokens ?? 0));
  const avg = (xs) => Math.round(xs.reduce((s, x) => s + x, 0) / xs.length);
  console.log(`\n${m}：1回目と2回目で結果が違った ${diff.length}/${cases.length} 件 ${diff.join(' ')}　平均 ${avg(ms)}ms、入力 ${avg(tin)}／出力 ${avg(tout)} トークン`);
}

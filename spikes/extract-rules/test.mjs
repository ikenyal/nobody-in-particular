// node --test spikes/extract-rules/test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractByRules, mergeLLM, toRosterQueries } from './extract.mjs';

const S1 = '先週の火曜の夜勤で、倉庫Aの物流の同僚から怒鳴られた。異動してきたばかりの私しかその場にいなかった。（架空）';
const brief = (cs) => cs.map((c) => `${c.kind}=${c.value}${c.maybeOther ? '(他人?)' : ''}${c.source === 'llm' ? '[llm]' : ''}`);

test('S1：スパイクで LLM に渡した文。6種類を拾い、同僚の部署には印だけ付ける', () => {
  const cs = extractByRules(S1);
  assert.deepEqual(brief(cs), ['datetime=先週の火曜の夜勤', 'shift=夜勤', 'site=倉庫A(他人?)', 'dept=物流(他人?)', 'tenure=1年未満', 'alone=その場に報告者だけ']);
  assert.ok(cs.every((c) => c.counted), '印が付いても数える');
});

test('同じ文なら毎回同じ結果', () => {
  const a = JSON.stringify(extractByRules(S1));
  for (let i = 0; i < 20; i++) assert.equal(JSON.stringify(extractByRules(S1)), a);
});

test('辞書の言い換え：夜のシフト・A倉庫・入って2週間', () => {
  const cs = extractByRules('夜のシフトでA倉庫に入って2週間の私が、総務の書類を運んでいたとき（架空）');
  assert.deepEqual(brief(cs), ['shift=夜勤', 'site=倉庫A', 'tenure=1年未満', 'dept=総務']);
});

test('本人の部署は印なし', () => {
  const cs = extractByRules('営業の私は、本社の会議室で言われた（架空）');
  assert.deepEqual(brief(cs), ['dept=営業', 'site=本社']);
});

test('LLM は足すだけ：Haiku 4.5 の実際の出力（物流を本人扱い）を混ぜても、ルールの結果は減らない', () => {
  const haiku = [
    { kind: 'datetime', about: 'reporter', value: '先週の火曜の夜勤', quote: '先週の火曜の夜勤' },
    { kind: 'site', about: 'reporter', value: '倉庫A', quote: '倉庫A' },
    { kind: 'shift', about: 'reporter', value: '夜勤', quote: '夜勤' },
    { kind: 'role', about: 'reporter', value: '物流', quote: '物流' },
    { kind: 'tenure', about: 'reporter', value: '異動してきたばかり', quote: '異動してきたばかり' },
    { kind: 'alone', about: 'reporter', value: 'その場にいたのは報告者のみ', quote: '私しかその場にいなかった' },
  ];
  const { clues, rejected } = mergeLLM(S1, extractByRules(S1), haiku);
  assert.equal(clues.length, 6);
  assert.ok(clues.find((c) => c.kind === 'dept').maybeOther, 'LLM が「本人」と言っても、ルールの印は消えない');
  assert.deepEqual(rejected, []);
});

test('LLM の「他人」は印になるだけで、数えるのはやめない', () => {
  const { clues } = mergeLLM(S1, extractByRules(S1), [{ kind: 'shift', about: 'other', value: '夜勤', quote: '夜勤' }]);
  const shift = clues.find((c) => c.kind === 'shift');
  assert.equal(shift.counted, true);
  assert.equal(shift.maybeOther, true);
});

test('LLM の追加は本文にそのまま有り、組織図に対応するときだけ採る', () => {
  const text = '夜中の見回りのとき、製造ラインの近くで（架空）';
  const { clues, rejected } = mergeLLM(text, extractByRules(text), [
    { kind: 'datetime', about: 'reporter', value: '夜中', quote: '夜中の見回りのとき' }, // 辞書に無い言い方 → 足す
    { kind: 'dept', about: 'reporter', value: '製造', quote: '製造ライン' },            // 組織図に対応 → 足す（ルールにも有る）
    { kind: 'site', about: 'reporter', value: '倉庫C', quote: '倉庫C' },                // 本文に無い → 捨てる
    { kind: 'dept', about: 'reporter', value: '開発', quote: 'ライン' },                // 組織図に無い → 捨てる
  ]);
  assert.deepEqual(brief(clues), ['datetime=夜中[llm]', 'dept=製造']);
  assert.deepEqual(rejected.map((r) => r.why), ['quote が本文に無い', '組織図の値に対応しない']);
});

test('部署が2つ出たら、組み合わせを全部数えて小さいほうを使う（片方を捨てない）', () => {
  const cs = extractByRules('物流の私が、営業の先輩に夜勤で言われた（架空）');
  assert.deepEqual(toRosterQueries(cs), [
    { p_dept: '物流', p_shift: '夜勤' },
    { p_dept: '営業', p_shift: '夜勤' },
  ]);
});

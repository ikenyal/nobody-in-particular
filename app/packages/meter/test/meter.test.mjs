// node --test test/*.test.mjs
// 文はすべて架空。日本語の12件は spikes/extract-rules/cases.json（正解つき）と同じ。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { extractByRules, toRosterQueries, level, kFromTable, mergeLLM, applyRewrite, ROSTER_VALUES, cluesAfterRewrite, rewriteProblem, measure, plausibleName, cluesOf, carryClues } from '../src/index.mjs';

const brief = (cs) => cs.map((c) => `${c.kind}=${c.value}${c.maybeOther ? '(other?)' : ''}`);
const JA_VALUE = { 物流: 'Logistics', 営業: 'Sales', 総務: 'General Affairs', 製造: 'Manufacturing', 本社: 'HQ', 倉庫A: 'Warehouse A', 倉庫B: 'Warehouse B', 夜勤: 'Night', 日勤: 'Day', '1年未満': 'Under 1 year', '1年以上': '1 year or more' };

const spike = JSON.parse(readFileSync(new URL('../../../../spikes/extract-rules/cases.json', import.meta.url), 'utf8'));

test('日本語12件：本人の手がかりを1つも見落とさない（試作で落とした c08「夜中」も拾う）', () => {
  const missed = [];
  for (const c of spike.cases) {
    const cs = extractByRules(c.text).filter((x) => x.counted);
    for (const r of c.reporter) {
      const want = r.value ? JA_VALUE[r.value] : null;
      if (!cs.some((x) => x.kind === r.kind && (want === null || x.value === want))) missed.push(`${c.id}:${r.kind}=${r.value ?? ''}`);
    }
  }
  assert.deepEqual(missed, []);
});

test('日本語：同僚の部署には印だけ付け、数えるのはやめない', () => {
  const cs = extractByRules('先週の火曜の夜勤で、倉庫Aの物流の同僚から怒鳴られた。異動してきたばかりの私しかその場にいなかった。（架空）');
  assert.deepEqual(brief(cs), ['datetime=先週の火曜の夜勤', 'shift=Night', 'site=Warehouse A(other?)', 'dept=Logistics(other?)', 'tenure=Under 1 year', 'alone=alone']);
  assert.ok(cs.every((c) => c.counted));
});

const EN = [
  {
    text: 'Last Tuesday on the night shift at Warehouse A, a logistics coworker yelled at me. I just transferred here and I was the only one there. (fictional)',
    want: ['datetime=Last Tuesday', 'shift=Night', 'site=Warehouse A', 'dept=Logistics(other?)', 'tenure=Under 1 year', 'alone=alone'],
  },
  {
    text: 'I work in Sales at HQ. Yesterday afternoon my manager mocked me in front of the team. (fictional)',
    want: ['dept=Sales', 'site=HQ', 'datetime=Yesterday afternoon'],
  },
  {
    text: "I've been on nights for two weeks, and someone from General Affairs keeps sighing at my paperwork. (fictional)",
    want: ['shift=Night', 'dept=General Affairs(other?)'],
  },
  {
    text: 'As a veteran on the production line, I see the lead at Warehouse B deny breaks to new hires. (fictional)',
    want: ['tenure=1 year or more', 'dept=Manufacturing', 'site=Warehouse B(other?)', 'tenure=Under 1 year'],
  },
  {
    text: 'The way shifts are scheduled feels unfair. The same people always get their requests. (fictional)',
    want: [],
  },
];

test('英語：部署・拠点・勤務帯・在籍・日時・その場に一人を拾い、他人の部署には印を付ける', () => {
  for (const e of EN) assert.deepEqual(brief(extractByRules(e.text)), e.want, e.text);
});

test('英語：語の途中では拾わない（wholesale の sale は拾わない）', () => {
  assert.deepEqual(brief(extractByRules('We buy wholesale.')), []);
  assert.deepEqual(brief(extractByRules('the hq-adjacent lot')), ['site=HQ']);
});

test('英語：「night shift my manager」は別の句なので印を付けない', () => {
  assert.deepEqual(brief(extractByRules('Last Tuesday on the night shift my manager yelled at me.')), ['datetime=Last Tuesday', 'shift=Night']);
  assert.deepEqual(brief(extractByRules('the sales team lead shouted')), ['dept=Sales(other?)']);
});

test('英語と日本語が混ざった文でも両方拾う', () => {
  assert.deepEqual(brief(extractByRules('warehouse A の夜勤で（fictional）')), ['site=Warehouse A', 'shift=Night']);
});

test('同じ文なら毎回同じ結果', () => {
  const s = EN[0].text;
  const a = JSON.stringify(extractByRules(s));
  for (let i = 0; i < 20; i++) assert.equal(JSON.stringify(extractByRules(s)), a);
});

test('組み合わせ：同じ種類に値が2つあれば両方で問い合わせる（小さいほうを使う＝安全側）', () => {
  const qs = toRosterQueries(extractByRules('営業の私は、物流の同僚に（架空）'));
  assert.deepEqual(qs, [{ p_dept: 'Sales' }, { p_dept: 'Logistics' }]);
  assert.deepEqual(toRosterQueries([]), [{}]);
});

test('段階：5人未満は赤、5〜19は黄、20以上は緑。日時・その場に一人があれば1段上げる', () => {
  const dt = [{ kind: 'datetime', counted: true }];
  const alone = [{ kind: 'alone', counted: true }];
  assert.equal(level(null, []), 'red');
  assert.equal(level(10, []), 'yellow');
  assert.equal(level(30, []), 'green');
  assert.equal(level(10, dt), 'red');
  assert.equal(level(30, dt), 'yellow');
  assert.equal(level(120, alone), 'red');
});

test('人数の表から数える：組み合わせの最小、5人未満と表に無い組は null', () => {
  const table = { total: 120, cells: [
    { dept: null, site: null, shift: null, tenure: null, k: 120 },
    { dept: 'Sales', site: null, shift: null, tenure: null, k: 30 },
    { dept: 'Logistics', site: null, shift: null, tenure: null, k: 30 },
    { dept: 'Sales', site: 'HQ', shift: null, tenure: null, k: 10 },
    { dept: 'Sales', site: 'HQ', shift: 'Night', tenure: null, k: null },
  ] };
  assert.equal(kFromTable(table, [{}]), 120);
  assert.equal(kFromTable(table, [{ p_dept: 'Sales' }, { p_dept: 'Sales', p_site: 'HQ' }]), 10);
  assert.equal(kFromTable(table, [{ p_dept: 'Sales', p_site: 'HQ', p_shift: 'Night' }]), null);
  assert.equal(kFromTable(table, [{ p_dept: 'Manufacturing', p_site: 'Warehouse B' }]), null);
});

test('LLM は足すだけ：規則で拾えない「遅番」を勤務帯として足し、規則の手がかりは減らさない', () => {
  const text = '遅番に入って間もない私が、営業の先輩から（架空）';
  const rules = extractByRules(text);
  const { clues, rejected } = mergeLLM(text, rules, [
    { kind: 'shift', about: 'reporter', quote: '遅番', roster_value: 'Night' },
    { kind: 'tenure', about: 'reporter', quote: '入って間もない', roster_value: 'Under 1 year' },
    { kind: 'dept', about: 'reporter', quote: '営業', roster_value: 'Sales' }, // 規則は「他人かも」。LLM が本人と言っても印は消えない
    { kind: 'site', about: 'reporter', quote: '倉庫C', roster_value: 'Warehouse C' }, // 本文に無い
    { kind: 'dept', about: 'reporter', quote: '先輩', roster_value: 'none' }, // 組織図の値でない
  ]);
  assert.deepEqual(brief(clues), ['shift=Night', 'tenure=Under 1 year', 'dept=Sales(other?)']);
  assert.ok(clues.every((c) => c.counted));
  assert.equal(rejected.length, 2);
  assert.ok(rules.every((r) => clues.some((c) => c.kind === r.kind && c.value === r.value)), '規則の手がかりは残る');
});

test('LLM が「他人」と言っても数えるのはやめない（印が付くだけ）', () => {
  const text = 'I work in Sales at HQ. (fictional)';
  const { clues } = mergeLLM(text, extractByRules(text), [{ kind: 'dept', about: 'other', quote: 'Sales', roster_value: 'Sales' }]);
  assert.deepEqual(brief(clues), ['dept=Sales(other?)', 'site=HQ']);
  assert.ok(clues.every((c) => c.counted));
});

test('LLM の出力が壊れていても落ちない', () => {
  const text = 'night shift';
  for (const bad of [null, undefined, 'x', [null], [{ kind: 'evil', quote: 'night' }], [{ kind: 'shift' }]]) {
    assert.deepEqual(brief(mergeLLM(text, extractByRules(text), bad).clues), ['shift=Night']);
  }
});

test('言い換えを当てはめる：本文に無い・同じ・長すぎる候補は null', () => {
  assert.equal(applyRewrite('on the night shift at HQ', { quote: 'the night shift', replacement: 'a recent shift' }), 'on a recent shift at HQ');
  assert.equal(applyRewrite('abc', { quote: 'x', replacement: 'y' }), null);
  assert.equal(applyRewrite('abc', { quote: 'a', replacement: 'a' }), null);
  assert.equal(applyRewrite('abc', { quote: 'a', replacement: 'y'.repeat(601) }), null);
});

test('組織図の値の一覧（LLM に選ばせる値）', () => {
  assert.deepEqual(ROSTER_VALUES, ['Logistics', 'Sales', 'General Affairs', 'Manufacturing', 'HQ', 'Warehouse A', 'Warehouse B', 'Night', 'Day', 'Under 1 year', '1 year or more']);
});

test('言い換えで残りやすい在籍期間の言い回しも拾う', () => {
  for (const t of ['最近入った私が', '入社して間もない頃', '入社したてで', '新しく入ったので', 'この前異動してきた', '最近シフトに入った', '夜勤に就いたばかりの頃', '働き始めたばかり']) {
    assert.deepEqual(brief(extractByRules(t)).filter((b) => b.startsWith('tenure')), ['tenure=Under 1 year'], t);
  }
  for (const t of ['I recently joined', "I'm new here", 'still new to the team', "I haven't been here long"]) {
    assert.deepEqual(brief(extractByRules(t)).filter((b) => b.startsWith('tenure')), ['tenure=Under 1 year'], t);
  }
});

test('言い換えの数え直し：AI が「まだ分かる値」を挙げたら、同じ値の元の手がかりを残して数える', () => {
  const text = '遅番に入って間もない私が（架空）';
  const before = mergeLLM(text, extractByRules(text), [{ kind: 'shift', about: 'reporter', quote: '遅番', roster_value: 'Night' }]).clues;
  const r = { quote: '遅番に入って間もない', replacement: 'シフトに入って日が浅い', still_reveals: [{ kind: 'tenure', value: 'Under 1 year' }] };
  const after = extractByRules(applyRewrite(text, r));
  assert.deepEqual(brief(after), [], '規則だけだと何も残らない（「日が浅い」は拾えない）');
  assert.deepEqual(brief(cluesAfterRewrite(text, r, before, after)), ['tenure=Under 1 year'], '在籍期間は残す。勤務帯は消えてよい');
  // 値を挙げない・値が違う・知らない種類なら、規則の数え直しのまま（「あるシフト」で勤務帯が分かると言うだけでは残さない）
  assert.deepEqual(cluesAfterRewrite(text, { ...r, still_reveals: undefined }, before, after), after);
  assert.deepEqual(cluesAfterRewrite(text, { ...r, still_reveals: [{ kind: 'shift', value: 'shift' }] }, before, after), after);
  assert.deepEqual(cluesAfterRewrite(text, { ...r, still_reveals: [{ kind: 'tenure', value: '1 year or more' }] }, before, after), after);
  assert.deepEqual(cluesAfterRewrite(text, { ...r, still_reveals: [{ kind: 'evil', value: 'x' }] }, before, after), after);
});

test('言い換えを当てはめた後も、AI が「まだ分かる」と答えた手がかりを引き継ぐ（見込みと同じ人数になる）', () => {
  const text = '遅番に入って間もない私が（架空）';
  const assist = { clues: [{ kind: 'shift', about: 'reporter', quote: '遅番', roster_value: 'Night' }],
    rewrites: [{ quote: '遅番に入って間もない', replacement: 'シフトに入って日が浅い', still_reveals: [{ kind: 'tenure', value: 'Under 1 year' }] }] };
  const before = cluesOf(text, assist);
  const r = assist.rewrites[0];
  const next = applyRewrite(text, r);
  const kept = cluesAfterRewrite(text, r, before, []).filter((c) => c.kept);
  assert.deepEqual(brief(cluesOf(next, assist)), [], '引き継がないと何も残らない（危険側）');
  assert.deepEqual(brief(carryClues(next, kept)), ['tenure=Under 1 year'], '引き継ぐと在籍期間が残る');
  assert.deepEqual(carryClues(next + '追記', kept)[0].start, next.indexOf('シフトに入って日が浅い'), '位置は今の本文で取り直す');
  assert.deepEqual(carryClues(next.replace('日が浅い', '少したつ'), kept), [], '引き継いだ文が消えたら外す');
  assert.deepEqual(carryClues(next, [{ ...kept[0], quote: '' }]), [], '削除の言い換え（空の文）は引き継がない');
});

test('その場に一人：言い換えで残りやすい言い回しも拾う', () => {
  for (const t of ['他の誰もいなかった', '他に誰も残っていなかった', '誰もいなかった', '一人で残っていた', '私しか残っていなかった', 'I was left alone', 'I was the only person there', 'I was the only staff member on the floor', 'no one else stayed', 'everyone else had left']) {
    assert.deepEqual(brief(extractByRules(t)).filter((b) => b.startsWith('alone')), ['alone=alone'], t);
  }
});

test('言い換えの崩れ：30件の測定で出た5つの崩れ方は当てはめない', () => {
  const bad = [
    ['Last Friday evening my team lead in Sales cornered me', { quote: 'Sales', replacement: 'my team lead' }, 'repeat'],
    ['cornered me in the parking lot at Warehouse B and', { quote: 'Warehouse B', replacement: 'the parking lot' }, 'repeat'],
    ['営業の同僚が、取引先から', { quote: '営業', replacement: '同僚' }, 'repeat'],
    ['on the night shift at Warehouse B', { quote: 'night shift', replacement: 'a shift' }, 'determiner'],
    ['the logistics supervisor shoved', { quote: 'logistics', replacement: 'the department' }, 'determiner'],
    ['this is Morgan from the admin team.', { quote: 'admin team', replacement: 'my team' }, 'determiner'],
    ['倉庫Aで夜勤をしていますが、休憩が', { quote: '夜勤をしています', replacement: 'あるシフトで働いていますが' }, 'particle'],
  ];
  for (const [text, r, why] of bad) {
    const i = text.indexOf(r.quote);
    const next = text.slice(0, i) + r.replacement + text.slice(i + r.quote.length);
    assert.equal(rewriteProblem(text, r, next), why, next);
    assert.equal(applyRewrite(text, r), null, next);
  }
});

test('言い換えの崩れ：ふつうの言い換えは通す', () => {
  const good = [
    ['I work in Sales at HQ.', { quote: 'I work in Sales at HQ', replacement: 'I work in one of the departments' }],
    ['Last Tuesday on the night shift my manager', { quote: 'Last Tuesday on the night shift', replacement: 'Recently, during a shift' }],
    ['the logistics supervisor shoved', { quote: 'the logistics supervisor', replacement: 'a supervisor' }],
    ['遅番に入って間もない私が、営業の課長から', { quote: '遅番に入って間もない', replacement: 'シフトに入っている' }],
    ['倉庫Aで夜勤をしていますが、休憩が', { quote: '倉庫Aで夜勤をしています', replacement: 'ある職場で働いています' }],
    ['営業の同僚が、取引先から', { quote: '営業の同僚', replacement: '同じ職場の人' }],
    ['本社の会議室で課長から', { quote: '本社の会議室', replacement: 'ある会議室' }],
  ];
  for (const [text, r] of good) assert.notEqual(applyRewrite(text, r), null, `${text} / ${r.quote} → ${r.replacement}`);
});

test('30件の1回目で見つかった言い回し（調整）', () => {
  const tenure = (x) => [...new Set(brief(extractByRules(x)).filter((b) => b.startsWith('tenure')))];
  for (const x of ["I've only been here two months", 'Two weeks into my job', 'I started this year', '入社3か月の新人', '先月から倉庫Bの日勤に入っている者です']) assert.deepEqual(tenure(x), ['tenure=Under 1 year'], x);
  for (const x of ['本社の営業で10年働いています', '数年勤めています']) assert.deepEqual(tenure(x), ['tenure=1 year or more'], x);
  assert.deepEqual(brief(extractByRules('夜間の受付を一人で担当しています')), ['shift=Night', 'alone=alone']);
  assert.deepEqual(brief(extractByRules('その時は一人でした')), ['alone=alone']);
});

test('2セット目で見つかった言い回し（調整）', () => {
  const b = (x) => [...new Set(brief(extractByRules(x)))];
  assert.ok(b('Three weeks ago, right after I joined the production team').includes('tenure=Under 1 year'));
  assert.ok(extractByRules('Three weeks ago, my lead told me').some((c) => c.kind === 'datetime'));
  assert.ok(extractByRules('a couple of days ago').some((c) => c.kind === 'datetime'));
  assert.ok(extractByRules('3日前、倉庫で').some((c) => c.kind === 'datetime'));
  assert.ok(b('Around 2 a.m. on Sunday').includes('shift=Night'));
  assert.ok(b('深夜2時ごろ').includes('shift=Night'));
  assert.ok(b('I transferred to the HQ admin office').includes('dept=General Affairs'));
  // 昼の時刻は夜勤にしない
  assert.ok(!b('around 2 pm at lunch').includes('shift=Night'));
  assert.ok(!b('at 9 am').includes('shift=Night'));
});

test('3セット目で見つかった言い回し（調整）', () => {
  const b = (x) => [...new Set(brief(extractByRules(x)))];
  for (const x of ['製造部門で働き始めて半年ですが', '倉庫Aで働き始めてまだ半年ですが', '働き始めて間もないですが', '入社してから半年の間に']) assert.ok(b(x).includes('tenure=Under 1 year'), x);
  for (const x of ['販売部で長年働いていますが', 'この職場ではベテランです']) assert.ok(b(x).includes('tenure=1 year or more'), x);
  for (const x of ['その時は他の誰もいませんでした', 'その時は私一人しかいませんでした', '周りには誰もいませんでした']) assert.ok(b(x).includes('alone=alone'), x);
  for (const x of ['昼勤務の製造部門ですが', '昼勤で働いています']) assert.ok(b(x).includes('shift=Day'), x);
});

test('一文ごとの言い換え：文全体を置き換える候補は通す', () => {
  const text = '倉庫Aで働いて半年ですが、夜勤のとき、納品書の記録が改ざんされているのを目撃しました。上司に言えません。（架空）';
  const r = { quote: '倉庫Aで働いて半年ですが、夜勤のとき、納品書の記録が改ざんされているのを目撃しました。', replacement: '勤務中に、納品書の記録が改ざんされているのを目撃しました。' };
  assert.equal(applyRewrite(text, r), '勤務中に、納品書の記録が改ざんされているのを目撃しました。上司に言えません。（架空）');
  const en = 'Last Tuesday on the night shift my manager shouted at me. I was alone. (fictional)';
  assert.notEqual(applyRewrite(en, { quote: 'Last Tuesday on the night shift my manager shouted at me.', replacement: 'Recently my manager shouted at me during a shift.' }), null);
});

test('言い換えの崩れ：言語が変わる候補は当てはめない', () => {
  const text = '製造部門のA倉庫で働いていますが、マネージャーから暴言を受けています。（架空）';
  const r = { quote: '製造部門のA倉庫で働いていますが、マネージャーから暴言を受けています。', replacement: 'workplace harassment is occurring.' };
  assert.equal(applyRewrite(text, r), null);
});

test('文を消す候補（名乗りの文）', () => {
  assert.equal(applyRewrite('夜勤の［名前］です。総務部の先輩からパワハラを受けています。（架空）', { quote: '夜勤の［名前］です。', replacement: '' }), '総務部の先輩からパワハラを受けています。（架空）');
  assert.equal(applyRewrite('Hi, this is [name] from night shift. My lead yells at me. (fictional)', { quote: 'Hi, this is [name] from night shift.', replacement: '' }), 'My lead yells at me. (fictional)');
  assert.equal(applyRewrite('My lead yells at me. I am [name] in Sales. (fictional)', { quote: 'I am [name] in Sales.', replacement: '' }), 'My lead yells at me. (fictional)');
});

test('書いた人の名前（名乗り）は1人に決まる。他の人の名前は数えない', () => {
  const names = (x) => extractByRules(x).filter((c) => c.kind === 'name').map((c) => c.quote);
  assert.deepEqual(names('夜勤の山口です。先輩から怒鳴られます。'), ['山口']);
  assert.deepEqual(names('…対処をお願いします。清水'), ['清水']);
  assert.deepEqual(names('Hi, this is Drew Palmer from Manufacturing.'), ['Drew Palmer']);
  assert.deepEqual(names('Alex Rivera: my lead yells at me.'), ['Alex Rivera']);
  for (const x of ['山田課長に怒鳴られました。', '夜勤です。', '製造部門です。', 'I was harassed by Tom Smith.', 'This is Sales at HQ.', '［名前］と申します。']) assert.deepEqual(names(x), [], x);
  const table = { total: 120, cells: [{ dept: null, site: null, shift: null, tenure: null, k: 120 }] };
  assert.deepEqual(measure(table, extractByRules('夜勤の山口です。')), { k: 1, level: 'red' });
});

test('AI が答えた名前：代名詞・印・役職・文は捨てる（英語）', () => {
  for (const q of ['I', 'me', 'we', 'I [Person 1]', '[name]', 'My name is [name]', "Hello, I'm [name], a day-shift picker in logistics.", 'Hi, this is [name] from Manufacturing night shift.', '[name] from Sales HQ night shift here.', '[name] here', '[name]:',
    'the Captain', 'Flight Attendants', 'Maintenance Technician', 'ramp agent', 'mechanics', 'night shift', 'Warehouse B', 'FA 2', 'FA4', '#4', '"B"', 'I had slowed down', 'I closed the valve and went back to the office.', 'I was the night supervisor.', 'My manager', 'This is Sales', 'My Supervisor', 'He said', 'I saw it and did not say anything', 'call me when you can', 'Thanks, all']) assert.equal(plausibleName(q), false, q);
});

test('AI が答えた名前：代名詞・印・役職・文は捨てる（日本語）', () => {
  for (const q of ['私', '自分', '［名前］', '［名前］です。', '［名前］と申します。', '総務部の［名前］です。', '者です。', '夜勤の者です', '新人です', '製造部の担当者です。', '倉庫B', '夜勤', '派遣社員', '先輩から怒鳴られました。', '私は倉庫で荷物を運んでいました。']) assert.equal(plausibleName(q), false, q);
});

test('AI が答えた名前：迷うものは残す（小文字の署名、1語、姓が「部」で終わる、役職と名前）', () => {
  for (const q of ['riley', '- riley', 'Riley Chen', 'my name is riley chen', 'my name is riley and my lead yells at me', 'Thanks, morgan', 'Hi, this is Drew Palmer from Manufacturing.', 'Captain Smith', "I'm Casey", 'J. Park', 'He Zhang', 'Cook', 'Thanks, Said', 'This is Do', 'Amy Day', 'my name is Her', 'you can call me riley if you need more details', 'It was me, Riley', 'I was there all night. Thanks, morgan', "O'Neil", 'José',
    '山口', '阿部', '服部です。', '総務部の渡部です。', '山口 太郎', '山本（総務、本社勤務）', 'さくら', 'あやの', 'しのです。', 'もりした', '私は佐藤です。', '田中部長', 'ジョン・スミス', '長谷川']) assert.equal(plausibleName(q), true, q);
});

test('AI の名前を捨てても、規則が見つけた名前とほかの手がかりは残る', () => {
  const table = { total: 120, cells: [{ dept: null, site: null, shift: null, tenure: null, k: 120 }] };
  const name = (quote) => ({ clues: [{ kind: 'name', about: 'reporter', quote }], rewrites: [] });
  assert.deepEqual(measure(table, cluesOf('I closed the valve and told the lead.', name('I'))), { k: 120, level: 'green' });
  assert.deepEqual(measure(table, cluesOf('My lead yells at me. thanks, riley', name('riley'))), { k: 1, level: 'red' });
  assert.deepEqual(measure(table, cluesOf('夜勤の山口です。先輩から怒鳴られます。', name('夜勤の山口です。'))), { k: 1, level: 'red' });
  assert.deepEqual(cluesOf('This is Drew Palmer. I saw it.', name('I')).filter((c) => c.kind === 'name').map((c) => c.quote), ['Drew Palmer']);
});

test('AI が答えた名前：「名前を出さないで」という頼みは名前ではない', () => {
  for (const q of ['please keep my name out of this', 'I am afraid of payback, so please keep my name out of this.', 'do not share my name', "Please don't mention my name to HR.", "I'm scared, so please don't tell my supervisor that I wrote this.", 'I want to stay anonymous', 'I want to stay anonymous because I am afraid of retaliation.', 'Keep me out of it',
    '私の名前は出さないでください', '仕返しが怖いので、私の名前は出さないでください。', '名前は伏せてください', '私が書いたことは言わないでください', '誰が書いたかは言わないでください', '匿名でお願いします', '匿名希望です', '心配です。名前は出さないでください', '上司の名前は出さないでください', '報復が怖いので名前は伏せてください', '私は匿名希望です', '今回は匿名でお願いします', 'できれば、名前は出さないでください。', '個人名は出さないでください']) assert.equal(plausibleName(q), false, q);
});

test('AI が答えた名前：頼みの文に本物の名前が入っていれば残す', () => {
  for (const q of ['My name is Riley Chen, but please keep my name out of this.', "Please don't tell anyone that Riley Chen wrote this.", 'please keep me, riley, out of it', "i'm riley, please keep my name out of this", 'please keep my name (riley chen) out of this', 'please keep my name out of this, thanks, riley', "Don't say this came from Riley.", 'do not mention riley', 'signed, riley (please keep my name private)', 'my name is May, please do not use it', 'Riley Chen would like to stay anonymous',
    '清水です。名前は出さないでください', '清水の名前は出さないでください', '清水さんの名前は出さないでください', '清水ですが、名前は出さないでください', '私の名前は清水ですが、名前は出さないでください', '清水が書いたことは言わないでください', '夜勤の山口の名前は伏せてください', '阿部の名前は伏せてください', 'さくらの名前は出さないで', 'ジョン・スミスの名前は出さないでください', '名前は出さないでください。清水', '物流の佐藤ですが匿名で', '名前は田中です。秘密にしてください', '山口（夜勤）の名前は出さないで']) assert.equal(plausibleName(q), true, q);
});

test('頼みの文を AI が名前と答えても、人数は1人にならない。規則が見つけた名前は残る', () => {
  const table = { total: 120, cells: [{ dept: null, site: null, shift: null, tenure: null, k: 120 }] };
  const name = (quote) => ({ clues: [{ kind: 'name', about: 'reporter', quote }], rewrites: [] });
  assert.equal(measure(table, cluesOf('My lead yells at me. Please keep my name out of this.', name('Please keep my name out of this.'))).k, 120);
  assert.equal(measure(table, cluesOf('怒鳴られました。私の名前は出さないでください。', name('私の名前は出さないでください。'))).k, 120);
  assert.equal(measure(table, cluesOf('夜勤の山口です。名前は出さないでください。', name('名前は出さないでください。'))).k, 1);
});

test('頼みの文の名前：ほかの意味もある名前、小文字の名前、漢字とかなの名前も残す', () => {
  for (const q of ['Please keep my name out of this. Thanks, Will', 'call me Hope, but keep my name private', 'This is An Do. Please keep me anonymous.', 'riley, anonymous please', 'riley chen (anonymous)', 'hello, morgan here. do not share my name', 'drew from the warehouse. leave my name out of it',
    '清水は匿名希望です', '清水は匿名希望', '匿名希望の高橋ケン', '山田 はなの名前は出さないでください']) assert.equal(plausibleName(q), true, q);
  // 名前 × 頼み方 × 名乗り方の組み合わせ
  for (const n of ['Riley', 'riley', 'riley chen', 'Will', 'May', 'Hope', 'An Do', 'Grace Day', "O'Neil"]) for (const r of ['please keep my name out of this', 'do not share my name', 'please keep this anonymous', 'I want to stay anonymous'])
    for (const q of [`My name is ${n}, but ${r}.`, `${r}. Thanks, ${n}`, `This is ${n}. ${r}.`, `I'm ${n}, ${r}`, `call me ${n}, but ${r}`, `${n} here, ${r}`, `${n}: ${r}`]) assert.equal(plausibleName(q), true, q);
  for (const n of ['清水', '阿部', '渡部', '佐藤 花子', '山田 はな', '高橋ケン', 'さくら', 'ジョン・スミス']) for (const r of ['名前は出さないでください', '匿名でお願いします', '匿名希望です'])
    for (const q of [`${n}です。${r}`, `${n}と申します。${r}`, `${r}。${n}`, `夜勤の${n}です、${r}`, `${n}ですが、${r}`, `${n}は匿名希望です`]) assert.equal(plausibleName(q), true, q);
});

test('頼みの文の名前：ひらがなの名前を、動詞の終わりと取り違えない', () => {
  for (const n of ['もりした', 'きのした', 'やました', 'かない', 'やない', 'そうた', 'あいた', 'さとう', 'うちだ', 'なかの', 'たにぐち', 'はな', '森下 まいた']) for (const q of [`${n}です。名前は出さないでください`, `名前は出さないでください。${n}`, `${n}の名前は出さないでください`, `${n}は匿名希望です`, `${n}と申します。匿名でお願いします`]) assert.equal(plausibleName(q), true, q);
  for (const q of ['見てしまいました。名前は出さないでください。', 'こわいです。匿名でお願いします。', 'やめてほしいです。私の名前は伏せてください。']) assert.equal(plausibleName(q), false, q);
});

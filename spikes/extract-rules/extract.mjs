// 報告文から「特定につながる手がかり」を、辞書と規則で抜き出す（スパイク）。
// 方針（PLAN.md 5章・HANDOFF「計画に影響すること」5）：
//   - 抜き出しはロジックが主。同じ文なら毎回同じ結果
//   - 本人か他人かは、決まりで「本人」とみなす。他人を指す形がはっきりしているときだけ maybeOther の印を付ける。
//     印が付いても数える（counted: true のまま）。外すかは本人が決める
//   - LLM の出力は mergeLLM で「足す」だけ。減らさない
// 組織図・報告文はすべて架空。

/** 架空の組織図の値（migrations の roster と同じ）と、その言い換え */
export const ROSTER_DICT = {
  dept: { 物流: ['物流'], 営業: ['営業'], 総務: ['総務'], 製造: ['製造'] },
  site: { 本社: ['本社'], 倉庫A: ['倉庫A', '倉庫Ａ', 'A倉庫'], 倉庫B: ['倉庫B', '倉庫Ｂ', 'B倉庫'] },
  shift: { 夜勤: ['夜勤', '夜のシフト', '夜番', '夜間シフト'], 日勤: ['日勤', '昼のシフト'] },
};

/** 在籍の長さ：組織図は「1年未満」「1年以上」。あいまいなときは絞り込みが強いほう（1年未満）に寄せる＝安全側 */
const TENURE_RULES = [
  { re: /異動してきたばかり|配属されたばかり|入ったばかり|新人|新入社員|1年目|一年目/g, value: '1年未満' },
  { re: /入って(?:[0-9０-９一二三四五六七八九十]+|数)(?:日|週間|か月|ヶ月|カ月)/g, value: '1年未満' },
  { re: /(?:[0-9０-９]+|[二三四五六七八九十]+)年目|ベテラン|古株/g, value: '1年以上' },
];

const DATETIME_RE = /(?:先週|今週|先月|今月|昨日|おととい|一昨日|今朝|昨夜)(?:の)?(?:[月火水木金土日]曜(?:日)?)?(?:の(?:夜勤|日勤|夕方|朝|昼|夜))?|[0-9０-９]{1,2}月[0-9０-９]{1,2}日|[0-9０-９]{1,2}時(?:[0-9０-９]{1,2}分)?(?:ごろ|頃)?/g;

const ALONE_RE = /(?:私|わたし|自分)(?:しか|だけ(?:が|しか)?)(?:その場に)?(?:い(?:なかった|た)|残っていた)|(?:一人|ひとり|1人)(?:だった|きり|で(?:いた|作業))/g;

/** 他人を指す名詞。値のすぐ後ろにこれが「の」でつながっていれば maybeOther */
const OTHER_PERSON = /^(?:の)?(?:[^\s、。]{0,8}?の)?(?:同僚|上司|先輩|後輩|課長|部長|係長|主任|リーダー|担当者|人|方|社員|メンバー)/;

function addClue(out, c) {
  // 同じ種類・同じ値・重なる位置は1つにまとめる
  if (out.some((o) => o.kind === c.kind && o.value === c.value && o.start < c.end && c.start < o.end)) return;
  out.push(c);
}

export function extractByRules(text) {
  const clues = [];
  for (const [kind, table] of Object.entries(ROSTER_DICT)) {
    for (const [value, words] of Object.entries(table)) {
      for (const w of words) {
        let i = text.indexOf(w);
        while (i !== -1) {
          const end = i + w.length;
          // 名詞のつながり（X の Y の 同僚）の末尾が他人なら印を付ける。数えるのはやめない
          const tail = text.slice(end, end + 16);
          const maybeOther = OTHER_PERSON.test(tail);
          addClue(clues, { kind, value, quote: w, start: i, end, source: 'rule', maybeOther, counted: true });
          i = text.indexOf(w, end);
        }
      }
    }
  }
  for (const r of TENURE_RULES) {
    for (const m of text.matchAll(r.re)) {
      addClue(clues, { kind: 'tenure', value: r.value, quote: m[0], start: m.index, end: m.index + m[0].length, source: 'rule', maybeOther: false, counted: true });
    }
  }
  for (const m of text.matchAll(DATETIME_RE)) {
    addClue(clues, { kind: 'datetime', value: m[0], quote: m[0], start: m.index, end: m.index + m[0].length, source: 'rule', maybeOther: false, counted: true });
  }
  for (const m of text.matchAll(ALONE_RE)) {
    addClue(clues, { kind: 'alone', value: 'その場に報告者だけ', quote: m[0], start: m.index, end: m.index + m[0].length, source: 'rule', maybeOther: false, counted: true });
  }
  return clues.sort((a, b) => a.start - b.start);
}

/** LLM の値を組織図の値に寄せる。対応しなければ null */
function toRosterValue(kind, value) {
  const table = ROSTER_DICT[kind];
  if (!table) return null;
  for (const [v, words] of Object.entries(table)) if (v === value || words.includes(value)) return v;
  return null;
}

/**
 * LLM の手がかりを足す。足すだけで、ルールの手がかりは消さない・counted を下げない。
 * 採用条件：quote が本文にそのまま有る。dept/site/shift は組織図の値に対応する。
 * LLM の「他人」という判断は maybeOther の印になるだけ（数えるのはやめない）。
 */
export function mergeLLM(text, ruleClues, llmClues) {
  const out = ruleClues.map((c) => ({ ...c }));
  const rejected = [];
  const kindMap = { role: 'dept' }; // 実験用サーバーのスキーマでは部署が role で返ることがある
  for (const l of llmClues ?? []) {
    const kind = kindMap[l.kind] ?? l.kind;
    const start = l.quote ? text.indexOf(l.quote) : -1;
    if (start === -1) { rejected.push({ ...l, why: 'quote が本文に無い' }); continue; }
    let value = l.value;
    if (ROSTER_DICT[kind]) {
      // LLM が選んだ組織図の値（roster_value）を先に使う。言い方が辞書に無くても拾える（例：夜中→夜勤）
      value = toRosterValue(kind, l.roster_value) ?? toRosterValue(kind, l.value) ?? toRosterValue(kind, l.quote);
      if (!value) { rejected.push({ ...l, why: '組織図の値に対応しない' }); continue; }
    } else if (kind === 'tenure' && ['1年未満', '1年以上'].includes(l.roster_value)) {
      value = l.roster_value;
    } else if (!['datetime', 'tenure', 'alone'].includes(kind)) {
      rejected.push({ ...l, why: '知らない種類' }); continue;
    }
    const end = start + l.quote.length;
    const same = out.find((o) => o.kind === kind && o.start < end && start < o.end);
    if (same) {
      if (l.about === 'other') same.maybeOther = true; // 印は足せる。counted は変えない
      same.alsoLLM = true;
      continue;
    }
    out.push({ kind, value, quote: l.quote, start, end, source: 'llm', maybeOther: l.about === 'other', counted: true });
  }
  return { clues: out.sort((a, b) => a.start - b.start), rejected };
}

/**
 * roster_k に渡す引数の組。counted な手がかりだけを使う。
 * 同じ種類に値が複数あるとき（例：本人の部署か同僚の部署か分からない）は、組み合わせをすべて返す。
 * 呼ぶ側は全部を数えて「いちばん小さい k」を表示する＝安全側（値を捨てると k が大きく出て危険側になる）。
 */
export function toRosterQueries(clues) {
  let qs = [{}];
  for (const kind of ['dept', 'site', 'shift', 'tenure']) {
    const vals = [...new Set(clues.filter((c) => c.kind === kind && c.counted).map((c) => c.value))];
    if (vals.length === 0) continue;
    qs = qs.flatMap((q) => vals.map((v) => ({ ...q, [`p_${kind}`]: v })));
  }
  return qs;
}

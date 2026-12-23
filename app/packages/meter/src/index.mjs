// 特定しやすさのメーター：通報文から「書いた人を絞り込む手がかり」を、辞書と規則で抜き出す。
// 方針（PLAN.md 5章）：
//   - 抜き出しはロジックが主。同じ文なら毎回同じ結果（LLM は後から「足す」だけ。減らさない）
//   - 本人か他人かは、決まりで「本人」とみなす。他人を指す形がはっきりしているときだけ maybeOther の印を付ける。
//     印が付いても数える（counted: true）。外すかは本人が画面で決める
//   - 英語と日本語の規則を両方かける（混ざった文でも見落とさない＝安全側）
// 組織図の値は英語が正本（架空の組織。migrations の private.roster と同じ値）。

/** 組織図の値と、その言い方（日本語・英語）。英語は大文字小文字を区別せず、語の境目で照合する */
export const ROSTER = {
  dept: {
    Logistics: { ja: ['物流'], en: ['logistics'] },
    Sales: { ja: ['営業'], en: ['sales'] },
    'General Affairs': { ja: ['総務'], en: ['general affairs', 'admin team', 'admin office', 'admin department', 'admin staff', 'administration'] },
    Manufacturing: { ja: ['製造'], en: ['manufacturing', 'production line', 'production team'] },
  },
  site: {
    HQ: { ja: ['本社'], en: ['hq', 'headquarters', 'head office', 'main office'] },
    'Warehouse A': { ja: ['倉庫A', '倉庫Ａ', 'A倉庫', 'Ａ倉庫'], en: ['warehouse a'] },
    'Warehouse B': { ja: ['倉庫B', '倉庫Ｂ', 'B倉庫', 'Ｂ倉庫'], en: ['warehouse b'] },
  },
  shift: {
    // 「夜中」「深夜」は時刻だけのこともあるが、勤務帯として数える（見落とすほうが危険）
    Night: { ja: ['夜勤', '夜のシフト', '夜番', '夜間シフト', '夜間', '夜中', '深夜'], en: ['night shift', 'nights', 'graveyard shift', 'overnight shift', 'night crew'] },
    Day: { ja: ['日勤', '昼のシフト', '昼勤務', '昼勤', '日中の勤務', '日中勤務'], en: ['day shift', 'day crew'] },
  },
};
export const TENURE = { short: 'Under 1 year', long: '1 year or more' };
export const KINDS = ['dept', 'site', 'shift', 'tenure', 'datetime', 'alone', 'name'];

const NUM_JA = '[0-9０-９一二三四五六七八九十]+|数';
const NUM_EN = '\\d+|a few|a couple of|one|two|three|four|five|six|seven|eight|nine|ten|several';

/** 在籍の長さ：組織図は「1年未満」「1年以上」。あいまいなときは絞り込みが強いほう（1年未満）に寄せる＝安全側 */
const TENURE_RULES = [
  { re: /異動してきたばかり|配属されたばかり|入ったばかり|来たばかり|(?:就いた|始めた|なった|移った|働き始めた|勤め始めた)ばかり|新人|新入社員|新入り|1年目|一年目/g, value: TENURE.short },
  // 言い換えで残りやすい言い回し（AI の候補「遅番に入って間もない → 最近入った」で見つけた）
  { re: /(?:最近|この前|先日|先月|今年)[^、。\s]{0,8}?(?:入った|入社した|配属された|異動してきた|異動した|来た)|(?:入社|配属|異動|入って)(?:して)?(?:間もない|間もなく|すぐ|早々)|入社したて|新しく(?:入った|来た)/g, value: TENURE.short },
  { re: new RegExp(`(?:入って|入社(?:して)?|配属(?:されて)?|異動(?:して)?|(?:働き|勤め)始めて|(?:働いて|勤めて))(?:から)?(?:まだ)?(?:(?:${NUM_JA})(?:日|週間|か月|ヶ月|カ月)|半年|半月)`, 'g'), value: TENURE.short },
  // 3セット目：「働き始めて間もない」（言い換えの後に残った形）
  { re: /(?:働き|勤め)始めて(?:まだ)?(?:間もない|間もなく|日が浅い)|(?:入社|在籍)(?:して)?(?:から)?(?:まだ)?日が浅い/g, value: TENURE.short },
  // 「先月から倉庫Bの日勤に入っている」（30件の1回目で規則も AI も見落とした）
  { re: /(?:先月|今月|先週|今週|今年|最近)から[^、。]{0,16}?(?:入って|働いて|勤めて|配属|担当して)/g, value: TENURE.short },
  { re: new RegExp(`(?:${NUM_JA})年(?:間|以上)?(?:働いて|勤めて|在籍|勤務|になります|やって)|数年(?:間)?(?:働いて|勤めて|在籍|勤務)|長年|長く(?:働いて|勤めて|在籍)|ベテラン|古株`, 'g'), value: TENURE.long },
  { re: /(?:[0-9０-９]+|[二三四五六七八九十]+)年目|ベテラン|古株/g, value: TENURE.long },
  {
    re: new RegExp(
      `\\b(?:just (?:transferred|joined|started|moved here)|(?:right|just|shortly|soon) after (?:i )?(?:joined|started|was hired|transferred)|when i (?:first )?(?:joined|started)|(?:only )?been here (?:for )?(?:${NUM_EN}) (?:days?|weeks?|months?)|(?:${NUM_EN}) (?:days?|weeks?|months?) into (?:my|the|this) (?:job|role|position)|started (?:this year|last month|this month|recently)|(?:recently|newly) (?:joined|hired|started|transferred)|new (?:here|to the (?:team|company|job))|still new|haven'?t been here long|not been here long|new hires?|i'?m (?:still )?new|i am (?:still )?new|first year|first month|first week|(?:${NUM_EN}) (?:days?|weeks?|months?) (?:after|since) (?:i )?(?:joined|started|transferred)|joined (?:only )?(?:${NUM_EN}) (?:days?|weeks?|months?) ago)\\b`,
      'gi',
    ),
    value: TENURE.short,
  },
  { re: new RegExp(`\\b(?:veteran|(?:for|been here) (?:${NUM_EN}|many) years|(?:${NUM_EN}) years (?:here|in))\\b`, 'gi'), value: TENURE.long },
];

const DATETIME_RULES = [
  // 相対の日時（2セット目 n14「Three weeks ago」が唯一の危険側だった）
  new RegExp(`\\b(?:${NUM_EN}|a|an) (?:days?|weeks?|months?) ago\\b|\\blast weekend\\b|\\btonight\\b`, 'gi'),
  new RegExp(`(?:${NUM_JA})(?:日|週間|か月|ヶ月|カ月)前|先週末|今夜`, 'g'),
  /(?:先週|今週|先月|今月|昨日|おととい|一昨日|今朝|昨夜)(?:の)?(?:[月火水木金土日]曜(?:日)?)?(?:の(?:夜勤|日勤|夕方|朝|昼|夜))?|[0-9０-９]{1,2}月[0-9０-９]{1,2}日|[0-9０-９]{1,2}時(?:[0-9０-９]{1,2}分)?(?:ごろ|頃)?/g,
  /\b(?:(?:last|this|on|next) (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?: (?:night|morning|evening|afternoon))?|last (?:week|month|night)|yesterday(?: (?:morning|afternoon|evening))?|this morning|the day before yesterday|(?:on )?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]* \d{1,2}(?:st|nd|rd|th)?|(?:at|around) \d{1,2}(?::\d{2})?(?: ?(?:a\.m\.|p\.m\.)|(?: ?(?:am|pm))?\b))(?!\w)/gi,
];

/**
 * 書いた人の名前（名乗り）。名前は組織図に無いので、規則は「名乗る形」だけを見る（他の人の名前は数えない）。
 * 本文に名前があれば1人に決まる。名前を明かすなら、本文ではなく送信の「氏名」で選ぶ。
 */
const NAME_JA = '[\u4e00-\u9fff々]{1,4}|[\u30a0-\u30ff]{2,8}';
// 名前ではない語（部署・勤務帯・立場など）。名乗りの形でもこれらは数えない
const NOT_NAME_JA = /^(?:名前|新人|新入社員|社員|従業員|同僚|担当|担当者|作業員|現場作業員|者|私|自分|本人|夜勤|日勤|昼勤|夜間|総務|営業|製造|物流|販売|倉庫|本社|事務|受付|検品|管理|派遣|パート|アルバイト|リーダー|マネージャー|スタッフ)$|(?:者|員|部|課|係|勤|務|班|担当|部門|チーム|シフト)$/;
const NOT_NAME_EN = /^(?:Sales|HQ|Head|Office|Warehouse|Manufacturing|Logistics|General|Affairs|Admin|Night|Day|Shift|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|May|June|July|August|September|October|November|December|I|The|A|An|Just|New|Still|Not|Here|Writing|Reporting|Hello|Hi|Hey|Urgent|Important|Please|Thanks|Sorry|Also|Recently|Last|This|That|Someone|Everyone|Nobody|My|Our|We)$/;
const NAME_RULES = [
  // 「山口です。」「夜勤の山口です。」「伊藤と申します」
  { re: new RegExp(`(?:^|[。！？\\n、]|\\s)(?:私は|わたしは)?(?:[^\\s。、！？]{0,12}?の)?(${NAME_JA})(?:と申します|といいます|と言います|です[。！\\s]|です$)`, 'g'), lang: 'ja' },
  // 文の終わりの署名：「…お願いします。清水」「…受けました。加藤（架空）」「山本（総務、本社勤務）」
  { re: new RegExp(`(?:^|[。！？\\n])\\s*(${NAME_JA})\\s*(?:[（(][^）)]*[）)])?\\s*$`, 'g'), lang: 'ja' },
  // 「My name is Riley Chen」「this is Jamie Park」「I'm Casey Morgan」
  { re: /\b(?:[Mm]y name is|[Tt]his is|[Ii]t's|[Ii]t is|I'm|I am|I, )\s*([A-Z][a-z]+(?: [A-Z][a-z]+)?)\b/g, lang: 'en' },
  // 行の頭の「Alex Rivera: …」「Casey Morgan from Logistics …」「Kai Mercer here」
  { re: /(?:^|\n)\s*([A-Z][a-z]+ [A-Z][a-z]+)(?=\s*(?::|,|\bfrom\b|\bhere\b|\bin\b))/g, lang: 'en' },
  // 文の終わりの署名：「… Thanks, Morgan Kade」「… — Jesse Lin」
  { re: /[.!?]\s*(?:-|—|–|[Rr]egards,|[Tt]hanks,|[Bb]est,|[Ss]incerely,)?\s*([A-Z][a-z]+ [A-Z][a-z]+)\.?\s*(?:\(fictional\))?\s*$/g, lang: 'en' },
];

function isName(n, lang) {
  if (lang === 'ja') return !NOT_NAME_JA.test(n);
  return n.split(' ').every((w) => !NOT_NAME_EN.test(w));
}

// ---- AI が「書いた人の名前」と答えたものの確かめ ----
// 人が書いた長めの報告で、AI が「I」・役職・文全体を名前と答えた（docs/evidence/29-human-reports.md）。
// 名前ではないとはっきり分かるものだけを捨てる。迷うものは残す（小文字の署名、1語の名前、役職と名前の組）。
// 規則が見つけた名前には使わない。NOT_NAME_JA は「部」で終わる語を外すので、「阿部」「服部」を落とさないよう別の一覧にする。
const words = (x) => new Set(x.trim().split(/\s+/));
// 名前にはならない語（代名詞、つなぎの語、よく使う動詞）
const EN_PLAIN = words(`i me myself we us our ours ourselves you your yours they them their he him his she her it its this that these those who someone somebody anyone everyone nobody everybody
  the a an my mine and or but if so as at in on of to from for with by about after before during when while then there here not no yes also just only still very all both each other another
  am is are was were be been being have has had do does did can could would should tell told said say says ask asked see saw seen went go gone got get made make took take came come called call felt feel found find gave give put heard hear know knew think thought work worked working write writing report reporting reported notice noticed
  hi hello hey dear thanks thank please sorry regards sincerely new old same own anonymous anon unknown name fictional`);
// 役職・職種・立場、部署・拠点・勤務時間帯の語。Cook・Baker のように姓でもある語は入れない
const EN_ROLE = words(`employee worker staff member team crew colleague coworker co-worker manager supervisor boss lead leader chief captain officer director president executive assistant associate intern trainee newcomer hire temp contractor
  operator technician engineer mechanic inspector driver picker packer clerk receptionist accountant cashier nurse doctor teacher pilot attendant purser dispatcher agent guard cleaner janitor planner analyst developer designer
  flight cabin maintenance ramp gate ground security customer service passenger reporter writer author person people individual man woman guy witness victim whistleblower fa fo ca first second third senior junior head deputy
  sales manufacturing logistics general affairs admin administration hr it finance legal office hq headquarters warehouse factory plant site department dept division section branch company floor line production shift night day morning evening overnight graveyard weekend part-time full-time`);
const EN_PRONOUN = words('i me myself we us our ourselves they them their it');
// 上の語のうち、人の名前でもある語。名乗り・署名の形か2語の組で、頭が大文字なら名前として残す
const EN_ALSO_NAME = words('an do so said say see saw my he her she you day branch plant ground guard lead major long');
const EN_INTRO = /^(?:(?:hi|hello|hey|dear \w+)\b[\s,!.]*)?(?:my name is|my name's|the name is|name:|this is|it's|it is|i'm|i am|i,|signed,?|regards,|sincerely,|thanks,|best,)\s*/i;
const JA_PLAIN = /^(?:私|わたし|わたくし|僕|ぼく|俺|おれ|自分|うち|当方|本人|我々|私たち|わたしたち|名前|氏名|匿名|者|人|方|誰か|皆|みんな|彼|彼女|同僚|先輩|後輩|上司|部下|新人|新入り|若手|中堅|ベテラン|古株)$/;
const JA_ROLE = /^(?:.*(?:社員|職員|従業員|作業員|事務員|販売員|警備員|検査員|担当|担当者|責任者|管理者|経験者|勤務者|スタッフ|メンバー|リーダー|マネージャー|チーフ|アルバイト|パート|パートタイマー|派遣|インターン|オペレーター|ドライバー)|(?:部|課|係|室|所|工場|副|支社)?長|主任|社長|役員|受付|事務|経理|人事|検品|梱包|管理職|(?:総務|営業|製造|物流|販売|経理|人事|管理|事務|開発|企画|品質管理)(?:部|課|係|部門|チーム|担当)?|本社|支社|工場|倉庫[AＡBＢ]?|[AＡBＢ]倉庫|(?:夜|日|昼|遅|早|夕)(?:勤|番)(?:者|務|帯|担当|シフト)?|夜間|日中|昼間|(?:夜|昼|日中)?(?:の)?シフト)$/;

// ---- 「名前を出さないで」という頼み ----
// 人が書きそうな文なのに、AI が「please keep my name out of this」「私の名前は出さないでください」を名前と答えた（docs/evidence/31-sample-change.md）。
// 頼みの文では、本人の名前らしい語が入っているときだけ名前として残す。知らない語は残す（迷ったら警告する）。
const EN_REQUEST = /\b(?:anonymous(?:ly)?|anonymity|confidential(?:ly|ity)?)\b|\b(?:keep|leave|withhold|hide|remove|omit|protect|conceal)\b[^.!?]{0,40}\b(?:name|identity|me|out of)\b|(?:\b(?:not|never|without|dont)|n['’]t)\b[^.!?]{0,20}\b(?:tell|telling|share|sharing|shared|use|using|used|mention|mentioning|mentioned|include|including|included|reveal|revealing|revealed|disclose|disclosing|disclosed|give|giving|identify|name|say|let|put)\b/i;
const EN_REQUEST_PLAIN = words(`keep keeping kept leave leaving withhold hide remove omit protect conceal don't dont didn't doesn't won't can't without share sharing shared use using used mention mentioning mentioned include including included reveal revealing revealed disclose disclosing disclosed giving identify identified telling let put
  names identity anonymously anonymity confidential confidentially confidentiality private secret out off away remain remaining stay staying want wants wish prefer like need needs hope appreciate ask because since until any may might must will shall never anything everything details information
  afraid scared worried nervous fear fearful concerned anxious payback retaliation retaliate revenge trouble fired job safe i'm i'd i've i'll it's that's`);
const JA_REQUEST = /(?:名前|氏名|実名|名[はを]|身元|素性|こと|誰|だれ|私|自分|本人|[がだと])[^。、!?\n]{0,12}?(?:(?:出|明か|知ら|漏ら|洩ら|話)さ(?:な|ず)|(?:書か|言わ|使わ|伝え|知らせ|教え|載せ|見せ|分から|わから)(?:な|ず)|伏せ|隠し)|匿名|内緒|秘密|内密/;
const JA_REQUEST_PLAIN = /^(?:誰|だれ|会社|職場|通報者|報告者|投稿者|相談者|書いた人|送った人|これ|それ|この件|今回|今後|以上|事実|真実|本当|残念|深刻|緊急|至急|今|当面|絶対|通報|報告|内容|連絡|返信|周囲|周り|家族|個人名|会社名|部署名|できれば|すみません|報復|仕返し|心配|不安|迷惑|大変|困難|必要|無理|危険|結構|内緒|秘密|内密|匿名|匿名希望|希望|実名|身元)$/;
const JA_NAME_SHAPE = /^(?:[\u4e00-\u9fff々]{1,4}(?:[ ・]?[\u4e00-\u9fff々]{1,4}|[ ・][\u3040-\u309f]{1,5}|[\u3040-\u309f]{2,4}|[ ・]?[\u30a0-\u30ff]{1,8})?|[\u30a0-\u30ff]{2,16}|[\u3040-\u309f]{2,5})$/;

// 動詞・形容詞の終わり。姓と名の間に区切りがあれば見ない。ひらがなだけの名前（もりした・かない・そうた）と重なる終わりは、漢字の入った語だけで見る
const notNameEnding = (n) => !/[ ・]/.test(n) && (/[\u4e00-\u9fff]/.test(n)
  ? /(?:しい|たい|ます|せん|ない|けれ?ば|れば|って|った|した|いた|する|ので|こと|だけ|らい|わい)$/.test(n)
  : /(?:しい|たい|ます|ません|けれ?ば|って|する|なので|.{2,}ました|だった|かった|している|していた)$/.test(n) || /^.{2,}ない$/.test(n) && n.length > 3 || /^(?:しました|いない|しない|こわい|つらい|ひどい|いや|むり|そう|ほんとう|よろしく|おねがい|だから|どうか|たぶん|ずっと|もう|やめて|もうむり|なし|はなし|(?:いや|むり|そう|だめ|ほんとう|こわいん)だ)$/.test(n));

/** 「名前を出さないで」と頼む文の中に、本人の名前らしい語があるか。頼みの文でなければ null */
function nameInRequest(q) {
  if (/[\u3040-\u30ff\u3400-\u9fff]/.test(q)) {
    if (!JA_REQUEST.test(q)) return null;
    const isPersonal = (n) => JA_NAME_SHAPE.test(n) && !notNameEnding(n) && !JA_REQUEST_PLAIN.test(n) && !JA_PLAIN.test(n) && !JA_ROLE.test(n);
    // 「夜勤の山口」「会社に山口」は後ろを見る。「なかの」「たにぐち」のように名前の中の「の」「に」もあるので、切らない形も見る
    const ok = (x) => {
      const n = x.replace(/\([^)]*\)?/g, '').replace(/^(?:私|わたし|わたくし|僕|俺)が?(?=.)/, '').replace(/(?:さん|様|氏)$/, '').trim();
      return [0, ...[...n.matchAll(/[のにへ]/g)].map((m) => m.index + 1)].some((k) => isPersonal(n.slice(k).trim()));
    };
    return q.split(/[。、!?\n]+/).map((x) => x.trim()).filter(Boolean).some((x) => {
      // 「清水の名前は…」「清水が書いた…」「清水だと…」「名前は清水です」「清水と申します」、文の終わりの署名
      const m = x.match(/^(.+?)の(?:名前|氏名|実名|名(?=[はを])|こと|身元)/) ?? (JA_REQUEST.test(x) ? x.match(/^(.+?)(?:(?:が|から)(?=の?(?:書|送|出|言|話|聞|伝|通報|報告|相談|投稿))|だと|だって|という|と(?=言|書|伝))/) : null)
        ?? x.match(/^(?:.*?は)?(.+?)(?:(?:と申します|といいます|と言います|です)(?:が|けど|けれど|ので|$)|(?:だ|より)$)/);
      return ok(m ? m[1] : x) || (/^[\u3040-\u309f]+だ$/.test(x) && ok(x)) || ok((x.match(/^(.+?)(?:と申します|といいます|と言います|です)/) ?? ['', ''])[1]) || ok((x.match(/^(.+?)は/) ?? ['', ''])[1]) // 「清水は匿名希望です」
        || ok((x.match(/名前は(.+?)(?:です|と申|とい|と言)/) ?? ['', ''])[1]);
    });
  }
  if (!EN_REQUEST.test(q)) return null;
  const plain = (w) => { const l = w.toLowerCase().replace(/’/g, "'").replace(/'s$/, ''); return l.length < 2 || [l, l.replace(/s$/, '')].some((x) => EN_PLAIN.has(x) || EN_ROLE.has(x) || EN_REQUEST_PLAIN.has(x)); };
  const unknown = (w) => w !== undefined && !plain(w);
  // 名前が来る場所では、Will・May・Hope・Do のように名前でもある語も、大文字なら名前とみなす
  const nameLike = (w) => unknown(w) || (/^\p{Lu}/u.test(w ?? '') && (EN_ALSO_NAME.has(w.toLowerCase()) || /^(?:Will|May|Hope|Art|Job|Van|Long)$/.test(w)));
  const all = q.match(/[\p{L}'’-]+/gu) ?? [];
  if (all.length <= 4 && all.some(unknown)) return true; // 短い答えは、知らない語が1つでもあれば残す
  // 大文字で始まる知らない語（曜日・月などは除く）
  if (all.some((w) => /^\p{Lu}/u.test(w) && unknown(w) && !NOT_NAME_EN.test(w))) return true;
  if (/\bname(?: is|['’]s) \p{Lu}/u.test(q)) return true; // 「My name is May」のように、ほかの意味もある名前
  // 小文字の名前は、名前が来る場所だけを見る：名乗り、「me, riley,」「my name (riley)」、「that riley wrote」「from riley」「mention riley」、終わりの署名
  const W = "([\\p{L}'’-]+)";
  return [`\\b(?:name is|name's|this is|it's|it is|call me|(?:signed|regards|sincerely|thanks|best),)\\s+${W}`, `\\b(?:i'm|i am)\\s+${W}(?:\\s+\\p{L}+)?(?=\\s*(?:[,.;]|$|from\\b|and\\b|but\\b|in\\b))`, `\\b(?:me|name|i)\\s*[,(:-]\\s*${W}`, `\\bthat\\s+${W}\\s+(?:wrote|sent|said|reported|told|is|was)\\b`,
    `\\b(?:from|by|mention|name|identify)\\s+${W}`, `(?:^|[.!?,]\\s*)${W}(?:\\s+\\p{L}+)?\\s+(?:here|from)\\b`, `^${W}(?:\\s+\\p{L}+)?\\s*[,(:-]`, `[.!?,-]\\s*${W}(?:\\s+\\p{L}+)?[.\\s]*$`].some((re) => [...q.matchAll(new RegExp(re, 'giu'))].some((m) => nameLike(m[1])));
}

/** AI が名前と答えた語を、名前として数えてよいか */
export function plausibleName(quote) {
  // 伏せた印（[name]・［名前］・[Person 1]）は名前ではない
  let q = String(quote ?? '').normalize('NFKC').replace(/\[[^\]]*\]/g, ' ').trim();
  if (/^["“「『].?["”」』]/.test(q)) return false; // "B" のような記号だけの呼び名
  const inRequest = nameInRequest(q);
  if (inRequest !== null) return inRequest;
  if (/[\u3040-\u30ff\u3400-\u9fff]/.test(q)) {
    q = q.replace(/\([^)]*\)/g, ' ').replace(/^[\s、。「『]+|[\s、。!?:」』]+$/g, '');
    const intro = /^(?:私|わたし|僕|俺)?(?:の名前)?は|(?:と申します|といいます|と言います|です|でございます|だ|より)$/;
    const introduced = intro.test(q);
    q = q.replace(intro, '').replace(/(?:と申します|といいます|と言います|です|でございます|だ|より)$/, '');
    // 「夜勤の山口」は「の」の後ろを見る。「あやの」のように後ろが無ければ、そのまま見る
    if (introduced || q.length <= 16) q = q.split('の').pop() || q;
    q = q.trim();
    if (!q || /[。、!?]/.test(q) || q.replace(/\s/g, '').length > 10) return false;
    if (/(?:ました|ます|ません|でした|ている|ていた|された)$/.test(q) || (q.length > 5 && /(?:った|れた|した|ない)$/.test(q))) return false; // 「もりした」は残す
    return !q.split(/\s+/).every((w) => JA_PLAIN.test(w) || JA_ROLE.test(w));
  }
  // 長い句の中の名乗り（「… call me riley if …」「It was me, Riley」）は、そこだけを見る
  const inside = q.match(/\b(?:my name is|my name's|name is|call me|i go by|it was me,|signed,?|regards,|sincerely,|thanks,)\s+([\p{L}'’.-]+(?:\s+\p{Lu}[\p{L}'’.-]+)?)/iu);
  if (inside && (inside.index > 0 || /^(?:call me|i go by|it was me)/i.test(q)) && plausibleName(`my name is ${inside[1]}`)) return true;
  const introduced = EN_INTRO.test(q);
  q = q.replace(EN_INTRO, '').replace(/\([^)]*\)/g, ' ').trim();
  // 名乗りの後ろ（「… from Sales」「…, a picker」「… and my lead …」）は名前ではない
  if (introduced || /^\S+(?:\s+\S+)?\s+(?:from|here|in|at)\b/i.test(q)) q = q.split(/\s*[,.;:!?]\s|\s+(?:from|in|at|on|here|and|but|who|with|writing|reporting)\b/i)[0];
  const tokens = q.split(/\s+/).map((w) => w.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '').replace(/['’]s$/, '')).filter(Boolean);
  if (tokens.length === 0 || tokens.length > 4) return false;
  const isWord = (w) => { const l = w.toLowerCase(); return EN_PLAIN.has(l) || EN_ROLE.has(l) || EN_ROLE.has(l.replace(/s$/, '')); };
  const asName = (w, i) => (introduced || i > 0) && /^\p{Lu}/u.test(w) && EN_ALSO_NAME.has(w.toLowerCase()) && tokens.length <= 2 && !tokens.some((t) => t !== w && EN_ROLE.has(t.toLowerCase()));
  const known = (w, i) => isWord(w) && !asName(w, i);
  // 「Warehouse B」の B のような1文字は、知っている語と並ぶときだけ無視する
  if (tokens.some(known) && tokens.every((w, i) => known(w, i) || w.length === 1)) return false;
  return !tokens.some((w) => EN_PRONOUN.has(w.toLowerCase()));
}

/** 夜の時刻は夜勤の手がかりにもなる（「Around 2 a.m.」「深夜2時」） */
const NIGHT_TIME_RULES = [
  /\b(?:1[01]|[1-4])(?::\d{2})? ?(?:a\.m\.|am\b)|\b(?:1[01])(?::\d{2})? ?(?:p\.m\.|pm\b)|\bmidnight\b|\bin the middle of the night\b/gi,
  /(?:深夜|夜中|未明)(?:の)?[0-9０-９一二三四五]{0,2}時?|午前[0-4０-４一二三四]時|(?:2[2-4]|２[２-４])時/g,
];

const ALONE_RULES = [
  /(?:私|わたし|自分)(?:しか|だけ(?:が|しか)?)(?:その場に)?(?:い(?:なかった|た)|残っていた|残っていなかった)|(?:一人|ひとり|1人)(?:だった|でした|きり|で(?:いた|作業|残って|担当))|(?:ほか|他)(?:に|の人?は?|の誰も|の人も)?(?:誰も|だれも)?(?:い|残って)(?:い)?(?:なかった|ませんでした)|誰も(?:い|残って)(?:い)?(?:なかった|ませんでした)|(?:私|わたし|自分)(?:一人|ひとり|1人)(?:しか)?(?:いなかった|いませんでした|でした|だった)/g,
  /\b(?:i was (?:the only (?:one|person|employee|worker|staff member)(?: (?:there|left|around|on (?:the )?(?:floor|shift|site)))?|(?:left )?alone|by myself|on my own)|i was left by myself|only i was there|(?:nobody|no one) else (?:was|stayed|remained)(?: there| around| behind)?|everyone else had (?:left|gone))\b/gi,
];

/** 他人を指す形。値のすぐ後ろにこれが続けば maybeOther（日本語：「物流の同僚」、英語：「a logistics coworker」） */
const OTHER_AFTER_JA = /^(?:の)?(?:[^\s、。]{0,8}?の)?(?:同僚|上司|先輩|後輩|課長|部長|係長|主任|リーダー|担当者|人|方|社員|メンバー)/;
// 値が人を直接修飾する形だけ（a logistics coworker / the sales team lead）。my・the などが挟まれば別の句とみなす
const OTHER_AFTER_EN = /^(?:\s+(?!(?:my|our|the|a|an|his|her|their|your|and|or|i|me|we)\b)[a-z]+)?\s+(?:coworkers?|co-workers?|colleagues?|managers?|supervisors?|bosses?|leads?|leaders?|guys?|people|person|staff|employees?|workers?)\b/i;
/** 英語は前に置く形も見る：「my manager in sales」「someone from logistics」 */
const OTHER_BEFORE_EN = /\b(?:coworkers?|colleagues?|managers?|supervisors?|boss|lead|someone|people|staff|guy)\s+(?:in|from|at|on)\s+(?:the\s+)?$/i;

function addClue(out, c) {
  // 同じ種類・同じ値・重なる位置は1つにまとめる
  if (out.some((o) => o.kind === c.kind && o.value === c.value && o.start < c.end && c.start < o.end)) return;
  out.push(c);
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** 規則で手がかりを抜き出す。返す手がかりは文中の位置つき */
export function extractByRules(text) {
  const src = String(text ?? '');
  const clues = [];
  for (const [kind, table] of Object.entries(ROSTER)) {
    for (const [value, words] of Object.entries(table)) {
      for (const w of words.ja) {
        let i = src.indexOf(w);
        while (i !== -1) {
          const end = i + w.length;
          const maybeOther = OTHER_AFTER_JA.test(src.slice(end, end + 16));
          addClue(clues, { kind, value, quote: w, start: i, end, source: 'rule', lang: 'ja', maybeOther, counted: true });
          i = src.indexOf(w, end);
        }
      }
      for (const w of words.en) {
        const re = new RegExp(`\\b${escapeRe(w)}\\b`, 'gi');
        for (const m of src.matchAll(re)) {
          const start = m.index;
          const end = start + m[0].length;
          const maybeOther = OTHER_AFTER_EN.test(src.slice(end, end + 40)) || OTHER_BEFORE_EN.test(src.slice(Math.max(0, start - 40), start));
          addClue(clues, { kind, value, quote: m[0], start, end, source: 'rule', lang: 'en', maybeOther, counted: true });
        }
      }
    }
  }
  for (const r of TENURE_RULES) {
    for (const m of src.matchAll(r.re)) {
      addClue(clues, { kind: 'tenure', value: r.value, quote: m[0], start: m.index, end: m.index + m[0].length, source: 'rule', maybeOther: false, counted: true });
    }
  }
  for (const re of DATETIME_RULES) {
    for (const m of src.matchAll(re)) {
      addClue(clues, { kind: 'datetime', value: m[0], quote: m[0], start: m.index, end: m.index + m[0].length, source: 'rule', maybeOther: false, counted: true });
    }
  }
  for (const { re, lang } of NAME_RULES) {
    for (const m of src.matchAll(re)) {
      const n = m[1];
      if (!isName(n, lang)) continue;
      const start = m.index + m[0].indexOf(n);
      addClue(clues, { kind: 'name', value: 'name', quote: n, start, end: start + n.length, source: 'rule', maybeOther: false, counted: true });
    }
  }
  for (const re of NIGHT_TIME_RULES) {
    for (const m of src.matchAll(re)) {
      addClue(clues, { kind: 'shift', value: 'Night', quote: m[0], start: m.index, end: m.index + m[0].length, source: 'rule', maybeOther: false, counted: true });
    }
  }
  for (const re of ALONE_RULES) {
    for (const m of src.matchAll(re)) {
      addClue(clues, { kind: 'alone', value: 'alone', quote: m[0], start: m.index, end: m.index + m[0].length, source: 'rule', maybeOther: false, counted: true });
    }
  }
  return clues.sort((a, b) => a.start - b.start || a.end - b.end);
}

/** 組織図の値の一覧（LLM に選ばせる値。「none」は該当なし） */
export const ROSTER_VALUES = [
  ...Object.values(ROSTER).flatMap((t) => Object.keys(t)),
  TENURE.short,
  TENURE.long,
];

function toRosterValue(kind, v) {
  if (typeof v !== 'string') return null;
  if (kind === 'tenure') return [TENURE.short, TENURE.long].includes(v) ? v : null;
  const table = ROSTER[kind];
  if (!table) return null;
  const low = v.toLowerCase();
  for (const [value, words] of Object.entries(table)) {
    if (value.toLowerCase() === low || words.ja.includes(v) || words.en.includes(low)) return value;
  }
  return null;
}

/**
 * LLM の手がかりを足す。足すだけで、規則の手がかりは消さない・counted を下げない。
 * 採用条件：quote が本文にそのまま有る。dept/site/shift/tenure は組織図の値に対応する。
 * LLM の「他人」という判断は maybeOther の印になるだけ（数えるのはやめない）。
 * 本文が変わっても、quote で位置を探し直すので、そのまま使い回せる。
 */
export function mergeLLM(text, ruleClues, llmClues) {
  const src = String(text ?? '');
  const out = ruleClues.map((c) => ({ ...c }));
  const rejected = [];
  for (const l of Array.isArray(llmClues) ? llmClues : []) {
    if (!l || typeof l.quote !== 'string' || l.quote.length === 0 || !KINDS.includes(l.kind)) {
      rejected.push({ ...l, why: 'bad shape' });
      continue;
    }
    const start = src.indexOf(l.quote);
    if (start === -1) {
      rejected.push({ ...l, why: 'quote not in text' });
      continue;
    }
    let value;
    if (l.kind === 'datetime') value = l.quote;
    else if (l.kind === 'alone') value = 'alone';
    else if (l.kind === 'name') value = 'name';
    else {
      value = toRosterValue(l.kind, l.roster_value) ?? toRosterValue(l.kind, l.quote);
      if (!value) {
        rejected.push({ ...l, why: 'not a roster value' });
        continue;
      }
    }
    const end = start + l.quote.length;
    const same = out.find((o) => o.kind === l.kind && o.start < end && start < o.end);
    if (same) {
      if (l.about === 'other') same.maybeOther = true; // 印は足せる。counted は変えない
      same.alsoLLM = true;
      continue;
    }
    // AI の答えのうち、名前だけは規則で確かめる。規則が見つけた名前は、上で残っている
    if (l.kind === 'name' && !plausibleName(l.quote)) {
      rejected.push({ ...l, why: 'not a name' });
      continue;
    }
    out.push({ kind: l.kind, value, quote: l.quote, start, end, source: 'llm', maybeOther: l.about === 'other', counted: true });
  }
  return { clues: out.sort((a, b) => a.start - b.start || a.end - b.end), rejected };
}

const HIRAGANA_PARTICLE = /[がをにではのもとへやかよね]/;
const DETERMINER_CLASH = /\b(?:the|a|an)\s+(?:the|a|an|my|our|your|his|her|their|one|some|this|that)\b/gi;

function count(hay, needle) {
  if (!needle) return 0;
  let n = 0;
  for (let i = hay.indexOf(needle); i !== -1; i = hay.indexOf(needle, i + 1)) n++;
  return n;
}

/**
 * 言い換えを当てはめた文が崩れていないかを確かめる。崩れていれば理由、問題なければ null。
 * 30件の測定で見つかった崩れ方を型にした（docs/evidence/15-meter-30.md）：
 *   - 同じ句が隣り合う：「my team lead in my team lead」「the parking lot at the parking lot」「同僚の同僚」「the the」
 *   - 冠詞がぶつかる：「on the a shift」「from the my team」
 *   - 境目で助詞が重なる：「働いていますがが」
 * 元の文にもともとあった形は咎めない（書いた人の文はそのまま）。
 */
export function rewriteProblem(text, rewrite, next) {
  const i = text.indexOf(rewrite.quote);
  const rep = rewrite.replacement;
  const before = next.slice(Math.max(0, i - 40), i);
  const after = next.slice(i + rep.length, i + rep.length + 40);
  // 1. 冠詞のぶつかり（新しくできたものだけ）
  // 0. 言語が変わる（5セット目 t13：日本語の文が英語の一文に置き換わった）
  const ja = (t) => /[\u3040-\u30ff\u4e00-\u9fff]/.test(t);
  // 空の言い換えは「この文を消す」（名乗りの文など）。言語や重なりの確かめは要らない
  if (rep === '') return null;
  if (ja(rewrite.quote) !== ja(rep)) return 'language';
  const clash = (t) => (t.match(DETERMINER_CLASH) ?? []).length;
  if (clash(next) > clash(text)) return 'determiner';
  // 2. 境目で同じかなが重なる（がが・のの）
  const last = rep.slice(-1);
  const first = rep.slice(0, 1);
  if ((last && last === after.slice(0, 1) && HIRAGANA_PARTICLE.test(last)) || (first && first === before.slice(-1) && HIRAGANA_PARTICLE.test(first))) return 'particle';
  // 3. 同じ語・句が隣り合う：言い換え先のかたまり（英語は語、日本語は2文字以上）が、すぐ前後にもう一度ある
  const isJa = /[぀-ヿ一-鿿]/.test(rep);
  const chunks = new Set();
  if (isJa) {
    for (let a = 0; a < rep.length; a++) for (let b = a + 2; b <= Math.min(rep.length, a + 12); b++) chunks.add(rep.slice(a, b));
  } else {
    const w = rep.split(/\s+/).filter(Boolean);
    for (let a = 0; a < w.length; a++) for (let b = a + 1; b <= Math.min(w.length, a + 5); b++) chunks.add(w.slice(a, b).join(' '));
  }
  for (const ch of chunks) {
    // 元の句にもあった語は、置き換えでできた重なりではない（一文ごとの言い換えでは、ほとんどの語が元の文にある）
    if (rewrite.quote.includes(ch)) continue;
    const generic = !isJa && /^(?:the|a|an|my|our|in|at|on|of|to|and|or|one|of the)$/i.test(ch);
    if (generic) continue;
    // 前後の近く（日本語は「の」「、」などを挟んで4文字以内、英語は2語以内）に同じかたまりがあるか
    const near = isJa
      ? new RegExp(`${escapeRe(ch)}[のとや、]?.{0,2}$`).test(before) || new RegExp(`^.{0,2}[のとや、]?${escapeRe(ch)}`).test(after)
      : new RegExp(`\\b${escapeRe(ch)}(?:\\s+\\S+){0,2}\\s*$`, 'i').test(before) || new RegExp(`^\\s*(?:\\S+\\s+){0,2}${escapeRe(ch)}\\b`, 'i').test(after);
    if (near && count(next, ch) > count(text, ch)) return 'repeat';
  }
  return null;
}

/** 言い換えの候補を本文に当てはめる。quote が本文に無い・長すぎる・当てはめた文が崩れる候補は null */
export function applyRewrite(text, rewrite) {
  if (!rewrite || typeof rewrite.quote !== 'string' || typeof rewrite.replacement !== 'string') return null;
  if (rewrite.quote.length === 0 || rewrite.replacement.length > 600 || rewrite.replacement === rewrite.quote) return null;
  const i = text.indexOf(rewrite.quote);
  if (i === -1) return null;
  let next = text.slice(0, i) + rewrite.replacement + text.slice(i + rewrite.quote.length);
  // 文を消したときは、つなぎ目の空白を1つにする（英語の文の間）
  if (rewrite.replacement === '') next = (text.slice(0, i).replace(/\s+$/, '') + (text.slice(0, i).trim() && text.slice(i + rewrite.quote.length).trim() && /\s$/.test(text.slice(0, i)) ? ' ' : '') + text.slice(i + rewrite.quote.length).replace(/^\s+/, ''));
  return rewriteProblem(text, rewrite, next) ? null : next;
}

/**
 * 言い換えた後の手がかり。AI が「この言い方でもまだ分かる値」と答えたもの（still_reveals: [{kind, value}]）は、
 * 置き換えた部分にあった元の手がかりのうち、種類と値が一致するものを残したまま数える。
 * 組織図の種類（部署・拠点・勤務帯・在籍）は値まで一致したときだけ。日時・その場に一人は種類が一致すれば残す。
 * AI の答えは候補を出さない方向にしか効かない（安全側）。
 */
export function cluesAfterRewrite(text, rewrite, beforeClues, afterClues) {
  const said = Array.isArray(rewrite?.still_reveals) ? rewrite.still_reveals.filter((x) => x && KINDS.includes(x.kind)) : [];
  const i = typeof rewrite?.quote === 'string' ? String(text).indexOf(rewrite.quote) : -1;
  if (said.length === 0 || i === -1) return afterClues;
  const end = i + rewrite.quote.length;
  const newEnd = i + String(rewrite.replacement ?? '').length;
  const matches = (c) =>
    said.some((x) => x.kind === c.kind && (c.kind === 'datetime' || c.kind === 'alone' || x.value === c.value));
  const kept = beforeClues
    .filter((c) => c.counted && c.start < end && i < c.end && matches(c))
    .map((c) => ({ ...c, quote: rewrite.replacement, start: i, end: newEnd, kept: true }));
  return [...afterClues, ...kept];
}

/**
 * roster_k に渡す引数の組。counted な手がかりだけを使う。
 * 同じ種類に値が複数あるとき（本人の部署か同僚の部署か分からない）は、組み合わせをすべて返す。
 * 呼ぶ側は全部を数えて「いちばん小さい k」を表示する＝安全側（値を捨てると k が大きく出て危険側になる）。
 */
export function toRosterQueries(clues) {
  let qs = [{}];
  for (const kind of ['dept', 'site', 'shift', 'tenure']) {
    const vals = [...new Set(clues.filter((c) => c.kind === kind && c.counted).map((c) => c.value))];
    if (vals.length === 0) continue;
    qs = qs.flatMap((q) => vals.map((v) => ({ ...q, [`p_${kind}`]: v })));
  }
  return qs.slice(0, 16); // 組み合わせが多すぎるときは先頭16件（16件を超える文はまれ。超えても最小を探す向きなので安全側に近い）
}

/**
 * 人数の表（サーバーの meter_table）から、組み合わせのうちいちばん小さい人数を引く。ブラウザの中で数える。
 * 表に無い組み合わせは0人＝5人未満（null）とみなす。null が1つでもあれば null（安全側）。
 * @param {{ total: number, cells: { dept: string|null, site: string|null, shift: string|null, tenure: string|null, k: number|null }[] }} table
 */
export function kFromTable(table, queries) {
  const at = new Map(table.cells.map((c) => [[c.dept, c.site, c.shift, c.tenure].map((v) => v ?? '*').join('|'), c.k]));
  let min;
  for (const q of queries) {
    const key = [q.p_dept, q.p_site, q.p_shift, q.p_tenure].map((v) => v ?? '*').join('|');
    const k = at.has(key) ? at.get(key) : null;
    if (k === null) return null;
    if (min === undefined || k < min) min = k;
  }
  return min ?? table.total;
}

/**
 * 表示の段階。k は組織図で当てはまる人数（5人未満はサーバーが null で返す）。
 * 組織図に無い手がかり（日時・その場に一人）は人数を数えられないが、絞り込みを強めるので段階を1つ上げる。
 */
export function level(k, clues) {
  const extra = clues.some((c) => c.counted && (c.kind === 'datetime' || c.kind === 'alone'));
  const alone = clues.some((c) => c.counted && c.kind === 'alone');
  if (alone) return 'red'; // 「その場に私しかいなかった」は、日時と合わせると1人に決まりうる
  if (k === null) return 'red';
  if (k < 20) return extra ? 'red' : 'yellow';
  return extra ? 'yellow' : 'green';
}

// ---------- 画面と測定で共有する、数え直しの手順 ----------

const RANK = { red: 0, yellow: 1, green: 2 };
export const clueId = (c) => `${c.kind}:${c.start}:${c.end}`;
const keysOf = (cs) => new Set(cs.filter((c) => c.counted).map((c) => `${c.kind}|${c.value}`));

/** 規則の手がかり ＋ AI の手がかり（足すだけ）。本人が「自分のことではない」と言ったものは数えない */
export function cluesOf(text, assist, notMe = new Set()) {
  const merged = mergeLLM(text, extractByRules(text), assist?.clues).clues;
  return merged.map((c) => (notMe.has(clueId(c)) ? { ...c, counted: false } : c));
}

export function measure(table, clues) {
  // 書いた人の名前があれば、それだけで1人に決まる
  if (clues.some((c) => c.counted && c.kind === 'name' && !c.maybeOther)) return { k: 1, level: 'red' };
  const k = kFromTable(table, toRosterQueries(clues));
  return { k, level: level(k, clues) };
}

/**
 * 言い換えの候補を、当てはめた後の本文で数え直して選ぶ。AI はもう一度呼ばない（規則 ＋ 先にもらった AI の手がかり）。
 * 出す条件：人数が増える・段階が良くなる、または、手がかりが本当に1つ以上消えて新しい手がかりが増えない。
 * AI が「まだ分かる値」と答えたものは、消えたと見なさない（cluesAfterRewrite）。
 */
export function checkedRewrites(text, assist, table, now) {
  const before = cluesOf(text, assist);
  const beforeKeys = keysOf(before);
  const ok = [];
  for (const r of assist?.rewrites ?? []) {
    const next = applyRewrite(text, r);
    if (next === null) continue;
    const after = cluesAfterRewrite(text, r, before, cluesOf(next, assist));
    const afterKeys = keysOf(after);
    const removes = [...beforeKeys].some((k) => !afterKeys.has(k));
    const adds = [...afterKeys].some((k) => !beforeKeys.has(k));
    const m = measure(table, after);
    // 新しい手がかりを足す言い換えは、人数が増えても出さない（4セット目 q08「若手」→「最近入った」で在籍期間が読めるようになった）
    if (adds) continue;
    if (RANK[m.level] > RANK[now.level] || (m.k ?? 0) > (now.k ?? 0) || removes) ok.push({ rewrite: r, text: next, ...m, kept: after.filter((c) => c.kept) });
  }
  return ok;
}

/** 選んだ候補を全部当てはめた本文と、そのときの人数。AI が「まだ分かる」と答えた手がかりは残して数える */
export function applyAll(text, assist, table, chosen) {
  let cur = text;
  const kept = [];
  for (const c of chosen) {
    const next = applyRewrite(cur, c.rewrite);
    if (next === null) continue;
    kept.push(...cluesAfterRewrite(cur, c.rewrite, cluesOf(cur, assist), []));
    cur = next;
  }
  return { text: cur, ...measure(table, [...cluesOf(cur, assist), ...kept]), kept };
}

/**
 * 言い換えを当てはめた後も、AI が「まだ分かる」と答えた手がかり（kept）を本文に引き継ぐ。
 * 候補の見込み（checkedRewrites・applyAll）はこれを残して数えるので、当てはめた後のメーターも同じに数える
 * （引き継がないと、当てはめた途端に見込みより大きな人数＝危険側が出る）。
 * 引き継いだ文が本文から消えたら（本人がさらに書き換えたら）外す。そのときは AI の確認し直しを促す。
 */
export function carryClues(text, kept) {
  const src = String(text ?? '');
  const out = [];
  for (const c of Array.isArray(kept) ? kept : []) {
    if (!c || typeof c.quote !== 'string' || c.quote.length === 0) continue;
    const start = src.indexOf(c.quote);
    if (start === -1) continue;
    out.push({ ...c, start, end: start + c.quote.length });
  }
  return out;
}

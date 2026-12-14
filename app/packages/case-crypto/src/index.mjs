// 案件ごとの暗号化の土台（PLAN.md 6章「細部の決定」に沿う）。
// ブラウザと Node 22 以降の WebCrypto（globalThis.crypto.subtle）だけで動く。依存なし。
//
// 用語
// - 案件の鍵の組（keyset）：1つの案件・1つの世代につき AES-GCM 256bit の鍵を3つ。
//   body（本文・やり取り）、summary（要約）、reporter（報告者の名前）。
// - 見せる範囲（scope）：full＝3つとも、redacted＝名前の鍵を配らない、summary＝要約の鍵だけ。
//   見せる範囲は画面の表示ではなく「持っている鍵」で決まる。
// - 配布（grant）：鍵の組を、相手ごとに包んだもの。相手は3種類。
//   member（担当者の公開鍵 RSA-OAEP 3072）、secret（報告者の受付番号＋合言葉）、
//   recovery（会社の復旧用の公開鍵。形は member と同じ）。
//
// 守っていること
// - 暗号文は AAD で「案件・欄・世代」に結び付ける。別の案件や欄に差し替えると復号できない。
// - 包んだ鍵も同じ文脈に結び付ける（RSA-OAEP の label、AES-GCM の AAD）。
// - サーバーに渡るのは暗号文・包んだ鍵・公開鍵・ソルトだけ。

const subtle = globalThis.crypto?.subtle;
if (!subtle) throw new Error('WebCrypto（crypto.subtle）が使えない環境です');

export const VERSION = 'v1';
export const KEY_NAMES = Object.freeze(['body', 'summary', 'reporter']);
export const SCOPES = Object.freeze({
  full: Object.freeze(['body', 'summary', 'reporter']),
  redacted: Object.freeze(['body', 'summary']),
  summary: Object.freeze(['summary']),
});
// 欄 → 使う鍵。欄を足すときはここに足す（知らない欄は暗号化させない）。
export const FIELD_KEY = Object.freeze({
  report_body: 'body',
  message: 'body',
  attachment: 'body',
  triage: 'body',          // 振り分けの下書き（本文から作るので本文の鍵）
  summary: 'summary',
  reporter_name: 'reporter',
});

// OWASP Password Storage Cheat Sheet の PBKDF2-HMAC-SHA256 の目安。
export const PBKDF2_ITERATIONS = 600_000;
const RSA_PARAMS = { name: 'RSA-OAEP', modulusLength: 3072, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' };
const AES = { name: 'AES-GCM', length: 256 };

const te = new TextEncoder();
const td = new TextDecoder();

// ---------- 小道具 ----------

export function b64u(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return btoa(s).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}
export function unb64u(str) {
  if (typeof str !== 'string' || !/^[A-Za-z0-9_-]*$/.test(str)) throw new Error('base64url ではありません');
  const s = atob(str.replaceAll('-', '+').replaceAll('_', '/') + '='.repeat((4 - (str.length % 4)) % 4));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}
const rand = (n) => crypto.getRandomValues(new Uint8Array(n));

function assertId(name, v) {
  if (typeof v !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(v)) throw new Error(`${name} は英数字・-・_ の1〜64文字にしてください`);
}
function assertGen(gen) {
  if (!Number.isInteger(gen) || gen < 1) throw new Error('世代は1以上の整数です');
}

// 文脈の文字列。区切りに使う「|」「=」は ID に入らない（assertId）ので、曖昧さが無い。
function fieldContext(caseId, field, gen, recordId) {
  assertId('行ID', recordId);
  return te.encode(`nip/${VERSION}/field|case=${caseId}|field=${field}|gen=${gen}|rec=${recordId}`);
}
function keyContext(caseId, keyName, gen, kind) {
  return te.encode(`nip/${VERSION}/key|case=${caseId}|key=${keyName}|gen=${gen}|to=${kind}`);
}

// ---------- 案件の鍵の組 ----------

/** 新しい案件（または作り直し）の鍵の組を作る。 */
export async function createKeyset(caseId, gen = 1) {
  assertId('案件ID', caseId);
  assertGen(gen);
  const keys = {};
  for (const name of KEY_NAMES) keys[name] = await subtle.generateKey(AES, true, ['encrypt', 'decrypt']);
  return { caseId, gen, keys };
}

/** メンバーを外したとき：世代を1つ上げて3つとも作り直す。古い世代は過去の内容を読むために残す。 */
export async function rotateKeyset(prev) {
  return createKeyset(prev.caseId, prev.gen + 1);
}

// ---------- 欄の暗号化 ----------
// 形：「v1.<世代>.<iv>.<暗号文>」。DB の text 列にそのまま入る。
// recordId：その暗号文を置く行の ID（やり取りならメッセージの ID）。同じ案件の中で
// 行どうしを入れ替えても開かないようにする。呼ぶ側は、取りに行った行の ID を渡す。

export async function encryptField(keyset, field, recordId, plaintext) {
  const keyName = FIELD_KEY[field];
  if (!keyName) throw new Error(`知らない欄です：${field}`);
  const key = keyset.keys[keyName];
  if (!key) throw new Error(`この欄の鍵を持っていません：${field}`);
  const data = typeof plaintext === 'string' ? te.encode(plaintext) : plaintext;
  const iv = rand(12);
  const ct = await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: fieldContext(keyset.caseId, field, keyset.gen, recordId) }, key, data);
  return `${VERSION}.${keyset.gen}.${b64u(iv)}.${b64u(ct)}`;
}

export function envelopeGen(envelope) {
  const parts = String(envelope).split('.');
  if (parts.length !== 4 || parts[0] !== VERSION) throw new Error('暗号文の形が違います');
  const gen = Number(parts[1]);
  assertGen(gen);
  return gen;
}

/**
 * keysets：世代 → 鍵の組（openGrant の結果）。暗号文の世代の鍵で開く。
 * 戻り値は文字列（asBytes なら Uint8Array）。鍵が無い・改ざん・差し替えは例外。
 */
export async function decryptField(keysets, field, recordId, envelope, { asBytes = false } = {}) {
  const keyName = FIELD_KEY[field];
  if (!keyName) throw new Error(`知らない欄です：${field}`);
  const gen = envelopeGen(envelope);
  const ks = keysets instanceof Map ? keysets.get(gen) : keysets?.gen === gen ? keysets : undefined;
  if (!ks) throw new Error(`世代 ${gen} の鍵を持っていません`);
  const key = ks.keys[keyName];
  if (!key) throw new Error(`この欄の鍵を持っていません：${field}`);
  const [, , iv, ct] = envelope.split('.');
  const pt = await subtle.decrypt({ name: 'AES-GCM', iv: unb64u(iv), additionalData: fieldContext(ks.caseId, field, gen, recordId) }, key, unb64u(ct));
  return asBytes ? new Uint8Array(pt) : td.decode(pt);
}

// ---------- 担当者・復旧用の鍵の組（RSA-OAEP） ----------

export async function createMemberKeypair() {
  return subtle.generateKey(RSA_PARAMS, true, ['wrapKey', 'unwrapKey']);
}

export async function exportPublicKey(publicKey) {
  return b64u(await subtle.exportKey('spki', publicKey));
}
export async function importPublicKey(spkiB64u) {
  return subtle.importKey('spki', unb64u(spkiB64u), RSA_PARAMS, true, ['wrapKey']);
}

/** 公開鍵の指紋：SPKI の SHA-256 の先頭16バイトを、4文字ずつ区切った16進。画面で見比べる用。 */
export async function fingerprint(publicKeyOrSpki) {
  const spki = typeof publicKeyOrSpki === 'string' ? unb64u(publicKeyOrSpki) : await subtle.exportKey('spki', publicKeyOrSpki);
  const hex = [...new Uint8Array(await subtle.digest('SHA-256', spki))].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
  return hex.match(/.{4}/g).join(' ');
}

// ---------- 担当者の秘密鍵を守る（合言葉 or パスキーの PRF） ----------

function assertPassphrase(passphrase) {
  if (typeof passphrase !== 'string' || [...passphrase.normalize('NFC')].length < 8) throw new Error('合言葉は8文字以上にしてください');
}
// secret：PBKDF2 に入れる文字列。担当者は合言葉そのもの、報告者は「受付番号＋改行＋合言葉」。
// 長さの確認は呼ぶ側が合言葉だけに対して行う（受付番号の長さで短い合言葉が通らないように）。
async function kekFromPassphrase(secret, salt, iterations) {
  const base = await subtle.importKey('raw', te.encode(secret.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return subtle.deriveKey({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, base, AES, false, ['wrapKey', 'unwrapKey']);
}
async function kekFromPrf(prfOutput, salt) {
  const ikm = prfOutput instanceof Uint8Array ? prfOutput : new Uint8Array(prfOutput);
  if (ikm.length < 32) throw new Error('PRF の出力は32バイト以上が要ります');
  const base = await subtle.importKey('raw', ikm, 'HKDF', false, ['deriveKey']);
  return subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt, info: te.encode(`nip/${VERSION}/member-kek`) }, base, AES, false, ['wrapKey', 'unwrapKey']);
}
const PRIV_AAD = te.encode(`nip/${VERSION}/member-private-key`);

/**
 * 秘密鍵を包んでサーバーに置ける形にする。
 * how = { passphrase } または { prf: Uint8Array }（パスキーの PRF 拡張の出力）。
 */
export async function protectPrivateKey(privateKey, how) {
  const salt = rand(16);
  const iv = rand(12);
  let kek, meta;
  if (how?.prf) {
    kek = await kekFromPrf(how.prf, salt);
    meta = { kdf: 'prf-hkdf-sha256' };
  } else {
    assertPassphrase(how?.passphrase);
    kek = await kekFromPassphrase(how.passphrase, salt, PBKDF2_ITERATIONS);
    meta = { kdf: 'pbkdf2-sha256', iterations: PBKDF2_ITERATIONS };
  }
  const wrapped = await subtle.wrapKey('pkcs8', privateKey, kek, { name: 'AES-GCM', iv, additionalData: PRIV_AAD });
  return { v: VERSION, ...meta, salt: b64u(salt), iv: b64u(iv), wrapped: b64u(wrapped) };
}

export async function unlockPrivateKey(record, how) {
  if (record?.v !== VERSION) throw new Error('秘密鍵の記録の形が違います');
  const salt = unb64u(record.salt);
  let kek;
  if (record.kdf === 'prf-hkdf-sha256') kek = await kekFromPrf(how?.prf ?? new Uint8Array(0), salt);
  else if (record.kdf === 'pbkdf2-sha256') {
    if (!(record.iterations >= PBKDF2_ITERATIONS)) throw new Error('PBKDF2 の回数が足りない記録は受け付けません');
    assertPassphrase(how?.passphrase);
    kek = await kekFromPassphrase(how.passphrase, salt, record.iterations);
  } else throw new Error(`知らない方式です：${record.kdf}`);
  return subtle.unwrapKey('pkcs8', unb64u(record.wrapped), kek, { name: 'AES-GCM', iv: unb64u(record.iv), additionalData: PRIV_AAD },
    { name: 'RSA-OAEP', hash: 'SHA-256' }, true, ['unwrapKey']);
}

// ---------- 配布（鍵の組を相手ごとに包む） ----------

function scopeKeys(scope) {
  const names = SCOPES[scope];
  if (!names) throw new Error(`知らない見せる範囲です：${scope}`);
  return names;
}

/**
 * 公開鍵で包む。kind は 'member'（担当者）、'recovery'（復旧用）、'reporter'（報告者。鍵を作り直した後の世代用）。
 * kind は包むときの文脈（label）に入るので、member の配布を reporter と偽っても開かない。
 */
export async function grantToPublicKey(keyset, publicKey, scope, kind = 'member') {
  if (!['member', 'recovery', 'reporter'].includes(kind)) throw new Error('kind は member・recovery・reporter のどれかです');
  if (kind !== 'member' && scope !== 'full') throw new Error('復旧用と報告者の配布は full だけです');
  const pub = typeof publicKey === 'string' ? await importPublicKey(publicKey) : publicKey;
  const wrapped = {};
  for (const name of scopeKeys(scope)) {
    const w = await subtle.wrapKey('raw', keyset.keys[name], pub, { name: 'RSA-OAEP', label: keyContext(keyset.caseId, name, keyset.gen, kind) });
    wrapped[name] = b64u(w);
  }
  return { v: VERSION, kind, caseId: keyset.caseId, gen: keyset.gen, scope, wrapped };
}

/** 報告者の受付番号＋合言葉で包む。受付番号は合言葉の一部として扱う（どちらか片方では開かない）。 */
export async function grantToSecret(keyset, receiptNo, passphrase) {
  assertId('受付番号', receiptNo);
  assertPassphrase(passphrase);
  const salt = rand(16);
  const kek = await kekFromPassphrase(`${receiptNo}\n${passphrase}`, salt, PBKDF2_ITERATIONS);
  const wrapped = {};
  for (const name of SCOPES.full) {
    const iv = rand(12);
    const w = await subtle.wrapKey('raw', keyset.keys[name], kek, { name: 'AES-GCM', iv, additionalData: keyContext(keyset.caseId, name, keyset.gen, 'secret') });
    wrapped[name] = `${b64u(iv)}.${b64u(w)}`;
  }
  return { v: VERSION, kind: 'secret', caseId: keyset.caseId, gen: keyset.gen, scope: 'full', kdf: 'pbkdf2-sha256', iterations: PBKDF2_ITERATIONS, salt: b64u(salt), wrapped };
}

/**
 * 配布を開いて鍵の組を取り出す。
 * opener = { privateKey }（member / recovery）または { receiptNo, passphrase }（secret）。
 * expect = { caseId, gen }：開く側が期待する案件と世代。サーバーが別の案件の配布を渡してきても、
 * 文脈が合わず失敗する（label・AAD に案件と世代が入っているため）。
 */
export async function openGrant(grant, opener, expect) {
  if (grant?.v !== VERSION) throw new Error('配布の形が違います');
  assertId('案件ID', expect?.caseId);
  assertGen(expect?.gen);
  const caseId = expect.caseId;
  const gen = expect.gen;
  const names = scopeKeys(grant.scope);
  const keys = {};
  if (grant.kind === 'member' || grant.kind === 'recovery' || grant.kind === 'reporter') {
    for (const name of names) {
      keys[name] = await subtle.unwrapKey('raw', unb64u(grant.wrapped[name]), opener.privateKey,
        { name: 'RSA-OAEP', label: keyContext(caseId, name, gen, grant.kind) }, AES, true, ['encrypt', 'decrypt']);
    }
  } else if (grant.kind === 'secret') {
    if (!(grant.iterations >= PBKDF2_ITERATIONS)) throw new Error('PBKDF2 の回数が足りない配布は受け付けません');
    assertId('受付番号', opener?.receiptNo);
    assertPassphrase(opener?.passphrase);
    const kek = await kekFromPassphrase(`${opener.receiptNo}\n${opener.passphrase}`, unb64u(grant.salt), grant.iterations);
    for (const name of names) {
      const [iv, w] = grant.wrapped[name].split('.');
      keys[name] = await subtle.unwrapKey('raw', unb64u(w), kek,
        { name: 'AES-GCM', iv: unb64u(iv), additionalData: keyContext(caseId, name, gen, 'secret') }, AES, true, ['encrypt', 'decrypt']);
    }
  } else throw new Error(`知らない配布です：${grant.kind}`);
  return { caseId, gen, scope: grant.scope, keys };
}

/** 複数の世代の鍵の組を、decryptField に渡せる Map にまとめる。 */
export function keyring(...keysets) {
  return new Map(keysets.map((k) => [k.gen, k]));
}

// ---------- 復旧用の秘密鍵を紙に印刷する形 ----------

export async function exportRecoveryPrivateKey(privateKey) {
  return b64u(await subtle.exportKey('pkcs8', privateKey));
}
export async function importRecoveryPrivateKey(pkcs8B64u) {
  return subtle.importKey('pkcs8', unb64u(pkcs8B64u), { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['unwrapKey']);
}

// ---------- 報告者の受付番号と合言葉 ----------
// どちらもブラウザで作る。受付番号はハッシュだけをサーバーに送り、合言葉はどこにも送らない。
// 文字は Crockford の base32（0/O・1/I/L の取り違えが起きにくい）。32 は 256 を割り切るので偏りが出ない。
const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
function b32(n) {
  return [...rand(n)].map((x) => B32[x & 31]).join('');
}

/** 受付番号：R-XXXX-XXXX-XXXX-XXXX（80bit）。 */
export function newReceiptNo() {
  return 'R-' + b32(16).match(/.{4}/g).join('-');
}
/** 合言葉：xxxxx-xxxxx-xxxxx-xxxxx（100bit。小文字）。 */
export function newPassphrase() {
  return b32(20).toLowerCase().match(/.{5}/g).join('-');
}
/** 打ち直した受付番号をそろえる（前後の空白・全角・小文字を許す）。形が違えば例外。 */
export function normalizeReceiptNo(input) {
  const s = String(input ?? '').normalize('NFKC').trim().toUpperCase().replace(/\s+/g, '');
  if (!/^R-[0-9A-Z]{4}(-[0-9A-Z]{4}){3}$/.test(s)) throw new Error('受付番号の形が違います（R-XXXX-XXXX-XXXX-XXXX）');
  return s;
}
/** サーバーに送る受付番号のハッシュ（SHA-256 の16進64文字）。 */
export async function receiptHash(receiptNo) {
  const d = await subtle.digest('SHA-256', te.encode(normalizeReceiptNo(receiptNo)));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * 報告者の証明：受付番号と合言葉から作る16進64文字。報告者の呼び出しには、受付番号のハッシュと一緒にこれを送る。
 * サーバーはこの値の SHA-256 だけを持つ（DB が漏れても、そこから証明は作れない）。
 * 合言葉は 100bit の乱数なので、遅い KDF は要らない。鍵を包む PBKDF2 とは info を分けた別の値で、
 * 証明から合言葉や復号の鍵は求まらない。
 */
export async function reporterProof(receiptNo, passphrase) {
  assertPassphrase(passphrase);
  const msg = `nip/${VERSION}/reporter-proof\n${normalizeReceiptNo(receiptNo)}\n${passphrase.trim().normalize('NFC')}`;
  const d = await subtle.digest('SHA-256', te.encode(msg));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// ---------- 報告者の鍵の組 ----------
// 世代1の鍵は受付番号＋合言葉で包む（secret の配布）。担当者は合言葉を知らないので、鍵を作り直した後の
// 世代を報告者に配れない。そこで報告者にも RSA の鍵の組を持たせ、秘密鍵は受付番号＋合言葉で包んでサーバーに置く。
// 世代2以降は、この公開鍵あての 'reporter' の配布で渡す。

/** 報告者の鍵の組を作る。返す publicKey（SPKI の base64url）と record をサーバーに置く。 */
export async function createReporterKey(receiptNo, passphrase) {
  assertId('受付番号', receiptNo);
  const kp = await createMemberKeypair();
  return { publicKey: await exportPublicKey(kp.publicKey), record: await protectPrivateKey(kp.privateKey, { passphrase: `${receiptNo}\n${passphrase}` }) };
}

/** 報告者の秘密鍵を、受付番号＋合言葉で取り出す。 */
export async function unlockReporterKey(record, receiptNo, passphrase) {
  assertId('受付番号', receiptNo);
  assertPassphrase(passphrase);
  return unlockPrivateKey(record, { passphrase: `${receiptNo}\n${passphrase}` });
}


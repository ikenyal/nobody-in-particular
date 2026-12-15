#!/usr/bin/env node
// 権限テスト（暗号化つき・通し）：未ログインの報告者・窓口の担当者 A（振り分け先）・窓口の担当者 B（振り分け先でない）・
// 担当者でない利用者 C で Data API に当て、見えてはいけない組み合わせが 0 件か、読めるべき人だけが復号できるかを確かめる。
// db query（amplify_admin）は RLS を素通りするので、権限は必ず Data API で確かめる。db query は準備と「DB には暗号文しか無い」の確認だけに使う。
//
// 使い方：AWS_PROFILE=... AWS_REGION=ap-northeast-1 AWS_AMPLIFY_PSQL_BIN=/opt/homebrew/opt/libpq/bin/psql node scripts/rls-check.mjs [env]
// テスト用の利用者（@example.com）・パスワード・秘密鍵の合言葉・復旧用の秘密鍵は .secrets/rls-check/ に置く（git に入れない）。
// 出力に鍵・JWT・パスワードは出さない。期待と違えば終了コード 1。文はすべて架空。
import { execFileSync } from 'node:child_process';
import { mkdirSync, existsSync, readFileSync, writeFileSync, chmodSync } from 'node:fs';
import { randomBytes, randomUUID } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as cc from '../packages/case-crypto/src/index.mjs';

const ENV = process.argv[2] ?? 'preview';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SECRETS = join(ROOT, '.secrets/rls-check');
mkdirSync(SECRETS, { recursive: true, mode: 0o700 });
chmodSync(SECRETS, 0o700);
process.env.AWS_AMPLIFY_TELEMETRY = '0';

const aws = (args, input) => execFileSync('aws', ['amplifygen3', ...args], { cwd: ROOT, input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
const sql = (q) => { const out = aws(['db', 'query', q, '--env', ENV, '--output', 'json']).trim(); try { return JSON.parse(out); } catch { return []; } };
const secret = (name, make) => {
  const p = join(SECRETS, name);
  if (!existsSync(p)) writeFileSync(p, make(), { mode: 0o600 });
  return readFileSync(p, 'utf8');
};

const info = JSON.parse(aws(['backend', 'info', '-e', ENV, '--output', 'json']));
const API = info.BackendUrl, KEY = info.PublishableKey;
if (!API || !KEY) { console.error('URL か公開用の鍵が無い'); process.exit(2); }

// ---------- Data API ----------
async function call(method, path, { jwt, body, cookie, prefer = 'return=representation' } = {}) {
  const headers = { apikey: KEY, 'content-type': 'application/json', Prefer: prefer };
  if (jwt) headers.Authorization = `Bearer ${jwt}`;
  if (cookie) headers.cookie = cookie;
  const res = await fetch(API + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { json = text; }
  return { code: res.status, json, res };
}

async function login(email) {
  const pwFile = `pw_${email.split('@')[0]}`;
  const isNew = !existsSync(join(SECRETS, pwFile));
  const pw = secret(pwFile, () => randomBytes(24).toString('base64url'));
  if (isNew) { try { aws(['backend', 'user', 'create', '--env', ENV, '--email', email, '--email-verified'], pw); } catch {} }
  const r = await call('POST', '/auth/sign-in/email', { body: { email, password: pw } });
  const cookie = (r.res.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).join('; ');
  const t = await call('GET', '/auth/token', { cookie });
  const s = await call('GET', '/auth/get-session', { cookie });
  if (!t.json?.token || !s.json?.user?.id) throw new Error(`${email} でログインできない`);
  return { email, jwt: t.json.token, id: s.json.user.id };
}

// ---------- 判定 ----------
let PASS = 0, FAIL = 0;
function check(desc, ok, detail = '') {
  if (ok) { PASS++; console.log(`PASS  ${desc}`); }
  else { FAIL++; console.log(`FAIL  ${desc}  ${String(detail).slice(0, 200)}`); }
}
const is42501 = (r, codes = [401, 403]) => codes.includes(r.code) && r.json?.code === '42501';
const rejects = async (p) => { try { await p; return false; } catch { return true; } };

// ---------- 準備 ----------
const A = await login('nip-intake-a@example.com');
const B = await login('nip-intake-b@example.com');
const C = await login('nip-user-c@example.com');
const D = await login('nip-exec-d@example.com');
const q = (s) => `'${s.replace(/'/g, "''")}'`;
sql(`insert into public.staff (user_id, display_name, role) values
  (${q(A.id)}, 'Intake A (fictional)', 'intake'), (${q(B.id)}, 'Intake B (fictional)', 'intake'), (${q(D.id)}, 'Executive D (fictional)', 'exec')
  on conflict (user_id) do update set display_name = excluded.display_name`);

// 復旧用の鍵：無ければ作る。秘密鍵はテスト用に .secrets に置く（本番は紙に印刷してオフライン）
let recoveryPriv;
if (!existsSync(join(SECRETS, 'recovery_private'))) {
  const kp = await cc.createMemberKeypair();
  writeFileSync(join(SECRETS, 'recovery_public'), await cc.exportPublicKey(kp.publicKey), { mode: 0o600 });
  writeFileSync(join(SECRETS, 'recovery_private'), await cc.exportRecoveryPrivateKey(kp.privateKey), { mode: 0o600 });
}
// 毎回入れ直す（前回の登録が途中で失敗していても揃う）
sql(`insert into public.recovery_key (id, public_key) values (1, ${q(readFileSync(join(SECRETS, 'recovery_public'), 'utf8'))})
     on conflict (id) do update set public_key = excluded.public_key`);
recoveryPriv = await cc.importRecoveryPrivateKey(readFileSync(join(SECRETS, 'recovery_private'), 'utf8'));

// 担当者の鍵：無ければ作って Data API で登録する（自分の分だけ登録できることの確認も兼ねる）
async function memberKey(u) {
  const pass = secret(`keypass_${u.email.split('@')[0]}`, () => randomBytes(18).toString('base64url'));
  let r = await call('GET', '/rest/member_keys?select=public_key,private_key_record', { jwt: u.jwt });
  if (r.code === 200 && r.json.length === 0) {
    const kp = await cc.createMemberKeypair();
    const ins = await call('POST', '/rest/member_keys', { jwt: u.jwt, body: {
      public_key: await cc.exportPublicKey(kp.publicKey),
      private_key_record: await cc.protectPrivateKey(kp.privateKey, { passphrase: pass }) } });
    check(`${u.email}: 自分の鍵を登録できる`, ins.code === 201, JSON.stringify(ins.json));
    r = await call('GET', '/rest/member_keys?select=public_key,private_key_record', { jwt: u.jwt });
  }
  const row = r.json[0];
  return { ...u, publicKey: row.public_key, privateKey: await cc.unlockPrivateKey(row.private_key_record, { passphrase: pass }) };
}
const KA = await memberKey(A);
const KB = await memberKey(B);

// ---------- 報告者（anon）が出す ----------
console.log('== 報告者（未ログイン）が出す');
const PLAIN = '倉庫Bの夜勤で、入って2週間のときに起きたことです（架空・rls-check）';
const NAME = '山田 架空';
const keys = await call('POST', '/rest/rpc/intake_keys', { body: {} });
check('anon: 窓口の公開鍵の一覧を読める', keys.code === 200 && keys.json.some((k) => k.user_id === A.id), keys.code);
const pubA = keys.json.find((k) => k.user_id === A.id)?.public_key;
check('anon: 一覧の公開鍵の指紋が、A が登録した鍵と一致', pubA && (await cc.fingerprint(pubA)) === (await cc.fingerprint(KA.publicKey)));
const rk = await call('GET', '/rest/recovery_key?select=public_key', {});
check('anon: 復旧用の公開鍵を読める', rk.code === 200 && rk.json.length === 1, rk.code);

const caseId = randomUUID();
const receipt = cc.newReceiptNo();
const receiptHash = await cc.receiptHash(receipt);
const passphrase = cc.newPassphrase();
const proof = await cc.reporterProof(receipt, passphrase);
const ks = await cc.createKeyset(caseId);
const submission = {
  p_id: caseId, p_kind: 'harassment', p_receipt_hash: receiptHash, p_reporter_proof: proof,
  p_report_body_ct: await cc.encryptField(ks, 'report_body', caseId, PLAIN),
  p_summary_ct: await cc.encryptField(ks, 'summary', caseId, '夜勤帯での出来事（架空）'),
  p_reporter_name_ct: await cc.encryptField(ks, 'reporter_name', caseId, NAME),
  p_members: [{ user_id: A.id, scope: 'full', grant: await cc.grantToPublicKey(ks, pubA, 'full') }],
  p_secret_grant: await cc.grantToSecret(ks, receipt, passphrase),
  p_recovery_grant: await cc.grantToPublicKey(ks, rk.json[0].public_key, 'full', 'recovery'),
};
const bad1 = await call('POST', '/rest/rpc/submit_case', { body: { ...submission, p_id: randomUUID(), p_receipt_hash: 'a'.repeat(64),
  p_members: [{ user_id: C.id, scope: 'full', grant: submission.p_members[0].grant }] } });
check('anon: 担当者でない人を振り分け先にできない', bad1.code === 400, JSON.stringify(bad1.json));
const bad2 = await call('POST', '/rest/rpc/submit_case', { body: { ...submission, p_id: randomUUID(), p_receipt_hash: 'b'.repeat(64) } });
check('anon: 配布の案件 ID が合わない報告は入らない', bad2.code === 400, JSON.stringify(bad2.json));
const bad3 = await call('POST', '/rest/rpc/submit_case', { body: { ...submission, p_id: randomUUID(), p_receipt_hash: 'e'.repeat(64), p_reporter_proof: null } });
check('anon: 報告者の証明が無い報告は入らない', bad3.code === 400, JSON.stringify(bad3.json));
const ok = await call('POST', '/rest/rpc/submit_case', { body: submission });
check('anon: 報告を出せる', ok.code === 200 && ok.json === caseId, JSON.stringify(ok.json));
const again = await call('POST', '/rest/rpc/submit_case', { body: submission });
check('anon: 同じ案件 ID では二重に出せない', again.code === 409, again.code);

console.log('== 未ログインが直接触れないもの');
for (const t of ['cases', 'case_members', 'case_grants', 'member_keys', 'staff', 'messages']) {
  const r = await call('GET', `/rest/${t}?select=*`);
  check(`anon: ${t} を読めない`, is42501(r), `${r.code} ${JSON.stringify(r.json)}`);
}
const w = await call('POST', '/rest/cases', { body: { id: randomUUID(), kind: 'other' } });
check('anon: cases に直接書けない', is42501(w), w.code);
for (const f of ['my_case_ids', 'is_intake']) {
  const r = await call('POST', `/rest/rpc/${f}`, { body: {} });
  check(`anon: private.${f} は出ない`, r.code === 404, r.code);
}

console.log('== 振り分け先の A');
const list = await call('GET', `/rest/cases?select=id,kind,status,key_gen,created_at&id=eq.${caseId}`, { jwt: A.jwt });
check('A: 一覧の列（種類・状態・日時）を読める', list.code === 200 && list.json.length === 1, list.code);
const direct = await call('GET', `/rest/cases?select=id,report_body_ct&id=eq.${caseId}`, { jwt: A.jwt });
check('A: 中身の列は直接読めない（閲覧の記録を飛ばせない）', is42501(direct), direct.code);
const logBefore = Number(sql(`select count(*)::int as n from private.access_log where case_id = ${q(caseId)}`)[0]?.n);
const ca = await call('POST', '/rest/rpc/open_case', { jwt: A.jwt, body: { p_case_id: caseId } });
check('A: open_case で案件の暗号文を取り出せる', ca.code === 200 && ca.json.length === 1 && ca.json[0].report_body_ct?.startsWith('v1.'), ca.code);
const logAfter = sql(`select count(*)::int as n, max(display_name) as who from private.access_log where case_id = ${q(caseId)} and user_id = ${q(A.id)}`)[0];
check('A: 開くと閲覧の記録が1件増える（名前も写る）', logBefore === 0 && Number(logAfter?.n) === 1 && logAfter?.who === 'Intake A (fictional)', JSON.stringify(logAfter));
const al = await call('POST', '/rest/rpc/case_access_log', { jwt: A.jwt, body: { p_case_id: caseId } });
check('A: 自分の案件の閲覧の記録を見られる（自分の分は is_me）', al.code === 200 && al.json.length === 1 && al.json[0].is_me === true, `${al.code} ${JSON.stringify(al.json).slice(0, 100)}`);
const alDel = await call('POST', '/rest/rpc/case_access_log', { jwt: A.jwt, body: { p_case_id: caseId } });
check('A: 記録を見ても記録は増えない', alDel.code === 200 && alDel.json.length === 1, alDel.code);
const ga = await call('GET', `/rest/case_grants?select=grant_data&case_id=eq.${caseId}`, { jwt: A.jwt });
check('A: 自分あての配布だけが見える', ga.code === 200 && ga.json.length === 1, JSON.stringify(ga.json).slice(0, 80));
const opened = await cc.openGrant(ga.json[0].grant_data, { privateKey: KA.privateKey }, { caseId, gen: 1 });
check('A: 本文を復号できる', (await cc.decryptField(opened, 'report_body', caseId, ca.json[0].report_body_ct)) === PLAIN);
check('A: 報告者の名前を復号できる（full）', (await cc.decryptField(opened, 'reporter_name', caseId, ca.json[0].reporter_name_ct)) === NAME);
const rh = await call('GET', `/rest/cases?select=receipt_hash&id=eq.${caseId}`, { jwt: A.jwt });
const star = await call('GET', `/rest/cases?select=*&id=eq.${caseId}`, { jwt: A.jwt });
check('A: select=* でも受付番号のハッシュは出ない（列の権限で 403）', is42501(star), star.code);
check('A: 受付番号のハッシュの列は読めない', is42501(rh, [401, 403]), `${rh.code} ${JSON.stringify(rh.json)}`);
const up = await call('PATCH', `/rest/member_keys?user_id=eq.${A.id}`, { jwt: A.jwt, body: { public_key: 'x'.repeat(500) } });
check('A: 自分の公開鍵を黙って差し替えられない（UPDATE 権限なし）', is42501(up), up.code);

console.log('== 振り分け先でない B・担当者でない C');
for (const [u, label] of [[B, 'B'], [C, 'C']]) {
  for (const t of ['cases', 'case_members', 'case_grants']) {
    // cases は receipt_hash の列を担当者に見せていないので、select=* は 403 になる。列を指定する
    const r = await call('GET', `/rest/${t}?select=${t === 'cases' ? 'id' : '*'}&${t === 'cases' ? 'id' : 'case_id'}=eq.${caseId}`, { jwt: u.jwt });
    check(`${label}: この案件の ${t} は 0 行`, r.code === 200 && r.json.length === 0, `${r.code} ${JSON.stringify(r.json).slice(0, 80)}`);
  }
  const mk = await call('GET', `/rest/member_keys?select=user_id&user_id=eq.${A.id}`, { jwt: u.jwt });
  check(`${label}: A の鍵の記録（包んだ秘密鍵）は読めない`, mk.code === 200 && mk.json.length === 0, mk.code);
}
{
  const bo = await call('POST', '/rest/rpc/open_case', { jwt: B.jwt, body: { p_case_id: caseId } });
  check('B: メンバーでない案件は open_case で何も返らない', bo.code === 200 && bo.json.length === 0, `${bo.code} ${JSON.stringify(bo.json).slice(0, 80)}`);
  const n = Number(sql(`select count(*)::int as n from private.access_log where case_id = ${q(caseId)} and user_id = ${q(B.id)}`)[0]?.n);
  check('B: メンバーでない人の失敗は記録に残らない（記録を荒らせない）', n === 0, n);
  const bl = await call('POST', '/rest/rpc/case_access_log', { jwt: B.jwt, body: { p_case_id: caseId } });
  check('B: メンバーでない案件の閲覧の記録は見えない', bl.code === 200 && bl.json.length === 0, bl.code);
  const ao = await call('POST', '/rest/rpc/open_case', { body: { p_case_id: caseId } });
  check('anon: open_case を呼べない', ao.code >= 400, ao.code);
}
const bm = await call('POST', '/rest/case_members', { jwt: B.jwt, body: { case_id: caseId, user_id: B.id, scope: 'full' } });
check('B: 自分をこの案件のメンバーに足せない', is42501(bm), bm.code);
const bg = await call('POST', '/rest/case_grants', { jwt: B.jwt, body: { case_id: caseId, gen: 1, kind: 'member', user_id: B.id, scope: 'full', grant_data: {} } });
check('B: 自分あての配布を置けない', is42501(bg), bg.code);
const ck = await call('POST', '/rest/member_keys', { jwt: C.jwt, body: { public_key: 'x'.repeat(500), private_key_record: { v: 'v1', kdf: 'pbkdf2-sha256' } } });
// RLS の with check で拒まれると、この Data API は 409（WRITE_CONFLICT）を返す
check('C: 担当者でないので鍵を登録できない', ck.code === 409 || is42501(ck), `${ck.code} ${JSON.stringify(ck.json)}`);
check('B: A あての配布を手に入れても、B の秘密鍵では開かない',
  await rejects(cc.openGrant(ga.json[0].grant_data, { privateKey: KB.privateKey }, { caseId, gen: 1 })));

console.log('== 期限の時計');
{
  const recv = sql(`select (created_at at time zone 'Asia/Tokyo')::date::text as d, ((created_at at time zone 'Asia/Tokyo')::date + 20)::text as due
    from public.cases where id = ${q(caseId)}`)[0];
  const dl = await call('POST', '/rest/rpc/my_case_deadlines', { jwt: A.jwt, body: {} });
  const mine = (dl.json ?? []).filter?.((r) => r.case_id === caseId) ?? [];
  check('A: 通知の期限は「受け付けた日（日本時間）＋20日」で、漏えいの時計はまだ無い',
    dl.code === 200 && mine.length === 1 && mine[0].milestone === 'notice' && mine[0].due_on === recv.due && mine[0].done_at === null, `${dl.code} ${JSON.stringify(mine)}`);
  for (const [u, label] of [[B, 'B'], [C, 'C']]) {
    const d2 = await call('POST', '/rest/rpc/my_case_deadlines', { jwt: u.jwt, body: {} });
    check(`${label}: メンバーでない案件の期限は見えない`, d2.code === 200 && !(d2.json ?? []).some?.((r) => r.case_id === caseId), d2.code);
    const mk = await call('POST', '/rest/rpc/mark_case_milestone', { jwt: u.jwt, body: { p_case_id: caseId, p_milestone: 'notice' } });
    check(`${label}: メンバーでない案件に済みの印を付けられない`, is42501(mk), `${mk.code} ${JSON.stringify(mk.json).slice(0, 80)}`);
    const pl = await call('POST', '/rest/rpc/set_case_pi_leak', { jwt: u.jwt, body: { p_case_id: caseId, p_malicious: false, p_aware_on: null } });
    check(`${label}: メンバーでない案件に漏えいの印を付けられない`, is42501(pl), pl.code);
  }
  const an = await call('POST', '/rest/rpc/my_case_deadlines', { body: {} });
  check('anon: 期限の一覧を取れない', an.code >= 400 || (Array.isArray(an.json) && an.json.length === 0), an.code);
  for (const t of ['case_milestones', 'case_pi_leak', 'jp_holidays']) {
    const r = await call('GET', `/rest/${t}?select=*`, { jwt: A.jwt });
    check(`A: ${t} の表は Data API から直接は読み書きできない`, r.code >= 400, r.code);
  }

  const tomorrow = sql(`select ((now() at time zone 'Asia/Tokyo')::date + 1)::text as d`)[0].d;
  const later = sql(`select ((created_at at time zone 'Asia/Tokyo')::date + 1)::text as d from public.cases where id = ${q(caseId)}`)[0].d;
  const p1 = await call('POST', '/rest/rpc/set_case_pi_leak', { jwt: A.jwt, body: { p_case_id: caseId, p_malicious: false, p_aware_on: tomorrow } });
  check('A: 知った日に未来の日は入れられない', p1.code === 400, p1.code);
  const p2 = await call('POST', '/rest/rpc/set_case_pi_leak', { jwt: A.jwt, body: { p_case_id: caseId, p_malicious: false, p_aware_on: later } });
  check('A: 知った日を受け付けた日より後にはできない（期限を延ばせない）', p2.code === 400, p2.code);
  const early = sql(`select ((created_at at time zone 'Asia/Tokyo')::date - 3)::text as d from public.cases where id = ${q(caseId)}`)[0].d;
  const p3 = await call('POST', '/rest/rpc/set_case_pi_leak', { jwt: A.jwt, body: { p_case_id: caseId, p_malicious: false, p_aware_on: early } });
  check('A: 受け付けより前に知っていたなら、その日を入れられる', p3.code === 200 || p3.code === 204, `${p3.code} ${JSON.stringify(p3.json)}`);
  const p4 = await call('POST', '/rest/rpc/set_case_pi_leak', { jwt: A.jwt, body: { p_case_id: caseId, p_malicious: true, p_aware_on: recv.d } });
  check('A: 「不正の目的」を付けられる', p4.code === 200 || p4.code === 204, p4.code);
  const expect = sql(`select (${q(early)}::date + 4)::text as pre, private.jp_next_open(${q(early)}::date + 59)::text as fin`)[0];
  const dl2 = await call('POST', '/rest/rpc/my_case_deadlines', { jwt: A.jwt, body: {} });
  const by = Object.fromEntries((dl2.json ?? []).filter((r) => r.case_id === caseId).map((r) => [r.milestone, r]));
  check('A: 知った日は遅らせられない（後から受付日を送っても早い日のまま）', by.pi_prelim?.pi_aware_on === early, JSON.stringify(by.pi_prelim));
  check('A: 速報は知った日を1日目として5日目、確報は不正の目的で60日目（休みなら翌開庁日）',
    by.pi_prelim?.due_on === expect.pre && by.pi_final?.due_on === expect.fin, `${JSON.stringify(expect)} ${by.pi_prelim?.due_on} ${by.pi_final?.due_on}`);

  const m1 = await call('POST', '/rest/rpc/mark_case_milestone', { jwt: A.jwt, body: { p_case_id: caseId, p_milestone: 'notice' } });
  const m2 = await call('POST', '/rest/rpc/mark_case_milestone', { jwt: A.jwt, body: { p_case_id: caseId, p_milestone: 'notice' } });
  check('A: 通知を済みにでき、二度押しても最初の時刻のまま', m1.code === 200 && m2.code === 200 && m1.json === m2.json, `${m1.code} ${m1.json} ${m2.json}`);
  const bad = await call('POST', '/rest/rpc/mark_case_milestone', { jwt: A.jwt, body: { p_case_id: caseId, p_milestone: 'whatever' } });
  check('A: 知らない期限の名前は拒まれる', bad.code === 400, bad.code);
  const logs = sql(`select detail from private.access_log where case_id = ${q(caseId)} and action = 'deadline' order by id`).map((r) => r.detail);
  check('A: 漏えいの印（2回）と済みの印（1回）が閲覧の記録に残る（遅い日を送っても、記録は保存された早い日）',
    logs.length === 3 && logs[0] === `pi:${early}` && logs[1] === `pi:${early}:malicious` && logs[2] === 'done:notice', JSON.stringify(logs));
}

const wrongProofForAttach = await cc.reporterProof(receipt, cc.newPassphrase());
let attachIds = [];
console.log('== 添付の写真');
{
  const MARK = 'FICTIONAL-GPS-35.68N-139.76E';
  const img = new TextEncoder().encode(`\xff\xd8 fake jpeg ${MARK}`);
  const put = async (body) => call('POST', '/rest/rpc/reporter_add_attachment', { body: { p_receipt_hash: receiptHash, p_proof: proof, p_gen: 1, p_size: img.length, ...body } });
  const ids = [randomUUID(), randomUUID(), randomUUID()];
  const a1 = await put({ p_id: ids[0], p_body_ct: await cc.encryptField(ks, 'attachment', ids[0], img) });
  check('anon: 受付番号のハッシュと証明で、暗号化した写真を足せる', a1.code === 200 && a1.json === ids[0], `${a1.code} ${JSON.stringify(a1.json)}`);
  const bad = await put({ p_id: randomUUID(), p_proof: wrongProofForAttach, p_body_ct: await cc.encryptField(ks, 'attachment', ids[1], img) });
  check('anon: 違う証明では足せない', bad.code === 200 && bad.json === null, `${bad.code} ${JSON.stringify(bad.json)}`);
  const gen2 = await put({ p_id: randomUUID(), p_gen: 2, p_body_ct: await cc.encryptField(ks, 'attachment', ids[1], img) });
  check('anon: 鍵の世代が合わないと足せない', gen2.code === 400, gen2.code);
  const plain = await put({ p_id: randomUUID(), p_body_ct: 'not encrypted ' + MARK });
  check('anon: 暗号文の形でないものは置けない', plain.code >= 400, plain.code);
  const huge = await put({ p_id: randomUUID(), p_body_ct: 'v1.1.' + 'A'.repeat(2_200_000) + '.B' });
  check('anon: 大きすぎる写真は置けない', huge.code >= 400, huge.code);
  for (const id of ids.slice(1)) await put({ p_id: id, p_body_ct: await cc.encryptField(ks, 'attachment', id, img) });
  const a4 = await put({ p_id: randomUUID(), p_body_ct: await cc.encryptField(ks, 'attachment', ids[0], img) });
  check('anon: 1案件に4枚目は足せない', a4.code === 400, a4.code);
  const direct = await call('GET', '/rest/case_attachments?select=*', { jwt: A.jwt });
  check('A: 添付の表は Data API から直接読めない', direct.code >= 400, direct.code);
  const mine = await call('POST', '/rest/rpc/reporter_attachments', { body: { p_receipt_hash: receiptHash, p_proof: proof } });
  check('anon: 報告者は自分の写真を読んで復号できる', mine.code === 200 && mine.json.length === 3
    && new TextDecoder().decode(await cc.decryptField(ks, 'attachment', mine.json[0].id, mine.json[0].body_ct, { asBytes: true })).includes(MARK), mine.code);
  const mineBad = await call('POST', '/rest/rpc/reporter_attachments', { body: { p_receipt_hash: receiptHash, p_proof: wrongProofForAttach } });
  check('anon: 違う証明では写真は返らない', mineBad.code === 200 && mineBad.json.length === 0, mineBad.code);

  const logN = () => Number(sql(`select count(*)::int as n from private.access_log where case_id = ${q(caseId)} and action = 'attachment'`)[0]?.n);
  const al = await call('POST', '/rest/rpc/staff_attachment_list', { jwt: A.jwt, body: { p_case_id: caseId } });
  check('A: 写真の一覧（暗号文なし）を見られ、一覧では記録されない',
    al.code === 200 && al.json.length === 3 && al.json.every((r) => !('body_ct' in r)) && logN() === 0, `${al.code} ${logN()}`);
  const one = await call('POST', '/rest/rpc/staff_attachment', { jwt: A.jwt, body: { p_case_id: caseId, p_id: ids[0] } });
  check('A: 1枚を開いて復号でき、開いたことが操作履歴に残る',
    one.code === 200 && one.json.length === 1 && logN() === 1
    && new TextDecoder().decode(await cc.decryptField(opened, 'attachment', ids[0], one.json[0].body_ct, { asBytes: true })).includes(MARK), `${one.code} ${logN()}`);
  const other = await call('POST', '/rest/rpc/staff_attachment', { jwt: A.jwt, body: { p_case_id: randomUUID(), p_id: ids[0] } });
  check('A: 案件の id を変えても、ほかの案件の写真としては取れない', other.code === 200 && other.json.length === 0, other.code);
  for (const [u, label] of [[B, 'B'], [C, 'C'], [D, 'D（役員）']]) {
    const l = await call('POST', '/rest/rpc/staff_attachment_list', { jwt: u.jwt, body: { p_case_id: caseId } });
    const g = await call('POST', '/rest/rpc/staff_attachment', { jwt: u.jwt, body: { p_case_id: caseId, p_id: ids[0] } });
    check(`${label}: メンバーでない案件の写真は一覧も中身も返らない`, l.code === 200 && l.json.length === 0 && g.code === 200 && g.json.length === 0, `${l.code} ${g.code}`);
  }
  check('B・C・D: 失敗は操作履歴に残らない', logN() === 1, logN());
  const an = await call('POST', '/rest/rpc/staff_attachment', { body: { p_case_id: caseId, p_id: ids[0] } });
  check('anon: 担当者の写真の口は呼べない', an.code >= 400 || (Array.isArray(an.json) && an.json.length === 0), an.code);
  const dump = JSON.stringify(sql(`select body_ct from private.case_attachments where case_id = ${q(caseId)}`));
  check('admin: DB の写真は暗号文だけ（中の文字列が無い）', dump.includes('v1.1.') && !dump.includes(MARK), dump.slice(0, 60));
  attachIds = ids;
}

console.log('== 振り分けの下書き（AI）');
{
  const DRAFT = JSON.stringify({ kind: 'harassment', kind_reason: '架空の理由（rls-check）', involve: [{ role: 'hr', reason: '架空' }], flags: ['ongoing'] });
  const tr = (ct, pf = proof) => call('POST', '/rest/rpc/reporter_set_triage', { body: { p_receipt_hash: receiptHash, p_proof: pf, p_triage_ct: ct } });
  const ct1 = await cc.encryptField(ks, 'triage', caseId, DRAFT);
  const tBad = await tr(ct1, wrongProofForAttach);
  check('anon: 違う証明では下書きを付けられない', tBad.code === 200 && tBad.json === false, `${tBad.code} ${JSON.stringify(tBad.json)}`);
  const tGen = await tr(ct1.replace(/^v1\.1\./, 'v1.3.'));
  check('anon: 今の世代でない暗号文は拒む', tGen.code === 400, tGen.code);
  const tPlain = await tr('plain triage');
  check('anon: 暗号文でないものは拒む', tPlain.code >= 400, tPlain.code);
  const t1 = await tr(ct1);
  check('anon: 証明つきで暗号化した下書きを1回付けられる', t1.code === 200 && t1.json === true, `${t1.code} ${JSON.stringify(t1.json)}`);
  const t2 = await tr(await cc.encryptField(ks, 'triage', caseId, '{"kind":"other"}'));
  check('anon: 2回目は置き直せない', t2.code === 200 && t2.json === false, `${t2.code} ${JSON.stringify(t2.json)}`);
  sql(`update public.cases set created_at = created_at - interval '11 minutes' where id = ${q(caseId)}`);
  const tLate = await tr(await cc.encryptField(ks, 'triage', caseId, '{"kind":"other"}'));
  sql(`update public.cases set created_at = created_at + interval '11 minutes' where id = ${q(caseId)}`);
  check('anon: 通報から10分を過ぎたら付けられない', tLate.code === 400 && JSON.stringify(tLate.json).includes('right after sending'), `${tLate.code} ${JSON.stringify(tLate.json)}`);
  const ta = await call('POST', '/rest/rpc/staff_triage', { jwt: A.jwt, body: { p_case_id: caseId } });
  check('A: 本文の鍵で下書きを復号でき、1回目のものが残っている',
    ta.code === 200 && ta.json.length === 1 && (await cc.decryptField(opened, 'triage', caseId, ta.json[0].triage_ct)) === DRAFT, ta.code);
  for (const [u, label] of [[B, 'B'], [C, 'C'], [D, 'D（役員）']]) {
    const r = await call('POST', '/rest/rpc/staff_triage', { jwt: u.jwt, body: { p_case_id: caseId } });
    check(`${label}: メンバーでない案件の下書きは返らない`, r.code === 200 && r.json.length === 0, r.code);
  }
  const tan = await call('POST', '/rest/rpc/staff_triage', { body: { p_case_id: caseId } });
  check('anon: 担当者の下書きの口は呼べない', tan.code >= 400 || (Array.isArray(tan.json) && tan.json.length === 0), tan.code);
  const tdump = JSON.stringify(sql(`select triage_ct from private.case_triage where case_id = ${q(caseId)}`));
  check('admin: DB の下書きは暗号文だけ', tdump.includes('v1.1.') && !tdump.includes('rls-check'), tdump.slice(0, 40));
}

console.log('== 役員 D（件数だけ）');
{
  const ov = await call('POST', '/rest/rpc/exec_overview', { jwt: D.jwt, body: {} });
  const o = ov.json ?? {};
  check('D: 役員の集計を取れる', ov.code === 200 && typeof o.now?.open === 'number', `${ov.code} ${JSON.stringify(o).slice(0, 120)}`);
  check('D: 返る項目は決めたものだけ（種類別は受付件数だけ、今と期限は合計だけ）', Object.keys(o).sort().join() === 'by_kind,by_month,counted_until,deadlines,notice,now,today'
    && Object.keys(o.by_kind ?? {}).sort().join() === 'fraud,harassment,other,safety'
    && Object.values(o.by_kind ?? {}).every((n) => typeof n === 'number')
    && Object.keys(o.now ?? {}).sort().join() === 'closed,open'
    && Object.keys(o.deadlines ?? {}).sort().join() === 'ok,overdue,warn'
    && (o.by_month ?? []).every((m) => Object.keys(m).sort().join() === 'month,received'), JSON.stringify(Object.keys(o)));
  const dump = JSON.stringify(o);
  check('D: 集計に案件の id・暗号文・受付番号のハッシュ・本文が無い',
    !dump.includes(caseId) && !dump.includes('v1.') && !dump.includes(receiptHash) && !['倉庫B', '夜勤', '山田'].some((w) => dump.includes(w)), dump.slice(0, 120));
  const truth = sql(`select
      count(*) filter (where (created_at at time zone 'Asia/Tokyo')::date < date_trunc('month', now() at time zone 'Asia/Tokyo')::date)::int as before,
      count(*) filter (where status <> 'closed')::int as open from public.cases`)[0];
  const kindSum = Object.values(o.by_kind ?? {}).reduce((a, n) => a + n, 0);
  check('D: 種類別は前月末までに受け付けた分だけ（今月の案件は入らない）', kindSum === Number(truth.before), `${kindSum} vs ${truth.before}`);
  check('D: 今の対応中の件数は合計で出る', o.now?.open === Number(truth.open), `${o.now?.open} vs ${truth.open}`);
  const dsum = (o.deadlines?.overdue ?? 0) + (o.deadlines?.warn ?? 0) + (o.deadlines?.ok ?? 0);
  const noticeOpen = Number(sql(`select count(*)::int as n from public.cases c cross join lateral private.case_deadlines_of(c.id) d
    where c.status <> 'closed' and d.done_at is null and d.milestone = 'notice'`)[0]?.n);
  check('D: 期限は「通知」だけを案件ごとに数える（漏えいの期限は入らない）', dsum === noticeOpen && dsum <= o.now?.open, `${dsum} vs ${noticeOpen}`);
  // テスト案件の受付日時を一時的に40日前にずらすと、前月末までの分として種類別に1件入る（確かめたら戻す）
  const kindOf = sql(`select kind from public.cases where id = ${q(caseId)}`)[0].kind;
  sql(`update public.cases set created_at = created_at - interval '40 days' where id = ${q(caseId)}`);
  const ov2 = (await call('POST', '/rest/rpc/exec_overview', { jwt: D.jwt, body: {} })).json ?? {};
  sql(`update public.cases set created_at = created_at + interval '40 days' where id = ${q(caseId)}`);
  check('D: 前月以前に受け付けた案件は、種類別と月ごとに数えられる',
    ov2.by_kind?.[kindOf] === (o.by_kind?.[kindOf] ?? 0) + 1
    && ov2.by_month.reduce((a, m) => a + m.received, 0) === o.by_month.reduce((a, m) => a + m.received, 0) + 1, `${kindOf} ${JSON.stringify(ov2.by_kind?.[kindOf])}`);
  check('D: 月ごとは12か月分で、種類と組み合わせない', (o.by_month ?? []).length === 12, (o.by_month ?? []).length);

  const dc = await call('GET', `/rest/cases?select=id,kind,status&id=eq.${caseId}`, { jwt: D.jwt });
  check('D: 案件の行は見えない', dc.code === 200 && dc.json.length === 0, dc.code);
  const dall = await call('GET', '/rest/cases?select=id', { jwt: D.jwt });
  check('D: 案件の一覧は0件', dall.code === 200 && dall.json.length === 0, dall.code);
  const dopen = await call('POST', '/rest/rpc/open_case', { jwt: D.jwt, body: { p_case_id: caseId } });
  check('D: open_case で何も返らない', dopen.code === 200 && dopen.json.length === 0, dopen.code);
  const ddl = await call('POST', '/rest/rpc/my_case_deadlines', { jwt: D.jwt, body: {} });
  check('D: 案件ごとの期限は見えない', ddl.code === 200 && ddl.json.length === 0, ddl.code);
  const dlog = await call('POST', '/rest/rpc/case_access_log', { jwt: D.jwt, body: { p_case_id: caseId } });
  check('D: 操作履歴は見えない', dlog.code === 200 && dlog.json.length === 0, dlog.code);
  const dmsg = await call('POST', '/rest/rpc/staff_messages', { jwt: D.jwt, body: { p_case_id: caseId } });
  check('D: メッセージは見えない', dmsg.code === 200 && dmsg.json.length === 0, dmsg.code);
  const dg = await call('GET', `/rest/case_grants?select=case_id`, { jwt: D.jwt });
  check('D: 鍵の配布は見えない', dg.code === 200 && dg.json.length === 0, dg.code);
  const dpeople = await call('POST', '/rest/rpc/case_people', { jwt: A.jwt, body: { p_case_id: caseId } });
  check('A: 案件に足せる人の一覧に役員は出ない', dpeople.code === 200 && !dpeople.json.some((p) => p.user_id === D.id), dpeople.code);
  const dadd = await call('POST', '/rest/rpc/add_case_member', { jwt: A.jwt, body: { p_case_id: caseId, p_user_id: D.id, p_scope: 'summary', p_grants: [] } });
  check('A: 役員を案件のメンバーに足せない', dadd.code >= 400, dadd.code);

  for (const [u, label] of [[A, 'A（担当者）'], [C, 'C（担当者でない）']]) {
    const r = await call('POST', '/rest/rpc/exec_overview', { jwt: u.jwt, body: {} });
    check(`${label}: 役員の集計は取れない（自分が入っていない案件の件数も見えない）`, is42501(r), r.code);
  }
  const an = await call('POST', '/rest/rpc/exec_overview', { body: {} });
  check('anon: 役員の集計は取れない', an.code >= 400, an.code);
}

console.log('== 報告者が受付番号と合言葉で読む');
const wrongProof = await cc.reporterProof(receipt, cc.newPassphrase());
const hashOnly = await call('POST', '/rest/rpc/reporter_case', { body: { p_receipt_hash: receiptHash } });
check('anon: 受付番号のハッシュだけでは呼べない（証明が要る）', hashOnly.code >= 400, hashOnly.code);
const rw = await call('POST', '/rest/rpc/reporter_case', { body: { p_receipt_hash: receiptHash, p_proof: wrongProof } });
check('anon: 受付番号が合っていても、合言葉が違う証明では何も返らない', rw.code === 200 && rw.json.length === 0, `${rw.code} ${JSON.stringify(rw.json).slice(0, 80)}`);
const rc = await call('POST', '/rest/rpc/reporter_case', { body: { p_receipt_hash: receiptHash, p_proof: proof } });
check('anon: 受付番号のハッシュと証明で自分の案件だけが返る', rc.code === 200 && rc.json.length === 1 && rc.json[0].id === caseId, rc.code);
const mine = await cc.openGrant(rc.json[0].grants[0].grant, { receiptNo: receipt, passphrase }, { caseId, gen: 1 });
check('anon: 合言葉で本文を復号できる', (await cc.decryptField(mine, 'report_body', caseId, rc.json[0].report_body_ct)) === PLAIN);
check('anon: 合言葉が違うと開かない', await rejects(cc.openGrant(rc.json[0].grants[0].grant, { receiptNo: receipt, passphrase: passphrase + '!' }, { caseId, gen: 1 })));
const seen = await call('POST', '/rest/rpc/reporter_seen', { body: { p_receipt_hash: receiptHash, p_proof: proof } });
check('anon: 報告者は担当者が最初に開いた日時を見られる', seen.code === 200 && typeof seen.json === 'string' && !Number.isNaN(Date.parse(seen.json)), `${seen.code} ${JSON.stringify(seen.json)}`);
const seenBad = await call('POST', '/rest/rpc/reporter_seen', { body: { p_receipt_hash: receiptHash, p_proof: wrongProof } });
check('anon: 合言葉が違う証明では開いた日時も返らない', seenBad.code === 200 && seenBad.json === null, `${seenBad.code} ${JSON.stringify(seenBad.json)}`);
const rn = await call('POST', '/rest/rpc/reporter_case', { body: { p_receipt_hash: 'c'.repeat(64), p_proof: proof } });
check('anon: 違う受付番号では何も返らない', rn.code === 200 && rn.json.length === 0, rn.code);

console.log('== やり取り（messages）');
const STAFF_MSG = '詳しく伺いたいので、都合のよい時間帯を教えてください（架空・rls-check）';
const REP_MSG = '平日の夜なら返信できます（架空・rls-check）';
const m1 = randomUUID();
const pm = await call('POST', '/rest/messages', { prefer: 'return=minimal', jwt: A.jwt, body: { id: m1, case_id: caseId, gen: 1, body_ct: await cc.encryptField(opened, 'message', m1, STAFF_MSG) } });
check('A: やり取りを書ける（担当者として）', pm.code === 201, `${pm.code} ${JSON.stringify(pm.json)}`);
const fake = await call('POST', '/rest/messages', { prefer: 'return=minimal', jwt: A.jwt, body: { id: randomUUID(), case_id: caseId, gen: 1, sender: 'reporter', body_ct: 'v1.1.aa.bb' } });
check('A: 報告者になりすまして書けない（sender の列は書けない）', is42501(fake), fake.code);
const g2 = await call('POST', '/rest/messages', { prefer: 'return=minimal', jwt: A.jwt, body: { id: randomUUID(), case_id: caseId, gen: 2, body_ct: 'v1.2.aa.bb' } });
check('A: 案件の世代と違う鍵では書けない', g2.code === 409 || is42501(g2), g2.code);
const ctGen = await call('POST', '/rest/messages', { prefer: 'return=minimal', jwt: A.jwt, body: { id: randomUUID(), case_id: caseId, gen: 1, body_ct: 'v1.2.aa.bb' } });
check('A: 暗号文の中の世代と gen の列が違うと書けない', ctGen.code === 409 || ctGen.code === 400, ctGen.code);
for (const [u, label] of [[B, 'B'], [C, 'C']]) {
  const r = await call('POST', '/rest/rpc/staff_messages', { jwt: u.jwt, body: { p_case_id: caseId } });
  check(`${label}: この案件のやり取りは 0 行`, r.code === 200 && r.json.length === 0, `${r.code} ${JSON.stringify(r.json)}`);
  const w2 = await call('POST', '/rest/messages', { prefer: 'return=minimal', jwt: u.jwt, body: { id: randomUUID(), case_id: caseId, gen: 1, body_ct: 'v1.1.aa.bb' } });
  check(`${label}: この案件に書けない`, w2.code === 409 || is42501(w2), w2.code);
}
const am = await call('GET', '/rest/messages?select=id');
check('anon: messages を直接読めない', is42501(am), am.code);
const m2 = randomUUID();
const rpWrong = await call('POST', '/rest/rpc/reporter_post_message', { body: { p_receipt_hash: receiptHash, p_proof: wrongProof, p_id: randomUUID(), p_gen: 1, p_body_ct: 'v1.1.aa.bb' } });
check('anon: 合言葉が違う証明では書けない（null が返り、行は増えない）', rpWrong.code === 200 && rpWrong.json === null, `${rpWrong.code} ${JSON.stringify(rpWrong.json)}`);
const rp = await call('POST', '/rest/rpc/reporter_post_message', { body: { p_receipt_hash: receiptHash, p_proof: proof, p_id: m2, p_gen: 1, p_body_ct: await cc.encryptField(mine, 'message', m2, REP_MSG) } });
check('anon: 報告者は受付番号のハッシュと証明で書ける', rp.code === 200 && rp.json === m2, `${rp.code} ${JSON.stringify(rp.json)}`);
const rpBad = await call('POST', '/rest/rpc/reporter_post_message', { body: { p_receipt_hash: 'd'.repeat(64), p_proof: proof, p_id: randomUUID(), p_gen: 1, p_body_ct: 'v1.1.aa.bb' } });
check('anon: 違う受付番号では書けない', rpBad.code === 200 && rpBad.json === null, `${rpBad.code} ${JSON.stringify(rpBad.json)}`);
const rm = await call('POST', '/rest/rpc/reporter_messages', { body: { p_receipt_hash: receiptHash, p_proof: proof } });
const rmText = rm.code === 200 ? await Promise.all(rm.json.map((m) => cc.decryptField(mine, 'message', m.id, m.body_ct))) : [];
check('anon: 報告者は両方のやり取りを読んで復号できる', rmText.length === 2 && rmText.includes(STAFF_MSG) && rmText.includes(REP_MSG), `${rm.code} ${rmText.length}`);
const rmBad = await call('POST', '/rest/rpc/reporter_messages', { body: { p_receipt_hash: 'd'.repeat(64), p_proof: proof } });
check('anon: 違う受付番号ではやり取りは返らない', rmBad.code === 200 && rmBad.json.length === 0, rmBad.code);
const rmWrong = await call('POST', '/rest/rpc/reporter_messages', { body: { p_receipt_hash: receiptHash, p_proof: wrongProof } });
check('anon: 合言葉が違う証明ではやり取りは返らない', rmWrong.code === 200 && rmWrong.json.length === 0, rmWrong.code);
const maDirect = await call('GET', `/rest/messages?select=id,body_ct&case_id=eq.${caseId}`, { jwt: A.jwt });
check('A: やり取りの表を直接は読めない（記録を飛ばせない）', is42501(maDirect), maDirect.code);
const ma = await call('POST', '/rest/rpc/staff_messages', { jwt: A.jwt, body: { p_case_id: caseId } });
await call('POST', '/rest/rpc/staff_messages', { jwt: A.jwt, body: { p_case_id: caseId } });
const mlog = Number(sql(`select count(*)::int as n from private.access_log where case_id = ${q(caseId)} and user_id = ${q(A.id)} and action = 'messages'`)[0]?.n);
check('A: やり取りを読むと記録が残る（10分に1件にまとめる）', mlog === 1, mlog);
const fromRep = ma.json.find?.((m) => m.id === m2);
check('A: 報告者のやり取りを読んで復号できる（送り手は reporter、担当者の ID は無し）',
  fromRep && fromRep.sender === 'reporter' && fromRep.author_id === null && (await cc.decryptField(opened, 'message', m2, fromRep.body_ct)) === REP_MSG);
const swapped = await rejects(cc.decryptField(opened, 'message', m1, fromRep.body_ct));
check('A: やり取りの暗号文を別の行の ID で開こうとしても開かない（AAD）', swapped);

// 担当者を消しても、書いたやり取りは書いた人が空の staff として残る（消す操作そのものが失敗しない）。消さずに戻す
const del = sql(`begin; delete from public.staff where user_id = ${q(A.id)};
  select count(*)::int as n from public.messages where id = ${q(m1)} and sender = 'staff' and author_id is null; rollback;`);
check('admin: 担当者を消しても、やり取りは残り削除も失敗しない', Number(del[0]?.n) === 1, JSON.stringify(del).slice(0, 120));

console.log('== メンバーの追加と、鍵の作り直し');
{
  // 報告者が自分の鍵の組を登録する（まだ無いときだけ）
  const repKey = await cc.createReporterKey(receipt, passphrase);
  const reg = await call('POST', '/rest/rpc/reporter_register_key', { body: { p_receipt_hash: receiptHash, p_proof: proof, p_public_key: repKey.publicKey, p_key_record: repKey.record } });
  check('anon: 報告者は自分の鍵の組を登録できる', reg.code === 200 && reg.json === true, `${reg.code} ${JSON.stringify(reg.json)}`);
  const other = await cc.createReporterKey(receipt, passphrase);
  const reg2 = await call('POST', '/rest/rpc/reporter_register_key', { body: { p_receipt_hash: receiptHash, p_proof: proof, p_public_key: other.publicKey, p_key_record: other.record } });
  check('anon: 登録済みの鍵は差し替えられない', reg2.code === 200 && reg2.json === false, `${reg2.code} ${JSON.stringify(reg2.json)}`);
  const reg3 = await call('POST', '/rest/rpc/reporter_register_key', { body: { p_receipt_hash: receiptHash, p_proof: wrongProof, p_public_key: other.publicKey, p_key_record: other.record } });
  check('anon: 違う証明では登録できない', reg3.code === 200 && reg3.json === false, reg3.code);

  // A（full）が B を summary で足す
  const people = await call('POST', '/rest/rpc/case_people', { jwt: A.jwt, body: { p_case_id: caseId } });
  const pb = people.json.find?.((p) => p.user_id === B.id);
  check('A: 案件の人の一覧に、足せる人（B）が公開鍵つきで出る', people.code === 200 && pb && pb.in_case === false && pb.public_key === KB.publicKey, people.code);
  const gB1 = await cc.grantToPublicKey(opened, pb.public_key, 'summary');
  // 氏名を明かす範囲（name_share）。この案件は氏名つきで、既定は「窓口担当者にだけ」
  const ns = (share, pf = proof) => call('POST', '/rest/rpc/reporter_name_share', { body: { p_receipt_hash: receiptHash, p_proof: pf, p_share: share } });
  const ns0 = await ns(null);
  check('anon: 氏名の範囲の既定は「窓口担当者にだけ」', ns0.code === 200 && ns0.json === 'intake', `${ns0.code} ${JSON.stringify(ns0.json)}`);
  const nsBad = await ns('members', wrongProof);
  check('anon: 違う証明では氏名の範囲を読めず・変えられない', nsBad.code === 200 && nsBad.json === null, `${nsBad.code} ${JSON.stringify(nsBad.json)}`);
  const nsOdd = await ns('everyone');
  check('anon: 知らない範囲は拒む', nsOdd.code === 400, nsOdd.code);
  const msg = (r) => JSON.stringify(r.json);
  const lockFull = await call('POST', '/rest/rpc/add_case_member', { jwt: A.jwt, body: { p_case_id: caseId, p_user_id: B.id, p_scope: 'full', p_grants: [gB1] } });
  check('A: 通報者が「窓口担当者にだけ」なら、全文（氏名の鍵つき）では足せない', lockFull.code === 400 && msg(lockFull).includes('intake staff only'), `${lockFull.code} ${msg(lockFull)}`);
  const nsLog = () => Number(sql(`select count(*)::int as n from private.access_log where case_id = ${q(caseId)} and action = 'name_share'`)[0]?.n);
  const ns1 = await ns('members');
  check('anon: 通報者は「関係者にも」に広げられ、操作履歴に残る', ns1.code === 200 && ns1.json === 'members' && nsLog() === 1, `${ns1.code} ${nsLog()}`);
  const anLog = await call('POST', '/rest/rpc/case_access_log', { jwt: A.jwt, body: { p_case_id: caseId } });
  check('A: 通報者が範囲を変えたことを操作履歴で見られる', anLog.code === 200 && Array.isArray(anLog.json) && anLog.json.some((e) => e.action === 'name_share' && e.detail === 'members'), anLog.code);
  const addBad = await call('POST', '/rest/rpc/add_case_member', { jwt: A.jwt, body: { p_case_id: caseId, p_user_id: B.id, p_scope: 'full', p_grants: [gB1] } });
  check('A: 「関係者にも」なら範囲の制限は外れ、見せる範囲と配布が合わないことで止まる', addBad.code === 400 && !msg(addBad).includes('intake staff only'), `${addBad.code} ${msg(addBad)}`);
  const ns2 = await ns('intake');
  check('anon: 通報者は「窓口担当者にだけ」に戻せる（記録は2件）', ns2.code === 200 && ns2.json === 'intake' && nsLog() === 2, `${ns2.code} ${nsLog()}`);
  const nsSame = await ns('intake');
  check('anon: 同じ値なら何もせず、記録も増えない', nsSame.json === 'intake' && nsLog() === 2, nsLog());
  const nsStaff = await call('PATCH', `/rest/cases?id=eq.${caseId}`, { jwt: A.jwt, body: { name_share: 'members' } });
  const nsAfter = await ns(null);
  check('A: 担当者は氏名の範囲を書き換えられない', nsAfter.json === 'intake', `${nsStaff.code} ${JSON.stringify(nsAfter.json)}`);
  const add = await call('POST', '/rest/rpc/add_case_member', { jwt: A.jwt, body: { p_case_id: caseId, p_user_id: B.id, p_scope: 'summary', p_grants: [gB1] } });
  check('A: B を summary で足せる', add.code === 200 || add.code === 204, `${add.code} ${JSON.stringify(add.json)}`);
  const bList = await call('GET', `/rest/cases?select=id,key_gen&id=eq.${caseId}`, { jwt: B.jwt });
  check('B: 足されたので案件が一覧に出る', bList.code === 200 && bList.json.length === 1, bList.code);
  const bGrant = await call('GET', `/rest/case_grants?select=gen,grant_data&case_id=eq.${caseId}`, { jwt: B.jwt });
  const bKs = await cc.openGrant(bGrant.json[0].grant_data, { privateKey: KB.privateKey }, { caseId, gen: 1 });
  const bOpen = await call('POST', '/rest/rpc/open_case', { jwt: B.jwt, body: { p_case_id: caseId } });
  check('B: 要約は読める', (await cc.decryptField(cc.keyring(bKs), 'summary', caseId, bOpen.json[0].summary_ct)) === '夜勤帯での出来事（架空）');
  check('B: 本文の鍵は配られていないので本文は読めない', await rejects(cc.decryptField(cc.keyring(bKs), 'report_body', caseId, bOpen.json[0].report_body_ct)));
  // 要約を書く（全文のメンバーだけ。今の世代の暗号文だけ）
  const NEW_SUMMARY = '人の配置についての相談（架空・rls-check）';
  const sumLog = () => Number(sql(`select count(*)::int as n from private.access_log where case_id = ${q(caseId)} and action = 'summary'`)[0]?.n);
  const sumOk = await call('POST', '/rest/rpc/set_case_summary', { jwt: A.jwt, body: { p_case_id: caseId, p_summary_ct: await cc.encryptField(opened, 'summary', caseId, NEW_SUMMARY) } });
  const bOpen2 = await call('POST', '/rest/rpc/open_case', { jwt: B.jwt, body: { p_case_id: caseId } });
  check('A: 全文のメンバーは要約を書け、要約のみの B がそれを復号できる（記録1件）',
    (sumOk.code === 200 || sumOk.code === 204) && sumLog() === 1
    && (await cc.decryptField(cc.keyring(bKs), 'summary', caseId, bOpen2.json[0].summary_ct)) === NEW_SUMMARY, `${sumOk.code} ${sumLog()}`);
  const sumB = await call('POST', '/rest/rpc/set_case_summary', { jwt: B.jwt, body: { p_case_id: caseId, p_summary_ct: await cc.encryptField(bKs, 'summary', caseId, '書き換え（架空）') } });
  check('B: 要約のみのメンバーは要約を書けない', is42501(sumB), sumB.code);
  const sumC = await call('POST', '/rest/rpc/set_case_summary', { jwt: C.jwt, body: { p_case_id: caseId, p_summary_ct: null } });
  check('C: メンバーでない人は要約を消せない', is42501(sumC), sumC.code);
  const sumPlain = await call('POST', '/rest/rpc/set_case_summary', { jwt: A.jwt, body: { p_case_id: caseId, p_summary_ct: 'plain text summary' } });
  check('A: 暗号文でない要約は置けない', sumPlain.code === 400, sumPlain.code);
  const okCt = await cc.encryptField(opened, 'summary', caseId, '別の世代（架空）');
  const sumGen = await call('POST', '/rest/rpc/set_case_summary', { jwt: A.jwt, body: { p_case_id: caseId, p_summary_ct: okCt.replace(/^v1\.1\./, 'v1.7.') } });
  check('A: 今の世代でない暗号文の要約は置けない', sumGen.code === 400, sumGen.code);
  check('失敗は記録に残らない', sumLog() === 1, sumLog());
  const bMsg = await call('POST', '/rest/rpc/staff_messages', { jwt: B.jwt, body: { p_case_id: caseId } });
  const bAtt = await call('POST', '/rest/rpc/staff_attachment_list', { jwt: B.jwt, body: { p_case_id: caseId } });
  const bAtt1 = await call('POST', '/rest/rpc/staff_attachment', { jwt: B.jwt, body: { p_case_id: caseId, p_id: attachIds[0] } });
  const bTr = await call('POST', '/rest/rpc/staff_triage', { jwt: B.jwt, body: { p_case_id: caseId } });
  check('B: summary なので振り分けの下書きは返らない', bTr.code === 200 && bTr.json.length === 0, bTr.code);
  check('B: summary なので写真は一覧も中身も返らない', bAtt.code === 200 && bAtt.json.length === 0 && bAtt1.code === 200 && bAtt1.json.length === 0, `${bAtt.code} ${bAtt1.code}`);
  check('B: summary なのでやり取りは返らない', bMsg.code === 200 && bMsg.json.length === 0, bMsg.code);
  const bAdd = await call('POST', '/rest/rpc/add_case_member', { jwt: B.jwt, body: { p_case_id: caseId, p_user_id: C.id, p_scope: 'summary', p_grants: [] } });
  const bMark = await call('POST', '/rest/rpc/mark_case_milestone', { jwt: B.jwt, body: { p_case_id: caseId, p_milestone: 'pi_prelim' } });
  check('B: summary のメンバーは期限の印を付けられない', is42501(bMark), bMark.code);
  const bDl = await call('POST', '/rest/rpc/my_case_deadlines', { jwt: B.jwt, body: {} });
  check('B: summary のメンバーも期限は見える', bDl.code === 200 && bDl.json.some((r) => r.case_id === caseId && r.milestone === 'notice' && r.done_at), bDl.code);
  check('B: summary のメンバーは人を足せない', is42501(bAdd, [400, 401, 403]), `${bAdd.code} ${JSON.stringify(bAdd.json).slice(0, 80)}`);

  // A が B を外し、世代2を作る（残る A・復旧用・報告者に配る）
  const ks2 = await cc.rotateKeyset(opened);
  const grants2 = [
    { kind: 'member', user_id: A.id, grant: await cc.grantToPublicKey(ks2, pubA, 'full') },
    { kind: 'recovery', grant: await cc.grantToPublicKey(ks2, rk.json[0].public_key, 'full', 'recovery') },
    { kind: 'reporter', grant: await cc.grantToPublicKey(ks2, repKey.publicKey, 'full', 'reporter') },
  ];
  const noRep = await call('POST', '/rest/rpc/remove_case_member', { jwt: A.jwt, body: { p_case_id: caseId, p_user_id: B.id, p_new_gen: 2, p_grants: grants2.slice(0, 2) } });
  check('A: 報告者への配布が欠けていると作り直せない', noRep.code === 400, noRep.code);
  const extra = await call('POST', '/rest/rpc/remove_case_member', { jwt: A.jwt, body: { p_case_id: caseId, p_user_id: B.id, p_new_gen: 2,
    p_grants: [...grants2, { kind: 'member', user_id: B.id, grant: await cc.grantToPublicKey(ks2, KB.publicKey, 'summary') }] } });
  check('A: 外す人への配布を混ぜると作り直せない', extra.code === 400, extra.code);
  const rm2 = await call('POST', '/rest/rpc/remove_case_member', { jwt: A.jwt, body: { p_case_id: caseId, p_user_id: B.id, p_new_gen: 2, p_grants: grants2 } });
  check('A: B を外して世代2に作り直せる', rm2.code === 200 || rm2.code === 204, `${rm2.code} ${JSON.stringify(rm2.json)}`);
  const replay = await call('POST', '/rest/rpc/remove_case_member', { jwt: A.jwt, body: { p_case_id: caseId, p_user_id: B.id, p_new_gen: 2, p_grants: grants2 } });
  check('A: 同じ作り直しを二度はできない', replay.code >= 400, replay.code);
  const bGone = await call('GET', `/rest/cases?select=id&id=eq.${caseId}`, { jwt: B.jwt });
  check('B: 外れたので案件は 0 行', bGone.code === 200 && bGone.json.length === 0, bGone.code);
  const bGrants = await call('GET', `/rest/case_grants?select=gen&case_id=eq.${caseId}`, { jwt: B.jwt });
  check('B: 自分あての配布も残らない', bGrants.code === 200 && bGrants.json.length === 0, bGrants.code);

  const m3 = randomUUID();
  const old = await call('POST', '/rest/messages', { prefer: 'return=minimal', jwt: A.jwt, body: { id: m3, case_id: caseId, gen: 1, body_ct: await cc.encryptField(opened, 'message', m3, '古い世代') } });
  check('A: 作り直した後は、古い世代では書けない', old.code === 409 || is42501(old), old.code);
  const m4 = randomUUID();
  const neu = await call('POST', '/rest/messages', { prefer: 'return=minimal', jwt: A.jwt, body: { id: m4, case_id: caseId, gen: 2, body_ct: await cc.encryptField(ks2, 'message', m4, '新しい世代のやり取り（架空・rls-check）') } });
  check('A: 新しい世代で書ける', neu.code === 201, neu.code);

  // 報告者：世代1は secret、世代2は自分の鍵の組で開く
  const rc2 = await call('POST', '/rest/rpc/reporter_case', { body: { p_receipt_hash: receiptHash, p_proof: proof } });
  const gs = rc2.json[0]?.grants ?? [];
  check('anon: 報告者には世代1（secret）と世代2（reporter）の配布が返る', gs.length === 2 && gs[0].grant.kind === 'secret' && gs[1].grant.kind === 'reporter' && rc2.json[0].key_gen === 2, JSON.stringify(gs.map((g) => [g.gen, g.grant.kind])));
  const repPriv = await cc.unlockReporterKey(rc2.json[0].reporter_key_record, receipt, passphrase);
  const rKs2 = await cc.openGrant(gs[1].grant, { privateKey: repPriv }, { caseId, gen: 2 });
  const rMsgs = await call('POST', '/rest/rpc/reporter_messages', { body: { p_receipt_hash: receiptHash, p_proof: proof } });
  const ring = cc.keyring(mine, rKs2);
  const texts = await Promise.all(rMsgs.json.map((m) => cc.decryptField(ring, 'message', m.id, m.body_ct)));
  check('anon: 報告者は古い世代と新しい世代のやり取りをどちらも読める', texts.includes(REP_MSG) && texts.includes('新しい世代のやり取り（架空・rls-check）'), texts.length);
  const m5 = randomUUID();
  const rp2 = await call('POST', '/rest/rpc/reporter_post_message', { body: { p_receipt_hash: receiptHash, p_proof: proof, p_id: m5, p_gen: 2, p_body_ct: await cc.encryptField(rKs2, 'message', m5, '新しい世代で返信（架空・rls-check）') } });
  check('anon: 報告者も新しい世代で書ける', rp2.code === 200 && rp2.json === m5, `${rp2.code} ${JSON.stringify(rp2.json)}`);
  const rp1 = await call('POST', '/rest/rpc/reporter_post_message', { body: { p_receipt_hash: receiptHash, p_proof: proof, p_id: randomUUID(), p_gen: 1, p_body_ct: 'v1.1.aa.bb' } });
  check('anon: 報告者も古い世代では書けない', rp1.code === 400, rp1.code);
  check('B: 外れる前の世代1の鍵では、世代2のやり取りは開かない', await rejects(cc.decryptField(cc.keyring(bKs), 'message', m4, (await call('POST', '/rest/rpc/staff_messages', { jwt: A.jwt, body: { p_case_id: caseId } })).json.find((m) => m.id === m4).body_ct)));

  const acts = sql(`select action, detail from private.access_log where case_id = ${q(caseId)} and action like 'member_%' order by at`);
  check('admin: 足したことと外したことが閲覧の記録に残る', acts.length === 2 && acts[0].action === 'member_add' && acts[1].action === 'member_remove', JSON.stringify(acts));
}

console.log('== 回数の制限');
{
  // 締め出しの確かめは、別の案件で行う（本命の案件を15分止めないため）
  const id2 = randomUUID(); const r2 = cc.newReceiptNo(); const p2 = cc.newPassphrase(); const h2 = await cc.receiptHash(r2);
  const k2 = await cc.createKeyset(id2);
  const s2 = await call('POST', '/rest/rpc/submit_case', { body: {
    p_id: id2, p_kind: 'other', p_receipt_hash: h2, p_reporter_proof: await cc.reporterProof(r2, p2),
    p_report_body_ct: await cc.encryptField(k2, 'report_body', id2, '締め出しの確かめ用（架空・rls-check）'), p_summary_ct: null, p_reporter_name_ct: null,
    p_members: [{ user_id: A.id, scope: 'full', grant: await cc.grantToPublicKey(k2, pubA, 'full') }],
    p_secret_grant: await cc.grantToSecret(k2, r2, p2), p_recovery_grant: await cc.grantToPublicKey(k2, rk.json[0].public_key, 'full', 'recovery') } });
  check('anon: 締め出しの確かめ用の案件を出せる', s2.code === 200, `${s2.code} ${JSON.stringify(s2.json)}`);
  const bad = await cc.reporterProof(r2, cc.newPassphrase());
  for (let i = 0; i < 10; i++) await call('POST', '/rest/rpc/reporter_case', { body: { p_receipt_hash: h2, p_proof: bad } });
  const locked = await call('POST', '/rest/rpc/reporter_case', { body: { p_receipt_hash: h2, p_proof: bad } });
  check('anon: 証明を10回間違えた受付番号では、間違った証明の呼び出しが止まる（NIP01）', locked.code >= 400 && locked.json?.code === 'NIP01', `${locked.code} ${JSON.stringify(locked.json).slice(0, 120)}`);
  const still = await call('POST', '/rest/rpc/reporter_case', { body: { p_receipt_hash: h2, p_proof: await cc.reporterProof(r2, p2) } });
  check('anon: 間違いが続いても、正しい証明の報告者は締め出されない', still.code === 200 && still.json.length === 1, `${still.code} ${JSON.stringify(still.json).slice(0, 80)}`);
  const other = await call('POST', '/rest/rpc/reporter_case', { body: { p_receipt_hash: receiptHash, p_proof: proof } });
  check('anon: ほかの受付番号は止まらない', other.code === 200 && other.json.length === 1, other.code);
}
{
  const key = 'rls-check-' + randomUUID();
  let msg = '';
  try {
    sql(`begin; select private.take('rls-test', ${q(key)}, 2, interval '1 minute'); select private.take('rls-test', ${q(key)}, 2, interval '1 minute');
      select private.take('rls-test', ${q(key)}, 2, interval '1 minute'); rollback;`);
  } catch (e) { msg = String(e.stderr ?? e.message); }
  check('admin: 回数の制限は、上限を超えた呼び出しを止める（NIP02）', msg.includes('rate limited'), msg.slice(0, 160));
}
const ver = sql(`select reporter_verifier from public.cases where id = ${q(caseId)}`);
const sha = (await import('node:crypto')).createHash('sha256').update(proof).digest('hex');
check('admin: DB には証明そのものでなく、その SHA-256 だけがある', ver[0]?.reporter_verifier === sha && ver[0]?.reporter_verifier !== proof, JSON.stringify(ver));
const vcol = await call('GET', `/rest/cases?select=reporter_verifier&id=eq.${caseId}`, { jwt: A.jwt });
check('A: 担当者には reporter_verifier の列が見えない', is42501(vcol), vcol.code);

console.log('== 特定しやすさのメーター（組織図は架空 120 人。人数はブラウザで数える）');
{
  const tb = await call('POST', '/rest/rpc/meter_table', { body: {} });
  const cells = tb.json?.cells ?? [];
  const at = (d, si, sh, te) => cells.find((c) => c.dept === d && c.site === si && c.shift === sh && c.tenure === te);
  check('anon: 人数の表を取れる（全体 120 人）', tb.code === 200 && tb.json?.total === 120 && at(null, null, null, null)?.k === 120, `${tb.code}`);
  check('表：人数は幅の下の端だけ（部署だけなら 20〜59、営業・本社は 5〜19、日勤は 60 以上）',
    at('Sales', null, null, null)?.k === 20 && at('Sales', 'HQ', null, null)?.k === 5 && at(null, null, 'Day', null)?.k === 60
    && cells.every((c) => [5, 20, 60].includes(c.k) || (c.k === 120 && !c.dept && !c.site && !c.shift && !c.tenure)));
  check('表：5人未満の組は行ごと出さない（0人の組と区別できない）', at('Sales', 'HQ', 'Night', null) === undefined && cells.every((c) => c.k !== null));
  check('表：組み合わせは 180 通り以下（行や名前は含まない）', cells.length <= 180 && cells.every((c) => Object.keys(c).sort().join() === 'dept,k,shift,site,tenure'), `${cells.length}`);
  const old = await call('POST', '/rest/rpc/meter_k', { body: { p_queries: [{}] } });
  check('手がかりを送る形の meter_k は呼べない', old.code !== 200, `${old.code}`);
  const lt0 = await call('POST', '/rest/rpc/llm_take', { body: { p_token: 'wrong' } });
  check('AI 補いの回数は、サーバーの合言葉が無いと使えない', lt0.code !== 200 && lt0.code !== 204, `${lt0.code}`);
  const lt1 = await call('POST', '/rest/rpc/llm_take', { body: {} });
  check('AI 補いの回数は、引数なしでも使えない', lt1.code !== 200 && lt1.code !== 204, `${lt1.code}`);
  const direct = await call('GET', '/rest/roster?select=*');
  check('組織図の表そのものは Data API から見えない', direct.code !== 200 || (Array.isArray(direct.json) && direct.json.length === 0), `${direct.code}`);
}

console.log('== 管理者（amplify_admin、RLS を素通り）から見えるもの');
const raw = sql(`select c.report_body_ct, c.reporter_name_ct, c.receipt_hash, g.grant_data::text as recovery
  from public.cases c join public.case_grants g on g.case_id = c.id and g.kind = 'recovery' and g.gen = 1 where c.id = ${q(caseId)}`);
const rows = raw;
const dump = JSON.stringify(rows);
check('admin: DB の行に本文・名前・受付番号・合言葉の平文が無い',
  rows.length === 1 && !['倉庫B', '夜勤', '山田', receipt, passphrase].some((s) => dump.includes(s)), dump.slice(0, 120));
const mdump = JSON.stringify(sql(`select body_ct from public.messages where case_id = ${q(caseId)}`));
check('admin: やり取りの平文も DB に無い', mdump.includes('v1.1.') && !['都合のよい', '平日の夜'].some((s) => mdump.includes(s)), mdump.slice(0, 80));
const rec = await cc.openGrant(JSON.parse(rows[0].recovery), { privateKey: recoveryPriv }, { caseId, gen: 1 });
check('復旧用の秘密鍵（紙の想定）があれば本文を戻せる', (await cc.decryptField(rec, 'report_body', caseId, rows[0].report_body_ct)) === PLAIN);

console.log(`\nPASS ${PASS} / FAIL ${FAIL}`);
process.exit(FAIL === 0 ? 0 : 1);

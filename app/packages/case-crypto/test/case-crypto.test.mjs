// node --test app/packages/case-crypto/test
// 名前や文はすべて架空。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as cc from '../src/index.mjs';

const PASS = 'correct horse battery staple';
const REPORT = '倉庫Bの夜勤で、入って2週間のときに起きたことです（架空）';

// RSA 3072 の鍵作りは重いので、使い回す。
const alice = await cc.createMemberKeypair(); // 担当者 full
const bob = await cc.createMemberKeypair(); // 担当者 summary
const carol = await cc.createMemberKeypair(); // 担当者 redacted
const recovery = await cc.createMemberKeypair();

test('欄の暗号化と復号が往復する（文字列とバイト列）', async () => {
  const ks = await cc.createKeyset('case-1');
  const env = await cc.encryptField(ks, 'report_body', 'r1', REPORT);
  assert.match(env, /^v1\.1\.[\w-]+\.[\w-]+$/);
  assert.equal(await cc.decryptField(ks, 'report_body', 'r1', env), REPORT);
  const bytes = new Uint8Array([0, 1, 2, 250]);
  const env2 = await cc.encryptField(ks, 'attachment', 'r1', bytes);
  assert.deepEqual(await cc.decryptField(ks, 'attachment', 'r1', env2, { asBytes: true }), bytes);
});

test('同じ文でも毎回ちがう暗号文になる（iv が毎回新しい）', async () => {
  const ks = await cc.createKeyset('case-1');
  assert.notEqual(await cc.encryptField(ks, 'message', 'r1', 'x'), await cc.encryptField(ks, 'message', 'r1', 'x'));
});

test('改ざん・別の案件への差し替え・別の欄への差し替えは復号できない', async () => {
  const ks = await cc.createKeyset('case-1');
  const env = await cc.encryptField(ks, 'report_body', 'r1', REPORT);
  const [v, g, iv, ct] = env.split('.');
  const bytes = cc.unb64u(ct);
  bytes[0] ^= 1;
  await assert.rejects(cc.decryptField(ks, 'report_body', 'r1', [v, g, iv, cc.b64u(bytes)].join('.')));
  // 同じ鍵でも、別の案件として開くと AAD が合わない
  await assert.rejects(cc.decryptField({ ...ks, caseId: 'case-2' }, 'report_body', 'r1', env));
  // 本文と同じ鍵を使う「やり取り」の欄に差し替えても開かない
  await assert.rejects(cc.decryptField(ks, 'message', 'r1', env));
});

test('同じ案件・同じ欄でも、別の行に差し替えると復号できない（行IDの結び付け）', async () => {
  const ks = await cc.createKeyset('case-1');
  const m1 = await cc.encryptField(ks, 'message', 'msg-1', '最初のやり取り（架空）');
  const m2 = await cc.encryptField(ks, 'message', 'msg-2', '次のやり取り（架空）');
  assert.equal(await cc.decryptField(ks, 'message', 'msg-1', m1), '最初のやり取り（架空）');
  // サーバーが msg-2 の行に msg-1 の暗号文を入れて返しても、開かない
  await assert.rejects(cc.decryptField(ks, 'message', 'msg-2', m1));
  await assert.rejects(cc.decryptField(ks, 'message', 'msg-1', m2));
});

test('知らない欄は暗号化しない', async () => {
  const ks = await cc.createKeyset('case-1');
  await assert.rejects(cc.encryptField(ks, 'free_text', 'r1', 'x'), /知らない欄/);
});

test('見せる範囲は持っている鍵で決まる（full / redacted / summary）', async () => {
  const ks = await cc.createKeyset('case-1');
  const body = await cc.encryptField(ks, 'report_body', 'r1', REPORT);
  const sum = await cc.encryptField(ks, 'summary', 'r1', '夜勤帯での出来事の要約（架空）');
  const name = await cc.encryptField(ks, 'reporter_name', 'r1', '山田 架空');
  const expect = { caseId: 'case-1', gen: 1 };

  const gA = await cc.grantToPublicKey(ks, alice.publicKey, 'full');
  const gB = await cc.grantToPublicKey(ks, await cc.exportPublicKey(bob.publicKey), 'summary');
  const gC = await cc.grantToPublicKey(ks, carol.publicKey, 'redacted');
  assert.deepEqual(Object.keys(gB.wrapped), ['summary']); // 配る時点で鍵が無い
  assert.deepEqual(Object.keys(gC.wrapped), ['body', 'summary']);

  const a = await cc.openGrant(gA, { privateKey: alice.privateKey }, expect);
  const b = await cc.openGrant(gB, { privateKey: bob.privateKey }, expect);
  const c = await cc.openGrant(gC, { privateKey: carol.privateKey }, expect);

  assert.equal(await cc.decryptField(a, 'reporter_name', 'r1', name), '山田 架空');
  assert.equal(await cc.decryptField(b, 'summary', 'r1', sum), '夜勤帯での出来事の要約（架空）');
  await assert.rejects(cc.decryptField(b, 'report_body', 'r1', body), /鍵を持っていません/);
  await assert.rejects(cc.decryptField(b, 'reporter_name', 'r1', name), /鍵を持っていません/);
  assert.equal(await cc.decryptField(c, 'report_body', 'r1', body), REPORT);
  await assert.rejects(cc.decryptField(c, 'reporter_name', 'r1', name), /鍵を持っていません/);
});

test('配布の scope を書き換えても、無い鍵は出てこない', async () => {
  const ks = await cc.createKeyset('case-1');
  const gB = await cc.grantToPublicKey(ks, bob.publicKey, 'summary');
  await assert.rejects(cc.openGrant({ ...gB, scope: 'full' }, { privateKey: bob.privateKey }, { caseId: 'case-1', gen: 1 }));
});

test('別の人の秘密鍵では開かない', async () => {
  const ks = await cc.createKeyset('case-1');
  const gA = await cc.grantToPublicKey(ks, alice.publicKey, 'full');
  await assert.rejects(cc.openGrant(gA, { privateKey: bob.privateKey }, { caseId: 'case-1', gen: 1 }));
});

test('配布を別の案件・別の世代として開こうとしても失敗する（RSA-OAEP の label）', async () => {
  const ks = await cc.createKeyset('case-1');
  const gA = await cc.grantToPublicKey(ks, alice.publicKey, 'full');
  await assert.rejects(cc.openGrant(gA, { privateKey: alice.privateKey }, { caseId: 'case-2', gen: 1 }));
  await assert.rejects(cc.openGrant(gA, { privateKey: alice.privateKey }, { caseId: 'case-1', gen: 2 }));
  // 担当者向けの配布を復旧用と偽っても開かない
  await assert.rejects(cc.openGrant({ ...gA, kind: 'recovery' }, { privateKey: alice.privateKey }, { caseId: 'case-1', gen: 1 }));
});

test('報告者は受付番号＋合言葉で開ける。どちらかが違うと開かない', async () => {
  const ks = await cc.createKeyset('case-1');
  const body = await cc.encryptField(ks, 'report_body', 'r1', REPORT);
  const g = await cc.grantToSecret(ks, 'R-7K2Q9', PASS);
  assert.equal(g.iterations, 600_000);
  const expect = { caseId: 'case-1', gen: 1 };
  const r = await cc.openGrant(g, { receiptNo: 'R-7K2Q9', passphrase: PASS }, expect);
  assert.equal(await cc.decryptField(r, 'report_body', 'r1', body), REPORT);
  await assert.rejects(cc.openGrant(g, { receiptNo: 'R-7K2Q9', passphrase: PASS + '!' }, expect));
  await assert.rejects(cc.openGrant(g, { receiptNo: 'R-7K2Q8', passphrase: PASS }, expect));
  // サーバーが回数を下げた配布を渡してきたら受け付けない
  // 合言葉の長さは、受付番号と別に確かめる（受付番号が長くても短い合言葉は通らない）
  await assert.rejects(cc.grantToSecret(ks, 'R-7K2Q9-LONG-RECEIPT', 'abc'), /8文字以上/);
  await assert.rejects(cc.openGrant(g, { receiptNo: 'R-7K2Q9', passphrase: 'abc' }, expect), /8文字以上/);
  await assert.rejects(cc.openGrant({ ...g, iterations: 1000 }, { receiptNo: 'R-7K2Q9', passphrase: PASS }, expect), /回数が足りない/);
});

test('担当者の秘密鍵を合言葉で守る（サーバーに置ける形）', async () => {
  const rec = await cc.protectPrivateKey(alice.privateKey, { passphrase: PASS });
  assert.equal(rec.kdf, 'pbkdf2-sha256');
  assert.ok(!JSON.stringify(rec).includes(PASS));
  const priv = await cc.unlockPrivateKey(rec, { passphrase: PASS });
  const ks = await cc.createKeyset('case-1');
  const g = await cc.grantToPublicKey(ks, alice.publicKey, 'full');
  await cc.openGrant(g, { privateKey: priv }, { caseId: 'case-1', gen: 1 });
  await assert.rejects(cc.unlockPrivateKey(rec, { passphrase: 'wrong passphrase' }));
  await assert.rejects(cc.protectPrivateKey(alice.privateKey, { passphrase: 'short' }), /8文字以上/);
});

test('担当者の秘密鍵をパスキーの PRF の出力で守る（PRF は乱数で代用）', async () => {
  const prf = crypto.getRandomValues(new Uint8Array(32));
  const rec = await cc.protectPrivateKey(alice.privateKey, { prf });
  assert.equal(rec.kdf, 'prf-hkdf-sha256');
  await cc.unlockPrivateKey(rec, { prf });
  await assert.rejects(cc.unlockPrivateKey(rec, { prf: crypto.getRandomValues(new Uint8Array(32)) }));
});

test('メンバーを外したら作り直し：外れた人は新しい世代を読めず、残った人は両方読める', async () => {
  const g1 = await cc.createKeyset('case-1');
  const old = await cc.encryptField(g1, 'message', 'r1', '外す前のやり取り（架空）');
  const aliceG1 = await cc.grantToPublicKey(g1, alice.publicKey, 'full');
  await cc.grantToPublicKey(g1, carol.publicKey, 'redacted');

  // carol を外す → 世代2。carol には配らない
  const g2 = await cc.rotateKeyset(g1);
  assert.equal(g2.gen, 2);
  const neu = await cc.encryptField(g2, 'message', 'r1', '外した後のやり取り（架空）');
  const aliceG2 = await cc.grantToPublicKey(g2, alice.publicKey, 'full');

  const ring = cc.keyring(
    await cc.openGrant(aliceG1, { privateKey: alice.privateKey }, { caseId: 'case-1', gen: 1 }),
    await cc.openGrant(aliceG2, { privateKey: alice.privateKey }, { caseId: 'case-1', gen: 2 }),
  );
  assert.equal(await cc.decryptField(ring, 'message', 'r1', old), '外す前のやり取り（架空）');
  assert.equal(await cc.decryptField(ring, 'message', 'r1', neu), '外した後のやり取り（架空）');

  // carol は世代1の配布しか持っていない
  const carolRing = cc.keyring(await cc.openGrant(await cc.grantToPublicKey(g1, carol.publicKey, 'redacted'),
    { privateKey: carol.privateKey }, { caseId: 'case-1', gen: 1 }));
  assert.equal(await cc.decryptField(carolRing, 'message', 'r1', old), '外す前のやり取り（架空）'); // 正直に書く限界
  await assert.rejects(cc.decryptField(carolRing, 'message', 'r1', neu), /世代 2 の鍵を持っていません/);
});

test('既存のメンバーのブラウザが、新しいメンバーに配り直せる（サーバーは平文の鍵に触れない）', async () => {
  const ks = await cc.createKeyset('case-1');
  const body = await cc.encryptField(ks, 'report_body', 'r1', REPORT);
  const gA = await cc.grantToPublicKey(ks, alice.publicKey, 'full');
  const opened = await cc.openGrant(gA, { privateKey: alice.privateKey }, { caseId: 'case-1', gen: 1 });
  const gC = await cc.grantToPublicKey(opened, carol.publicKey, 'redacted');
  const c = await cc.openGrant(gC, { privateKey: carol.privateKey }, { caseId: 'case-1', gen: 1 });
  assert.equal(await cc.decryptField(c, 'report_body', 'r1', body), REPORT);
});

test('summary の鍵しか持たない人は、full を配り直せない', async () => {
  const ks = await cc.createKeyset('case-1');
  const gB = await cc.grantToPublicKey(ks, bob.publicKey, 'summary');
  const b = await cc.openGrant(gB, { privateKey: bob.privateKey }, { caseId: 'case-1', gen: 1 });
  await assert.rejects(cc.grantToPublicKey(b, carol.publicKey, 'full'));
});

test('復旧用の鍵：紙に出した秘密鍵から読み戻して開ける。full 以外では配れない', async () => {
  const ks = await cc.createKeyset('case-1');
  const name = await cc.encryptField(ks, 'reporter_name', 'r1', '山田 架空');
  const g = await cc.grantToPublicKey(ks, recovery.publicKey, 'full', 'recovery');
  const paper = await cc.exportRecoveryPrivateKey(recovery.privateKey);
  const priv = await cc.importRecoveryPrivateKey(paper);
  const r = await cc.openGrant(g, { privateKey: priv }, { caseId: 'case-1', gen: 1 });
  assert.equal(await cc.decryptField(r, 'reporter_name', 'r1', name), '山田 架空');
  await assert.rejects(cc.grantToPublicKey(ks, recovery.publicKey, 'summary', 'recovery'), /full だけ/);
});

test('指紋：同じ公開鍵なら同じ、違えば違う。公開鍵の文字列からも同じ値', async () => {
  const fa = await cc.fingerprint(alice.publicKey);
  assert.match(fa, /^([0-9a-f]{4} ){7}[0-9a-f]{4}$/);
  assert.equal(fa, await cc.fingerprint(await cc.exportPublicKey(alice.publicKey)));
  assert.notEqual(fa, await cc.fingerprint(bob.publicKey));
});

test('ID の形を検査する（区切り文字で文脈を偽れない）', async () => {
  await assert.rejects(cc.createKeyset('case-1|field=summary'), /英数字/);
  await assert.rejects(cc.createKeyset('case-1', 0), /世代/);
});

test('サーバーに渡るものに平文が入らない', async () => {
  const ks = await cc.createKeyset('case-1');
  const stored = JSON.stringify({
    body: await cc.encryptField(ks, 'report_body', 'r1', REPORT),
    grants: [await cc.grantToPublicKey(ks, alice.publicKey, 'full'), await cc.grantToSecret(ks, 'R-7K2Q9', PASS)],
  });
  for (const word of ['倉庫B', '夜勤', '2週間', PASS, 'R-7K2Q9\n']) assert.ok(!stored.includes(word), word);
});

test('受付番号と合言葉：形・そろえ方・ハッシュ', async () => {
  const r = cc.newReceiptNo();
  assert.match(r, /^R-[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){3}$/);
  assert.notEqual(r, cc.newReceiptNo());
  assert.match(cc.newPassphrase(), /^[0-9a-hjkmnp-tv-z]{5}(-[0-9a-hjkmnp-tv-z]{5}){3}$/);
  assert.equal(cc.normalizeReceiptNo(`  ${r.toLowerCase()} `), r);
  assert.equal(cc.normalizeReceiptNo(r.replace('R', 'Ｒ')), r); // 全角
  assert.throws(() => cc.normalizeReceiptNo('R-123'));
  const h = await cc.receiptHash(r);
  assert.match(h, /^[0-9a-f]{64}$/);
  assert.equal(await cc.receiptHash(r.toLowerCase()), h);
  // 受付番号の形はそのまま配布にも使える
  const ks = await cc.createKeyset('case-r');
  const p = cc.newPassphrase();
  const g = await cc.grantToSecret(ks, r, p);
  const opened = await cc.openGrant(g, { receiptNo: r, passphrase: p }, { caseId: 'case-r', gen: 1 });
  assert.equal(opened.scope, 'full');
});

test('報告者の証明：同じ受付番号と合言葉なら同じ値、どちらかが違えば別の値。受付番号のハッシュとも別', async () => {
  const r = cc.newReceiptNo();
  const p = cc.newPassphrase();
  const a = await cc.reporterProof(r, p);
  assert.match(a, /^[0-9a-f]{64}$/);
  assert.equal(await cc.reporterProof(' ' + r.toLowerCase() + ' ', p + ' '), a); // 打ち直しの揺れは同じ値
  assert.notEqual(await cc.reporterProof(r, cc.newPassphrase()), a);
  assert.notEqual(await cc.reporterProof(cc.newReceiptNo(), p), a);
  assert.notEqual(await cc.receiptHash(r), a);
});

test('鍵を作り直した後も、報告者は自分の鍵の組で新しい世代を開ける。合言葉が違うと開かず、member と偽っても開かない', async () => {
  const r = cc.newReceiptNo();
  const p = cc.newPassphrase();
  const ks1 = await cc.createKeyset('case-rep');
  const ks2 = await cc.rotateKeyset(ks1);
  const rk = await cc.createReporterKey(r, p);
  const g = await cc.grantToPublicKey(ks2, rk.publicKey, 'full', 'reporter');
  const priv = await cc.unlockReporterKey(rk.record, r, p);
  const opened = await cc.openGrant(g, { privateKey: priv }, { caseId: 'case-rep', gen: 2 });
  const ct = await cc.encryptField(ks2, 'message', 'm1', '新しい世代のやり取り');
  assert.equal(await cc.decryptField(cc.keyring(opened), 'message', 'm1', ct), '新しい世代のやり取り');
  await assert.rejects(cc.unlockReporterKey(rk.record, r, cc.newPassphrase()));
  await assert.rejects(cc.openGrant({ ...g, kind: 'member' }, { privateKey: priv }, { caseId: 'case-rep', gen: 2 }));
  await assert.rejects(cc.grantToPublicKey(ks2, rk.publicKey, 'summary', 'reporter'), /full だけ/);
});

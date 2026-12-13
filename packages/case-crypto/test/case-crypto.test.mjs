// node --test packages/case-crypto/test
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
  const env = await cc.encryptField(ks, 'report_body', REPORT);
  assert.match(env, /^v1\.1\.[\w-]+\.[\w-]+$/);
  assert.equal(await cc.decryptField(ks, 'report_body', env), REPORT);
  const bytes = new Uint8Array([0, 1, 2, 250]);
  const env2 = await cc.encryptField(ks, 'attachment', bytes);
  assert.deepEqual(await cc.decryptField(ks, 'attachment', env2, { asBytes: true }), bytes);
});

test('同じ文でも毎回ちがう暗号文になる（iv が毎回新しい）', async () => {
  const ks = await cc.createKeyset('case-1');
  assert.notEqual(await cc.encryptField(ks, 'message', 'x'), await cc.encryptField(ks, 'message', 'x'));
});

test('改ざん・別の案件への差し替え・別の欄への差し替えは復号できない', async () => {
  const ks = await cc.createKeyset('case-1');
  const env = await cc.encryptField(ks, 'report_body', REPORT);
  const [v, g, iv, ct] = env.split('.');
  const bytes = cc.unb64u(ct);
  bytes[0] ^= 1;
  await assert.rejects(cc.decryptField(ks, 'report_body', [v, g, iv, cc.b64u(bytes)].join('.')));
  // 同じ鍵でも、別の案件として開くと AAD が合わない
  await assert.rejects(cc.decryptField({ ...ks, caseId: 'case-2' }, 'report_body', env));
  // 本文と同じ鍵を使う「やり取り」の欄に差し替えても開かない
  await assert.rejects(cc.decryptField(ks, 'message', env));
});

test('知らない欄は暗号化しない', async () => {
  const ks = await cc.createKeyset('case-1');
  await assert.rejects(cc.encryptField(ks, 'free_text', 'x'), /知らない欄/);
});

test('見せる範囲は持っている鍵で決まる（full / redacted / summary）', async () => {
  const ks = await cc.createKeyset('case-1');
  const body = await cc.encryptField(ks, 'report_body', REPORT);
  const sum = await cc.encryptField(ks, 'summary', '夜勤帯での出来事の要約（架空）');
  const name = await cc.encryptField(ks, 'reporter_name', '山田 架空');
  const expect = { caseId: 'case-1', gen: 1 };

  const gA = await cc.grantToPublicKey(ks, alice.publicKey, 'full');
  const gB = await cc.grantToPublicKey(ks, await cc.exportPublicKey(bob.publicKey), 'summary');
  const gC = await cc.grantToPublicKey(ks, carol.publicKey, 'redacted');
  assert.deepEqual(Object.keys(gB.wrapped), ['summary']); // 配る時点で鍵が無い
  assert.deepEqual(Object.keys(gC.wrapped), ['body', 'summary']);

  const a = await cc.openGrant(gA, { privateKey: alice.privateKey }, expect);
  const b = await cc.openGrant(gB, { privateKey: bob.privateKey }, expect);
  const c = await cc.openGrant(gC, { privateKey: carol.privateKey }, expect);

  assert.equal(await cc.decryptField(a, 'reporter_name', name), '山田 架空');
  assert.equal(await cc.decryptField(b, 'summary', sum), '夜勤帯での出来事の要約（架空）');
  await assert.rejects(cc.decryptField(b, 'report_body', body), /鍵を持っていません/);
  await assert.rejects(cc.decryptField(b, 'reporter_name', name), /鍵を持っていません/);
  assert.equal(await cc.decryptField(c, 'report_body', body), REPORT);
  await assert.rejects(cc.decryptField(c, 'reporter_name', name), /鍵を持っていません/);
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
  const body = await cc.encryptField(ks, 'report_body', REPORT);
  const g = await cc.grantToSecret(ks, 'R-7K2Q9', PASS);
  assert.equal(g.iterations, 600_000);
  const expect = { caseId: 'case-1', gen: 1 };
  const r = await cc.openGrant(g, { receiptNo: 'R-7K2Q9', passphrase: PASS }, expect);
  assert.equal(await cc.decryptField(r, 'report_body', body), REPORT);
  await assert.rejects(cc.openGrant(g, { receiptNo: 'R-7K2Q9', passphrase: PASS + '!' }, expect));
  await assert.rejects(cc.openGrant(g, { receiptNo: 'R-7K2Q8', passphrase: PASS }, expect));
  // サーバーが回数を下げた配布を渡してきたら受け付けない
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
  const old = await cc.encryptField(g1, 'message', '外す前のやり取り（架空）');
  const aliceG1 = await cc.grantToPublicKey(g1, alice.publicKey, 'full');
  await cc.grantToPublicKey(g1, carol.publicKey, 'redacted');

  // carol を外す → 世代2。carol には配らない
  const g2 = await cc.rotateKeyset(g1);
  assert.equal(g2.gen, 2);
  const neu = await cc.encryptField(g2, 'message', '外した後のやり取り（架空）');
  const aliceG2 = await cc.grantToPublicKey(g2, alice.publicKey, 'full');

  const ring = cc.keyring(
    await cc.openGrant(aliceG1, { privateKey: alice.privateKey }, { caseId: 'case-1', gen: 1 }),
    await cc.openGrant(aliceG2, { privateKey: alice.privateKey }, { caseId: 'case-1', gen: 2 }),
  );
  assert.equal(await cc.decryptField(ring, 'message', old), '外す前のやり取り（架空）');
  assert.equal(await cc.decryptField(ring, 'message', neu), '外した後のやり取り（架空）');

  // carol は世代1の配布しか持っていない
  const carolRing = cc.keyring(await cc.openGrant(await cc.grantToPublicKey(g1, carol.publicKey, 'redacted'),
    { privateKey: carol.privateKey }, { caseId: 'case-1', gen: 1 }));
  assert.equal(await cc.decryptField(carolRing, 'message', old), '外す前のやり取り（架空）'); // 正直に書く限界
  await assert.rejects(cc.decryptField(carolRing, 'message', neu), /世代 2 の鍵を持っていません/);
});

test('既存のメンバーのブラウザが、新しいメンバーに配り直せる（サーバーは平文の鍵に触れない）', async () => {
  const ks = await cc.createKeyset('case-1');
  const body = await cc.encryptField(ks, 'report_body', REPORT);
  const gA = await cc.grantToPublicKey(ks, alice.publicKey, 'full');
  const opened = await cc.openGrant(gA, { privateKey: alice.privateKey }, { caseId: 'case-1', gen: 1 });
  const gC = await cc.grantToPublicKey(opened, carol.publicKey, 'redacted');
  const c = await cc.openGrant(gC, { privateKey: carol.privateKey }, { caseId: 'case-1', gen: 1 });
  assert.equal(await cc.decryptField(c, 'report_body', body), REPORT);
});

test('summary の鍵しか持たない人は、full を配り直せない', async () => {
  const ks = await cc.createKeyset('case-1');
  const gB = await cc.grantToPublicKey(ks, bob.publicKey, 'summary');
  const b = await cc.openGrant(gB, { privateKey: bob.privateKey }, { caseId: 'case-1', gen: 1 });
  await assert.rejects(cc.grantToPublicKey(b, carol.publicKey, 'full'));
});

test('復旧用の鍵：紙に出した秘密鍵から読み戻して開ける。full 以外では配れない', async () => {
  const ks = await cc.createKeyset('case-1');
  const name = await cc.encryptField(ks, 'reporter_name', '山田 架空');
  const g = await cc.grantToPublicKey(ks, recovery.publicKey, 'full', 'recovery');
  const paper = await cc.exportRecoveryPrivateKey(recovery.privateKey);
  const priv = await cc.importRecoveryPrivateKey(paper);
  const r = await cc.openGrant(g, { privateKey: priv }, { caseId: 'case-1', gen: 1 });
  assert.equal(await cc.decryptField(r, 'reporter_name', name), '山田 架空');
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
    body: await cc.encryptField(ks, 'report_body', REPORT),
    grants: [await cc.grantToPublicKey(ks, alice.publicKey, 'full'), await cc.grantToSecret(ks, 'R-7K2Q9', PASS)],
  });
  for (const word of ['倉庫B', '夜勤', '2週間', PASS, 'R-7K2Q9\n']) assert.ok(!stored.includes(word), word);
});

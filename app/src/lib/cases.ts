// 案件を出す・読むための処理。暗号化と復号はすべてこのブラウザの中で行い、
// サーバーには暗号文・包んだ鍵・公開鍵・受付番号のハッシュだけを送る。
import * as cc from '@nip/case-crypto'
import { UserError } from '../i18n/errors'
import { backend, backendError } from './backend'
import { uploadAttachments, type Cleaned } from './attachments'
import { uploadTriage, type TriageDraft } from './triage'

export const KINDS = ['safety', 'harassment', 'fraud', 'other'] as const
export type Kind = (typeof KINDS)[number]

/** 案件番号：案件 ID の先頭8文字。報告者と担当者が同じ案件を指しているか、口頭や文面で照らし合わせる用 */
export const caseRef = (id: string) => id.slice(0, 8).toUpperCase()

export interface Recipient {
  user_id: string
  display_name: string
  public_key: string
  fingerprint: string
}

/** 届く先（窓口の担当者の公開鍵）。指紋はサーバーの言い分ではなく、ここで公開鍵から計算する。 */
export async function loadRecipients(): Promise<Recipient[]> {
  const { data, error } = await backend.rpc('intake_keys')
  if (error) throw backendError(error)
  const rows = (data ?? []) as Omit<Recipient, 'fingerprint'>[]
  return Promise.all(rows.map(async (r) => ({ ...r, fingerprint: await cc.fingerprint(r.public_key) })))
}

export type NameShare = 'intake' | 'members'

export interface Submitted {
  caseId: string
  receiptNo: string
  passphrase: string
  /** 添付を送れなかった（通報そのものは受け付け済み） */
  attachFailed?: boolean
  /** 氏名を関係者にも明かす設定にできなかった（窓口担当者だけのまま。狭い側に倒れる） */
  nameShareFailed?: boolean
  /** 振り分けの下書きを作れなかった・付けられなかった（通報は受け付け済み） */
  triageFailed?: boolean
}

export async function submitReport(input: {
  kind: Kind
  body: string
  reporterName: string | null
  recipients: Recipient[]
  /** 撮影情報を消した画像（lib/attachments の prepareImage） */
  images?: Cleaned[]
  /** 氏名を出すとき、誰に明かすか。既定は窓口担当者だけ */
  nameShare?: NameShare
  /** 送る直前に AI からもらった振り分けの下書き（通報者が選んだときだけ） */
  triage?: TriageDraft | null
}): Promise<Submitted> {
  if (input.recipients.length < 1) throw new UserError('err.noRecipients')
  if (input.recipients.length > 10) throw new UserError('err.tooManyRecipients')
  const { data: rec, error: recErr } = await backend.from('recovery_key').select('public_key')
  if (recErr) throw backendError(recErr)
  const recovery = (rec ?? [])[0] as { public_key: string } | undefined

  const caseId = crypto.randomUUID()
  const receiptNo = cc.newReceiptNo()
  const passphrase = cc.newPassphrase()
  const ks = await cc.createKeyset(caseId)
  const members = await Promise.all(
    input.recipients.map(async (r) => ({
      user_id: r.user_id,
      scope: 'full',
      grant: await cc.grantToPublicKey(ks, r.public_key, 'full'),
    })),
  )
  const name = input.reporterName?.trim()
  const { error } = await backend.rpc('submit_case', {
    p_id: caseId,
    p_kind: input.kind,
    p_receipt_hash: await cc.receiptHash(receiptNo),
    p_reporter_proof: await cc.reporterProof(receiptNo, passphrase),
    p_report_body_ct: await cc.encryptField(ks, 'report_body', caseId, input.body),
    p_summary_ct: null,
    p_reporter_name_ct: name ? await cc.encryptField(ks, 'reporter_name', caseId, name) : null,
    p_members: members,
    p_secret_grant: await cc.grantToSecret(ks, receiptNo, passphrase),
    p_recovery_grant: recovery ? await cc.grantToPublicKey(ks, recovery.public_key, 'full', 'recovery') : null,
  })
  if (error) throw backendError(error)
  const hash = await cc.receiptHash(receiptNo)
  const proof = await cc.reporterProof(receiptNo, passphrase)
  // 報告者の鍵の組（鍵を作り直した後の世代を受け取るため）。失敗しても、次に開いたときに登録し直す
  await registerReporterKey(hash, proof, receiptNo, passphrase).catch(() => undefined)
  // 添付は通報を受け付けた後に送る。失敗しても通報は受け付け済みなので、受付番号は必ず見せる
  let attachFailed = false
  if (input.images?.length) {
    attachFailed = await uploadAttachments(ks, hash, proof, input.images).then(() => false, () => true)
  }
  // 氏名を「関係者にも」と選んだときだけ広げる。失敗すれば既定（窓口担当者だけ）のまま
  let nameShareFailed = false
  if (name && input.nameShare === 'members') {
    nameShareFailed = await setNameShare(hash, proof, 'members').then((v) => v !== 'members', () => true)
  }
  let triageFailed = false
  if (input.triage) {
    triageFailed = await uploadTriage(ks, caseId, hash, proof, input.triage).then(() => false, () => true)
  }
  return { caseId, receiptNo, passphrase, attachFailed, nameShareFailed, triageFailed }
}

async function registerReporterKey(receiptHash: string, proof: string, receiptNo: string, passphrase: string): Promise<void> {
  const k = await cc.createReporterKey(receiptNo, passphrase.trim())
  const { error } = await backend.rpc('reporter_register_key', { p_receipt_hash: receiptHash, p_proof: proof, p_public_key: k.publicKey, p_key_record: k.record })
  if (error) throw backendError(error)
}

export interface OpenedCase {
  id: string
  kind: string
  status: string
  createdAt: string
  body: string | null
  summary: string | null
  reporterName: string | null
  scope: cc.Scope | null
  /** 通報者が氏名を誰に明かすと選んだか（intake：窓口担当者だけ／members：後から足す人にも） */
  nameShare?: NameShare
  failed?: 'err.noGrant' | 'err.decrypt'
  /** 担当者の一覧では、中身はまだ取り出していない（開いたときに open_case で取り出し、閲覧の記録が残る） */
  sealed?: boolean
  /** 復号に使える鍵（世代ごと）と、書くときに使う今の世代の鍵。開けなかったときは無い */
  keys?: Map<number, cc.Keyset>
  current?: cc.Keyset
}

interface CaseRow {
  id: string
  key_gen?: number
  kind: string
  status: string
  created_at: string
  report_body_ct: string
  summary_ct: string | null
  reporter_name_ct: string | null
}

async function decryptCase(row: CaseRow, keys: Map<number, cc.Keyset>, scope: cc.Scope): Promise<OpenedCase> {
  const has = (k: cc.KeyName) => cc.SCOPES[scope].includes(k)
  const dec = (field: cc.Field, ct: string | null) => (ct ? cc.decryptField(keys, field, row.id, ct) : Promise.resolve(null))
  return {
    id: row.id,
    kind: row.kind,
    status: row.status,
    createdAt: row.created_at,
    scope,
    body: has('body') ? await dec('report_body', row.report_body_ct) : null,
    summary: has('summary') ? await dec('summary', row.summary_ct) : null,
    reporterName: has('reporter') ? await dec('reporter_name', row.reporter_name_ct) : null,
    keys,
    current: keys.get(row.key_gen ?? Math.max(...keys.keys())),
  }
}

/** 報告者として開いた案件。以後の呼び出しには、受付番号のハッシュと証明を付ける（合言葉そのものは送らない） */
export type ReporterCase = OpenedCase & { receiptHash: string; proof: string }

/** 報告者が受付番号と合言葉で自分の案件を読む。受付番号そのものは送らない。 */
export async function openMyReport(receiptInput: string, passphrase: string): Promise<ReporterCase | null> {
  let receiptNo: string
  try {
    receiptNo = cc.normalizeReceiptNo(receiptInput)
  } catch {
    throw new UserError('err.receiptFormat')
  }
  if (passphrase.trim().length < 8) throw new UserError('err.wrongSecret')
  const receiptHash = await cc.receiptHash(receiptNo)
  const proof = await cc.reporterProof(receiptNo, passphrase)
  const { data, error } = await backend.rpc('reporter_case', { p_receipt_hash: receiptHash, p_proof: proof })
  if (error) throw backendError(error)
  type ReporterRow = CaseRow & {
    grants: { gen: number; grant: cc.SecretGrant | cc.PublicKeyGrant }[]
    reporter_key_record: cc.PrivateKeyRecord | null
  }
  const row = ((data ?? []) as ReporterRow[])[0]
  // 受付番号が無いのか合言葉が違うのかは、サーバーも画面も区別して見せない
  if (!row) throw new UserError('err.wrongSecret')
  const pass = passphrase.trim()
  const sets: cc.Keyset[] = []
  try {
    // 世代1は受付番号＋合言葉で包んだ配布。世代2以降は報告者の鍵の組あての配布
    const priv = row.reporter_key_record ? await cc.unlockReporterKey(row.reporter_key_record, receiptNo, pass) : null
    for (const g of row.grants) {
      if (g.grant.kind === 'secret') sets.push(await cc.openGrant(g.grant, { receiptNo, passphrase: pass }, { caseId: row.id, gen: g.gen }))
      else if (priv) sets.push(await cc.openGrant(g.grant, { privateKey: priv }, { caseId: row.id, gen: g.gen }))
    }
  } catch {
    throw new UserError('err.wrongSecret')
  }
  if (sets.length === 0) throw new UserError('err.wrongSecret')
  // この変更より前に出した案件など、報告者の鍵の組がまだ無ければ登録する
  if (!row.reporter_key_record) await registerReporterKey(receiptHash, proof, receiptNo, pass).catch(() => undefined)
  return { ...(await decryptCase(row, cc.keyring(...sets), 'full')), receiptHash, proof }
}

/** 報告者：氏名を誰に明かすかを読む（share なし）・変える。証明が違えば null */
export async function setNameShare(receiptHash: string, proof: string, share: NameShare | null): Promise<NameShare | null> {
  const { data, error } = await backend.rpc('reporter_name_share', { p_receipt_hash: receiptHash, p_proof: proof, p_share: share })
  if (error) throw backendError(error)
  return (data as NameShare | null) ?? null
}

// ---------- 担当者 ----------

export interface MemberKeyRow {
  public_key: string
  private_key_record: cc.PrivateKeyRecord
}

export async function loadMyKey(): Promise<MemberKeyRow | null> {
  const { data, error } = await backend.from('member_keys').select('public_key, private_key_record').maybeSingle()
  if (error) throw backendError(error)
  return (data as MemberKeyRow | null) ?? null
}

/** 鍵の組を作り、秘密鍵は合言葉で包んでから登録する。合言葉と包む前の秘密鍵は送らない。 */
export async function registerMyKey(passphrase: string): Promise<CryptoKey> {
  const kp = await cc.createMemberKeypair()
  const { error } = await backend.from('member_keys').insert({
    public_key: await cc.exportPublicKey(kp.publicKey),
    private_key_record: await cc.protectPrivateKey(kp.privateKey, { passphrase }),
  })
  if (error) {
    if (error.code === 'WRITE_CONFLICT') throw new UserError('err.keyRegister')
    throw backendError(error)
  }
  return kp.privateKey
}

export async function unlockMyKey(row: MemberKeyRow, passphrase: string): Promise<CryptoKey> {
  try {
    return await cc.unlockPrivateKey(row.private_key_record, { passphrase })
  } catch {
    throw new UserError('err.wrongKeyPassphrase')
  }
}

export const fingerprint = cc.fingerprint

/**
 * 自分がメンバーの案件の一覧。読むのは種類・状態・日時と、自分あての配布だけ。
 * 中身（暗号文）は、担当者が案件を開いたときに openStaffCase で取り出す（そのとき閲覧の記録が残る）。
 */
export async function loadMyCases(privateKey: CryptoKey): Promise<OpenedCase[]> {
  const [cases, grants] = await Promise.all([
    backend
      .from('cases')
      .select('id, kind, status, key_gen, created_at, name_share')
      .order('created_at', { ascending: false }),
    backend.from('case_grants').select('case_id, gen, scope, grant_data'),
  ])
  if (cases.error) throw backendError(cases.error)
  if (grants.error) throw backendError(grants.error)
  const byCase = new Map<string, { gen: number; scope: cc.Scope; grant_data: cc.PublicKeyGrant }[]>()
  for (const g of (grants.data ?? []) as { case_id: string; gen: number; scope: cc.Scope; grant_data: cc.PublicKeyGrant }[]) {
    byCase.set(g.case_id, [...(byCase.get(g.case_id) ?? []), g])
  }
  return Promise.all(
    ((cases.data ?? []) as (Pick<CaseRow, 'id' | 'kind' | 'status' | 'key_gen' | 'created_at'> & { name_share: NameShare })[]).map(async (row): Promise<OpenedCase> => {
      const mine = byCase.get(row.id) ?? []
      const base: OpenedCase = { id: row.id, kind: row.kind, status: row.status, createdAt: row.created_at, body: null, summary: null, reporterName: null, scope: null, nameShare: row.name_share }
      if (mine.length === 0) return { ...base, failed: 'err.noGrant' }
      try {
        const sets = await Promise.all(mine.map((g) => cc.openGrant(g.grant_data, { privateKey }, { caseId: row.id, gen: g.gen })))
        const latest = mine.reduce((a, b) => (b.gen > a.gen ? b : a))
        const keys = cc.keyring(...sets)
        return { ...base, scope: latest.scope, keys, current: keys.get(row.key_gen ?? latest.gen), sealed: true }
      } catch {
        return { ...base, failed: 'err.decrypt' }
      }
    }),
  )
}

/** 担当者が案件を開く：サーバーが閲覧の記録を書いてから暗号文を返し、ここで復号する。 */
export async function openStaffCase(c: OpenedCase): Promise<OpenedCase> {
  if (c.failed || !c.keys || !c.scope) return c
  const { data, error } = await backend.rpc('open_case', { p_case_id: c.id })
  if (error) throw backendError(error)
  const row = ((data ?? []) as CaseRow[])[0]
  if (!row) return { ...c, failed: 'err.noGrant' }
  try {
    return await decryptCase(row, c.keys, c.scope)
  } catch {
    return { ...c, failed: 'err.decrypt' }
  }
}

export interface AccessEntry {
  displayName: string
  isMe: boolean
  action: 'open' | 'messages' | 'member_add' | 'member_remove' | 'deadline' | 'attachment' | 'name_share' | 'summary'
  detail: string | null
  at: string
}

/** 同じ案件のメンバーが見られる、閲覧の記録（新しい順に100件まで）。 */
export async function loadAccessLog(c: OpenedCase): Promise<AccessEntry[]> {
  const { data, error } = await backend.rpc('case_access_log', { p_case_id: c.id })
  if (error) throw backendError(error)
  return ((data ?? []) as { display_name: string; is_me: boolean; action: AccessEntry['action']; detail: string | null; at: string }[]).map((r) => ({
    displayName: r.display_name,
    isMe: r.is_me,
    action: r.action,
    detail: r.detail,
    at: r.at,
  }))
}

// ---------- やり取り ----------
// 本文は案件の body の鍵で暗号化し、AAD の行ID はメッセージの id（ブラウザで作る）。

export interface Message {
  id: string
  sender: 'reporter' | 'staff'
  authorId: string | null
  createdAt: string
  text: string | null
}

interface MessageRow {
  id: string
  sender: 'reporter' | 'staff'
  author_id?: string | null
  created_at: string
  body_ct: string
}

async function decryptMessages(rows: MessageRow[], keys: Map<number, cc.Keyset>): Promise<Message[]> {
  return Promise.all(
    rows.map(async (m) => {
      let text: string | null = null
      try {
        text = await cc.decryptField(keys, 'message', m.id, m.body_ct)
      } catch {
        text = null
      }
      return { id: m.id, sender: m.sender, authorId: m.author_id ?? null, createdAt: m.created_at, text }
    }),
  )
}

export async function loadStaffThread(c: OpenedCase): Promise<Message[]> {
  // 直接の SELECT はできない。記録つきの関数から読む（migrations/20261214160000）
  const { data, error } = await backend.rpc('staff_messages', { p_case_id: c.id })
  if (error) throw backendError(error)
  return decryptMessages((data ?? []) as MessageRow[], c.keys!)
}

export async function postStaffMessage(c: OpenedCase, text: string): Promise<void> {
  const id = crypto.randomUUID()
  const ks = c.current!
  const { error } = await backend.from('messages').insert({ id, case_id: c.id, gen: ks.gen, body_ct: await cc.encryptField(ks, 'message', id, text) })
  if (error) throw backendError(error)
}

// ---------- 案件のメンバー ----------

export interface CasePerson {
  userId: string
  displayName: string
  role: string
  publicKey: string
  inCase: boolean
  scope: cc.Scope | null
  isMe: boolean
}

/** 案件のメンバーと、足せる人（鍵を登録した担当者）。 */
export async function loadCasePeople(c: OpenedCase): Promise<CasePerson[]> {
  const { data, error } = await backend.rpc('case_people', { p_case_id: c.id })
  if (error) throw backendError(error)
  return ((data ?? []) as { user_id: string; display_name: string; role: string; public_key: string; in_case: boolean; scope: cc.Scope | null; is_me: boolean }[]).map((r) => ({
    userId: r.user_id,
    displayName: r.display_name,
    role: r.role,
    publicKey: r.public_key,
    inCase: r.in_case,
    scope: r.scope,
    isMe: r.is_me,
  }))
}

/** 人を足す：自分の持つ全世代の鍵の組を、その人の公開鍵で（見せる範囲のぶんだけ）包んで渡す。 */
/**
 * 全文のメンバーが要約を書く。今の世代の要約の鍵で暗号化して送る（空なら消す）。
 * 「要約だけ」のメンバーが見られるのはこれだけ。
 */
export async function setCaseSummary(c: OpenedCase, text: string): Promise<string | null> {
  if (!c.current) throw new UserError('err.noGrant')
  const t = text.trim()
  const ct = t ? await cc.encryptField(c.current, 'summary', c.id, t) : null
  const { error } = await backend.rpc('set_case_summary', { p_case_id: c.id, p_summary_ct: ct })
  if (error) throw backendError(error)
  return t || null
}

export async function addCaseMember(c: OpenedCase, person: CasePerson, scope: cc.Scope): Promise<void> {
  const gens = [...c.keys!.keys()].sort((a, b) => a - b)
  const grants = await Promise.all(gens.map((g) => cc.grantToPublicKey(c.keys!.get(g)!, person.publicKey, scope)))
  const { error } = await backend.rpc('add_case_member', { p_case_id: c.id, p_user_id: person.userId, p_scope: scope, p_grants: grants })
  if (error) throw backendError(error)
}

/**
 * 人を外す：新しい世代の鍵の組を作り、残るメンバー・復旧用・報告者にだけ配る。
 * 外れた人は、外れる前の内容を読めるまま（docs/crypto.md の限界）。
 */
export async function removeCaseMember(c: OpenedCase, person: CasePerson, people: CasePerson[]): Promise<void> {
  const [rec, rep] = await Promise.all([
    backend.from('recovery_key').select('public_key'),
    backend.from('cases').select('reporter_public_key').eq('id', c.id),
  ])
  if (rec.error) throw backendError(rec.error)
  if (rep.error) throw backendError(rep.error)
  const ks = await cc.rotateKeyset(c.current!)
  const grants: { kind: string; user_id?: string; grant: cc.PublicKeyGrant }[] = []
  for (const p of people.filter((p) => p.inCase && p.userId !== person.userId)) {
    grants.push({ kind: 'member', user_id: p.userId, grant: await cc.grantToPublicKey(ks, p.publicKey, p.scope!) })
  }
  const recovery = ((rec.data ?? []) as { public_key: string }[])[0]
  if (recovery) grants.push({ kind: 'recovery', grant: await cc.grantToPublicKey(ks, recovery.public_key, 'full', 'recovery') })
  const reporterKey = ((rep.data ?? []) as { reporter_public_key: string | null }[])[0]?.reporter_public_key
  if (reporterKey) grants.push({ kind: 'reporter', grant: await cc.grantToPublicKey(ks, reporterKey, 'full', 'reporter') })
  const { error } = await backend.rpc('remove_case_member', { p_case_id: c.id, p_user_id: person.userId, p_new_gen: ks.gen, p_grants: grants })
  if (error) throw backendError(error)
}

/** 報告者が見られるのは、窓口の担当者が最初に開いた日時だけ（誰が開いたかは出さない）。 */
export async function loadReporterSeen(c: ReporterCase): Promise<string | null> {
  const { data, error } = await backend.rpc('reporter_seen', { p_receipt_hash: c.receiptHash, p_proof: c.proof })
  if (error) throw backendError(error)
  return (data as string | null) ?? null
}

export async function loadReporterThread(c: ReporterCase): Promise<Message[]> {
  const { data, error } = await backend.rpc('reporter_messages', { p_receipt_hash: c.receiptHash, p_proof: c.proof })
  if (error) throw backendError(error)
  return decryptMessages((data ?? []) as MessageRow[], c.keys!)
}

export async function postReporterMessage(c: ReporterCase, text: string): Promise<void> {
  const id = crypto.randomUUID()
  const ks = c.current!
  const { data, error } = await backend.rpc('reporter_post_message', {
    p_receipt_hash: c.receiptHash,
    p_proof: c.proof,
    p_id: id,
    p_gen: ks.gen,
    p_body_ct: await cc.encryptField(ks, 'message', id, text),
  })
  if (error) throw backendError(error)
  if (data !== id) throw new UserError('err.wrongSecret')
}

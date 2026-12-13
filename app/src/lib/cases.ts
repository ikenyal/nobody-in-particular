// 案件を出す・読むための処理。暗号化と復号はすべてこのブラウザの中で行い、
// サーバーには暗号文・包んだ鍵・公開鍵・受付番号のハッシュだけを送る。
import * as cc from '@nip/case-crypto'
import { backend, errorText } from './backend'

export const KINDS = [
  { value: 'safety', label: 'セキュリティ・安全の事故' },
  { value: 'harassment', label: 'ハラスメント' },
  { value: 'fraud', label: '不正・法令違反' },
  { value: 'other', label: 'その他' },
] as const
export type Kind = (typeof KINDS)[number]['value']
export const kindLabel = (k: string) => KINDS.find((x) => x.value === k)?.label ?? k

const STATUS: Record<string, string> = { new: '受付済み', triage: '振り分け中', investigating: '調査中', closed: '終了' }
export const statusLabel = (s: string) => STATUS[s] ?? s

export interface Recipient {
  user_id: string
  display_name: string
  public_key: string
  fingerprint: string
}

/** 届く先（窓口の担当者の公開鍵）。指紋はサーバーの言い分ではなく、ここで公開鍵から計算する。 */
export async function loadRecipients(): Promise<Recipient[]> {
  const { data, error } = await backend.rpc('intake_keys')
  if (error) throw new Error(errorText(error))
  const rows = (data ?? []) as Omit<Recipient, 'fingerprint'>[]
  return Promise.all(rows.map(async (r) => ({ ...r, fingerprint: await cc.fingerprint(r.public_key) })))
}

export interface Submitted {
  caseId: string
  receiptNo: string
  passphrase: string
}

export async function submitReport(input: {
  kind: Kind
  body: string
  reporterName: string | null
  recipients: Recipient[]
}): Promise<Submitted> {
  if (input.recipients.length < 1) throw new Error('届く先の担当者がいません')
  if (input.recipients.length > 10) throw new Error('届く先が多すぎます（10人まで）')
  const { data: rec, error: recErr } = await backend.from('recovery_key').select('public_key')
  if (recErr) throw new Error(errorText(recErr))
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
    p_report_body_ct: await cc.encryptField(ks, 'report_body', caseId, input.body),
    p_summary_ct: null,
    p_reporter_name_ct: name ? await cc.encryptField(ks, 'reporter_name', caseId, name) : null,
    p_members: members,
    p_secret_grant: await cc.grantToSecret(ks, receiptNo, passphrase),
    p_recovery_grant: recovery ? await cc.grantToPublicKey(ks, recovery.public_key, 'full', 'recovery') : null,
  })
  if (error) throw new Error(errorText(error))
  return { caseId, receiptNo, passphrase }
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
  failed?: string
}

interface CaseRow {
  id: string
  kind: string
  status: string
  created_at: string
  report_body_ct: string
  summary_ct: string | null
  reporter_name_ct: string | null
}

async function decryptCase(row: CaseRow, keys: cc.Keyset | Map<number, cc.Keyset>, scope: cc.Scope): Promise<OpenedCase> {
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
  }
}

/** 報告者が受付番号と合言葉で自分の案件を読む。受付番号そのものは送らない。 */
export async function openMyReport(receiptInput: string, passphrase: string): Promise<OpenedCase | null> {
  const receiptNo = cc.normalizeReceiptNo(receiptInput)
  const { data, error } = await backend.rpc('reporter_case', { p_receipt_hash: await cc.receiptHash(receiptNo) })
  if (error) throw new Error(errorText(error))
  const row = ((data ?? []) as (CaseRow & { secret_grant: cc.SecretGrant })[])[0]
  if (!row) return null
  let ks: cc.Keyset
  try {
    ks = await cc.openGrant(row.secret_grant, { receiptNo, passphrase: passphrase.trim() }, { caseId: row.id, gen: 1 })
  } catch {
    throw new Error('受付番号か合言葉が違います')
  }
  return decryptCase(row, ks, 'full')
}

// ---------- 担当者 ----------

export interface MemberKeyRow {
  public_key: string
  private_key_record: cc.PrivateKeyRecord
}

export async function loadMyKey(): Promise<MemberKeyRow | null> {
  const { data, error } = await backend.from('member_keys').select('public_key, private_key_record').maybeSingle()
  if (error) throw new Error(errorText(error))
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
    if (error.code === 'WRITE_CONFLICT') throw new Error('鍵を登録できません（窓口の担当者として登録されていないか、すでに鍵があります）')
    throw new Error(errorText(error))
  }
  return kp.privateKey
}

export async function unlockMyKey(row: MemberKeyRow, passphrase: string): Promise<CryptoKey> {
  try {
    return await cc.unlockPrivateKey(row.private_key_record, { passphrase })
  } catch {
    throw new Error('合言葉が違います')
  }
}

export const fingerprint = cc.fingerprint

/** 自分がメンバーの案件を読み、自分あての配布で開ける欄だけを復号する。 */
export async function loadMyCases(privateKey: CryptoKey): Promise<OpenedCase[]> {
  const [cases, grants] = await Promise.all([
    backend
      .from('cases')
      .select('id, kind, status, created_at, report_body_ct, summary_ct, reporter_name_ct')
      .order('created_at', { ascending: false }),
    backend.from('case_grants').select('case_id, gen, scope, grant_data'),
  ])
  if (cases.error) throw new Error(errorText(cases.error))
  if (grants.error) throw new Error(errorText(grants.error))
  const byCase = new Map<string, { gen: number; scope: cc.Scope; grant_data: cc.PublicKeyGrant }[]>()
  for (const g of (grants.data ?? []) as { case_id: string; gen: number; scope: cc.Scope; grant_data: cc.PublicKeyGrant }[]) {
    byCase.set(g.case_id, [...(byCase.get(g.case_id) ?? []), g])
  }
  return Promise.all(
    ((cases.data ?? []) as CaseRow[]).map(async (row) => {
      const mine = byCase.get(row.id) ?? []
      const base: OpenedCase = { id: row.id, kind: row.kind, status: row.status, createdAt: row.created_at, body: null, summary: null, reporterName: null, scope: null }
      if (mine.length === 0) return { ...base, failed: '自分あての鍵がありません' }
      try {
        const sets = await Promise.all(mine.map((g) => cc.openGrant(g.grant_data, { privateKey }, { caseId: row.id, gen: g.gen })))
        const latest = mine.reduce((a, b) => (b.gen > a.gen ? b : a))
        return await decryptCase(row, cc.keyring(...sets), latest.scope)
      } catch {
        return { ...base, failed: '復号できません（鍵が合いません）' }
      }
    }),
  )
}

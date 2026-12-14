// 振り分けの下書き（AI）。通報者が選んだときだけ、送る直前に /api/triage に本文を1回渡す。
// もらった下書きは本文の鍵で暗号化して案件に付ける（migrations/20261215050000_triage.sql）。決めるのは担当者。
import * as cc from '@nip/case-crypto'
import { UserError } from '../i18n/errors'
import { backend, backendError } from './backend'
import type { Kind, OpenedCase } from './cases'

export const ROLES = ['hr', 'legal', 'compliance', 'info_security', 'workplace_safety', 'finance'] as const
export const FLAGS = ['personal_data_leak', 'imminent_danger', 'retaliation_risk', 'ongoing'] as const
export interface TriageDraft {
  kind: Kind
  kind_reason: string
  involve: { role: (typeof ROLES)[number]; reason: string }[]
  flags: (typeof FLAGS)[number][]
  model?: string
}

/** 送る直前に1回。失敗したら null（通報は止めない） */
export async function askTriage(text: string): Promise<TriageDraft | null> {
  try {
    const r = await fetch('/api/triage', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) })
    if (!r.ok) return null
    const j = (await r.json()) as TriageDraft
    return { kind: j.kind, kind_reason: j.kind_reason, involve: j.involve ?? [], flags: j.flags ?? [], model: j.model }
  } catch {
    return null
  }
}

/** 通報を受け付けた後、下書きを本文の鍵で暗号化して付ける */
export async function uploadTriage(keyset: cc.Keyset, caseId: string, receiptHash: string, proof: string, draft: TriageDraft): Promise<void> {
  const ct = await cc.encryptField(keyset, 'triage', caseId, JSON.stringify(draft))
  const { data, error } = await backend.rpc('reporter_set_triage', { p_receipt_hash: receiptHash, p_proof: proof, p_triage_ct: ct })
  if (error) throw backendError(error)
  if (data !== true) throw new UserError('triage.err.upload')
}

/** 担当者：下書きを読む（無ければ null） */
export async function loadTriage(c: OpenedCase): Promise<(TriageDraft & { createdAt: string }) | null> {
  if (!c.keys) return null
  const { data, error } = await backend.rpc('staff_triage', { p_case_id: c.id })
  if (error) throw backendError(error)
  const row = ((data ?? []) as { triage_ct: string; created_at: string }[])[0]
  if (!row) return null
  const draft = JSON.parse(await cc.decryptField(c.keys, 'triage', c.id, row.triage_ct)) as TriageDraft
  return { ...draft, createdAt: row.created_at }
}

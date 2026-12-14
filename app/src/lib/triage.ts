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

const KIND_SET: readonly string[] = ['safety', 'harassment', 'fraud', 'other']
const str = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '')

/**
 * 下書きを決めた値だけに絞る（server/triage.mjs の cleanTriage と同じ規則）。
 * 下書きは通報者のブラウザから届くので、担当者の側でも中身を信じずに絞ってから出す。
 */
export function cleanDraft(x: unknown): TriageDraft {
  const d = (x ?? {}) as Record<string, unknown>
  const seen = new Set<string>()
  const involve = (Array.isArray(d.involve) ? d.involve : [])
    .filter((i): i is { role: (typeof ROLES)[number]; reason: unknown } => (ROLES as readonly string[]).includes((i as { role?: string })?.role ?? '') && !seen.has(i.role) && !!seen.add(i.role))
    .slice(0, 3)
    .map((i) => ({ role: i.role, reason: str(i.reason, 200) }))
  const flags = [...new Set((Array.isArray(d.flags) ? d.flags : []).filter((f): f is (typeof FLAGS)[number] => (FLAGS as readonly string[]).includes(f as string)))]
  return { kind: (KIND_SET.includes(d.kind as string) ? d.kind : 'other') as Kind, kind_reason: str(d.kind_reason, 200), involve, flags }
}

/** 送る直前に1回。失敗したら null（通報は止めない） */
export async function askTriage(text: string): Promise<TriageDraft | null> {
  try {
    const r = await fetch('/api/triage', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) })
    if (!r.ok) return null
    const j = (await r.json()) as TriageDraft
    return { ...cleanDraft(j), model: str(j.model, 80) }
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
  let parsed: unknown
  try {
    parsed = JSON.parse(await cc.decryptField(c.keys, 'triage', c.id, row.triage_ct))
  } catch {
    return null
  }
  return { ...cleanDraft(parsed), createdAt: row.created_at }
}

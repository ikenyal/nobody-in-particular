// 添付の画像。ブラウザで撮影情報を消した JPEG を、案件の body の鍵で暗号化して送る。サーバーには暗号文だけ。
// 行ID（AAD）は添付の id（ブラウザで作る）。migrations/20261215020000_attachments.sql
import * as cc from '@nip/case-crypto'
import { cleanImage, type Cleaned } from '@nip/image-clean'
import { UserError } from '../i18n/errors'
import { backend, backendError } from './backend'
import type { OpenedCase, ReporterCase } from './cases'

export const MAX_ATTACHMENTS = 3
export type { Cleaned }

/** 選んだファイルを、撮影情報の無い JPEG にする（このブラウザの中だけ） */
export async function prepareImage(file: File): Promise<Cleaned> {
  try {
    return await cleanImage(file)
  } catch (e) {
    const code = (e as { code?: string }).code
    if (code === 'not-image') throw new UserError('attach.err.notImage')
    if (code === 'unreadable') throw new UserError('attach.err.unreadable')
    if (code === 'too-large') throw new UserError('attach.err.tooLarge')
    if (code === 'metadata-left') throw new UserError('attach.err.metadataLeft')
    throw e
  }
}

/** 出した直後の案件に添付を足す（受付番号のハッシュと証明で。世代は1） */
export async function uploadAttachments(keyset: cc.Keyset, receiptHash: string, proof: string, images: Cleaned[]): Promise<void> {
  for (const img of images.slice(0, MAX_ATTACHMENTS)) {
    const id = crypto.randomUUID()
    const { data, error } = await backend.rpc('reporter_add_attachment', {
      p_receipt_hash: receiptHash,
      p_proof: proof,
      p_id: id,
      p_gen: keyset.gen,
      p_size: img.bytes.length,
      p_body_ct: await cc.encryptField(keyset, 'attachment', id, img.bytes),
    })
    if (error) throw backendError(error)
    if (!data) throw new UserError('attach.err.upload')
  }
}

export interface AttachmentInfo {
  id: string
  size: number
  createdAt: string
}

const toUrl = (bytes: Uint8Array) => URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'image/jpeg' }))

/** 担当者：添付の一覧（中身なし。記録されない） */
export async function loadAttachmentList(c: OpenedCase): Promise<AttachmentInfo[]> {
  const { data, error } = await backend.rpc('staff_attachment_list', { p_case_id: c.id })
  if (error) throw backendError(error)
  return ((data ?? []) as { id: string; size: number; created_at: string }[]).map((r) => ({ id: r.id, size: r.size, createdAt: r.created_at }))
}

/** 担当者：1枚を開いて復号する（開くたびに操作履歴に残る）。表示用の blob: の URL を返す */
export async function openAttachment(c: OpenedCase, id: string): Promise<string> {
  if (!c.keys) throw new UserError('err.noGrant')
  const { data, error } = await backend.rpc('staff_attachment', { p_case_id: c.id, p_id: id })
  if (error) throw backendError(error)
  const row = ((data ?? []) as { id: string; body_ct: string }[])[0]
  if (!row) throw new UserError('err.noGrant')
  return toUrl(await cc.decryptField(c.keys, 'attachment', row.id, row.body_ct, { asBytes: true }))
}

/** 報告者：自分の案件の添付を全部読んで復号する */
export async function loadMyAttachments(c: ReporterCase): Promise<{ id: string; url: string }[]> {
  if (!c.keys) return []
  const { data, error } = await backend.rpc('reporter_attachments', { p_receipt_hash: c.receiptHash, p_proof: c.proof })
  if (error) throw backendError(error)
  const keys = c.keys
  return Promise.all(
    ((data ?? []) as { id: string; body_ct: string }[]).map(async (r) => ({
      id: r.id,
      url: toUrl(await cc.decryptField(keys, 'attachment', r.id, r.body_ct, { asBytes: true })),
    })),
  )
}

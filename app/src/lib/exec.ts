// 役員の画面。サーバーの exec_overview が数えた数字だけを受け取る（案件の行・中身・id は来ない）。
import { UserError } from '../i18n/errors'
import { backend, backendError } from './backend'

type Kind = 'harassment' | 'safety' | 'fraud' | 'other'

export interface ExecOverview {
  today: string
  /** 種類別・月ごと・通知の割合は、この日（前月末）までに受け付けた分 */
  counted_until: string
  /** 受付件数だけ（完了を種類別に出すと、閉じた日の差で種類が分かるため） */
  by_kind: Record<Kind, number>
  by_month: { month: string; received: number }[]
  now: { open: number; closed: number }
  /** すべての期限を合わせた合計（期限ごとに分けると、漏えいの案件があることが分かるため） */
  deadlines: { overdue: number; warn: number; ok: number }
  notice: { due: number; on_time: number; late: number }
}

export async function loadExecOverview(): Promise<ExecOverview> {
  const { data, error } = await backend.rpc('exec_overview')
  // 役員でない人（担当者を含む）は 42501。担当者は自分が入っていない案件の件数も見えない決まり
  if ((error as { code?: string } | null)?.code === '42501') throw new UserError('exec.notExec')
  if (error) throw backendError(error)
  return data as ExecOverview
}

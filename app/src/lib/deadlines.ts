// 期限の時計。期限の計算はサーバー（migrations/20261214210000_deadlines.sql）で、画面は出すだけ。
// 「今日」もサーバーの日本時間の日付を使う（ブラウザの時計がずれていても期限の表示は変わらない）。
import { backend, backendError } from './backend'

export type Milestone = 'notice' | 'pi_prelim' | 'pi_final'

export interface Deadline {
  milestone: Milestone
  /** 期限の日（日本時間）。この日の終わりまで */
  dueOn: string
  /** この日から注意（黄） */
  warnOn: string
  doneAt: string | null
  /** 残りの日数（期限の日なら0、過ぎたら負） */
  daysLeft: number
  state: 'done' | 'overdue' | 'warn' | 'ok'
}

export interface CaseDeadlines {
  items: Deadline[]
  /** 個人情報の漏えいのおそれの印（無ければ null） */
  piLeak: { malicious: boolean; awareOn: string } | null
}

const day = (s: string) => Date.parse(`${s}T00:00:00Z`) / 86_400_000

/** 自分が入っている案件すべての期限（案件の id ごと） */
export async function loadMyDeadlines(): Promise<Map<string, CaseDeadlines>> {
  const { data, error } = await backend.rpc('my_case_deadlines')
  if (error) throw backendError(error)
  const out = new Map<string, CaseDeadlines>()
  for (const r of (data ?? []) as {
    case_id: string; milestone: Milestone; due_on: string; warn_on: string; done_at: string | null
    today: string; pi_malicious: boolean | null; pi_aware_on: string | null
  }[]) {
    const left = day(r.due_on) - day(r.today)
    const state = r.done_at ? 'done' : left < 0 ? 'overdue' : day(r.today) >= day(r.warn_on) ? 'warn' : 'ok'
    const cd = out.get(r.case_id) ?? { items: [], piLeak: r.pi_aware_on ? { malicious: !!r.pi_malicious, awareOn: r.pi_aware_on } : null }
    cd.items.push({ milestone: r.milestone, dueOn: r.due_on, warnOn: r.warn_on, doneAt: r.done_at, daysLeft: left, state })
    out.set(r.case_id, cd)
  }
  return out
}

/** まだ済んでいない期限のうち、いちばん近いもの（一覧の印に使う） */
export function nextDeadline(cd: CaseDeadlines | undefined): Deadline | null {
  return cd?.items.filter((d) => d.state !== 'done').sort((a, b) => a.daysLeft - b.daysLeft)[0] ?? null
}

/** 期限を済ませた印を付ける（足すだけ。全文を見るメンバーだけ） */
export async function markMilestone(caseId: string, m: Milestone): Promise<void> {
  const { error } = await backend.rpc('mark_case_milestone', { p_case_id: caseId, p_milestone: m })
  if (error) throw backendError(error)
}

/** 個人情報の漏えいのおそれの印と、会社が知った日（受け付けた日より後にはできない） */
export async function setPiLeak(caseId: string, malicious: boolean, awareOn: string | null): Promise<void> {
  const { error } = await backend.rpc('set_case_pi_leak', { p_case_id: caseId, p_malicious: malicious, p_aware_on: awareOn })
  if (error) throw backendError(error)
}

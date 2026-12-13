import { createClient } from '@aws-amplifygen3/backend-client-js'

const url = import.meta.env.AMPLIFY_BACKEND_URL
const key = import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY

export const backendConfigured = Boolean(url && key)

// 担当者のログインは、タブを閉じると消える sessionStorage に置く（共有の端末に残さない）。
// 未ログインの報告者は anon のまま使う。
export const backend = createClient(url || 'https://backend.invalid', key || 'unset', {
  auth: { sessionStore: 'sessionStorage' },
})

/** SDK の { error } や例外を、画面に出す1行にする。 */
export function errorText(e: unknown): string {
  if (!e) return '不明なエラーです'
  if (typeof e === 'string') return e
  if (e instanceof Error) return e.message
  const o = e as { message?: string; code?: string; status?: number }
  if (o.status === 0) return 'サーバーに届きません。通信を確かめてください'
  return [o.message, o.code && `（${o.code}）`].filter(Boolean).join('') || '不明なエラーです'
}

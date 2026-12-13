import { createClient } from '@aws-amplifygen3/backend-client-js'
import { UserError } from '../i18n/errors'

const url = import.meta.env.AMPLIFY_BACKEND_URL
const key = import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY

export const backendConfigured = Boolean(url && key)

// 担当者のログインは、タブを閉じると消える sessionStorage に置く（共有の端末に残さない）。
// 未ログインの報告者は anon のまま使う。
export const backend = createClient(url || 'https://backend.invalid', key || 'unset', {
  auth: { sessionStore: 'sessionStorage' },
})

/** SDK の { error } を例外にする。届かないときは画面の言語で出せるよう UserError にする。 */
export function backendError(e: unknown): Error {
  const o = (e ?? {}) as { message?: string; code?: string; status?: number }
  if (o.status === 0) return new UserError('err.offline')
  // DB の関数が返す、回数の制限の印（migrations/20261214140000）
  if (o.code === 'NIP01') return new UserError('err.locked')
  if (o.code === 'NIP02' || o.status === 429) return new UserError('err.rateLimited')
  const text = [o.message, o.code && `(${o.code})`].filter(Boolean).join(' ')
  return text ? new Error(text) : new UserError('err.unknown')
}

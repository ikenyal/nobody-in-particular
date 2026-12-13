import { useEffect, useState } from 'react'
import { useI18n } from '../i18n'
import type { AccessEntry } from '../lib/cases'

/** 案件の閲覧の記録。サーバーが案件を開くたびに書くもので、画面からは足すことも消すこともできない。 */
export default function AccessLog({ load }: { load: () => Promise<AccessEntry[]> }) {
  const { t, locale, errorMessage } = useI18n()
  const [entries, setEntries] = useState<AccessEntry[] | null>(null)
  const [error, setError] = useState<unknown>(null)

  useEffect(() => {
    let alive = true
    load().then(
      (e) => alive && setEntries(e),
      (e) => alive && setError(e),
    )
    return () => {
      alive = false
    }
    // 開いたときに1回だけ読む（load は親の描き直しのたびに作り直されるため、依存に入れない）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <details className="access">
      <summary>{t('access.title', { n: entries ? String(entries.length) : '…' })}</summary>
      {error !== null && <p className="error">{errorMessage(error)}</p>}
      {entries && (
        <ul>
          {entries.map((e, i) => (
            <li key={i}>
              <time dateTime={e.at}>{new Date(e.at).toLocaleString(locale)}</time> {e.isMe ? t('access.me') : e.displayName}
              {' · '}
              {t(`access.${e.action}`, { detail: e.detail ?? '' })}
            </li>
          ))}
        </ul>
      )}
      <p className="meta">{t('access.note')}</p>
    </details>
  )
}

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

  // 期限の記録の detail：「done:notice」「pi:2026-12-10」「pi:2026-12-10:malicious」
  function deadlineText(detail: string | null): string {
    const [what, a, b] = (detail ?? '').split(':')
    if (what === 'done' && (a === 'notice' || a === 'pi_prelim' || a === 'pi_final')) return t('access.deadline.done', { what: t(`deadline.${a}`) })
    if (what === 'pi') return t('access.deadline.pi', { date: a ?? '' }) + (b === 'malicious' ? ` ${t('deadline.pi.malicious.on')}` : '')
    return detail ?? ''
  }

  return (
    <details className="access">
      <summary>{t('access.title', { n: entries ? String(entries.length) : '…' })}</summary>
      {error !== null && <p className="error">{errorMessage(error)}</p>}
      {entries && (
        <ul>
          {entries.map((e, i) => (
            <li key={i}>
              <time dateTime={e.at}>{new Date(e.at).toLocaleString(locale)}</time> {e.isMe ? t('access.me') : e.action === 'name_share' ? t('access.reporter') : e.displayName}
              {' · '}
              {e.action === 'deadline' ? deadlineText(e.detail) : t(`access.${e.action}`, { detail: e.action === 'name_share' ? t(e.detail === 'members' ? 'scopeName.members' : 'scopeName.intake') : e.action === 'summary' ? t(e.detail === 'cleared' ? 'summary.detail.cleared' : 'summary.detail.written') : (e.detail ?? '') })}
            </li>
          ))}
        </ul>
      )}
      <p className="meta">{t('access.note')}</p>
    </details>
  )
}

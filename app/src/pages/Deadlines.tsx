import { useState } from 'react'
import { useI18n } from '../i18n'
import { markMilestone, setPiLeak, type CaseDeadlines, type Deadline } from '../lib/deadlines'

/** 期限までの残りの印。一覧の行では何の期限かも出し（withName）、期限の欄の中では日数だけ出す */
export function DeadlineBadge({ d, withName = false }: { d: Deadline | null; withName?: boolean }) {
  const { t } = useI18n()
  if (!d) return null
  const when =
    d.state === 'overdue' ? t('deadline.overdue', { n: String(-d.daysLeft) })
      : d.daysLeft === 0 ? t('deadline.today')
        : t('deadline.left', { n: String(d.daysLeft) })
  const text = withName ? t('deadline.badge', { what: t(`deadline.${d.milestone}`), when }) : when
  return <span className={`deadline-badge deadline-${d.state}`}>{text}</span>
}

/**
 * 案件の期限の時計。期限はサーバーが計算し、済ませた印は足すだけ（消せない）。
 * 印を付けられるのは全文を見るメンバー（案件を任された人）だけ。付けたことは閲覧の記録に残る。
 */
export default function Deadlines({ caseId, cd, canEdit, receivedOn, onChanged }: {
  caseId: string
  cd: CaseDeadlines | undefined
  canEdit: boolean
  /** 受け付けた日（日本時間）。知った日の上限 */
  receivedOn: string
  onChanged: () => void
}) {
  const { t, locale, errorMessage } = useI18n()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [piOpen, setPiOpen] = useState(false)
  const [awareOn, setAwareOn] = useState(cd?.piLeak?.awareOn ?? receivedOn)
  const [malicious, setMalicious] = useState(cd?.piLeak?.malicious ?? false)

  async function run(f: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await f()
      onChanged()
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="deadlines">
      <h3>{t('deadline.title')}</h3>
      <ul>
        {(cd?.items ?? []).map((d) => (
          <li key={d.milestone} className={`deadline-${d.state}`}>
            <strong>{t(`deadline.${d.milestone}`)}</strong>{' '}
            {d.state === 'done' ? (
              <span>{t('deadline.done', { at: new Date(d.doneAt ?? '').toLocaleDateString(locale) })}</span>
            ) : (
              <>
                <span>{t('deadline.due', { date: d.dueOn })}</span>{' '}
                <DeadlineBadge d={d} />{' '}
                {canEdit && (
                  <button type="button" className="link" disabled={busy}
                    onClick={() => { if (window.confirm(t('deadline.confirm', { what: t(`deadline.${d.milestone}`) }))) void run(() => markMilestone(caseId, d.milestone)) }}>
                    {t('deadline.markDone')}
                  </button>
                )}
              </>
            )}
            <p className="meta">{t(`deadline.${d.milestone}.basis`)}</p>
          </li>
        ))}
      </ul>
      {cd?.piLeak && (
        <p className="meta">
          {t('deadline.pi.set', { date: cd.piLeak.awareOn })}
          {cd.piLeak.malicious && ` ${t('deadline.pi.malicious.on')}`}
        </p>
      )}
      {canEdit && (
        <details open={piOpen} onToggle={(e) => setPiOpen(e.currentTarget.open)}>
          <summary>{cd?.piLeak ? t('deadline.pi.edit') : t('deadline.pi.add')}</summary>
          <p className="meta">{t('deadline.pi.note')}</p>
          <label>
            {t('deadline.pi.awareOn')}{' '}
            <input type="date" value={awareOn} max={cd?.piLeak?.awareOn ?? receivedOn} onChange={(e) => setAwareOn(e.target.value)} />
          </label>
          <label className="check">
            <input type="checkbox" checked={malicious} onChange={(e) => setMalicious(e.target.checked)} /> {t('deadline.pi.malicious')}
          </label>
          <button type="button" disabled={busy || !awareOn} onClick={() => void run(() => setPiLeak(caseId, malicious, awareOn))}>
            {t('deadline.pi.save')}
          </button>
        </details>
      )}
      {error !== null && <p className="error" role="alert">{errorMessage(error)}</p>}
      <p className="meta">{t('deadline.note')}</p>
    </section>
  )
}

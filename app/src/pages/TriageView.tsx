import { useEffect, useState } from 'react'
import { useI18n } from '../i18n'
import type { OpenedCase } from '../lib/cases'
import { loadTriage, type TriageDraft } from '../lib/triage'

/** 担当者：AI の振り分けの下書き。決めるのは担当者（この下書きは種類も期限も変えない） */
/** preset：試す画面（/try）など、読み込まずに見せる下書き */
export default function TriageView({ c, preset }: { c: OpenedCase; preset?: TriageDraft & { createdAt: string } }) {
  const { t, locale, errorMessage } = useI18n()
  const [draft, setDraft] = useState<(TriageDraft & { createdAt: string }) | null | undefined>(preset)
  const [error, setError] = useState<unknown>(null)
  useEffect(() => {
    if (preset) return
    let alive = true
    loadTriage(c).then((d) => alive && setDraft(d), (e) => alive && setError(e))
    return () => {
      alive = false
    }
  }, [c, preset])
  if (error !== null) return <p className="error">{errorMessage(error)}</p>
  if (draft === undefined) return null
  if (draft === null) return <p className="meta">{t('triage.none')}</p>
  const differs = draft.kind !== c.kind
  return (
    <section className="triage">
      <h3>{t('triage.title')}</h3>
      <p className="meta">{t('triage.lead', { at: new Date(draft.createdAt).toLocaleString(locale) })}</p>
      <dl>
        <dt>{t('triage.kind')}</dt>
        <dd>
          {t(`kind.${draft.kind}`)}
          {differs && <span className="triage-diff"> {t('triage.kindDiffers', { chosen: t(`kind.${c.kind as TriageDraft['kind']}`) })}</span>}
          {draft.kind_reason && <div className="meta">{draft.kind_reason}</div>}
        </dd>
        <dt>{t('triage.involve')}</dt>
        <dd>
          {draft.involve.length === 0 ? (
            t('triage.involveNone')
          ) : (
            <ul>
              {draft.involve.map((x) => (
                <li key={x.role}>
                  {t(`triage.role.${x.role}`)} <span className="meta">{x.reason}</span>
                </li>
              ))}
            </ul>
          )}
        </dd>
        {draft.flags.length > 0 && (
          <>
            <dt>{t('triage.flags')}</dt>
            <dd>
              <ul>
                {draft.flags.map((f) => (
                  <li key={f} className="triage-flag">
                    {t(`triage.flag.${f}`)}
                  </li>
                ))}
              </ul>
            </dd>
          </>
        )}
      </dl>
      <p className="meta">{t('triage.decide')}</p>
    </section>
  )
}

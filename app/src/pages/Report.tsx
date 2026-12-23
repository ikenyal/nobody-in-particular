import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useI18n } from '../i18n'
import Meter from './Meter'
import { AttachPicker } from './Attachments'
import type { Cleaned } from '../lib/attachments'
import type { NameShare } from '../lib/cases'
import { askTriage } from '../lib/triage'
import { KINDS, loadRecipients, submitReport, type Kind, type Recipient, type Submitted } from '../lib/cases'

export default function Report() {
  const { t, errorMessage } = useI18n()
  const [kind, setKind] = useState<Kind>('harassment')
  const [body, setBody] = useState('')
  const [nameChoice, setNameChoice] = useState<'none' | NameShare>('none')
  const giveName = nameChoice !== 'none'
  const [name, setName] = useState('')
  const [images, setImages] = useState<Cleaned[]>([])
  const [wantTriage, setWantTriage] = useState(false)
  const [recipients, setRecipients] = useState<Recipient[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [done, setDone] = useState<Submitted | null>(null)

  useEffect(() => {
    loadRecipients().then(setRecipients, setError)
  }, [])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!recipients) return
    setBusy(true)
    setError(null)
    try {
      // 選んだときだけ、暗号化する前の本文を AI に1回渡す。失敗しても通報は出す
      const triage = wantTriage ? await askTriage(body) : null
      const sent = await submitReport({ kind, body, reporterName: giveName ? name : null, recipients, images, nameShare: giveName ? nameChoice : undefined, triage })
      setDone(wantTriage && !triage ? { ...sent, triageFailed: true } : sent)
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <>
        <h1>{t('report.done.title')}</h1>
        {done.attachFailed && <p className="error" role="alert">{t('attach.failed')}</p>}
        {done.nameShareFailed && <p className="error" role="alert">{t('nameShare.failed')}</p>}
        {done.triageFailed && <p className="meta" role="status">{t('triage.failed')}</p>}
        <p className="warn">
          <strong>{t('report.done.warnStrong')}</strong> {t('report.done.warn')}
        </p>
        <dl className="secret">
          <dt>{t('report.done.receipt')}</dt>
          <dd data-testid="receipt">{done.receiptNo}</dd>
          <dt>{t('report.done.passphrase')}</dt>
          <dd data-testid="passphrase">{done.passphrase}</dd>
        </dl>
        <p>
          <Link to="/status">{t('report.done.next')}</Link>
        </p>
        <p>
          <Link to="/report">{t('report.done.again')}</Link>
        </p>
      </>
    )
  }

  const canSubmit = !busy && recipients !== null && recipients.length > 0 && body.trim().length > 0 && (!giveName || name.trim().length > 0)
  return (
    <>
      <h1>{t('report.title')}</h1>
      <form onSubmit={onSubmit}>
        <fieldset>
          <legend>{t('report.kind')}</legend>
          {KINDS.map((k) => (
            <label key={k} className="choice">
              <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} />
              {t(`kind.${k}`)}
            </label>
          ))}
        </fieldset>
        <label>
          {t('report.body')}
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={8} maxLength={20000} required />
        </label>
        <Meter text={body} onRewrite={setBody} />
        <AttachPicker images={images} onChange={setImages} />
        <label className="check">
          <input type="checkbox" checked={wantTriage} onChange={(e) => setWantTriage(e.target.checked)} />
          <span>
            {t('triage.opt')}
            <span className="meta"> {t('triage.optNote')}</span>
          </span>
        </label>
        <fieldset>
          <legend>{t('report.name')}</legend>
          <label className="choice">
            <input type="radio" name="name" checked={nameChoice === 'none'} onChange={() => setNameChoice('none')} />
            {t('report.name.none')}
          </label>
          <label className="choice">
            <input type="radio" name="name" checked={nameChoice === 'intake'} onChange={() => setNameChoice('intake')} />
            {t('report.name.intake')}
          </label>
          <label className="choice">
            <input type="radio" name="name" checked={nameChoice === 'members'} onChange={() => setNameChoice('members')} />
            {t('report.name.members')}
          </label>
          <p className="meta">{t('report.name.note')}</p>
          {giveName && (
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="off" aria-label={t('report.name.input')} />
          )}
        </fieldset>
        <section className="recipients">
          <h2>{t('report.recipients')}</h2>
          {recipients === null && !error && <p>{t('common.loading')}</p>}
          {recipients?.length === 0 && <p className="error">{t('report.recipients.none')}</p>}
          {recipients && recipients.length > 0 && (
            <ul>
              {recipients.map((r) => (
                <li key={r.user_id}>
                  {r.display_name} <code title={t('report.recipients.fpTitle')}>{r.fingerprint}</code>
                </li>
              ))}
            </ul>
          )}
          <p className="note">{t('report.recipients.note')}</p>
        </section>
        <section className="limits">
          <h2>{t('report.limits')}</h2>
          <ul>
            <li>{t('report.limits.staff')}</li>
            <li>{t('report.limits.meter')}</li>
          </ul>
        </section>
        {error !== null && <p className="error" role="alert">{errorMessage(error)}</p>}
        <button type="submit" disabled={!canSubmit}>{busy ? t('report.submitting') : t('report.submit')}</button>
      </form>
    </>
  )
}

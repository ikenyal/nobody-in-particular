import { useState, type FormEvent } from 'react'
import { useI18n } from '../i18n'
import { UserError } from '../i18n/errors'
import { loadReporterSeen, loadReporterThread, openMyReport, postReporterMessage } from '../lib/cases'
import ReporterSeen from './ReporterSeen'
import CaseView from './CaseView'
import Thread from './Thread'
import { MyAttachments } from './Attachments'
import NameShareControl from './NameShare'

export default function Status() {
  const { t, errorMessage } = useI18n()
  const [receipt, setReceipt] = useState('')
  const [passphrase, setPassphrase] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [opened, setOpened] = useState<Awaited<ReturnType<typeof openMyReport>>>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setOpened(null)
    try {
      const c = await openMyReport(receipt, passphrase)
      if (!c) setError(new UserError('err.wrongSecret'))
      else setOpened(c)
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <h1>{t('status.title')}</h1>
      <form onSubmit={onSubmit}>
        <label>
          {t('status.receipt')}
          <input type="text" value={receipt} onChange={(e) => setReceipt(e.target.value)} placeholder="R-XXXX-XXXX-XXXX-XXXX" autoComplete="off" spellCheck={false} required />
        </label>
        <label>
          {t('status.passphrase')}
          <input type="password" value={passphrase} onChange={(e) => setPassphrase(e.target.value)} autoComplete="off" required />
        </label>
        <p className="note">{t('status.note')}</p>
        {error !== null && <p className="error" role="alert">{errorMessage(error)}</p>}
        <button type="submit" disabled={busy}>{busy ? t('status.opening') : t('status.open')}</button>
      </form>
      {opened && (
        <CaseView c={opened}>
          <ReporterSeen load={() => loadReporterSeen(opened)} />
          <MyAttachments c={opened} />
          <NameShareControl c={opened} />
          <Thread viewer="reporter" load={() => loadReporterThread(opened)} post={(text) => postReporterMessage(opened, text)} />
        </CaseView>
      )}
    </>
  )
}

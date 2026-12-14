import { useEffect, useState } from 'react'
import { useI18n } from '../i18n'
import { setNameShare, type NameShare, type ReporterCase } from '../lib/cases'

/** 報告者：氏名を誰に明かすか。氏名を出した案件だけに出す */
export default function NameShareControl({ c }: { c: ReporterCase }) {
  const { t, errorMessage } = useI18n()
  const [share, setShare] = useState<NameShare | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  useEffect(() => {
    let alive = true
    setNameShare(c.receiptHash, c.proof, null).then((v) => alive && setShare(v), (e) => alive && setError(e))
    return () => {
      alive = false
    }
  }, [c])
  if (!c.reporterName || share === null) return error !== null ? <p className="error">{errorMessage(error)}</p> : null

  async function change(next: NameShare) {
    if (!window.confirm(t(next === 'members' ? 'nameShare.confirmWiden' : 'nameShare.confirmNarrow'))) return
    setBusy(true)
    setError(null)
    try {
      setShare(await setNameShare(c.receiptHash, c.proof, next))
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="name-share">
      <h3>{t('nameShare.title')}</h3>
      <p>{t(share === 'members' ? 'nameShare.now.members' : 'nameShare.now.intake')}</p>
      <button type="button" disabled={busy} onClick={() => void change(share === 'members' ? 'intake' : 'members')}>
        {t(share === 'members' ? 'nameShare.toIntake' : 'nameShare.toMembers')}
      </button>
      <p className="meta">{t('nameShare.note')}</p>
      {error !== null && <p className="error" role="alert">{errorMessage(error)}</p>}
    </section>
  )
}

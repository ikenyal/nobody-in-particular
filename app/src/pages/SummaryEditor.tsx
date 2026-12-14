import { useState } from 'react'
import { useI18n } from '../i18n'
import { setCaseSummary, type OpenedCase } from '../lib/cases'
import Meter from './Meter'

/**
 * 全文のメンバーが、「要約だけ」のメンバーに見せる要約を書く。
 * 要約から通報者が分からないよう、通報する画面と同じメーターを横に出す。
 */
export default function SummaryEditor({ c, onSaved }: { c: OpenedCase; onSaved: (summary: string | null) => void }) {
  const { t, errorMessage } = useI18n()
  const [text, setText] = useState(c.summary ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [saved, setSaved] = useState(false)
  const changed = text.trim() !== (c.summary ?? '')

  async function save() {
    setBusy(true)
    setError(null)
    try {
      onSaved(await setCaseSummary(c, text))
      setSaved(true)
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }
  return (
    <details className="summary-editor" open={!c.summary}>
      <summary>{t(c.summary ? 'summary.edit' : 'summary.write')}</summary>
      <p className="meta">{t('summary.note')}</p>
      <textarea rows={4} maxLength={2000} value={text} onChange={(e) => { setText(e.target.value); setSaved(false) }} aria-label={t('summary.label')} />
      <Meter text={text} onRewrite={setText} forSummary />
      <button type="button" disabled={busy || !changed} onClick={() => void save()}>{t('summary.save')}</button>
      {saved && !changed && <p className="meta" role="status">{t('summary.saved')}</p>}
      {error !== null && <p className="error" role="alert">{errorMessage(error)}</p>}
    </details>
  )
}

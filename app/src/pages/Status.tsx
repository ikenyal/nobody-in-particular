import { useState, type FormEvent } from 'react'
import { openMyReport, type OpenedCase } from '../lib/cases'
import CaseView from './CaseView'

export default function Status() {
  const [receipt, setReceipt] = useState('')
  const [passphrase, setPassphrase] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [opened, setOpened] = useState<OpenedCase | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setOpened(null)
    try {
      const c = await openMyReport(receipt, passphrase)
      if (!c) setError('受付番号か合言葉が違います')
      else setOpened(c)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <h1>自分の報告を見る</h1>
      <form onSubmit={onSubmit}>
        <label>
          受付番号
          <input type="text" value={receipt} onChange={(e) => setReceipt(e.target.value)} placeholder="R-XXXX-XXXX-XXXX-XXXX" autoComplete="off" spellCheck={false} required />
        </label>
        <label>
          合言葉
          <input type="password" value={passphrase} onChange={(e) => setPassphrase(e.target.value)} autoComplete="off" required />
        </label>
        <p className="note">受付番号はハッシュにしてから送ります。合言葉はこのブラウザから出ません。</p>
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" disabled={busy}>{busy ? '開いています…' : '開く'}</button>
      </form>
      {opened && <CaseView c={opened} />}
    </>
  )
}

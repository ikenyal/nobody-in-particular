import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { KINDS, loadRecipients, submitReport, type Kind, type Recipient, type Submitted } from '../lib/cases'

export default function Report() {
  const [kind, setKind] = useState<Kind>('harassment')
  const [body, setBody] = useState('')
  const [giveName, setGiveName] = useState(false)
  const [name, setName] = useState('')
  const [recipients, setRecipients] = useState<Recipient[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState<Submitted | null>(null)

  useEffect(() => {
    loadRecipients().then(setRecipients, (e: Error) => setError(e.message))
  }, [])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!recipients) return
    setBusy(true)
    setError('')
    try {
      setDone(await submitReport({ kind, body, reporterName: giveName ? name : null, recipients }))
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <>
        <h1>受け付けました</h1>
        <p className="warn">
          この2つは<strong>今だけ表示します</strong>。サーバーにも残らないので、なくすと二度と出せません。書き留めるか、パスワード管理ソフトに保存してください。
        </p>
        <dl className="secret">
          <dt>受付番号</dt>
          <dd data-testid="receipt">{done.receiptNo}</dd>
          <dt>合言葉</dt>
          <dd data-testid="passphrase">{done.passphrase}</dd>
        </dl>
        <p>
          <Link to="/status">自分の報告を見る</Link>で、状況を確かめられます。
        </p>
        <p>
          <Link to="/report">続けて報告する</Link>
        </p>
      </>
    )
  }

  const canSubmit = !busy && recipients !== null && recipients.length > 0 && body.trim().length > 0 && (!giveName || name.trim().length > 0)
  return (
    <>
      <h1>報告する</h1>
      <form onSubmit={onSubmit}>
        <fieldset>
          <legend>種類</legend>
          {KINDS.map((k) => (
            <label key={k.value} className="choice">
              <input type="radio" name="kind" value={k.value} checked={kind === k.value} onChange={() => setKind(k.value)} />
              {k.label}
            </label>
          ))}
        </fieldset>
        <label>
          何があったか
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={8} maxLength={20000} required />
        </label>
        <fieldset>
          <legend>名前</legend>
          <label className="choice">
            <input type="radio" name="name" checked={!giveName} onChange={() => setGiveName(false)} />
            出さない
          </label>
          <label className="choice">
            <input type="radio" name="name" checked={giveName} onChange={() => setGiveName(true)} />
            窓口の担当者にだけ出す
          </label>
          {giveName && <input type="text" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="off" aria-label="名前" />}
        </fieldset>
        <section className="recipients">
          <h2>届く先</h2>
          {recipients === null && !error && <p>読み込み中…</p>}
          {recipients?.length === 0 && <p className="error">鍵を登録した窓口の担当者がいないため、今は出せません。</p>}
          {recipients && recipients.length > 0 && (
            <ul>
              {recipients.map((r) => (
                <li key={r.user_id}>
                  {r.display_name} <code title="公開鍵の指紋（このブラウザで計算）">{r.fingerprint}</code>
                </li>
              ))}
            </ul>
          )}
          <p className="note">指紋は、届く先の公開鍵からこのブラウザで計算したものです。担当者が自分の画面に出す指紋と同じなら、すり替えられていません。</p>
        </section>
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" disabled={!canSubmit}>{busy ? '暗号化して送っています…' : '暗号化して出す'}</button>
      </form>
    </>
  )
}

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useI18n } from '../i18n'
import { UserError } from '../i18n/errors'
import { backend } from '../lib/backend'
import { caseRef, fingerprint, loadAccessLog, loadMyCases, openStaffCase, loadMyKey, loadStaffThread, postStaffMessage, registerMyKey, unlockMyKey, type MemberKeyRow, type OpenedCase } from '../lib/cases'
import CaseView from './CaseView'
import Thread from './Thread'
import AccessLog from './AccessLog'
import Deadlines, { DeadlineBadge } from './Deadlines'
import { loadMyDeadlines, nextDeadline, type CaseDeadlines } from '../lib/deadlines'
import Members from './Members'
import { StaffAttachments } from './Attachments'
import SummaryEditor from './SummaryEditor'
import TriageView from './TriageView'

export type Session = { userId: string; email: string | null }

// 段階：ログイン → 鍵（作る／開ける）→ 案件。開けた秘密鍵はこの画面のメモリにだけ置く（保存しない）。
export default function Staff() {
  const { t, errorMessage } = useI18n()
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [keyRow, setKeyRow] = useState<MemberKeyRow | null | undefined>(undefined)
  const [myFingerprint, setMyFingerprint] = useState('')
  const [privateKey, setPrivateKey] = useState<CryptoKey | null>(null)
  const [cases, setCases] = useState<OpenedCase[] | null>(null)
  const [deadlines, setDeadlines] = useState<Map<string, CaseDeadlines>>(new Map())
  const [error, setError] = useState<unknown>(null)
  const [filter, setFilter] = useState('')

  const refreshKey = useCallback(async () => {
    try {
      const row = await loadMyKey()
      setKeyRow(row)
      setMyFingerprint(row ? await fingerprint(row.public_key) : '')
    } catch (e) {
      setError(e)
    }
  }, [])

  useEffect(() => {
    backend.auth.getSession().then(({ data }) => {
      const u = data.session?.user
      setSession(u ? { userId: u.id, email: u.email ?? null } : null)
      if (u) refreshKey()
    })
  }, [refreshKey])

  function signedIn(s: Session) {
    setSession(s)
    refreshKey()
  }

  useEffect(() => {
    if (!privateKey) return
    loadMyCases(privateKey).then(setCases, setError)
    loadMyDeadlines().then(setDeadlines, setError)
  }, [privateKey])

  function reloadDeadlines() {
    loadMyDeadlines().then(setDeadlines, setError)
  }

  // メンバーを足した・外した後は、鍵の世代や配布が変わるので一覧ごと読み直す
  function reloadCases() {
    if (!privateKey) return
    setCases(null)
    loadMyCases(privateKey).then(setCases, setError)
  }

  async function signOut() {
    setPrivateKey(null)
    setCases(null)
    setKeyRow(undefined)
    await backend.auth.signOut()
    setSession(null)
  }

  if (session === undefined) return <p>{t('common.loading')}</p>
  if (session === null) return <SignIn onDone={signedIn} />

  return (
    <>
      <h1>{t('staff.title')}</h1>
      <p className="meta">
        {t('staff.signedInAs', { email: session.email ?? '' })}{' '}
        <button type="button" className="link" onClick={signOut}>{t('staff.signOut')}</button>
      </p>
      {myFingerprint && (
        <p className="meta">
          {t('staff.myFingerprint')} <code>{myFingerprint}</code> {t('staff.myFingerprint.note')}
        </p>
      )}
      {error !== null && <p className="error" role="alert">{errorMessage(error)}</p>}
      {keyRow === undefined && error === null && <p>{t('staff.checkingKey')}</p>}
      {keyRow === null && <CreateKey onDone={(k) => { setPrivateKey(k); refreshKey() }} />}
      {keyRow && !privateKey && <UnlockKey row={keyRow} onDone={setPrivateKey} />}
      {privateKey && (
        <section>
          <h2>{t('staff.cases')}</h2>
          <button type="button" className="link" onClick={() => { setPrivateKey(null); setCases(null) }}>{t('staff.lock')}</button>
          {cases === null && <p>{t('common.loading')}</p>}
          {cases?.length === 0 && <p>{t('staff.cases.none')}</p>}
          {cases && cases.length > 0 && (
            <label className="filter">
              {t('staff.filter')}
              <input type="search" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="5B592029" autoComplete="off" spellCheck={false} />
            </label>
          )}
          {cases && filter.trim() && shown(cases, filter).length === 0 && <p className="meta">{t('staff.filter.none')}</p>}
          {cases && shown(cases, filter).map((c) => (
            <CaseView key={c.id} c={c} collapsible load={() => openStaffCase(c)} badge={<DeadlineBadge withName d={nextDeadline(deadlines.get(c.id))} />}>
              <Deadlines caseId={c.id} cd={deadlines.get(c.id)} canEdit={c.scope === 'full'} receivedOn={jstDate(c.createdAt)} onChanged={reloadDeadlines} />
              {/* やり取りは本文の鍵を持つ見せる範囲だけ（summary のメンバーには DB も行を返さない） */}
              {c.scope !== 'summary' && c.current && (
                <Thread viewer="staff" selfId={session.userId} load={() => loadStaffThread(c)} post={(text) => postStaffMessage(c, text)} />
              )}
              {/* 写真も本文の鍵で暗号化しているので、本文の鍵を持つ範囲だけ（summary には DB も一覧を返さない） */}
              {c.scope !== 'summary' && <TriageView c={c} />}
              {c.scope !== 'summary' && <StaffAttachments c={c} />}
              {c.scope === 'full' && c.current && (
                <SummaryEditor c={c} onSaved={(summary) => setCases((cs) => cs && cs.map((x) => (x.id === c.id ? { ...x, summary } : x)))} />
              )}
              {c.scope === 'full' && c.current && <Members c={c} onChanged={reloadCases} />}
              <AccessLog load={() => loadAccessLog(c)} />
            </CaseView>
          ))}
        </section>
      )}
    </>
  )
}

/** 日本時間の日付（YYYY-MM-DD）。期限の起点はサーバーと同じく日本時間の日付 */
function jstDate(iso: string): string {
  return new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' })
}

/** 案件番号（先頭8文字）の前方一致で絞る。空白・小文字・「案件」「Case」の付け方の違いは無視する */
function shown(cases: OpenedCase[], filter: string): OpenedCase[] {
  const q = filter.toUpperCase().replace(/案件|CASE|\s/g, '')
  return q ? cases.filter((c) => caseRef(c.id).startsWith(q)) : cases
}

/** 担当者と役員で共通のログイン（title だけ変える） */
export function SignIn({ onDone, title }: { onDone: (s: Session) => void; title?: string }) {
  const { t, errorMessage } = useI18n()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const { data, error } = await backend.auth.signIn.email({ email, password })
    setBusy(false)
    if (error || !data?.user) {
      if (error?.status === 0) setError(new UserError('err.offline'))
      else setError(error?.code === 'INVALID_EMAIL_OR_PASSWORD' || !error ? new UserError('err.signIn') : new Error(error.message))
      return
    }
    onDone({ userId: data.user.id, email: data.user.email ?? email })
  }

  return (
    <>
      <h1>{title ?? t('staff.signin.title')}</h1>
      <form onSubmit={onSubmit}>
        <label>
          {t('staff.signin.email')}
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />
        </label>
        <label>
          {t('staff.signin.password')}
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </label>
        {error !== null && <p className="error" role="alert">{errorMessage(error)}</p>}
        <button type="submit" disabled={busy}>{busy ? t('staff.signin.submitting') : t('staff.signin.submit')}</button>
      </form>
    </>
  )
}

function CreateKey({ onDone }: { onDone: (k: CryptoKey) => void }) {
  const { t, errorMessage } = useI18n()
  const [pass, setPass] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if ([...pass.normalize('NFC')].length < 8) return setError(new UserError('err.passphraseShort'))
    if (pass !== again) return setError(new UserError('err.mismatch'))
    setBusy(true)
    setError(null)
    try {
      onDone(await registerMyKey(pass))
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit}>
      <h2>{t('staff.create.title')}</h2>
      <p>{t('staff.create.body')}</p>
      <label>
        {t('staff.create.pass')}
        <input type="password" value={pass} onChange={(e) => setPass(e.target.value)} minLength={8} autoComplete="new-password" required />
      </label>
      <label>
        {t('staff.create.again')}
        <input type="password" value={again} onChange={(e) => setAgain(e.target.value)} minLength={8} autoComplete="new-password" required />
      </label>
      {error !== null && <p className="error" role="alert">{errorMessage(error)}</p>}
      <button type="submit" disabled={busy}>{busy ? t('staff.create.submitting') : t('staff.create.submit')}</button>
    </form>
  )
}

function UnlockKey({ row, onDone }: { row: MemberKeyRow; onDone: (k: CryptoKey) => void }) {
  const { t, errorMessage } = useI18n()
  const [pass, setPass] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      onDone(await unlockMyKey(row, pass))
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit}>
      <h2>{t('staff.unlock.title')}</h2>
      <label>
        {t('staff.unlock.pass')}
        <input type="password" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="off" required />
      </label>
      {error !== null && <p className="error" role="alert">{errorMessage(error)}</p>}
      <button type="submit" disabled={busy}>{busy ? t('staff.unlock.submitting') : t('staff.unlock.submit')}</button>
    </form>
  )
}

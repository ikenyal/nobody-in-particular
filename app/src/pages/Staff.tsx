import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { backend, errorText } from '../lib/backend'
import { fingerprint, loadMyCases, loadMyKey, registerMyKey, unlockMyKey, type MemberKeyRow, type OpenedCase } from '../lib/cases'
import CaseView from './CaseView'

type Session = { userId: string; email: string | null }

// 段階：ログイン → 鍵（作る／開ける）→ 案件。開けた秘密鍵はこの画面のメモリにだけ置く（保存しない）。
export default function Staff() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [keyRow, setKeyRow] = useState<MemberKeyRow | null | undefined>(undefined)
  const [myFingerprint, setMyFingerprint] = useState('')
  const [privateKey, setPrivateKey] = useState<CryptoKey | null>(null)
  const [cases, setCases] = useState<OpenedCase[] | null>(null)
  const [error, setError] = useState('')

  const refreshKey = useCallback(async () => {
    try {
      const row = await loadMyKey()
      setKeyRow(row)
      setMyFingerprint(row ? await fingerprint(row.public_key) : '')
    } catch (e) {
      setError((e as Error).message)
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
    loadMyCases(privateKey).then(setCases, (e: Error) => setError(e.message))
  }, [privateKey])

  async function signOut() {
    setPrivateKey(null)
    setCases(null)
    setKeyRow(undefined)
    await backend.auth.signOut()
    setSession(null)
  }

  if (session === undefined) return <p>読み込み中…</p>
  if (session === null) return <SignIn onDone={signedIn} />

  return (
    <>
      <h1>窓口の担当者</h1>
      <p className="meta">
        {session.email} でログイン中　<button type="button" className="link" onClick={signOut}>ログアウト</button>
      </p>
      {myFingerprint && (
        <p className="meta">
          自分の公開鍵の指紋：<code>{myFingerprint}</code>（報告の画面の「届く先」に出る指紋と同じか見比べてください）
        </p>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {keyRow === undefined && !error && <p>鍵を確かめています…</p>}
      {keyRow === null && <CreateKey onDone={(k) => { setPrivateKey(k); refreshKey() }} />}
      {keyRow && !privateKey && <UnlockKey row={keyRow} onDone={setPrivateKey} />}
      {privateKey && (
        <section>
          <h2>自分に届いた案件</h2>
          <button type="button" className="link" onClick={() => { setPrivateKey(null); setCases(null) }}>鍵を閉じる</button>
          {cases === null && <p>読み込み中…</p>}
          {cases?.length === 0 && <p>まだありません。</p>}
          {cases?.map((c) => <CaseView key={c.id} c={c} />)}
        </section>
      )}
    </>
  )
}

function SignIn({ onDone }: { onDone: (s: Session) => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { data, error } = await backend.auth.signIn.email({ email, password })
    setBusy(false)
    if (error || !data?.user) {
      setError(error?.code === 'INVALID_EMAIL_OR_PASSWORD' ? 'メールアドレスかパスワードが違います' : errorText(error))
      return
    }
    onDone({ userId: data.user.id, email: data.user.email ?? email })
  }

  return (
    <>
      <h1>窓口の担当者：ログイン</h1>
      <form onSubmit={onSubmit}>
        <label>
          メールアドレス
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />
        </label>
        <label>
          パスワード
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" disabled={busy}>{busy ? 'ログインしています…' : 'ログイン'}</button>
      </form>
    </>
  )
}

function CreateKey({ onDone }: { onDone: (k: CryptoKey) => void }) {
  const [pass, setPass] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (pass !== again) return setError('2回の入力が合いません')
    setBusy(true)
    setError('')
    try {
      onDone(await registerMyKey(pass))
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit}>
      <h2>鍵を作る</h2>
      <p>
        案件を開くための鍵を、このブラウザで作ります。秘密鍵は鍵の合言葉で包んでから保存するので、サーバーには読めません。
        鍵の合言葉は、ログインのパスワードとは別のものにしてください。
      </p>
      <label>
        鍵の合言葉（8文字以上）
        <input type="password" value={pass} onChange={(e) => setPass(e.target.value)} minLength={8} autoComplete="new-password" required />
      </label>
      <label>
        もう一度
        <input type="password" value={again} onChange={(e) => setAgain(e.target.value)} minLength={8} autoComplete="new-password" required />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <button type="submit" disabled={busy}>{busy ? '鍵を作っています…' : '鍵を作る'}</button>
    </form>
  )
}

function UnlockKey({ row, onDone }: { row: MemberKeyRow; onDone: (k: CryptoKey) => void }) {
  const [pass, setPass] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      onDone(await unlockMyKey(row, pass))
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit}>
      <h2>鍵を開ける</h2>
      <label>
        鍵の合言葉
        <input type="password" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="off" required />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <button type="submit" disabled={busy}>{busy ? '開けています…' : '開ける'}</button>
    </form>
  )
}

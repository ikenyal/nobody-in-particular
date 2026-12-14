import { useEffect, useState } from 'react'
import { useI18n } from '../i18n'
import { backend } from '../lib/backend'
import { loadExecOverview, type ExecOverview } from '../lib/exec'
import { SignIn, type Session } from './Staff'

const KINDS = ['harassment', 'safety', 'fraud', 'other'] as const
const MILESTONES = ['notice', 'pi_prelim', 'pi_final'] as const

/**
 * 役員の画面。件数だけを出す。案件の中身・通報者・案件ごとの日時は、サーバーの段階で含まれない。
 * 種類別と月ごとは前月末までの分だけ（見るたびの差から、最近の1件の種類が分からないように）。
 */
export default function Exec() {
  const { t, errorMessage } = useI18n()
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [data, setData] = useState<ExecOverview | null>(null)
  const [error, setError] = useState<unknown>(null)

  useEffect(() => {
    backend.auth.getSession().then(({ data }) => {
      const u = data.session?.user
      setSession(u ? { userId: u.id, email: u.email ?? null } : null)
    })
  }, [])

  useEffect(() => {
    if (!session) return
    loadExecOverview().then(setData, setError)
  }, [session])

  async function signOut() {
    setData(null)
    setError(null)
    await backend.auth.signOut()
    setSession(null)
  }

  if (session === undefined) return <p>{t('common.loading')}</p>
  if (session === null) return <SignIn onDone={setSession} title={t('exec.signin.title')} />

  return (
    <>
      <h1>{t('exec.title')}</h1>
      <p className="meta">
        {t('staff.signedInAs', { email: session.email ?? '' })}{' '}
        <button type="button" className="link" onClick={signOut}>{t('staff.signOut')}</button>
      </p>
      <p>{t('exec.lead')}</p>
      {error !== null && <p className="error" role="alert">{errorMessage(error)}</p>}
      {!data && error === null && <p>{t('common.loading')}</p>}
      {data && (
        <ExecBody data={data} />
      )}
    </>
  )
}

/** 役員の数字の表（データは exec_overview の形。試す入口では架空の数字を渡す） */
export function ExecBody({ data }: { data: ExecOverview }) {
  const { t } = useI18n()
  return (
  <div className="exec">
    <section>
      <h2>{t('exec.now.title')}</h2>
      <table>
        <tbody>
          <tr><th scope="row">{t('exec.now.open')}</th><td className="num">{data.now.open}</td></tr>
          <tr><th scope="row">{t('status.new')}</th><td className="num">{data.now.new}</td></tr>
          <tr><th scope="row">{t('status.triage')}</th><td className="num">{data.now.triage}</td></tr>
          <tr><th scope="row">{t('status.investigating')}</th><td className="num">{data.now.investigating}</td></tr>
          <tr><th scope="row">{t('status.closed')}</th><td className="num">{data.now.closed}</td></tr>
        </tbody>
      </table>
    </section>

    <section>
      <h2>{t('exec.deadlines.title')}</h2>
      <table>
        <thead>
          <tr><th scope="col"></th><th scope="col" className="num">{t('exec.deadlines.overdue')}</th><th scope="col" className="num">{t('exec.deadlines.warn')}</th><th scope="col" className="num">{t('exec.deadlines.ok')}</th></tr>
        </thead>
        <tbody>
          {MILESTONES.map((m) => {
            const d = data.deadlines[m] ?? { overdue: 0, warn: 0, ok: 0 }
            return (
              <tr key={m}>
                <th scope="row">{t(`deadline.${m}`)}</th>
                <td className={`num${d.overdue ? ' exec-bad' : ''}`}>{d.overdue}</td>
                <td className="num">{d.warn}</td>
                <td className="num">{d.ok}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="meta">{t('exec.deadlines.note')}</p>
    </section>

    <section>
      <h2>{t('exec.past.title', { date: data.counted_until })}</h2>
      <p>
        {data.notice.due === 0
          ? t('exec.notice.none')
          : t('exec.notice.rate', { onTime: String(data.notice.on_time), due: String(data.notice.due), late: String(data.notice.late) })}
      </p>
      <table>
        <thead>
          <tr><th scope="col"></th><th scope="col" className="num">{t('exec.kind.received')}</th><th scope="col" className="num">{t('exec.kind.closed')}</th></tr>
        </thead>
        <tbody>
          {KINDS.map((k) => (
            <tr key={k}>
              <th scope="row">{t(`kind.${k}`)}</th>
              <td className="num">{data.by_kind[k]?.received ?? 0}</td>
              <td className="num">{data.by_kind[k]?.closed ?? 0}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3>{t('exec.month.title')}</h3>
      <table>
        <tbody>
          {data.by_month.map((m) => (
            <tr key={m.month}><th scope="row">{m.month}</th><td className="num">{m.received}</td></tr>
          ))}
        </tbody>
      </table>
    </section>
    <p className="meta">{t('exec.note')}</p>
  </div>
  )
}

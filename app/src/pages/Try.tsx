import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { useI18n } from '../i18n'
import { KINDS, caseRef, type Kind } from '../lib/cases'
import { PRACTICE_EXEC, SAMPLE, SAMPLE_ASSIST, openPractice, practiceDeadlines, sealPractice, type PracticeCase } from '../lib/demo'
import AccessLog from './AccessLog'
import CaseView from './CaseView'
import Deadlines from './Deadlines'
import { ExecBody } from './Exec'
import Meter from './Meter'

type Role = 'reporter' | 'staff' | 'exec'
const ROLES: Role[] = ['reporter', 'staff', 'exec']

/**
 * 60秒で試す入口。ログインなしで「通報する人」「担当者」「役員」を切り替えて見られる。
 * メーターは本物（組織図の人数の表はサーバーから読み、AI の確認は押したときだけ文を送る）。
 * 送信は練習で、暗号化だけをこのブラウザの中で行い、通報は送らない。
 * ?tour=1 で、各段に案内を出す。
 */
export default function Try() {
  const { t, lang, errorMessage } = useI18n()
  const [params] = useSearchParams()
  const tour = params.get('tour') === '1'
  const [role, setRole] = useState<Role>('reporter')
  const [kind, setKind] = useState<Kind>('harassment')
  // null のあいだは見本の文（言語を切り替えると見本も切り替わる）。書き換えたらその文を持つ
  const [edited, setBody] = useState<string | null>(null)
  const body = edited ?? SAMPLE[lang]
  const [practice, setPractice] = useState<PracticeCase | null>(null)
  const [opened, setOpened] = useState<{ text: string; at: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)

  async function send() {
    setBusy(true)
    setError(null)
    try {
      setPractice(await sealPractice(kind, body))
      setOpened(null)
      setRole('staff')
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  async function open() {
    if (!practice) return
    setError(null)
    try {
      setOpened({ text: await openPractice(practice), at: new Date().toISOString() })
    } catch (e) {
      setError(e)
    }
  }

  return (
    <>
      <h1>{t('try.title')}</h1>
      <p>{t('try.lead')}</p>
      <div className="try-tabs" role="tablist">
        {ROLES.map((r, i) => (
          <button key={r} type="button" role="tab" aria-selected={role === r} className={role === r ? 'on' : ''} onClick={() => setRole(r)}>
            {i + 1}. {t(`try.role.${r}`)}
          </button>
        ))}
      </div>
      {tour && <p className="try-tour">{t(`try.tour.${role}`)}</p>}
      {error !== null && <p className="error" role="alert">{errorMessage(error)}</p>}

      {role === 'reporter' && (
        <section>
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
            <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={6} maxLength={20000} />
          </label>
          <Meter text={body} onRewrite={setBody} saved={body === SAMPLE[lang] ? SAMPLE_ASSIST[lang] : undefined} />
          <p className="meta">{t('try.reporter.note')}</p>
          <button type="button" disabled={busy || body.trim().length === 0} onClick={send}>{t('try.send')}</button>
        </section>
      )}

      {role === 'staff' && !practice && <p>{t('try.staff.none')}</p>}
      {role === 'staff' && practice && (
        <div className="try-split">
          <section>
            <h2>{t('try.db.title')}</h2>
            <p className="meta">{t('try.db.note')}</p>
            <table className="try-row">
              <tbody>
                <tr><th scope="row">id</th><td><code>{practice.id}</code></td></tr>
                <tr><th scope="row">kind</th><td><code>{practice.kind}</code></td></tr>
                <tr><th scope="row">status</th><td><code>new</code></td></tr>
                <tr><th scope="row">created_at</th><td><code>{practice.receivedAt}</code></td></tr>
                <tr><th scope="row">report_body_ct</th><td><code className="ct">{practice.bodyCt.slice(0, 90)}…</code></td></tr>
                <tr><th scope="row">reporter_name_ct</th><td><code>null</code></td></tr>
              </tbody>
            </table>
          </section>
          <section>
            <h2>{t('try.staff.title')}</h2>
            <p className="meta">{t('try.staff.note')}</p>
            {!opened ? (
              <p>
                <code className="caseref">{t('case.ref', { ref: caseRef(practice.id) })}</code>{' '}
                <button type="button" onClick={open}>{t('try.staff.open')}</button>
              </p>
            ) : (
              <CaseView c={{ id: practice.id, kind: practice.kind, status: 'new', createdAt: practice.receivedAt, body: opened.text, summary: null, reporterName: null, scope: 'full' }}>
                <Deadlines caseId={practice.id} cd={practiceDeadlines(practice.receivedAt)} canEdit={false} receivedOn={practice.receivedAt.slice(0, 10)} onChanged={() => {}} />
                <AccessLog key={opened.at} load={async () => [{ displayName: '', isMe: true, action: 'open', detail: null, at: opened.at }]} />
              </CaseView>
            )}
          </section>
        </div>
      )}

      {role === 'exec' && (
        <section>
          <p className="meta">{t('try.exec.note')}</p>
          <ExecBody data={PRACTICE_EXEC} />
        </section>
      )}

      {tour && role !== 'exec' && (
        <p>
          <button type="button" className="link" onClick={() => setRole(ROLES[ROLES.indexOf(role) + 1])}>{t('try.next')}</button>
        </p>
      )}
      <p className="meta">{t('try.footer')}</p>
    </>
  )
}

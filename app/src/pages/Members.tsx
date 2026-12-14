import { useEffect, useState } from 'react'
import { useI18n } from '../i18n'
import { addCaseMember, fingerprint, loadCasePeople, removeCaseMember, type CasePerson, type OpenedCase } from '../lib/cases'
import type { Scope } from '@nip/case-crypto'

const SCOPES: Scope[] = ['full', 'redacted', 'summary']

/**
 * 案件のメンバー（本文まで見られる full のメンバーにだけ出す）。
 * 足す：自分のブラウザで全世代の鍵をその人の公開鍵で包む。外す：鍵を作り直して、残る人にだけ配る。
 */
export default function Members({ c, onChanged }: { c: OpenedCase; onChanged: () => void }) {
  const { t, errorMessage } = useI18n()
  const [people, setPeople] = useState<CasePerson[] | null>(null)
  const [prints, setPrints] = useState<Record<string, string>>({})
  const [pick, setPick] = useState('')
  const [scope, setScope] = useState<Scope>('summary')
  // 通報者が氏名を「窓口担当者にだけ」と選んだ案件では、氏名の鍵を配る「全文」で足せない（DB も拒む）
  const nameLocked = c.reporterName !== null && c.nameShare !== 'members'
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)

  useEffect(() => {
    let alive = true
    loadCasePeople(c)
      .then(async (ps) => {
        const fp: Record<string, string> = {}
        for (const p of ps) fp[p.userId] = await fingerprint(p.publicKey)
        if (alive) {
          setPeople(ps)
          setPrints(fp)
        }
      })
      .catch((e) => alive && setError(e))
    return () => {
      alive = false
    }
  }, [c])

  async function run(f: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await f()
      onChanged()
    } catch (e) {
      setError(e)
      setBusy(false)
    }
  }

  if (!people) return error !== null ? <p className="error">{errorMessage(error)}</p> : null
  const inCase = people.filter((p) => p.inCase)
  const candidates = people.filter((p) => !p.inCase)
  const chosen = candidates.find((p) => p.userId === pick)

  return (
    <section className="members">
      <h3>{t('members.title')}</h3>
      <ul>
        {inCase.map((p) => (
          <li key={p.userId}>
            {p.isMe ? t('access.me') : p.displayName} · {t(`scope.${p.scope ?? 'summary'}`)}
            {!p.isMe && inCase.length > 1 && (
              <button
                type="button"
                className="link"
                disabled={busy}
                onClick={() => window.confirm(t('members.removeConfirm', { name: p.displayName })) && run(() => removeCaseMember(c, p, people))}
              >
                {t('members.remove')}
              </button>
            )}
          </li>
        ))}
      </ul>
      {candidates.length > 0 && (
        <div className="add">
          <label>
            {t('members.add')}
            <select value={pick} onChange={(e) => setPick(e.target.value)} disabled={busy}>
              <option value="">—</option>
              {candidates.map((p) => (
                <option key={p.userId} value={p.userId}>
                  {p.displayName}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('members.scope')}
            <select value={scope} onChange={(e) => setScope(e.target.value as Scope)} disabled={busy}>
              {SCOPES.map((s) => (
                <option key={s} value={s} disabled={s === 'full' && nameLocked}>
                  {t(`scope.${s}`)}
                </option>
              ))}
            </select>
          </label>
          {chosen && (
            <p className="meta">
              {t('members.fingerprint')} <code>{prints[chosen.userId]}</code>
            </p>
          )}
          <button type="button" disabled={busy || !chosen} onClick={() => chosen && run(() => addCaseMember(c, chosen, scope))}>
            {t('members.addButton')}
          </button>
        </div>
      )}
      {nameLocked && <p className="meta">{t('members.nameLocked')}</p>}
      {scope === 'summary' && !c.summary && <p className="error">{t('members.noSummary')}</p>}
      <p className="meta">{t('members.note')}</p>
      {error !== null && <p className="error" role="alert">{errorMessage(error)}</p>}
    </section>
  )
}

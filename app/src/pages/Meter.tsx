import { useEffect, useMemo, useState } from 'react'
import { useI18n } from '../i18n'
import { clueId, cluesOf, kFromTable, level, loadMeterTable, toRosterQueries, type Clue, type MeterTable } from '../lib/meter'

/** 通報文の下に出す、特定しやすさのメーター。文も手がかりも、このブラウザから出さない */
export default function Meter({ text }: { text: string }) {
  const { t, errorMessage } = useI18n()
  const [notMe, setNotMe] = useState<ReadonlySet<string>>(new Set())
  const [table, setTable] = useState<MeterTable | null>(null)
  const [error, setError] = useState<unknown>(null)

  useEffect(() => {
    loadMeterTable().then(setTable, setError)
  }, [])

  const clues = useMemo(() => cluesOf(text, notMe), [text, notMe])
  if (text.trim().length === 0) return null
  const k = table ? kFromTable(table, toRosterQueries(clues)) : undefined
  const lv = k === undefined ? null : level(k, clues)

  function toggle(c: Clue) {
    const id = clueId(c)
    setNotMe((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  }

  return (
    <section className={`meter${lv ? ` meter-${lv}` : ''}`} aria-live="polite">
      <h2>{t('meter.title')}</h2>
      {error !== null && <p className="error">{t('meter.error')} {errorMessage(error)}</p>}
      {!table && error === null && <p className="meter-k">{t('meter.measuring')}</p>}
      {table && lv && (
        <>
          <p className="meter-k">
            {k === null ? t('meter.lt5', { total: String(table.total) }) : t('meter.k', { k: String(k), total: String(table.total) })}
          </p>
          <p>{t(`meter.level.${lv}`)}</p>
        </>
      )}
      {clues.length === 0 ? (
        <p className="note">{t('meter.none')}</p>
      ) : (
        <ul className="clues">
          {clues.map((c) => (
            <li key={clueId(c)} className={c.counted ? '' : 'off'}>
              <q>{c.quote}</q> <span className="kind">{t(`meter.kind.${c.kind}`)}</span>
              {c.maybeOther && c.counted && <span className="maybe">{t('meter.maybeOther')}</span>}
              {(c.maybeOther || !c.counted) && (
                <button type="button" className="link" onClick={() => toggle(c)}>
                  {c.counted ? t('meter.notMe') : t('meter.isMe')}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="note">{t('meter.note')}</p>
    </section>
  )
}

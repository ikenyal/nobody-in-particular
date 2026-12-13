import { useEffect, useMemo, useRef, useState } from 'react'
import { useI18n } from '../i18n'
import { clueId, cluesOf, countRoster, level, toRosterQueries, type Clue, type Level } from '../lib/meter'

interface Count {
  key: string
  k: number | null
  total: number
}

/** 通報文の下に出す、特定しやすさのメーター。文はこのブラウザから出さない */
export default function Meter({ text }: { text: string }) {
  const { t, errorMessage } = useI18n()
  const [notMe, setNotMe] = useState<ReadonlySet<string>>(new Set())
  const [count, setCount] = useState<Count | null>(null)
  const [error, setError] = useState<unknown>(null)
  const last = useRef<string>('')

  const clues = useMemo(() => cluesOf(text, notMe), [text, notMe])
  const queries = useMemo(() => toRosterQueries(clues), [clues])
  const key = JSON.stringify(queries)

  useEffect(() => {
    if (key === last.current) return
    const timer = setTimeout(() => {
      last.current = key
      countRoster(queries).then(
        (r) => {
          setCount({ key, ...r })
          setError(null)
        },
        (e) => {
          last.current = ''
          setError(e)
        },
      )
    }, 600)
    return () => clearTimeout(timer)
  }, [key, queries])

  if (text.trim().length === 0) return null
  const fresh = count?.key === key ? count : null
  const lv: Level | null = fresh ? level(fresh.k, clues) : null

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
      {!fresh && error === null && <p className="meter-k">{t('meter.measuring')}</p>}
      {fresh && lv && (
        <>
          <p className="meter-k">
            {fresh.k === null ? t('meter.lt5', { total: String(fresh.total) }) : t('meter.k', { k: String(fresh.k), total: String(fresh.total) })}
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

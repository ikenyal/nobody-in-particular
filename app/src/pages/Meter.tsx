import { useEffect, useMemo, useState } from 'react'
import { useI18n } from '../i18n'
import { applyAll, askAssist, checkedRewrites, clueId, cluesOf, loadMeterTable, measure, type Assist, type Clue, type MeterTable } from '../lib/meter'

/**
 * 通報文の下に出す、特定しやすさのメーター。
 * 規則の判定はこのブラウザの中だけ。AI の補いは、本人がボタンを押したときだけ本文を送る。
 * 言い換えは自動では当てはめない。本人が「この言い方にする」を押したときだけ onRewrite で本文を変える。
 */
export default function Meter({ text, onRewrite }: { text: string; onRewrite: (next: string) => void }) {
  const { t, errorMessage } = useI18n()
  const [notMe, setNotMe] = useState<ReadonlySet<string>>(new Set())
  const [table, setTable] = useState<MeterTable | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [assist, setAssist] = useState<Assist | null>(null)
  const [aiBusy, setAiBusy] = useState(false)
  const [aiError, setAiError] = useState<unknown>(null)

  useEffect(() => {
    loadMeterTable().then(setTable, setError)
  }, [])

  const clues = useMemo(() => cluesOf(text, assist, notMe), [text, assist, notMe])
  const now = table ? measure(table, clues) : null
  const rewrites = useMemo(() => (table && assist && now ? checkedRewrites(text, assist, table, now) : []), [text, assist, table, now?.k, now?.level]) // eslint-disable-line react-hooks/exhaustive-deps
  const all = table && assist && rewrites.length > 1 ? applyAll(text, assist, table, rewrites) : null
  if (text.trim().length === 0) return null

  function toggle(c: Clue) {
    const id = clueId(c)
    setNotMe((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  }

  async function onAsk() {
    setAiBusy(true)
    setAiError(null)
    try {
      setAssist(await askAssist(text))
    } catch (e) {
      setAiError(e)
    } finally {
      setAiBusy(false)
    }
  }

  const people = (k: number | null, total: number) => (k === null ? t('meter.lt5', { total: String(total) }) : t('meter.k', { k: String(k), total: String(total) }))

  return (
    <section className={`meter${now ? ` meter-${now.level}` : ''}`} aria-live="polite">
      <h2>{t('meter.title')}</h2>
      {error !== null && <p className="error">{t('meter.error')} {errorMessage(error)}</p>}
      {!table && error === null && <p className="meter-k">{t('meter.measuring')}</p>}
      {table && now && (
        <>
          <p className="meter-k">{people(now.k, table.total)}</p>
          <p>{t(`meter.level.${now.level}`)}</p>
        </>
      )}
      {clues.length === 0 ? (
        <p className="note">{t('meter.none')}</p>
      ) : (
        <ul className="clues">
          {clues.map((c) => (
            <li key={clueId(c)} className={c.counted ? '' : 'off'}>
              <q>{c.quote}</q> <span className="kind">{t(`meter.kind.${c.kind}`)}</span>
              {c.source === 'llm' && <span className="ai">{t('meter.ai.tag')}</span>}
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
      {table && rewrites.length > 0 && (
        <div className="rewrites">
          <h3>{t('meter.rewrite.title')}</h3>
          <ul>
            {rewrites.map((r) => (
              <li key={`${r.rewrite.quote}→${r.rewrite.replacement}`}>
                <q className="from">{r.rewrite.quote}</q> → <q className="to">{r.rewrite.replacement}</q>{' '}
                <span className="kind">{t('meter.rewrite.after', { people: people(r.k, table.total) })}</span>{' '}
                <button type="button" className="link" onClick={() => onRewrite(r.text)}>
                  {t('meter.rewrite.use')}
                </button>
              </li>
            ))}
          </ul>
          {all && table && (
            <p>
              <span className="kind">{t('meter.rewrite.allAfter', { people: people(all.k, table.total) })}</span>{' '}
              <button type="button" className="link" onClick={() => onRewrite(all.text)}>
                {t('meter.rewrite.useAll')}
              </button>
            </p>
          )}
        </div>
      )}
      {assist && rewrites.length === 0 && <p className="note">{t('meter.ai.done')}</p>}
      <div className="ai-ask">
        <button type="button" className="secondary" onClick={onAsk} disabled={aiBusy}>
          {aiBusy ? t('meter.ai.busy') : assist ? t('meter.ai.again') : t('meter.ai.button')}
        </button>
        <p className="note">{t('meter.ai.note')}</p>
        {aiError !== null && <p className="error">{errorMessage(aiError)}</p>}
      </div>
      <p className="note">{t('meter.note')}</p>
    </section>
  )
}

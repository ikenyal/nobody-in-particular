import { useEffect, useMemo, useState } from 'react'
import { useI18n } from '../i18n'
import { applyAll, askAssist, carryClues, checkedRewrites, clueId, cluesOf, loadMeterTable, measure, type Assist, type Clue, type MeterTable } from '../lib/meter'

/**
 * 通報文の下に出す、特定しやすさのメーター。
 * 規則の判定はこのブラウザの中だけ。AI の補いは、本人がボタンを押したときだけ本文を送る。
 * saved：見本の文のときだけ、保存した AI の答えを使うボタンも出す（何も送らない）。
 * 言い換えは自動では当てはめない。本人が「この言い方にする」を押したときだけ onRewrite で本文を変える。
 */
export default function Meter({ text, onRewrite, forSummary = false, saved }: { text: string; onRewrite: (next: string) => void; forSummary?: boolean; saved?: Assist }) {
  const { t, errorMessage } = useI18n()
  const [notMe, setNotMe] = useState<ReadonlySet<string>>(new Set())
  const [table, setTable] = useState<MeterTable | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [assist, setAssist] = useState<Assist | null>(null)
  // AI が確かめたときの本文。本文が変わったら、AI の確認は前の文についてのもの
  const [assistText, setAssistText] = useState<string | null>(null)
  // 今の assist が、保存した答えか（まだ AI に聞いていない）
  const [fromSaved, setFromSaved] = useState(false)
  // AI が今答えたばかりか。同じ候補が返ると画面が変わらず、動いたか分からないので1行出す
  const [fresh, setFresh] = useState(false)
  const [aiBusy, setAiBusy] = useState(false)
  const [aiError, setAiError] = useState<unknown>(null)
  // 当てはめた言い換えに、AI が「まだ分かる」と答えた手がかり。候補の見込みと同じ数え方を、当てはめた後も続ける
  const [carried, setCarried] = useState<Clue[]>([])

  useEffect(() => {
    loadMeterTable().then(setTable, setError)
  }, [])

  const clues = useMemo(() => {
    const base = cluesOf(text, assist, notMe)
    const ids = new Set(base.map(clueId))
    const extra = carryClues(text, carried)
      .filter((c) => !ids.has(clueId(c)))
      .map((c) => (notMe.has(clueId(c)) ? { ...c, counted: false } : c))
    return [...base, ...extra]
  }, [text, assist, notMe, carried])
  const now = table ? measure(table, clues) : null
  const rewrites = useMemo(() => (table && assist && now ? checkedRewrites(text, assist, table, now) : []), [text, assist, table, now?.k, now?.level]) // eslint-disable-line react-hooks/exhaustive-deps
  const all = table && assist && rewrites.length > 1 ? applyAll(text, assist, table, rewrites) : null
  // 文を書き換えたら消す（元の文に戻しても、もう出さない）
  if (fresh && assistText !== text) setFresh(false)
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

  function onSaved() {
    if (!saved) return
    setAssist(saved)
    setAssistText(text)
    setFromSaved(true)
    setFresh(false)
    setCarried([])
  }

  async function onAsk() {
    setAiBusy(true)
    setAiError(null)
    setFresh(false) // 一度消してから出すので、2回目も読み上げられる
    try {
      const sent = text
      setAssist(await askAssist(sent))
      setAssistText(sent)
      setFromSaved(false)
      setFresh(true)
      setCarried([]) // 新しい AI の確認が今の本文をまとめて見直すので、引き継ぎは要らない
    } catch (e) {
      setAiError(e)
    } finally {
      setAiBusy(false)
    }
  }

  // 言い換えで語は消えても、仕事の中身などの文脈から読めることがある（3セット目 g13：「plant」「production targets」→製造）。
  // 規則はそれを拾えないので、AI の確認の後に本文が変わったら、もう一度 AI で確かめるよう促す（自動では送らない）
  const stale = assist !== null && assistText !== null && assistText !== text

  // サーバーの表の人数は幅の下の端（migrations/20261216090000）。名前があるときの1人だけは、そのままの数
  // 日時の手がかりがあると、実際に居た人は名簿の人数より少ない。メーターは勤務表を持たないので「多くても」と言う
  const dated = (cs: Clue[]) => cs.some((c) => c.kind === 'datetime' && c.counted)
  const people = (k: number | null, total: number, atMost: boolean) => {
    const p = { k: String(k), total: String(total) }
    if (k === null) return t('meter.lt5', p)
    if (k === total) return t('meter.all', p)
    const i = table?.bands?.indexOf(k) ?? -1
    if (i < 0) return t('meter.k', p)
    const next = table?.bands?.[i + 1]
    if (atMost) return t('meter.atMost', { ...p, to: String((next ?? total) - 1) })
    return next === undefined ? t('meter.bandTop', p) : t('meter.band', { ...p, to: String(next - 1) })
  }

  return (
    <section className={`meter${now ? ` meter-${now.level}` : ''}`} aria-live="polite">
      <h2>{t(forSummary ? 'meter.title.summary' : 'meter.title')}</h2>
      {error !== null && <p className="error">{t('meter.error')} {errorMessage(error)}</p>}
      {!table && error === null && <p className="meter-k">{t('meter.measuring')}</p>}
      {table && now && (
        <>
          <p className="meter-k">{people(now.k, table.total, dated(clues))}</p>
          {/* 黄色は2通り：人数が20人未満か、人数は多いが日時がある（packages/meter の level）。理由に合う文を出す */}
          <p>{t(now.level === 'yellow' && (now.k ?? 0) >= 20 ? 'meter.level.yellowDate' : `meter.level.${now.level}`)}</p>
          {clues.some((c) => c.kind === 'name' && c.counted) && <p className="meter-stale">{t('meter.name')}</p>}
          {stale && <p className="meter-stale">{t('meter.ai.stale')}</p>}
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
              {(c.maybeOther || !c.counted || c.kind === 'name') && (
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
                <q className="from">{r.rewrite.quote}</q> → {r.rewrite.replacement === '' ? <span className="to">{t('meter.rewrite.deleted')}</span> : <q className="to">{r.rewrite.replacement}</q>}{' '}
                <span className="kind">{t('meter.rewrite.after', { people: people(r.k, table.total, dated([...cluesOf(r.text, assist, notMe), ...r.kept])) })}</span>{' '}
                <button type="button" className="link" onClick={() => { setCarried([...carryClues(r.text, carried), ...r.kept]); onRewrite(r.text) }}>
                  {r.rewrite.replacement === '' ? t('meter.rewrite.delete') : t('meter.rewrite.use')}
                </button>
              </li>
            ))}
          </ul>
          {all && table && (
            <p>
              <span className="kind">{t('meter.rewrite.allAfter', { people: people(all.k, table.total, dated([...cluesOf(all.text, assist, notMe), ...all.kept])) })}</span>{' '}
              <button type="button" className="link" onClick={() => { setCarried([...carryClues(all.text, carried), ...all.kept]); onRewrite(all.text) }}>
                {t('meter.rewrite.useAll')}
              </button>
            </p>
          )}
        </div>
      )}
      {assist && !stale && rewrites.length === 0 && <p className="note">{t('meter.ai.done')}</p>}
      {saved && !assist && (
        <div className="ai-ask">
          <button type="button" className="primary" onClick={onSaved}>{t('meter.saved.button')}</button>
          <p className="note">{t('meter.saved.note')}</p>
        </div>
      )}
      <div className="ai-ask">
        <button type="button" className={stale ? 'primary' : 'secondary'} onClick={onAsk} disabled={aiBusy}>
          {aiBusy ? t('meter.ai.busy') : stale ? t('meter.ai.recheck') : assist ? t(fromSaved ? 'meter.saved.askLive' : 'meter.ai.again') : t('meter.ai.button')}
        </button>
        {/* この section が aria-live なので、出たときに読み上げられる */}
        {fresh && <p className="ai-fresh">{t('meter.ai.fresh')}</p>}
        <p className="note">{t('meter.ai.note')}</p>
        {aiError !== null && <p className="error">{errorMessage(aiError)}</p>}
      </div>
      <p className="note">{t('meter.note')}</p>
    </section>
  )
}

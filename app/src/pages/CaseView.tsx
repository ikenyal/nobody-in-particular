import { useState, type ReactNode } from 'react'
import { useI18n } from '../i18n'
import { caseRef, type OpenedCase } from '../lib/cases'

interface Props {
  c: OpenedCase
  /** true なら1行にたたんで出し、開いたときだけ中身と children（やり取り）を描く */
  collapsible?: boolean
  /** 開いたときに中身を取り出す（担当者：このときサーバーに閲覧の記録が残る）。最初に開いたときだけ呼ぶ */
  load?: () => Promise<OpenedCase>
  /** 1行目の終わりに足す印（担当者：いちばん近い期限） */
  badge?: ReactNode
  children?: ReactNode
}

export default function CaseView({ c: listed, collapsible = false, load, badge, children }: Props) {
  const { t, locale, errorMessage } = useI18n()
  const [open, setOpen] = useState(!collapsible)
  const [loaded, setLoaded] = useState<OpenedCase | null>(load ? null : listed)
  const [loadError, setLoadError] = useState<unknown>(null)
  const [loading, setLoading] = useState(false)
  const c = loaded ?? listed

  const onToggle = (isOpen: boolean) => {
    setOpen(isOpen)
    if (isOpen && load && !loaded && !loading) {
      setLoading(true)
      setLoadError(null)
      load()
        .then(setLoaded, setLoadError)
        .finally(() => setLoading(false))
    }
  }

  const head = (
    <>
      <code className="caseref" title={c.id}>{t('case.ref', { ref: caseRef(c.id) })}</code>
      <span className="tag">{t(`kind.${c.kind}` as 'kind.other')}</span>
      <span className="tag">{t(`status.${c.status}` as 'status.new')}</span>
      <time dateTime={c.createdAt}>{new Date(c.createdAt).toLocaleString(locale)}</time>
      {c.scope && <span className="scope">{t('case.scope', { scope: t(`scope.${c.scope}`) })}</span>}
      {badge}
    </>
  )

  const body = loadError !== null ? (
    <p className="error" role="alert">{errorMessage(loadError)}</p>
  ) : !loaded ? (
    <p>{t('common.loading')}</p>
  ) : c.failed ? (
    <p className="error">{t(c.failed)}</p>
  ) : (
    <>
      {c.summary && (
        <p>
          <strong>{t('case.summary')}</strong> {c.summary}
        </p>
      )}
      {c.body !== null && <p className="body">{c.body}</p>}
      <p className="meta">
        {c.reporterName
          ? t('case.reporter', { name: c.reporterName })
          : c.scope === 'full'
            ? t('case.reporter.none')
            : t('case.reporter.hidden')}
      </p>
      {children}
    </>
  )

  if (!collapsible) {
    return (
      <article className="case">
        <header>{head}</header>
        {body}
      </article>
    )
  }
  // <details> の中身は閉じていても描かれるので、開いたときだけ描く（やり取りの読み込みも開いたときだけ）
  return (
    <details className="case" open={open} onToggle={(e) => onToggle(e.currentTarget.open)}>
      <summary>{head}</summary>
      {open && body}
    </details>
  )
}

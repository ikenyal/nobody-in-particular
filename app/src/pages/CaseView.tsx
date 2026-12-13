import { useState, type ReactNode } from 'react'
import { useI18n } from '../i18n'
import { caseRef, type OpenedCase } from '../lib/cases'

interface Props {
  c: OpenedCase
  /** true なら1行にたたんで出し、開いたときだけ中身と children（やり取り）を描く */
  collapsible?: boolean
  children?: ReactNode
}

export default function CaseView({ c, collapsible = false, children }: Props) {
  const { t, locale } = useI18n()
  const [open, setOpen] = useState(!collapsible)

  const head = (
    <>
      <code className="caseref" title={c.id}>{t('case.ref', { ref: caseRef(c.id) })}</code>
      <span className="tag">{t(`kind.${c.kind}` as 'kind.other')}</span>
      <span className="tag">{t(`status.${c.status}` as 'status.new')}</span>
      <time dateTime={c.createdAt}>{new Date(c.createdAt).toLocaleString(locale)}</time>
      {c.scope && <span className="scope">{t('case.scope', { scope: t(`scope.${c.scope}`) })}</span>}
    </>
  )

  const body = c.failed ? (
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
    <details className="case" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>{head}</summary>
      {open && body}
    </details>
  )
}

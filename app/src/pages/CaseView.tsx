import { useI18n } from '../i18n'
import type { ReactNode } from 'react'
import type { OpenedCase } from '../lib/cases'

export default function CaseView({ c, children }: { c: OpenedCase; children?: ReactNode }) {
  const { t, locale } = useI18n()
  return (
    <article className="case">
      <header>
        {/* 案件番号：案件 ID の先頭8文字。報告者と担当者が同じ案件を指しているか、口頭や文面で照らし合わせる用 */}
        <code className="caseref" title={c.id}>{t('case.ref', { ref: c.id.slice(0, 8).toUpperCase() })}</code>
        <span className="tag">{t(`kind.${c.kind}` as 'kind.other')}</span>
        <span className="tag">{t(`status.${c.status}` as 'status.new')}</span>
        <time dateTime={c.createdAt}>{new Date(c.createdAt).toLocaleString(locale)}</time>
        {c.scope && <span className="scope">{t('case.scope', { scope: t(`scope.${c.scope}`) })}</span>}
      </header>
      {c.failed ? (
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
      )}
    </article>
  )
}

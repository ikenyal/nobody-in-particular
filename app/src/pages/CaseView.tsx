import { kindLabel, statusLabel, type OpenedCase } from '../lib/cases'

const SCOPE_LABEL = { full: '全文', redacted: '名前を伏せる', summary: '要約だけ' } as const

export default function CaseView({ c }: { c: OpenedCase }) {
  return (
    <article className="case">
      <header>
        <span className="tag">{kindLabel(c.kind)}</span>
        <span className="tag">{statusLabel(c.status)}</span>
        <time dateTime={c.createdAt}>{new Date(c.createdAt).toLocaleString('ja-JP')}</time>
        {c.scope && <span className="scope">見せる範囲：{SCOPE_LABEL[c.scope]}</span>}
      </header>
      {c.failed ? (
        <p className="error">{c.failed}</p>
      ) : (
        <>
          {c.summary && <p><strong>要約：</strong>{c.summary}</p>}
          {c.body !== null && <p className="body">{c.body}</p>}
          <p className="meta">報告者：{c.reporterName ?? (c.scope === 'full' ? '名前は出していません' : '（見せる範囲の外）')}</p>
        </>
      )}
    </article>
  )
}

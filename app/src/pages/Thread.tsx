import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useI18n } from '../i18n'
import type { Message } from '../lib/cases'

interface Props {
  viewer: 'reporter' | 'staff'
  /** 担当者が見ているとき、自分の ID（自分の書いたものを「あなた」と出す） */
  selfId?: string
  load: () => Promise<Message[]>
  post: (text: string) => Promise<void>
}

export default function Thread({ viewer, selfId, load, post }: Props) {
  const { t, locale, errorMessage } = useI18n()
  const [messages, setMessages] = useState<Message[] | null>(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const refresh = useCallback(() => load().then(setMessages, setError), [load])
  useEffect(() => {
    refresh()
  }, [refresh])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await post(text.trim())
      setText('')
      await refresh()
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  const who = (m: Message) => {
    if (viewer === 'reporter') return m.sender === 'reporter' ? t('thread.from.you') : t('thread.from.staff')
    if (m.sender === 'staff' && m.authorId === selfId) return t('thread.from.you')
    return m.sender === 'reporter' ? t('thread.from.reporter') : t('thread.from.staff')
  }

  return (
    <section className="thread">
      <h3>{t('thread.title')}</h3>
      {messages === null && error === null && <p>{t('common.loading')}</p>}
      {messages?.length === 0 && <p className="meta">{t('thread.empty')}</p>}
      {messages && messages.length > 0 && (
        <ol>
          {messages.map((m) => (
            <li key={m.id} className={m.sender}>
              <span className="meta">
                {who(m)} · <time dateTime={m.createdAt}>{new Date(m.createdAt).toLocaleString(locale)}</time>
              </span>
              <p className="body">{m.text ?? t('thread.unreadable')}</p>
            </li>
          ))}
        </ol>
      )}
      <form onSubmit={onSubmit}>
        <label>
          {t('thread.label')}
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={10000} required />
        </label>
        <p className="note">{t(viewer === 'reporter' ? 'thread.note.reporter' : 'thread.note.staff')}</p>
        {error !== null && <p className="error" role="alert">{errorMessage(error)}</p>}
        <button type="submit" disabled={busy || text.trim().length === 0}>{busy ? t('thread.sending') : t('thread.send')}</button>
      </form>
    </section>
  )
}

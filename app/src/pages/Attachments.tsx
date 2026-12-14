import { useEffect, useState } from 'react'
import { useI18n } from '../i18n'
import { MAX_ATTACHMENTS, loadAttachmentList, loadMyAttachments, openAttachment, prepareImage, type AttachmentInfo, type Cleaned } from '../lib/attachments'
import type { OpenedCase, ReporterCase } from '../lib/cases'

/** 通報する画面：画像を選ぶと、このブラウザの中で撮影情報を消してから一覧に並べる */
export function AttachPicker({ images, onChange }: { images: Cleaned[]; onChange: (next: Cleaned[]) => void }) {
  const { t, errorMessage } = useI18n()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [urls, setUrls] = useState<string[]>([])

  // 表示用の URL は、このブラウザの中の画像（撮影情報を消した後のもの）。
  // blob: の URL は作ったら解放が要る外部の資源なので、作るのも解放するのも effect で行う
  // （useMemo で作ると、StrictMode で effect の後片付けが先に走って URL が無効になる）
  useEffect(() => {
    const u = images.map((i) => URL.createObjectURL(new Blob([i.bytes as BlobPart], { type: 'image/jpeg' })))
    // oxlint-disable-next-line react/set-state-in-effect
    setUrls(u)
    return () => u.forEach((x) => URL.revokeObjectURL(x))
  }, [images])

  async function onFiles(files: FileList | null) {
    if (!files) return
    setBusy(true)
    setError(null)
    const next = [...images]
    try {
      for (const f of Array.from(files)) {
        if (next.length >= MAX_ATTACHMENTS) {
          setError(new Error(t('attach.err.tooMany', { n: String(MAX_ATTACHMENTS) })))
          break
        }
        next.push(await prepareImage(f))
      }
    } catch (e) {
      setError(e)
    } finally {
      onChange(next)
      setBusy(false)
    }
  }

  return (
    <fieldset className="attach">
      <legend>{t('attach.title')}</legend>
      <p className="note">{t('attach.note', { n: String(MAX_ATTACHMENTS) })}</p>
      {images.length < MAX_ATTACHMENTS && (
        <label className="file-pick">
          <input type="file" accept="image/*" multiple disabled={busy} onChange={(e) => { void onFiles(e.target.files); e.target.value = '' }} />
          <span>{t('attach.choose')}</span>
        </label>
      )}
      {busy && <p>{t('attach.cleaning')}</p>}
      {error !== null && <p className="error" role="alert">{errorMessage(error)}</p>}
      <ul className="attach-list">
        {images.map((img, i) => (
          <li key={i}>
            {urls[i] && <img src={urls[i]} alt={t('attach.alt', { n: String(i + 1) })} />}
            <div>
              <p className="attach-removed">{removedText(t, img)}</p>
              <p className="meta">{t('attach.size', { w: String(img.width), h: String(img.height), kb: String(Math.round(img.bytes.length / 1024)) })}</p>
              <button type="button" className="link" onClick={() => onChange(images.filter((_, j) => j !== i))}>{t('attach.remove')}</button>
            </div>
          </li>
        ))}
      </ul>
    </fieldset>
  )
}

function removedText(t: ReturnType<typeof useI18n>['t'], img: Cleaned): string {
  const r = img.removed
  const parts = [r.gps && t('attach.removed.gps'), r.camera && t('attach.removed.camera'), r.datetime && t('attach.removed.datetime')].filter(Boolean) as string[]
  if (parts.length > 0) return t('attach.removed.list', { what: parts.join(t('attach.removed.sep')) })
  if (r.exif || r.other || r.unknown) return t('attach.removed.some')
  return t('attach.removed.none')
}

/** 担当者：添付の一覧。1枚ずつ開く（開くたびに操作履歴に残る） */
export function StaffAttachments({ c }: { c: OpenedCase }) {
  const { t, locale, errorMessage } = useI18n()
  const [list, setList] = useState<AttachmentInfo[] | null>(null)
  const [shown, setShown] = useState<Record<string, string>>({})
  const [error, setError] = useState<unknown>(null)

  useEffect(() => {
    let alive = true
    loadAttachmentList(c).then((l) => alive && setList(l), (e) => alive && setError(e))
    return () => {
      alive = false
    }
  }, [c])
  useEffect(() => () => Object.values(shown).forEach((u) => URL.revokeObjectURL(u)), [shown])

  if (list === null || list.length === 0) return error !== null ? <p className="error">{errorMessage(error)}</p> : null
  return (
    <section className="attach">
      <h3>{t('attach.staff.title', { n: String(list.length) })}</h3>
      <p className="meta">{t('attach.staff.note')}</p>
      <ul className="attach-list">
        {list.map((a, i) => (
          <li key={a.id}>
            {shown[a.id] ? (
              <img src={shown[a.id]} alt={t('attach.alt', { n: String(i + 1) })} />
            ) : (
              <button type="button" onClick={() => openAttachment(c, a.id).then((u) => setShown((s) => ({ ...s, [a.id]: u })), setError)}>
                {t('attach.staff.open', { n: String(i + 1) })}
              </button>
            )}
            <p className="meta">{t('attach.staff.meta', { kb: String(Math.round(a.size / 1024)), at: new Date(a.createdAt).toLocaleString(locale) })}</p>
          </li>
        ))}
      </ul>
      {error !== null && <p className="error" role="alert">{errorMessage(error)}</p>}
    </section>
  )
}

/** 報告者：自分が添付した写真（受付番号とパスワードで開いたときに、このブラウザの中で復号する） */
export function MyAttachments({ c }: { c: ReporterCase }) {
  const { t, errorMessage } = useI18n()
  const [list, setList] = useState<{ id: string; url: string }[] | null>(null)
  const [error, setError] = useState<unknown>(null)
  useEffect(() => {
    let alive = true
    let made: { url: string }[] = []
    loadMyAttachments(c).then((l) => { made = l; if (alive) setList(l) }, (e) => alive && setError(e))
    return () => {
      alive = false
      made.forEach((x) => URL.revokeObjectURL(x.url))
    }
  }, [c])
  if (error !== null) return <p className="error">{errorMessage(error)}</p>
  if (!list || list.length === 0) return null
  return (
    <section className="attach">
      <h3>{t('attach.mine.title')}</h3>
      <ul className="attach-list">
        {list.map((a, i) => (
          <li key={a.id}><img src={a.url} alt={t('attach.alt', { n: String(i + 1) })} /></li>
        ))}
      </ul>
    </section>
  )
}

import { useEffect, useState } from 'react'
import { useI18n } from '../i18n'

/** 報告者に「窓口の担当者が最初に開いた日時」だけを出す（誰が開いたかは出さない）。 */
export default function ReporterSeen({ load }: { load: () => Promise<string | null> }) {
  const { t, locale } = useI18n()
  const [seen, setSeen] = useState<string | null | undefined>(undefined)

  useEffect(() => {
    let alive = true
    load().then(
      (v) => alive && setSeen(v),
      () => alive && setSeen(undefined),
    )
    return () => {
      alive = false
    }
    // 開いたときに1回だけ読む
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (seen === undefined) return null
  return (
    <p className="meta" data-testid="reporter-seen">
      {seen ? t('seen.at', { at: new Date(seen).toLocaleString(locale) }) : t('seen.not')}
    </p>
  )
}

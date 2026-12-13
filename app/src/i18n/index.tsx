import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { UserError } from './errors'
import { en, ja, type MessageKey } from './messages'

export type Lang = 'en' | 'ja'
const DICTS: Record<Lang, Record<MessageKey, string>> = { en, ja }
const STORE_KEY = 'nip.lang'

// 既定は英語。?lang=ja で開くか、切り替えると覚える（覚えるのは言語だけ）。
function initialLang(): Lang {
  const q = new URLSearchParams(location.search).get('lang')
  if (q === 'en' || q === 'ja') {
    localStorage.setItem(STORE_KEY, q)
    return q
  }
  const saved = localStorage.getItem(STORE_KEY)
  return saved === 'ja' ? 'ja' : 'en'
}

type Vars = Record<string, string>
interface I18n {
  lang: Lang
  setLang: (l: Lang) => void
  t: (key: MessageKey, vars?: Vars) => string
  /** 例外を今の言語の1行にする（UserError はキーで引き、それ以外はそのまま出す） */
  errorMessage: (e: unknown) => string
  locale: string
}

const Ctx = createContext<I18n | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang)
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])
  const setLang = useCallback((l: Lang) => {
    localStorage.setItem(STORE_KEY, l)
    setLangState(l)
  }, [])
  const value = useMemo<I18n>(() => {
    const dict = DICTS[lang]
    const t = (key: MessageKey, vars?: Vars) =>
      dict[key].replace(/\{(\w+)\}/g, (m, name: string) => vars?.[name] ?? m)
    return {
      lang,
      setLang,
      t,
      errorMessage: (e) => (e instanceof UserError ? t(e.key) : e instanceof Error && e.message ? e.message : t('err.unknown')),
      locale: lang === 'ja' ? 'ja-JP' : 'en-US',
    }
  }, [lang, setLang])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

// oxlint-disable-next-line react/only-export-components
export function useI18n(): I18n {
  const v = useContext(Ctx)
  if (!v) throw new Error('useI18n needs <I18nProvider>')
  return v
}

import { NavLink, Route, Routes, useLocation } from 'react-router'
import { useI18n } from './i18n'
import { backendConfigured } from './lib/backend'
import Home from './pages/Home'
import Report from './pages/Report'
import Status from './pages/Status'
import Staff from './pages/Staff'
import Exec from './pages/Exec'
import Try from './pages/Try'

export default function App() {
  const { t, lang, setLang } = useI18n()
  // ヘッダーで今いる画面をもう一度押したとき（受け付けた後に「報告する」など）も、入力を空にして開き直す
  const { key } = useLocation()
  return (
    <>
      <header className="site">
        <NavLink to="/" className="brand">{t('app.name')}</NavLink>
        <nav>
          <NavLink to="/try?tour=1">{t('nav.try')}</NavLink>
          <NavLink to="/report">{t('nav.report')}</NavLink>
          <NavLink to="/status">{t('nav.status')}</NavLink>
          <NavLink to="/staff">{t('nav.staff')}</NavLink>
          <NavLink to="/exec">{t('nav.exec')}</NavLink>
        </nav>
        <button
          type="button"
          className="lang"
          lang={lang === 'en' ? 'ja' : 'en'}
          title={t('lang.switchLabel')}
          onClick={() => setLang(lang === 'en' ? 'ja' : 'en')}
        >
          {t('lang.switch')}
        </button>
      </header>
      <main>
        {!backendConfigured && <p className="error">{t('app.noBackend')}</p>}
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/report" element={<Report key={key} />} />
          <Route path="/status" element={<Status key={key} />} />
          <Route path="/staff" element={<Staff />} />
          <Route path="/exec" element={<Exec />} />
          <Route path="/try" element={<Try />} />
          <Route path="*" element={<p>{t('app.notFound')}</p>} />
        </Routes>
      </main>
      <footer className="site">{t('app.footer')}</footer>
    </>
  )
}

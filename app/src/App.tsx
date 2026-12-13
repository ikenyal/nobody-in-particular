import { NavLink, Route, Routes, useLocation } from 'react-router'
import { backendConfigured } from './lib/backend'
import Home from './pages/Home'
import Report from './pages/Report'
import Status from './pages/Status'
import Staff from './pages/Staff'

export default function App() {
  // ヘッダーで今いる画面をもう一度押したとき（受け付けた後に「報告する」など）も、入力を空にして開き直す
  const { key } = useLocation()
  return (
    <>
      <header className="site">
        <NavLink to="/" className="brand">Nobody in Particular</NavLink>
        <nav>
          <NavLink to="/report">報告する</NavLink>
          <NavLink to="/status">自分の報告を見る</NavLink>
          <NavLink to="/staff">窓口の担当者</NavLink>
        </nav>
      </header>
      <main>
        {!backendConfigured && <p className="error">バックエンドの設定がありません（AMPLIFY_BACKEND_URL）。</p>}
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/report" element={<Report key={key} />} />
          <Route path="/status" element={<Status key={key} />} />
          <Route path="/staff" element={<Staff />} />
          <Route path="*" element={<p>ページが見つかりません。</p>} />
        </Routes>
      </main>
      <footer className="site">架空の会社のデモです。実在の人・会社の情報は入れないでください。</footer>
    </>
  )
}

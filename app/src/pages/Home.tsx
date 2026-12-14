import { Link } from 'react-router'
import { useI18n } from '../i18n'

export default function Home() {
  const { t } = useI18n()
  return (
    <>
      <h1>{t('home.title')}</h1>
      <p>{t('home.lead')}</p>
      <p>
        <Link className="try-cta" to="/try?tour=1">{t('home.try')}</Link>
      </p>
      <div className="cards">
        <Link className="card" to="/report">
          <strong>{t('home.report.title')}</strong>
          <span>{t('home.report.body')}</span>
        </Link>
        <Link className="card" to="/status">
          <strong>{t('home.status.title')}</strong>
          <span>{t('home.status.body')}</span>
        </Link>
        <Link className="card" to="/staff">
          <strong>{t('home.staff.title')}</strong>
          <span>{t('home.staff.body')}</span>
        </Link>
        <Link className="card" to="/exec">
          <strong>{t('home.exec.title')}</strong>
          <span>{t('home.exec.body')}</span>
        </Link>
      </div>
    </>
  )
}

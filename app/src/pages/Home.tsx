import { Link } from 'react-router'

export default function Home() {
  return (
    <>
      <h1>名前を出さずに、報告する</h1>
      <p>
        書いた内容は、このブラウザの中で暗号化してから送ります。サーバーにあるのは暗号文だけで、
        読めるのは届け先の窓口の担当者と、報告したあなただけです。
      </p>
      <div className="cards">
        <Link className="card" to="/report">
          <strong>報告する</strong>
          <span>ログインは要りません。出すと受付番号と合言葉が出ます。</span>
        </Link>
        <Link className="card" to="/status">
          <strong>自分の報告を見る</strong>
          <span>受付番号と合言葉で、状況と中身を確かめます。</span>
        </Link>
        <Link className="card" to="/staff">
          <strong>窓口の担当者</strong>
          <span>ログインして、自分に届いた案件だけを開きます。</span>
        </Link>
      </div>
    </>
  )
}

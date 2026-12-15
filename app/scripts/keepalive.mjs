// 無料プランのバックエンドは7日使われないと止まる。1日1回、DB を1回だけ読んで止まらないようにする。
//   node scripts/keepalive.mjs [画面の URL]
// - 接続先と公開用の鍵は、公開している画面の JS から毎回読む（リポジトリに置かない。デプロイで鍵が変わっても動く）
// - 読むのは meter_table（架空の組織図の人数表。だれでも読める）だけ。通報・操作履歴・AI には触れない
// - 画面を開くだけでは CDN が答えて DB に届かないので、返った人数まで確かめる。だめなら 1 で終わり、GitHub が失敗を知らせる
const site = new URL(process.argv[2] ?? 'https://preview-isdf--nobody-in-particular.amplify.app')
const TRIES = 4
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function get(url, init) {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(30_000) })
  if (!r.ok) throw new Error(`${new URL(url).pathname} が ${r.status} を返した`)
  return r
}

async function once() {
  const html = await (await get(site)).text()
  const asset = html.match(/<script[^>]+src="(\/assets\/[^"]+\.js)"/)?.[1]
  if (!asset) throw new Error('画面の JS が見つからない')
  const js = await (await get(new URL(asset, site))).text()
  const url = js.match(/https:\/\/[a-z0-9-]+\.backend\.amplify\.app/)?.[0]
  const key = js.match(/eyJ[\w-]+\.[\w-]+\.[\w-]+/)?.[0]
  if (!url || !key) throw new Error('接続先か公開用の鍵が、画面の JS に見つからない')
  const table = await (await get(`${url}/rest/rpc/meter_table`, {
    method: 'POST',
    headers: { apikey: key, 'content-type': 'application/json' },
    body: '{}',
  })).json()
  if (table?.total !== 120) throw new Error('人数表の中身が想定と違う')
  return table.total
}

for (let i = 1; ; i++) {
  try {
    console.log(`OK：DB が答えた（架空の組織図 ${await once()}人）`)
    break
  } catch (e) {
    console.error(`${i}回目：${e.message}`)
    if (i === TRIES) {
      console.error('バックエンドが止まっているかもしれない。aws amplifygen3 app get で状態を見て、PAUSED なら aws amplifygen3 backend resume')
      process.exit(1)
    }
    await sleep(15_000 * i)
  }
}

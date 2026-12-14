// 名前（名乗り）の規則を、6セット180件で確かめる。node eval/names.mjs
// - 拾えたか：本文に書いた人の名前がある件（正解の writer_name）で、規則がその名前を拾うか
// - 誤検知：名前の無い件と、名前を伏せた後の本文で、規則が名前を拾ってしまうか
// 名前の規則は、セットの文を見る前に書いた例で作った（測定のための調整はしていない）
import { readFileSync } from 'node:fs'
import { extractByRules } from '@nip/meter'

const files = ['cases.json', 'cases-v2.json', 'cases-v3.json', 'cases-v4.json', 'cases-v5.json', 'cases-v6.json']
let withName = 0, found = 0, fp = 0, fpRedacted = 0, total = 0
const misses = [], fps = []
for (const f of files) {
  for (const c of JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8')).cases) {
    total++
    const names = extractByRules(c.text).filter((x) => x.kind === 'name').map((x) => x.quote)
    if (c.writer_name) {
      withName++
      if (names.some((n) => c.writer_name.includes(n) || n.includes(c.writer_name))) found++
      else misses.push(`${c.id}「${c.writer_name}」`)
      const red = c.text.split(c.writer_name).join(c.lang === 'ja' ? '［名前］' : '[name]')
      const left = extractByRules(red).filter((x) => x.kind === 'name').map((x) => x.quote)
      if (left.length) { fpRedacted++; fps.push(`${c.id}（伏せた後）${left.join('・')}`) }
    } else if (names.length) { fp++; fps.push(`${c.id} ${names.join('・')}`) }
  }
}
console.log(`名前のある件：${withName}、規則が拾えた：${found}/${withName}${misses.length ? `（見落とし ${misses.join(' ')}）` : ''}`)
console.log(`名前の無い件で名前と誤検知：${fp}/${total - withName}、伏せた後に誤検知：${fpRedacted}/${withName}${fps.length ? `（${fps.join(' ')}）` : ''}`)

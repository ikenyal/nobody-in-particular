// スライドと YouTube 用のサムネイルを撮る：node slides.mjs
import { openBrowser } from './cdp.mjs'
import { resolve } from 'node:path'
import { mkdirSync } from 'node:fs'
mkdirSync('out', { recursive: true })
const p = await openBrowser({ port: 9335 })
for (const id of ['cover', 'title', 'problem', 'law', 'keys', 'tests', 'cost', 'close']) {
  await p.goto(`file://${resolve('slides/slides.html')}?s=${id}`, 600)
  await p.shot(`shots/s-${id}.png`)
}
await p.goto(`file://${resolve('slides/thumbnail.html')}`, 600)
await p.shot('out/thumbnail.png') // 1920×1080（YouTube の 16:9）
await p.close()

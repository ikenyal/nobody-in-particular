// スライドを撮る：node slides.mjs
import { openBrowser } from './cdp.mjs'
import { resolve } from 'node:path'
const p = await openBrowser({ port: 9335 })
for (const id of ['title', 'problem', 'keys', 'tests', 'close']) {
  await p.goto(`file://${resolve('slides/slides.html')}?s=${id}`, 800)
  await p.shot(`shots/s-${id}.png`)
}
await p.close()

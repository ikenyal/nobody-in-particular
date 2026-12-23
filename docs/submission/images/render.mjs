// 記事に貼る画像を作る：node docs/submission/images/render.mjs（HTML を Chrome で撮る。1920×1080）
import { fileURLToPath } from 'node:url'
import { openBrowser } from '../video/cdp.mjs'
const here = new URL('.', import.meta.url)
const p = await openBrowser({ port: 9351 })
for (const [src, out] of [['three-steps', 'three-steps'], ['proof', 'agent-toolkit-proof'], ['architecture', 'architecture']]) {
  await p.goto(new URL(`${src}.html`, here).href, 600)
  await p.shot(fileURLToPath(new URL(`${out}.png`, here)))
}
await p.close()

// 動画の静止画を撮るための小さな道具。この Mac の Chrome をヘッドレスで起動し、DevTools のプロトコルで操作する（依存なし、Node 22）。
// 画面は 1280×720 を 1.5 倍で撮る（1920×1080）。扱うのは架空のデータだけ。
import { spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export async function openBrowser({ port = 9333, profileDir } = {}) {
  const dir = profileDir ?? mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), 'nip-video-'))
  const proc = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--no-first-run', '--hide-scrollbars', '--lang=en-US', 'about:blank'], { stdio: 'ignore', env: { ...process.env, LANG: 'en_US.UTF-8', LC_ALL: 'en_US.UTF-8', LANGUAGE: 'en_US' } })
  let target
  for (let i = 0; i < 50 && !target; i++) {
    await sleep(200)
    try {
      target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page')
    } catch {}
  }
  if (!target) throw new Error('Chrome did not start')
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j })
  let id = 0
  const waiting = new Map()
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data)
    if (d.id && waiting.has(d.id)) {
      const { res, rej } = waiting.get(d.id)
      waiting.delete(d.id)
      d.error ? rej(new Error(d.error.message)) : res(d.result)
    }
  }
  const send = (method, params = {}) => new Promise((res, rej) => { const n = ++id; waiting.set(n, { res, rej }); ws.send(JSON.stringify({ id: n, method, params })) })
  await send('Page.enable')
  await send('Runtime.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1.5, mobile: false })

  const page = {
    send,
    async goto(url, waitMs = 2500) {
      await send('Page.navigate', { url })
      await sleep(waitMs)
    },
    // Runtime.evaluate：この台本に書いた決まった式だけを、ヘッドレスの撮影用ブラウザの中で動かす（外から受け取った文字は渡さない）
    async eval(expr) {
      const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? 'eval failed')
      return r.result.value
    },
    /** 見えている文字で押す（button・a・label） */
    async click(text, waitMs = 800) {
      const ok = await page.eval(`(() => { const el = [...document.querySelectorAll('button, a, label, [role=tab]')].find((e) => e.innerText.trim().startsWith(${JSON.stringify(text)})); if (!el) return false; el.scrollIntoView({ block: 'center' }); el.click(); return true })()`)
      if (!ok) throw new Error(`not found: ${text}`)
      await sleep(waitMs)
    },
    /** 要素の上端が画面の上から offset px に来るようにスクロールする */
    async scrollTo(selectorOrText, offset = 80) {
      const ok = await page.eval(`(() => {
        const q = ${JSON.stringify(selectorOrText)};
        let el = null; try { el = document.querySelector(q) } catch {}
        el = el || [...document.querySelectorAll('h1,h2,h3,legend,p,button,summary,th,label')].find((e) => e.innerText.trim().startsWith(q));
        if (!el) return false;
        window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - ${offset}); return true })()`)
      if (!ok) throw new Error(`not found: ${selectorOrText}`)
      await sleep(400)
    },
    async shot(path) {
      const { data } = await send('Page.captureScreenshot', { format: 'png' })
      writeFileSync(path, Buffer.from(data, 'base64'))
    },
    async close() {
      ws.close()
      proc.kill()
    },
  }
  return page
}

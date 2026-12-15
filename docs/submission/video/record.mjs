// 冒頭の録画：node record.mjs（preview の /try で、見本の文を実際に打ち、保存した言い換えを当てはめる。AI は呼ばない）
// 画面を続けて撮り、撮った時刻どおりに並べて動画にする（早送り・差し替えはしない）。矢印だけは、押す所が分かるように重ねている
// 出力：shots/rec-type.mp4（打つ→赤）、rec-accept.mp4（言い換えを出して使う→人数が増える）
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { openBrowser } from './cdp.mjs'

const URL = 'https://preview-isdf--nobody-in-particular.amplify.app/try?tour=1'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const p = await openBrowser({ port: 9341 })
await p.goto(URL, 3500)
const sample = await p.eval(`document.querySelector('textarea').value`)
await p.eval(`(() => { const ns = 'http://www.w3.org/2000/svg', c = document.createElementNS(ns, 'svg'), a = document.createElementNS(ns, 'path'); c.id = 'rec-cursor'
for (const [k, v] of Object.entries({ width: 26, height: 30, viewBox: '0 0 26 30' })) c.setAttribute(k, v)
for (const [k, v] of Object.entries({ d: 'M3 2v22l6-5 4 9 4-2-4-9h8z', fill: '#111', stroke: '#fff', 'stroke-width': 2 })) a.setAttribute(k, v)
c.append(a); Object.assign(c.style, { position: 'fixed', zIndex: 99999, pointerEvents: 'none', left: '1050px', top: '600px', transition: 'left .55s ease, top .55s ease' })
document.body.append(c) })()`)
await p.eval(`(() => { const t = document.querySelector('textarea'); t.focus(); t.select() })()`)
await p.send('Input.insertText', { text: ' ' })
await p.eval(`document.querySelector('textarea').select()`)
await p.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Delete', windowsVirtualKeyCode: 46 })
await p.scrollTo('What happened', 40)

let frames = []
let on = false
let dir = ''
async function loop() {
  while (on) {
    const at = performance.now()
    const f = `${String(frames.length).padStart(4, '0')}.png`
    await p.shot(`${dir}/${f}`)
    frames.push([f, at])
  }
}
async function record(name, act) {
  dir = `out/${name}`
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  frames = []
  on = true
  const l = loop()
  await act()
  on = false
  await l
  const end = performance.now()
  writeFileSync(`${dir}/list.txt`, frames.map(([f, at], i) => `file '${f}'\nduration ${(((frames[i + 1]?.[1] ?? end) - at) / 1000).toFixed(4)}`).join('\n') + `\nfile '${frames.at(-1)[0]}'\n`)
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', `${dir}/list.txt`, '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-crf', '14', `shots/${name}.mp4`])
  console.log(name, `${((end - frames[0][1]) / 1000).toFixed(1)}s`, `${frames.length} frames`, await p.eval(`document.querySelector('.meter-k')?.innerText`))
}
/** 矢印を動かしてから押す */
async function press(text) {
  const at = () => p.eval(`(() => { const r = [...document.querySelectorAll('button')].find((e) => e.innerText.trim().startsWith(${JSON.stringify(text)})).getBoundingClientRect(); const c = document.getElementById('rec-cursor'); c.style.left = (r.left + r.width / 2) + 'px'; c.style.top = (r.top + r.height / 2) + 'px'; })()`)
  await at()
  await sleep(600)
  await at() // スクロールが終わってからの位置に合わせる
  await sleep(150)
  await p.eval(`[...document.querySelectorAll('button')].find((e) => e.innerText.trim().startsWith(${JSON.stringify(text)})).click()`)
  await sleep(300)
}
const glide = (text, off) => p.eval(`(() => { const e = [...document.querySelectorAll('h2,h3,label,button')].find((x) => x.innerText.trim().startsWith(${JSON.stringify(text)})); window.scrollTo({ top: e.getBoundingClientRect().top + window.scrollY - ${off}, behavior: 'smooth' }) })()`)

await record('rec-type', async () => {
  await sleep(300)
  for (const ch of sample) { await p.send('Input.insertText', { text: ch }); await sleep(45) }
  await sleep(600)
})
if ((await p.eval(`document.querySelector('textarea').value`)) !== sample) throw new Error('typed text differs from the sample')
await record('rec-accept', async () => {
  await glide('Show a safer wording', 420)
  await sleep(350)
  await press('Show a safer wording')
  await glide('Wordings that make it harder', 200)
  await sleep(700)
  await press('Use this wording')
  await glide('What happened', 40)
  await sleep(3500)
})
await p.close()

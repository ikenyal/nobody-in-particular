// アプリの画面を撮る：node capture.mjs（preview の /try。架空の見本文だけ。AI の確認を1回押す）
import { openBrowser } from './cdp.mjs'
const URL = 'https://preview-isdf--nobody-in-particular.amplify.app/try?tour=1'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const p = await openBrowser()
const log = (...a) => console.log(...a)
await p.goto(URL, 3500)

await p.scrollTo('What happened', 40)
await p.shot('shots/01a-red.png')
log('01a', await p.eval(`document.querySelector('.meter-k')?.innerText`))

await p.click('Check with AI for clues the rules missed', 500)
for (let i = 0; i < 30; i++) {
  if (await p.eval(`!![...document.querySelectorAll('button')].find((b) => b.innerText.startsWith('Use all of these wordings') || b.innerText.startsWith('Use this wording'))`)) break
  await sleep(500)
}
await p.scrollTo('Wordings that make it harder', 60)
await p.shot('shots/01b-rewrites.png')
log('01b', await p.eval(`[...document.querySelectorAll('button')].map((b) => b.innerText).filter((t) => t.startsWith('Use')).join(' | ')`))

const all = await p.eval(`!![...document.querySelectorAll('button')].find((b) => b.innerText.startsWith('Use all of these wordings'))`)
await p.click(all ? 'Use all of these wordings' : 'Use this wording', 1500)
await p.scrollTo('What happened', 40)
await p.shot('shots/01c-after.png')
log('01c', await p.eval(`document.querySelector('.meter-k')?.innerText`), await p.eval(`document.querySelector('textarea')?.value`))

await p.click('Send as practice', 2500)

await p.click('2. Intake staff', 1500)
await p.scrollTo('What the database holds', 30)
await p.shot('shots/04-db.png')
await p.click('Open the case', 2500)
await p.scrollTo('What the assigned intake member sees', 30)
await p.shot('shots/05a-opened.png')
log('05 headings', await p.eval(`[...document.querySelectorAll('h1,h2,h3,legend,summary')].map((h) => h.innerText).join(' | ')`))
for (const h of ['Deadlines', 'Access log']) {
  try { await p.scrollTo(h, 60); await p.shot(`shots/05-${h.replace(' ', '-').toLowerCase()}.png`) } catch (e) { log('skip', h, e.message) }
}
await p.click('3. Executive', 1500)
await p.scrollTo('.exec', 120).catch(() => p.eval('window.scrollTo(0, 500)'))
await p.shot('shots/06-exec.png')
log('06', (await p.eval(`document.querySelector('main')?.innerText`))?.slice(0, 200))
await p.close()

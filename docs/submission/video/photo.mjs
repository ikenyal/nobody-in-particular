// 通報の画面で、ページの中で作った架空の写真（位置・機種・日時のタグ入り）を選んだところを撮る。送信はしない
import { openBrowser } from './cdp.mjs'
const p = await openBrowser({ port: 9336 })
await p.goto('https://preview-isdf--nobody-in-particular.amplify.app/report', 3500)
await p.eval(`(async () => {
  const c = new OffscreenCanvas(3000, 2000); const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 3000, 2000); g.addColorStop(0, '#5b8bb0'); g.addColorStop(1, '#a9c7a0'); x.fillStyle = g; x.fillRect(0, 0, 3000, 2000);
  x.fillStyle = '#6b5a45'; x.fillRect(400, 1100, 900, 600); x.fillStyle = '#fff'; x.font = '150px sans-serif'; x.fillText('fictional photo', 1300, 900);
  const base = new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg', quality: 0.9 })).arrayBuffer());
  const tags = [0x010f, 0x0110, 0x0132, 0x8825];
  const tiff = [0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, tags.length, ...tags.flatMap((t) => [t >> 8, t & 255, 0, 4, 0, 0, 0, 1, 0, 0, 0, 0]), 0, 0, 0, 0];
  const payload = [...new TextEncoder().encode('Exif'), 0, 0, ...tiff];
  const len = payload.length + 2;
  const f = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe1, len >> 8, len & 255, ...payload, ...base.slice(2)])], 'fictional.jpg', { type: 'image/jpeg' });
  const input = document.querySelector('input[type=file]'); const dt = new DataTransfer(); dt.items.add(f); input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true }));
  return true })()`)
await new Promise((r) => setTimeout(r, 3500))
await p.scrollTo('Photos (optional)', 40)
await p.shot('shots/04b-photo.png')
console.log(await p.eval(`document.querySelector('.attach-removed')?.innerText`))
await p.close()

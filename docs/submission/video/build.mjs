// 静止画と Polly の音声をつないで動画にする：node build.mjs
// 入力：scenes.json（ナレーション）、audio/<id>.mp3（Polly）、shots/*.png（capture.mjs・slides.mjs）
// 出力：out/nobody-in-particular.mp4（1920×1080、字幕トラックつき）、out/captions.srt
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'

const PAD = 0.7 // 場面の終わりの間（秒）
// 場面ごとの画面。at は場面の頭からの秒（最初は 0）。切り替えは音声の文の切れ目（silencedetect）に合わせた
const PLAN = {
  '01-meter': [{ img: '01a-red', at: 0 }, { img: '01b-rewrites', at: 10.6 }, { img: '01c-after', at: 13.9 }],
  '02-title': [{ img: 's-title', at: 0 }],
  '03-problem': [{ img: 's-problem', at: 0 }],
  '04-encrypt': [{ img: '04-db', at: 0 }, { img: '04b-photo', at: 6.1 }, { img: '01b-rewrites', at: 10.7 }],
  '05-staff': [{ img: 's-keys', at: 0 }, { img: '05b-deadline-log', at: 9.8 }],
  '06-exec': [{ img: '06-exec', at: 0 }],
  '07-tests': [{ img: 's-tests', at: 0 }],
  '08-close': [{ img: 's-close', at: 0 }],
}

const scenes = JSON.parse(readFileSync('scenes.json', 'utf8'))
const dur = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString())
mkdirSync('out/seg', { recursive: true })

const srt = []
let t0 = 0
const ts = (s) => {
  const ms = Math.round(s * 1000)
  const p = (n, w = 2) => String(n).padStart(w, '0')
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`
}
const segs = []
for (const s of scenes) {
  const audio = `audio/${s.id}.mp3`
  const a = dur(audio)
  const total = a + PAD
  const shots = PLAN[s.id]
  // 画面ごとの長さで concat の一覧を作る
  const list = shots.map((x, i) => `file '../../shots/${x.img}.png'\nduration ${((shots[i + 1]?.at ?? total) - x.at).toFixed(3)}`).join('\n') + `\nfile '../../shots/${shots.at(-1).img}.png'\n`
  writeFileSync(`out/seg/${s.id}.txt`, list)
  const out = `out/seg/${s.id}.mp4`
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'concat', '-safe', '0', '-i', `out/seg/${s.id}.txt`,
    '-i', audio,
    '-filter_complex', `[0:v]scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color=0xf8f7f4,fps=30,format=yuv420p[v];[1:a]apad=pad_dur=${PAD},aresample=48000[a]`,
    '-map', '[v]', '-map', '[a]', '-t', total.toFixed(3),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-c:a', 'aac', '-b:a', '160k', out])
  segs.push(out)
  // 字幕：文ごとに、文字数に比例して時間を割り振る
  const sentences = s.text.match(/[^.!?]+[.!?]+/g)?.map((x) => x.trim()) ?? [s.text]
  const chars = sentences.reduce((n, x) => n + x.length, 0)
  let t = t0
  for (const x of sentences) {
    const d = (a * x.length) / chars
    srt.push(`${srt.length + 1}\n${ts(t)} --> ${ts(t + d)}\n${x}\n`)
    t += d
  }
  t0 += total
}
writeFileSync('out/captions.srt', srt.join('\n'))
writeFileSync('out/seg/all.txt', segs.map((f) => `file '${f.replace('out/seg/', '')}'`).join('\n') + '\n')
execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y',
  '-f', 'concat', '-safe', '0', '-i', 'out/seg/all.txt', '-i', 'out/captions.srt',
  '-map', '0', '-map', '1', '-c', 'copy', '-c:s', 'mov_text', '-metadata:s:s:0', 'language=eng',
  '-movflags', '+faststart', 'out/nobody-in-particular.mp4'])
console.log('length', dur('out/nobody-in-particular.mp4').toFixed(1), 's')

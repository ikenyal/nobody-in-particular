// いつもの型の動画を作る：AWS_PROFILE=… node build.mjs
// - 表紙（題名を読む。約2.5秒）→ 場面。声は Amazon Polly の Brian（英国英語・generative、us-east-1）
// - 1文ずつ読ませ、前後の無音を削って 0.75 秒の間でつなぐ。字幕と画面の切り替えは、その文の音声の実際の長さに合わせる
// - 字幕は下の帯（200px）に焼き込む。この Mac の ffmpeg に文字を描く機能が無いので、帯ごと Chrome で画像にする
// - 文の頭と終わりは滑らかに消し、全体に -66dB ほどの環境音を敷く（完全な無音だと、再生機器によって声の出だしが「プツッ」と鳴る）
// - say に <speak>…</speak> を書くと、間（break）を指定できる。引用の前に間を置いて、声だけでも引用と分かるようにするのに使う
// - 音声は文ごとに audio/ に取っておく（generative は毎回少し変わるので、同じ文は作り直さない。作り直すときは scenes.json の take を変える。take があるものは圧縮の少ない ogg）
// 入力：scenes.json、shots/*.png（capture.mjs・photo.mjs・slides.mjs）と shots/rec-*.mp4（record.mjs。冒頭の録画） 出力：out/nobody-in-particular.mp4、out/captions.srt
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { openBrowser } from './cdp.mjs'

const VOICE = 'Brian'
const LEAD = 0.4
const TAIL = 0.8
const GAP = 0.75
const EDGE = 0.05
// アプリの画面の見せる所 [x, y, 幅]（1920×1080 の元の画像の中。高さは幅×880/1920）。# の後は、同じ画像の別の場所
const CROP = {
  'rec-type': [210, 94, 1500], 'rec-accept': [210, 94, 1500], '01b-rewrites': [240, 0, 1440],
  '04-db': [110, 0, 1700], '04b-photo': [240, 50, 1440], '05b-deadline-log#clock': [800, 60, 900], '05b-deadline-log#log': [800, 620, 900], '06-exec': [240, 180, 1440],
}
const run = (cmd, args, env) => execFileSync(cmd, args, { env: { ...process.env, ...env }, maxBuffer: 1 << 26 }).toString()
const ff = (...a) => run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...a])
const dur = (f) => Number(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]))
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])
mkdirSync('audio', { recursive: true })
mkdirSync('out/seg', { recursive: true })

function speak(text, take) {
  const ext = take ? 'ogg' : 'mp3'
  const base = `audio/${VOICE}-${createHash('sha1').update(`${VOICE}|${text}${take ? `|${take}` : ''}`).digest('hex').slice(0, 16)}`
  if (!existsSync(`${base}.${ext}`)) {
    run('aws', ['polly', 'synthesize-speech', '--region', 'us-east-1', '--engine', 'generative', '--voice-id', VOICE,
      '--output-format', take ? 'ogg_vorbis' : 'mp3', '--sample-rate', '24000', '--text-type', text.startsWith('<speak>') ? 'ssml' : 'text', '--text', text, `${base}.${ext}`])
  }
  const cut = `silenceremove=start_periods=1:start_threshold=-45dB:start_silence=${EDGE}`
  ff('-i', `${base}.${ext}`, '-af', `${cut},afade=t=in:d=0.01,areverse,${cut},afade=t=in:d=0.03,areverse`, '-ar', '48000', '-ac', '1', `${base}.wav`)
  return `${base}.wav`
}

const browser = await openBrowser({ port: 9337 })
async function frame(name, visual, caption) {
  const src = `file://${resolve(`shots/${visual.split('#')[0]}.png`)}`
  const c = CROP[visual]
  const h = caption === null ? 720 : 880 / 1.5
  // 録画は ffmpeg で重ねるので、ここでは帯だけを作る
  const img = visual.startsWith('rec-') ? '' : c
    ? `<img src="${src}" style="position:absolute;width:${(1920 / c[2]) * 1280}px;left:${(-c[0] / c[2]) * 1280}px;top:${(-c[1] / c[2]) * 1280}px">`
    : `<img src="${src}" style="width:1280px">`
  const band = caption === null ? '' : `<div class="b"><div>${esc(caption)}</div></div>`
  const html = resolve(`out/seg/${name}.html`)
  writeFileSync(html, `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#141a26;width:1280px;height:720px;overflow:hidden}
.v{position:relative;width:1280px;height:${h}px;overflow:hidden}.b{height:${720 - h}px;display:flex;align-items:center;justify-content:center;background:#141a26}
.b div{font:600 27px/1.32 -apple-system,"Helvetica Neue",sans-serif;color:#f3f4f6;text-align:center;padding:0 80px;text-wrap:balance}</style><div class="v">${img}</div>${band}`)
  await browser.goto(`file://${html}`, 350)
  await browser.shot(`out/seg/${name}.png`)
  return `${name}.png`
}

const stamp = (s) => new Date(Math.round(s * 1000)).toISOString().slice(11, 23).replace('.', ',')
const segs = []
const srt = []
let t0 = 0
for (const s of JSON.parse(readFileSync('scenes.json', 'utf8'))) {
  const frames = [] // [画像, 秒, 画面の名前]
  const audio = [] // ffmpeg の入力と間
  let total
  {
    let t = LEAD
    for (const [i, l] of s.lines.entries()) {
      const wav = speak(l.say ?? l.t, l.take)
      const d = dur(wav)
      const last = i === s.lines.length - 1
      const secs = d + (i === 0 ? LEAD : 0) + (last ? TAIL : GAP)
      frames.push([await frame(`${s.id}-${i}`, l.v, l.bare ? null : l.t), secs, l.v])
      audio.push([wav, t])
      srt.push(`${srt.length + 1}\n${stamp(t0 + t)} --> ${stamp(t0 + t + d)}\n${l.t}\n`)
      t += d + GAP
    }
    total = frames.reduce((n, f) => n + f[1], 0)
  }
  // 1文ごとに映像を作ってつなぐ。録画は続けて使うとき前の文の続きから流し、足りない分は最後の絵で止める
  // 途中から読むと最初のコマの時刻が0より後になり、1コマだけ背景が見えるので、setpts で0に戻す
  let used = 0
  const parts = frames.map(([f, d, v], i) => {
    const out = `out/seg/${s.id}-v${i}.mkv`
    const enc = ['-t', d.toFixed(3), '-r', '30', '-c:v', 'libx264', '-crf', '14', '-pix_fmt', 'yuv420p', out]
    if (!v.startsWith('rec-')) ff('-loop', '1', '-framerate', '30', '-i', `out/seg/${f}`, ...enc)
    else {
      used = frames[i - 1]?.[2] === v ? used + frames[i - 1][1] : 0
      const [x, y, w] = CROP[v]
      ff('-ss', used.toFixed(3), '-i', `shots/${v}.mp4`, '-loop', '1', '-framerate', '30', '-i', `out/seg/${f}`, '-filter_complex',
        `[0:v]setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=60,crop=${w}:${Math.round(w * 880 / 1920 / 2) * 2}:${x}:${y},scale=1920:880:flags=lanczos[r];[1:v][r]overlay=0:0`, ...enc)
    }
    return `file '${s.id}-v${i}.mkv'`
  })
  writeFileSync(`out/seg/${s.id}.txt`, parts.join('\n') + '\n')
  const a = audio.length
    ? audio.map(([, t], i) => `[${i + 1}:a]adelay=${Math.round(t * 1000)}:all=1[a${i}]`).join(';') + `;${audio.map((_, i) => `[a${i}]`).join('')}amix=inputs=${audio.length}:normalize=0,apad=whole_dur=${total.toFixed(3)}[a]`
    : `anullsrc=r=48000:cl=mono[a]`
  ff('-f', 'concat', '-safe', '0', '-i', `out/seg/${s.id}.txt`, ...audio.flatMap(([w]) => ['-i', w]),
    '-filter_complex', `[0:v]fps=30,format=yuv420p[v];${a}`, '-map', '[v]', '-map', '[a]', '-t', total.toFixed(3),
    '-c:v', 'libx264', '-crf', '16', '-c:a', 'pcm_s16le', '-ar', '48000', `out/seg/${s.id}.mkv`)
  segs.push(`${s.id}.mkv`)
  console.log(s.id.padEnd(12), total.toFixed(1))
  t0 += dur(`out/seg/${s.id}.mkv`)
}
await browser.close()
writeFileSync('out/captions.srt', srt.join('\n'))
writeFileSync('out/seg/all.txt', segs.map((f) => `file '${f}'`).join('\n') + '\n')
// 最後に全体を1回で書き出す（場面ごとの形式の違いで再生が止まるのを防ぐ）
ff('-f', 'concat', '-safe', '0', '-i', 'out/seg/all.txt',
  '-f', 'lavfi', '-i', `anoisesrc=r=48000:color=brown:seed=7:duration=${t0.toFixed(2)}`,
  '-filter_complex', `[0:v]fade=t=in:st=0:d=0.3,fade=t=out:st=${(t0 - 0.6).toFixed(2)}:d=0.6,format=yuv420p[v];[1:a]highpass=f=60,lowpass=f=1500,volume=-50.4dB[n];[0:a][n]amix=inputs=2:duration=first:normalize=0,afade=t=in:d=0.3,afade=t=out:st=${(t0 - 0.4).toFixed(2)}:d=0.4[a]`, '-map', '[v]', '-map', '[a]',
  '-r', '30', '-c:v', 'libx264', '-crf', '18', '-c:a', 'aac', '-b:a', '160k', '-map_metadata', '-1', '-movflags', '+faststart', 'out/nobody-in-particular.mp4')
console.log('length', dur('out/nobody-in-particular.mp4').toFixed(1), 's')

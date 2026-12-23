# 23 動画（Polly のナレーション）

## 今の動画（2026-12-16 に作り直し）

- `docs/submission/video/out/nobody-in-particular.mp4`：**2分36秒**、1920×1080、H.264＋AAC。サムネイルは `out/thumbnail.png`。どちらも git には入れていない
- これまでの作品と同じ型：2.5秒の表紙（この作品では題名を読む）、Amazon Polly の **Brian**（英国英語・generative、us-east-1）、1文ずつの字幕を下の帯に焼き込み、最後に「And yes, this voice is Amazon Polly.」
- 冒頭（1場面目）は**実際の操作の録画**（`record.mjs`）：見本の文を打つ → 赤 → 保存した言い換えを使う → 緑（20〜59人）。時刻どおりで早送りはしていない。矢印だけは、押す所が分かるように重ねた
- 作り方：`node record.mjs && node capture.mjs && node photo.mjs && node slides.mjs && AWS_PROFILE=… node build.mjs`
- 2026-12-23：測り直しに合わせ、「five percent」を「two percent」に、数字のスライド・費用のスライド・サムネイルを作り直した。ほかの声は保存した音声のまま
- 声の聞こえ方は確かめていない（Claude は音を聞けない）

以下は最初の版（2分03秒、声は Ruth）の記録。

PLAN.md 9章。3分未満・「AWS Amplify your Ideas Competition のために作った」と言う・説明文の先頭に `#AWSAmplifyCompetition`。

## できたもの

- `docs/submission/video/out/nobody-in-particular.mp4`：**2分03秒**、1920×1080、H.264＋AAC、英語の字幕トラック（mov_text）。約4MB。git には入れていない（`.gitignore`）。作り直しは下の手順
- ナレーション：Amazon Polly、ニューラルの声 Ruth（en-US）、8場面、1,917文字（約 $0.03。東京のニューラルは100万文字あたり $16）
- 「built for the AWS Amplify your Ideas Competition」は2場面目のナレーションと題名のスライドにある

## 作り方（`docs/submission/video/`）

| ファイル | 役目 |
|---|---|
| `scenes.json` | 場面ごとのナレーション（台本 `video-script.md` から） |
| `cdp.mjs` | この Mac の Chrome をヘッドレスで起動し、DevTools のプロトコルで操作して 1920×1080 で撮る（依存なし） |
| `capture.mjs` | preview の `/try?tour=1`：見本の文→AI の確認（1回）→言い換え→練習の送信→担当者が開く→役員 |
| `photo.mjs` | 通報の画面で、ページの中で作った架空の写真（位置・機種・日時のタグ入り）を選ぶ。送信はしない |
| `slides/slides.html`・`slides.mjs` | スライド5枚（題名、数字と法律、3つの鍵、権限テスト、費用と守れないもの） |
| `build.mjs` | 静止画と音声をつなぐ。画面の切り替えは、音声の文の切れ目（silencedetect）に合わせた |

```bash
cd docs/submission/video
# 音声（scenes.json の各場面）: aws polly synthesize-speech --engine neural --voice-id Ruth --output-format mp3 --sample-rate 24000 --text "…" audio/<id>.mp3
node capture.mjs && node photo.mjs && node slides.mjs && node build.mjs
```

## 撮っていて気づき、直したこと

- 内蔵ブラウザの撮影は 800×450 で小さすぎたので、Chrome をヘッドレスで動かした
- 言い換えの後の人数は、AI の手がかりで揺れる。同じ言い換えで、1回目は12人、2回目は24人だった。動画とナレーションは、2回目に撮ったもの（24人）にそろえた
- **アプリの不具合を2つ直した**（preview に出した）
  - 写真を選ぶボタンが「ファイル選択」と OS の言語で出ていた（ブラウザ標準の部品は画面の言語の切り替えが効かない）。画面の言語の「Choose photos／写真を選ぶ」ボタンに替えた
  - 振り分けの下書きのチェックボックスが、文の上に1つだけ中央に出ていた。`label.check` の形を期限の欄だけでなく全体に効くようにした
- スライドの日付に「2026-12-15」と書いていたが、今日は 2026-12-14。19〜22 の記録と確認表にも同じ誤りがあったので、まとめて直した

## 数字のスライドの直し（2026-12-16）

- 棒の長さが比率どおりでなかった（5% の棒に文字を入れるため 90px 足していた）。件数 34 と 9 に比例させ、数字は棒の外に出した
- 注記の「separate AI graders が採点」は3〜6セット目だけに当てはまる。1・2セット目の言い換え後の判定は、規則を書いた AI の仮判定と書き分けた。3〜6セット目だけの合計は 23/120（19%）→ 6/120（5%）（`app/eval/report-set3〜6.md`）
- ナレーションと長さ（2分03秒）は変えていない

## まだのこと

- Kento さんが見て確かめる（声、速さ、画面の見やすさ、言っていることが正しいか）
- 公開（YouTube など）は Kento さんの OK の後。説明文は `video-script.md` にある
- 権限テストのスライドの行は日本語のまま（「Test names are in Japanese」と注記）

## 音の直し（2026-12-16、Kento の指摘：表紙の無音が気になる、2:16・2:19・末尾にノイズ？）

- 測った結果：つなぎ目の段差は -60〜-90dB で、聞こえる大きさではない。別の音の混入も見つからない。**原因は特定できていない**（生成音声のざらつきか、完全な無音からの立ち上がりで再生機器が鳴る音と見ている）
- 表紙で題名を読む。2:12 から末尾の6文は ogg（mp3 より圧縮が少ない）で作り直した（`scenes.json` の `take`）
- 文の頭 10ms・終わり 30ms を滑らかに。文の間は完全な無音（-140dB）をやめ、約 -66dB の環境音を敷いた
- 長さ 154.0 秒、音量 -23.1 LUFS（前と同じ）、最後まで再生できる。耳での確認は Kento
- その後 Kento が聞き、ノイズは許容。冒頭の引用が声だけだと地の文に埋もれるという指摘で、「But it does say:」の後に約0.7秒の間を置き、引用と結論を別の文に分けた。長さは 156.3 秒（2分36秒）

## 冒頭の撮り直し（2026-12-16、レビュー R4）

- 日付だけを打った所で、見出しは「120人全員が当てはまる」、説明は「小さな集団が当てはまる」と食い違っていた。黄色になる理由は「20人未満」と「人数は多いが日時がある」の2通りなのに、説明が前者だけだったため。理由ごとに文を分けた（`app/src/pages/Meter.tsx`）
- `record.mjs` と `build.mjs` で作り直した。音声のデータと字幕は前と完全に同じで、長さも 156.3 秒のまま。3〜24秒の10コマを見て、見出しと説明が合っていることを確かめた

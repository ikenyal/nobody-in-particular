# 動画の台本（3分未満、ナレーションは Amazon Polly）

- 決まり（PLAN.md 9章）：3分未満。動画の中で「AWS Amplify your Ideas Competition のために作った」と言う。説明文の先頭に `#AWSAmplifyCompetition`
- ナレーションは英語（下の **Narration**）。約390語、1分あたり約150語で約2分40秒
- 画面はすべて架空のデータ。録るのは preview の `/try?tour=1`（ログイン不要）と、通報の画面（送信はしない）
  - 担当者・役員の画面は、`/try` の担当者・役員のタブで見せる（本物の担当者のパスワードを使わない）
- 数字は `article-check.ja.md` の確認表と同じもの

## 説明文（YouTube など）

```text
#AWSAmplifyCompetition
Nobody in Particular: a whistleblowing desk that helps reporters stay anonymous, even from the people who run it. Built on AWS Amplify Gen 3 with Amazon Bedrock. All data in this video is fictional.
```

## 台本

| 時間 | 画面 | Narration |
|---|---|---|
| 0:00–0:20 | `/try` の通報者のタブ。見本の文（`demo.ts` の SAMPLE.en）→ メーターが赤「fewer than 5 of 120」。AI の確認 → 言い換えを採用 → 24人に変わる（preview で確認済みの値） | This report has no name in it. But "last Tuesday, on the night shift at Warehouse B, two weeks after I joined" points to fewer than five people in a company of a hundred and twenty. Accept a safer wording, and the meter counts again: now it is twenty-four. |
| 0:20–0:40 | タイトル「Nobody in Particular」。下に「Built for the AWS Amplify your Ideas Competition」 | This is Nobody in Particular, built for the AWS Amplify your Ideas Competition. It is a whistleblowing desk that helps people report without giving themselves away, even to the people who run it. |
| 0:40–1:05 | 数字の表（19% → 5%）。改正法の条文番号（第11条の3、第12条） | On a hundred and eighty fictional reports, removing the name left nineteen percent narrowed to fewer than five people. With the meter's rewrites, five percent. And since December 2026, Japanese law forbids employers from trying to identify a whistleblower, and fines handlers who leak it. Yet in many companies, IT can read every private channel. |
| 1:05–1:30 | 「DB row vs decrypted view」の画面：DB には暗号文だけ、ブラウザで開くと本文 | So the report is encrypted in the reporter's browser. The server stores only ciphertext. Photos are redrawn first, so location and phone model are left behind. The AI sees text only if the reporter presses a button, before encryption. |
| 1:30–2:00 | `/try` の担当者のタブ：閲覧範囲（全文／氏名を伏せる／要約のみ）、操作履歴、期限の時計 | Each case has three keys: the report, a summary, and the reporter's name. Add someone as summary only, and their browser never receives the key to the report. Every opening is written to an access log that every member can read. The deadline clock tracks the twenty-day notice and personal data leak reports under Japanese law. |
| 2:00–2:15 | `/try` の役員のタブ：数字だけの表 | Executives see numbers only, counted up to last month, so a new case cannot be singled out. |
| 2:15–2:35 | 端末：`rls-check.mjs preview` が流れ、最後に「PASS 205 / FAIL 0」 | It runs on Amplify Gen 3: managed Postgres with row level security on every table, and Amazon Bedrock through an Amplify integration, with no keys in the code. A permission test logs in as every role and calls the real API: two hundred and five checks, all passing. |
| 2:35–2:50 | 費用の一行（無料プラン、メーター1回 約 $0.001）と「What it cannot protect」の見出し | It runs on the free plan, and an AI check costs about a tenth of a cent. And it says plainly what it cannot protect. Nobody in Particular. Report what happened, not who you are. |

## 録り方の案

1. 画面は内蔵ブラウザで、各場面を静止画（スクリーンショット）で撮る。打ち込みや色の変化は2〜3枚の連続で見せる
2. ナレーションは場面ごとに Polly で音声にする（英語のニューラルの声）。従量の費用：東京のニューラルは 100万文字あたり $16（AWS Price List、2026-12-15）。台本は約2,300文字なので約 $0.04
3. 静止画と音声を ffmpeg でつなぐ（場面ごとの長さは音声の長さに合わせる）。字幕は台本から作る
4. できた動画を Kento さんが見て確かめる。公開（YouTube など）は Kento さんの OK の後

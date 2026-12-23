# 動画の台本（3分未満、ナレーションは Amazon Polly）

- 決まり（PLAN.md 9章）：3分未満。動画の中で「AWS Amplify Your Ideas Competition のために作った」と言う。説明文の先頭に `#AWSAmplifyCompetition`
- ナレーションは英語（下の **Narration**）。できあがりは2分37秒。正本は `video/scenes.json`
- 画面はすべて架空のデータ。preview の `/try?tour=1`（ログイン不要）と、通報の画面（送信はしない）
  - 担当者・役員の画面は、`/try` の担当者・役員のタブで見せる（本物の担当者のパスワードを使わない）
- 数字は `article-check.ja.md` の確認表と同じもの

## 説明文（YouTube など）

```text
#AWSAmplifyCompetition
Nobody in Particular: a whistleblowing desk that helps people report without giving themselves away. It counts how many coworkers a report points to, suggests safer wording, and encrypts it so that only the staff assigned to the case can read it. Built on AWS Amplify Gen 3 with Amazon Bedrock. All data in this video is fictional.
```

## 台本（`video/scenes.json` から）

| 場面 | 画面 | 字幕・Narration |
|---|---|---|
| 00-cover | 表紙（約2.5秒） | Nobody in Particular. |
| 01-meter | `rec-type` | This report has no name in it. |
| 01-meter | `rec-type` | But it does say: "Last Tuesday, on the night shift at Warehouse A." |
| 01-meter | `rec-type` | At most five to nineteen of a hundred and twenty people match, and fewer were there that night. |
| 01-meter | `rec-accept` | Accept a safer wording, and the meter counts again. |
| 01-meter | `rec-accept` | Now all hundred and twenty match. |
| 02-title | `s-title` | This is Nobody in Particular, built for the AWS Amplify Your Ideas Competition. |
| 02-title | `s-title` | It is a whistleblowing desk that helps people report without giving themselves away, even to the people who run it. |
| 03-problem | `s-problem` | On a hundred and eighty fictional reports, removing the name still left nineteen percent narrowed to fewer than five people. |
| 03-problem | `s-problem` | With the meter's rewrites, two percent. |
| 03-problem | `s-law` | And since December 2026, Japanese law forbids employers from trying to identify a whistleblower, and fines report handlers who leak who it was. |
| 03-problem | `s-law` | And in many tools, an administrator account can open everything, even if it is rarely used. |
| 04-encrypt | `04-db` | So the report is encrypted in the reporter's browser. |
| 04-encrypt | `04-db` | The server stores only ciphertext. |
| 04-encrypt | `04b-photo` | Photos are redrawn first, so location and phone model are left behind. |
| 04-encrypt | `01b-rewrites` | The AI sees the text only if the reporter presses a button, before it is encrypted. |
| 05-staff | `s-keys` | Each case has three keys: the report, a summary, and the reporter's name. |
| 05-staff | `s-keys` | Add someone as summary only, and their browser never receives the key to the report. |
| 05-staff | `05b-deadline-log#log` | Every opening is written to an access log that every member can read. |
| 05-staff | `05b-deadline-log#clock` | And the deadline clock tracks the twenty-day notice and personal data leak reports under Japanese law. |
| 06-exec | `06-exec` | Executives see numbers only, and breakdowns stop at last month, so a new case cannot be singled out. |
| 07-tests | `s-tests` | It runs on Amplify Gen 3: managed Postgres with row level security on every table, and Amazon Bedrock through an Amplify integration, with no keys in the code. |
| 07-tests | `s-tests` | A permission test logs in as every role and calls the real API. |
| 07-tests | `s-tests` | Two hundred and five checks, all passing. |
| 08-close | `s-cost` | It runs on the free plan, and an AI check costs about a tenth of a cent. |
| 08-close | `s-cost` | And it says plainly what it cannot protect. |
| 08-close | `s-close` | Nobody in Particular. |
| 08-close | `s-close` | Report what happened, not who you are. |
| 08-close | `s-close` | And yes, this voice is Amazon Polly. |

`rec-` は録画、`s-` はスライド、ほかはアプリの画面。作り方は `docs/evidence/23-video.md`。公開は Kento さんの OK の後。

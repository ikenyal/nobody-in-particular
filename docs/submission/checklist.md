# 公開と提出の手順表

- 締切：2027-01-15 23:59 PST（日本時間 1/16 16:59）。**1/13 までに終える**
- 規約の原文は 2026-12-16 に確認（Builder Center のコンペのページの「ルール」、最終更新 12/9）。**公開の当日に、変わっていないかもう一度見る**
- 上から順に進める。**公開する手順（★）は、その都度 Kento の OK を取る**

## 0. 公開の前に

- [ ] 定期アクセスの自動実行（event が `schedule`）が成功している：`gh run list -R ikenyal/nobody-in-particular`
- [ ] Amplify のコンソールの使用量の画面で、計算の枠（月 5 vCPU 時間）の残りを見た
- [ ] production が最新：画面の文言、AI の1日の上限 500 回。`node scripts/permission-diff.mjs preview production` の違いが 0
- [ ] production の `/try?tour=1` を、英語と日本語で最後まで試した
- [ ] 記事を Kento が読んだ。1・2セット目の判定を確かめたか、見出しを3〜6セット目に切り替えた
- [ ] 全履歴に秘密と個人の情報が無い（gitleaks と、伏せた語の検索）
- [ ] 参加の条件（18歳以上、Builder Center のプロフィール、対象外の国と Amazon の社員・家族でない、1人1作品）

## 1. リポジトリを公開する ★

- [ ] `ikenyal/nobody-in-particular` を Public にする。**名前に archive が付く2つは公開しない**
- [ ] ログインしていないブラウザで開ける。GitHub がライセンスを Apache-2.0 と表示している
- [ ] README の画像とリンクが開ける
- [ ] 公開した後も、定期アクセスの定時実行が動いている（60日動きが無いと、公開リポジトリの定時実行は止まる）

## 2. 動画を公開する ★

- [ ] YouTube に「公開」で上げる（限定公開は不可）：`docs/submission/video/out/nobody-in-particular.mp4`（2分36秒。3分未満）
- [ ] 説明文は `docs/submission/video-script.md` のもの。**先頭が `#AWSAmplifyCompetition`**
- [ ] 字幕 `out/captions.srt`（英語）と、サムネイル `out/thumbnail.png` を付ける
- [ ] 動画の中でコンペの名前を声で言っている（済み：0:25）
- [ ] README と記事の「to be added」を動画の URL に替えて push する

## 3. 記事（プロジェクト）を公開する ★

- 題：`Nobody in Particular: removing your name isn't anonymity`
- 説明：`A whistleblowing desk that counts how many coworkers your report points to, suggests safer wording, and encrypts each case so the people who run it can't read it.`

- [ ] `docs/submission/article.md` の本文を貼る。先頭の `#` の題は、題の欄と重なるので外す
- [ ] 画像2枚は、記事の `![…]` の行を消して「Insert image」で入れる（代替テキストも写す）：`docs/submission/images/architecture.png`、`agent-toolkit-proof.png`
- [ ] カテゴリのタグ `#workplace-efficiency` を付ける
- [ ] 記事がコンペのプロジェクトとして登録されている（記事を公開しただけで終わっていない）

規約で記事に要るもの（どれが欠けても失格になりうる）：

| 要るもの | 記事の場所 |
|---|---|
| 500語以上 | 約2,700語 |
| (a) 概要、なぜ大事か、何を解くか | 冒頭、Why it matters、What it does |
| (b) aha | The aha moment |
| (c) ほかの人へのヒント | A tip for other builders |
| (d) 学んだこと、次はどうするか | What I learned and would do differently |
| (e) 動かす費用 | What it costs to run |
| (f) カテゴリ | Category、タグ |
| (g) アプリ・リポジトリ・動画へのリンク | Links |
| Agent Toolkit のスキルの証拠（コンペのページの提出物の一覧） | Agent Toolkit proof |

## 4. ログインしていないブラウザで確かめる

- [ ] 記事の本文、表、画像2枚が見える。リンクを全部開いた（切れているものが無い）
- [ ] 動画が再生できる
- [ ] アプリが開き、`/try?tour=1` が動く

## 5. 提出した後

- 審査は 2027-01-16〜02-12。決勝に残ると講評が届き、**1週間で手直しできる**。その間もアプリは動いている必要がある
- [ ] 週に1回、定期アクセスの成功と、`aws amplifygen3 app get` の状態が READY で BCU 時間に余裕があることを見る
- [ ] 発表まで、アプリ・データベース・AWS のアカウントを止めない。プランやアカウントの設定も変えない
- [ ] Builder Center に登録したメールを見る（連絡はここに届く）

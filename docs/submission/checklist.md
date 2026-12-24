# 公開と提出の手順表

- 締切：2027-01-15 23:59 PST（日本時間 1/16 16:59）。**1/13 までに終える**
- 規約の原文は 2026-12-16 に確認（Builder Center のコンペのページの「ルール」、最終更新 12/9）。**公開の当日に、変わっていないかもう一度見る**
- **2026-12-25 に提出済み**：<https://builder.aws.com/project/3NrL4CnFpIsu4OKNNNnTXWTpkX8/nobody-in-particular-removing-your-name-isnt-anonymity>。ルールは同じ日に読み直した（最終更新は 12/9 のまま）
- 上から順に進める。**公開する手順（★）は、その都度 Kento の OK を取る**

## 0. 公開の前に

- [x] 定期アクセスの自動実行（event が `schedule`）が成功している：`gh run list -R ikenyal/nobody-in-particular`（12-16〜18 に4回成功。予定より3〜10時間遅れて動く）
- [x] Amplify のコンソールの使用量の画面で、計算の枠（月 5 vCPU 時間）の残りを見た（2026-12-23、Kento。使ったのは5%）
- [x] production が最新：画面の文言、AI の1日の上限。`node scripts/permission-diff.mjs preview production` の違いが 0（2026-12-23）
- [ ] production の `/try?tour=1` を、英語と日本語で最後まで試した
- [x] 記事の長さ：今のまま（約4,500語）で出す。短くしない（2026-12-23、Kento が決めた）
- [x] 動画：今のもの（2分37秒）で決まり。撮り直さない（2026-12-23、Kento が頭から約1分半を見て OK）
- [ ] 記事を Kento が読んだ。1・2セット目の判定を確かめたか、見出しを3〜6セット目に切り替えた
- [x] 全履歴に秘密と個人の情報が無い（2026-12-25、公開の前に全112コミットを検査して問題なし）
- [x] **コンペに参加登録（Join）済み**（2026-12-25、コンペのプロジェクトの一覧に載っている）：コンペのページに「あなたのプロジェクト」のタブが出る。記事を書いただけでは提出にならない
- [ ] Builder Center のプロフィール（氏名、国、写真、自己紹介）と LinkedIn の表記がそろっている。入賞の確認で、居住国・年齢・勤務先を突き合わせることがある（規約）
- [ ] 参加の条件（18歳以上、Builder Center のプロフィール、対象外の国と Amazon の社員・家族でない、1人1作品）

## 1. リポジトリを公開する ★

- [x] `ikenyal/nobody-in-particular` を Public にする。**名前に archive が付く2つは公開しない**（2026-12-25、Kento の OK で公開。archive の2つは Private のまま）
- [x] 公開に合わせた設定：main への強制 push と削除を禁止、外部の人の PR は毎回承認するまで Actions が動かない、Secret scanning・Push protection・脆弱性の非公開の報告をオン（2026-12-25）
- [x] GitHub の About：説明（3章の説明と同じ文）、ウェブサイト（60秒のツアー）、トピック8個（2026-12-25）
- [x] ログインしないで開ける。GitHub がライセンスを Apache-2.0 と表示している（2026-12-25）
- [x] README の画像とリンクが開ける（2026-12-25、ログインしないで確認）
- [ ] 公開した後も、定期アクセスの定時実行が動いている（提出の時点では、公開の後の回がまだ来ていない。審査の間は main を変えないので、結果はここに書かず、`gh run list` で見る）（60日動きが無いと、公開リポジトリの定時実行は止まる）

## 2. 動画を公開する ★

- [x] YouTube に「公開」で上げる（限定公開は不可）：`docs/submission/video/out/nobody-in-particular.mp4`（2分37秒。3分未満）→ <https://youtu.be/3t43KJnEGWw>（2026-12-25。公開の状態と長さを確認）
- [x] 説明文は `docs/submission/video-script.md` のもの。**先頭が `#AWSAmplifyCompetition`**（2026-12-25 に確認。末尾にツアーとリポジトリの URL を足してある）
- [x] サムネイル `out/thumbnail.png` を付ける（2026-12-25）
- [x] 字幕は**付けない**（2026-12-25、Kento が決めた）。動画の画面に英語の字幕を入れてあり、自動字幕は重なるので、意図して消した
- [x] 公開の画面の設定：「子ども向けではない」を選んだ。AI の使用の申告は「いいえ」（挙げられた4つに当たらない）（2026-12-25、Kento）
- [x] 動画の中でコンペの名前を声で言っている（済み：0:25）
- [x] 「to be added」を動画の URL に替えて push する（2026-12-25）。**3か所**：記事の冒頭（題のすぐ下の行）、記事の末尾（Links）、README の冒頭（README はリンクの一覧が冒頭だけにある）。確認：`grep -n "to be added" README.md docs/submission/article.md` が0件。アプリとリポジトリの URL は記入済み
- [x] 記事の冒頭の2つ（60秒のツアー、動画）と、末尾の Links の3つ（アプリ＝production、リポジトリ、動画）が正しい（2026-12-25）

## 3. 記事（プロジェクト）を公開する ★

- 題：`Nobody in Particular: removing your name isn't anonymity`
- 今の状態：2026-12-25 に Kento が公開した
- 説明（GitHub の About と同じ文）：`A whistleblowing desk that counts how many coworkers your report points to, suggests safer wording, and encrypts it so only assigned staff can read it.`

- [x] `docs/submission/article.md` の本文を貼る。先頭の `#` の題は、題の欄と重なるので外す
- [x] 画像3枚は、記事の `![…]` の行を消して「Insert image」で入れる（代替テキストも写す）：`docs/submission/images/three-steps.png`、`architecture.png`、`agent-toolkit-proof.png`（この順に出てくる）
- [x] 題は60字、説明は160字を超えると警告が出る（今は題56字、説明151字）
- [x] カテゴリのタグ `#workplace-efficiency` を付ける。タグは最大5件
- [x] 「エンドポイントまたはライブデモ」の欄：`https://nobody-in-particular.amplify.app/try?tour=1` を入れた
- [x] 記事がコンペのプロジェクトとして登録されている（2026-12-25、プロジェクトの一覧で確認）

規約で記事に要るもの（どれが欠けても失格になりうる）：

| 要るもの | 記事の場所 |
|---|---|
| 500語以上 | 約4,500語 |
| (a) 概要、なぜ大事か、何を解くか | 冒頭、Why it matters、Two problems to solve、What it does |
| (b) aha | The aha moment |
| (c) ほかの人へのヒント | Two tips from things that tripped me up |
| (d) 学んだこと、次はどうするか | What I learned and would do differently |
| (e) 動かす費用 | What it costs to run |
| (f) カテゴリ | Category、タグ |
| (g) アプリ・リポジトリ・動画へのリンク | 冒頭（ツアー、動画）と Links |
| Agent Toolkit のスキルの証拠（コンペのページの提出物の一覧） | How I used the Agent Toolkit |

## 4. ログインしていないブラウザで確かめる

- 公開の直後1〜2分は「ページが見つかりません」になることがある。少し待ってから見る
- [x] 記事の本文、表6つ、画像3枚が見える。リンクは切れていない（2026-12-25）
- [x] 動画が再生できる（2026-12-25）
- [x] アプリが開き、`/try?tour=1` が開く（2026-12-25。見本の言い換えで120人になるところまでは、12-23 に production で英・日とも確認）

## 5. 提出した後

- [x] 提出した時点のコミットにタグを付けて push する：`submission-2026-12-25`
- **審査の間（2027-02-12 まで）は、main と production を変えない。** 直したいことはブランチに置く。変えるのは、決勝の手直しの1週間か、アプリが止まったときだけ。**その前に Kento の OK を取る。**定期アクセスはコミットしないので、そのままでよい
- 審査は 2027-01-16〜02-12。決勝に残ると講評が届き、**1週間で手直しできる**。その間もアプリは動いている必要がある
- [ ] 週に1回、定期アクセスの成功と、`aws amplifygen3 app get` の状態が READY で BCU 時間に余裕があることを見る
- [ ] 発表まで、アプリ・データベース・AWS のアカウントを止めない。プランやアカウントの設定も変えない
- [ ] Builder Center に登録したメールを見る（連絡はここに届く）

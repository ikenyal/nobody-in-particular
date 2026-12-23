# 記事・README の確認表（日本語）

提出用の記事（`article.md`、英語、約3,000語）と `README.md` の、主張と出どころの対応表です。公開する前に、Kento さんが確かめてください。**どちらもまだ公開していません。**

## Kento さんに決めてほしいこと

- ~~ライセンス~~ → **Apache-2.0**（2026-12-16 Kento が決定。`LICENSE` と README の最後）。
- ~~Git の履歴の書き換え~~ → 済み（2026-12-16、`docs/evidence/25-review.md`）。
- ~~提出に使う URL~~ → **production**（https://nobody-in-particular.amplify.app、2026-12-16 Kento が決定、`docs/evidence/26-production.md`）。
- ~~1・2セット目の③の判定~~ → 6セットとも独立のエージェントが判定し直した（2026-12-23）。Kento の確認は要らない。
- **一人称の文が合っているか**：「What I would do differently: start from reports written by people」は Claude の案です。本人の考えと違えば直します。

## 記事の節ごとの要約（2026-12-16 に組み替え）

1. **冒頭**：ツアーと動画のリンク、名前が無くても絞れる一文、180件で 19% → 2%。
2. **Why it matters**：道具を運用する人はほとんど読める（一般化した書き方）。消費者庁の調査の数字、日本の改正法と EU の指令。50〜300人の会社向け。
3. **What it does**：通報者・組織図の出どころと見える範囲・担当者・役員。
4. **The aha moment**：規則と AI は見落とす場所が違う（370の手がかりで 35・93 → 4）。
5. **What we measured**：19% → 2%、初めて見る30件で 6 → 0、甘すぎ1件と警告しすぎ41件、AI が書いて AI が採点したという限界。
6. **How it is built** / **A tip for other builders**：小さい人数を伏せるだけでは引き算で戻せた話。
7. **What I learned and would do differently** / **What it costs to run** / **Category** / **Links**（動画は空欄。リポジトリは公開後に開ける）。

## 主張と出どころ

| 主張 | 出どころ | 確認 |
|---|---|---|
| 改正法は 2026-12-01 施行。第11条の3（通報者探索の禁止）、第12条（従事者の守秘）、第22条（30万円以下の罰金） | e-Gov 法令 API `/api/2/law_data/416AC0000000122`（現行＝CurrentEnforced、改正法の施行日 2026-12-01）。2026-12-14 に条文を取得して確認 | 済 |
| EU の指令 2019/1937 第16条（身元を、直接・間接に推測できる情報も含めて守る） | EUR-Lex の公式の条文を 2026-12-16 にブラウザで確認 | 済 |
| 伏せた74か所が引き算で全部割り出せた→直した後は0。180件×2回で警告と候補は変わらず | `app/scripts/table-attack.py`・`bands-vs-exact.mjs`（`docs/evidence/25-review.md`） | 済 |
| 20日の通知 | 同法 第3条第3号ホ（`docs/evidence/16-deadlines.md`） | 済 |
| 漏えいの速報 概ね3〜5日、確報30日（不正の目的なら60日） | 個人情報保護委員会 ガイドライン通則編 3-5-3-3・3-5-3-4（`16-deadlines.md`） | 済 |
| ① 51/180（28%）、② 34/180（19%）、③ 4/180（2%） | `app/eval/report-r2-set1.md`〜`set6.md` の合計（2026-12-23） | 済 |
| 規則だけ 35/370、AI だけ 93/370、規則＋AI 4/370 | 同じファイルの A の表の合計 | 済 |
| 甘すぎ 1/180、言い換えの後 2/180、意味が変わった 6/180 | `report-r2-set*.md` の合計 | 済 |
| 警告しすぎ 41/180（23%）。緑が正解の69件のうち、緑にならなかった28 | `node eval/overwarn.mjs --round 2` | 済 |
| 初めて見る30件で 6 → 0 | `app/eval/report-r2-set7.md` | 済 |
| 人が書いた報告：最初の60件で名前の拾いすぎ 36。新しい60件では、同じ AI の回答で直しが無ければ 24、あれば 4。拾い漏れは 16 のうち 9 | `docs/evidence/29-human-reports.md`、`results/README.md` | 済 |
| 「数字は今のアプリのメーター」 | 測ったのは c1b8dd6。production に同じコードを反映した（2026-12-23、`docs/evidence/26-production.md` の3回目） | 済 |
| 消費者庁の調査：重大な違反を最初に勤務先へ通報する人の 63% が匿名を選ぶ。匿名を選ぶ人の 44% が、窓口を信頼できても他の関係者から漏れることを心配 | `docs/evidence/28-survey-source.md` | 済 |
| 書き手と判定者（60件は規則を書いた Claude、120件は Nova Pro と独立のエージェント。言い換えの判定は全部独立のエージェント） | `15-meter-30.md`、`29-human-reports.md` | 済 |
| 権限テスト 205 件すべて合格 | `scripts/rls-check.mjs preview`、2026-12-16 | 済 |
| LLM の上限（1分30・1時間300・1日500）、呼んだ人を記録しない | `14-meter-ai.md`、`migrations/20261216120000_llm_daily_cap_500.sql` | 済（production にも反映、2026-12-16） |
| 計算の枠は月 5 vCPU 時間で、使った CPU 時間をビルドとサーバーで共用。AI の確認1回は約0.5秒 | AWS の料金の文書、CloudWatch の `ComputeCpuTime`（21.7秒／42回）。`24-keepalive.md` | 済 |
| スキルを入れて使った証拠 | `27-agent-toolkit-proof.md`（このセッションの出力） | 済 |
| Nova 2 Lite の東京のオンデマンド価格（入力 $0.000396／1K、出力 $0.003311／1K） | AWS Price List API（`AmazonBedrock`、`APN1-Nova2.0Lite-input-tokens`／`-output-tokens`）、2026-12-14 取得 | 済。**`jp.` の推論プロファイルがこの単価で課金されるかは未確認** |
| AI の確認1回 約2,140入力・180出力トークン（約 $0.0014） | 測り直しの6セットの平均 | 済 |
| 無料プランで7日使わないとバックエンドが止まる | Amplify スキルの参照（`backend-environments.md`） | 済。定期アクセスは 2026-12-16 に作った（`24-keepalive.md`）。呼ぶと `LastUsedAt` が進むことを確認済み |
| 「本社の会議室で」を AI が本人の手がかりとしなかった | 抜き出しの比較 `06-extract-compare.md`（c02） | 済 |
| 適用後のメーターが 120 人、確認では 24 人（直した不具合） | `18-try.md`、meter の `carryClues` | 済 |

## まだ書いていないもの

- 動画のリンク、公開リポジトリのリンク
- `#AWSAmplifyCompetition` は動画の説明文の先頭に付ける（記事ではなく動画の決まり）

# 記事・README の確認表（日本語）

提出用の記事（`article.md`、英語、約4,500語）と `README.md` の、主張と出どころの対応表です。README はリポジトリと一緒に 2026-12-25 に公開しました。**記事はまだ公開していません**（Builder Center の下書きまで）。

内容の正本は、Kento さんが 2026-12-23 に確定した日本語の原稿です。英語はその訳で、次の点だけを、事実に合わせて変えました。

1. **外から触れない場所に置いたテーブル**：原稿は「鍵、閲覧の記録、写真」。鍵のテーブルは public にあるので、「閲覧の記録と写真」にした
2. **テストの節**：10回目のレビューの案は「すべての変更がレビューを通る」「どの問題も直した」。レビューには1時間あたりの回数の上限があり、超えた分は知らせ無しに飛ばされるので、「コミットを確かめる自動のセキュリティレビューも使う」に弱めた。直していない指摘が1つある（偽の配布。`docs/crypto.md`、README の「守れないもの」）ので、「それを直した」と例の1件だけのことにした
3. **画面の人数の出方**：図は「多くても8人」だが、画面は「多くても5〜19人」と幅で出る。1文足した
4. **規則を直し終えた後の30件**：測った後に名前の規則を1つ足したので、「規則が決まった後」を「その直しの後」にし、足したことと数字が変わらなかったことを2文で書いた

## 記事の節

1. 冒頭：不正を見た人の通報の例。名前を消しても8人以下。180件で 19% → 2%、別の200社でも 2〜7%
2. Why it matters：消費者庁の調査、日本の改正法、EU の指令
3. Two problems to solve：文章の中身と、管理者の権限
4. What it does：通報する人（図1）、担当者、役員、名簿
5. The aha moment：規則と AI は見落とすものが違う
6. What I measured：会社と通報文の作り方、結果、会社の形、直す前との比較、弱点、分からないこと
7. How I built it on Amplify Gen 3：構成図と4つの工夫
8. How I used the Agent Toolkit
9. Two tips from things that tripped me up：人が書いた文、404
10. What I learned and would do differently / What it costs to run / Category / Links

## 主張と出どころ

| 主張 | 出どころ | 確認 |
|---|---|---|
| 改正法は 2026-12-01 施行。第11条の3（通報者探索の禁止）、第12条（従事者の守秘）、第22条（30万円以下の罰金） | e-Gov 法令 API `/api/2/law_data/416AC0000000122`（現行＝CurrentEnforced、改正法の施行日 2026-12-01）。2026-12-14 に条文を取得して確認 | 済 |
| EU の指令 2019/1937 第16条（身元を、直接・間接に推測できる情報も含めて守る） | EUR-Lex の公式の条文を 2026-12-16 にブラウザで確認 | 済 |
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
| 計算の枠は月 5 vCPU 時間で、使った CPU 時間をビルドとサーバーで共用。AI の確認1回は約0.5秒 | AWS の料金の文書、CloudWatch の `ComputeCpuTime`（21.7秒／42回）。`24-keepalive.md` | 済 |
| スキルを入れて使った証拠 | `27-agent-toolkit-proof.md`（このセッションの出力） | 済 |
| Nova 2 Lite の東京のオンデマンド価格（入力 $0.000396／1K、出力 $0.003311／1K） | AWS Price List API（`AmazonBedrock`、`APN1-Nova2.0Lite-input-tokens`／`-output-tokens`）、2026-12-14 取得 | 済。**`jp.` の推論プロファイルがこの単価で課金されるかは未確認** |
| AI の確認1回 約2,140入力・180出力トークン（約 $0.0014） | 測り直しの6セットの平均 | 済 |
| 無料プランで7日使わないとバックエンドが止まる | Amplify スキルの参照（`backend-environments.md`） | 済。定期アクセスは 2026-12-16 に作った（`24-keepalive.md`）。呼ぶと `LastUsedAt` が進むことを確認済み |
| 倉庫Aの夜勤は8人、入社1年以内を足すと4人、夜勤は全部で24人、12のグループに10人ずつ（夜勤2・入社1年以内3） | `app/eval/run.mjs` の組織図の規則（マイグレーションと同じ） | 済（2026-12-23 に数え直した） |
| 「I just joined, so …」「入ったばかりで、…」を規則が在籍期間として拾う | `extractByRules` で確かめた | 済 |
| 図1の言い換えの文と「All 120 match」 | `results/sample-10-runs.json` の英語の1回目 | 済 |
| 規則が「newest hire」を見落とした | 1セット目 e05（`report-r2-set1.md` の A の表）。AI は拾った | 済 |
| AI が「forklift in Warehouse B」を通報者と関係ないとした | 1セット目 e10（`llm-runs-r2-set1.json` で about: other） | 済 |
| Nova Pro に渡した頼み方、手がかりの確率（45%・35%・20%） | `app/eval/gen-v3.mjs` | 済 |
| 180件は英語90・日本語90。Claude 60、Nova Pro 120 | `cases*.json`、`results/README.md` | 済 |
| 会社の形を変えた600社の表、全部で半分以下、今の会社は良いほう | `results/README.md`、`evidence/30-company-shapes.md`。いちばん小さい減り方は300人の会社の50.0% | 済 |
| 規則を直す前の6回分の合計は 34 → 9 | `results/README.md` の「The first measurement」 | 済 |
| 色の違いは42件、うち41件が赤に近い。緑の69件のうち28件が黄色か赤 | `node eval/overwarn.mjs --round 2` | 済 |
| 権限テスト 205 件。production とは権限の設定を比べて違い 0 | `rls-check.mjs preview`（2026-12-16）、`permission-diff.mjs`（2026-12-23 にもう一度） | 済 |
| 自動のセキュリティレビューも使い、役員の画面の数から1件が分かる不具合を直して、テストに項目を足した | `17-exec.md`、`app/scripts/rls-check.mjs` | **原稿を弱めた** |
| 名前の規則を1つ足した後に数え直して、数字は変わらなかった | `31-sample-change.md`、`results/README.md` | 済 |
| 外から触れない場所にあるのは、閲覧の記録と写真のテーブル。鍵のテーブルは public で、行ごとの設定で守る | `app/migrations/`（`private.access_log`、`private.case_attachments`、`public.case_grants`、`public.member_keys`） | **原稿を直した** |
| `spa_fallback` が効かず、`/report` が 404。`routes` を1ページずつ書いた。`/*` は JS と CSS も置き換える | `14-meter-ai.md`、`app/amplify.jsonc`、Amplify スキルの `core-routes.md` | 済 |
| 12/23 の使用量は計算の枠の5%、バックエンドの枠の3% | Amplify のコンソール（Kento が確認） | 済 |

## まだ書いていないもの

- なし。動画のリンクは 2026-12-25 に入れた（記事2か所、README 1か所。<https://youtu.be/3t43KJnEGWw>）
- `#AWSAmplifyCompetition` は、動画の説明文の先頭に付いている（記事ではなく動画の決まり。2026-12-25 に確認）

# 26 production へのデプロイ（2026-12-16、Kento の指示）

- URL：https://nobody-in-particular.amplify.app （提出に使う）。デプロイ `qo14leru9n`、マイグレーション25件
- AI：既存の Bedrock の連携 `nip_meter_nova` を production にもつないだ。回数の上限は preview と別に数える（1日1,500回、費用は最大で1日約1ドル）
- 回数の制限に使う秘密の値は production 用に新しく作った。DB にはハッシュだけを入れた（デプロイの後に `private.server_tokens` を更新。マイグレーションの値は preview 用）
- `app/scripts/permission-diff.mjs preview production`：表18・列81・方針8・関数39・制約72・スキーマ2で違い 0
- 未ログインで実際に呼んだ：通報・メッセージ・担当者・鍵などの表は読めず、書けない。`llm_take`（違う値）・`meter_k`・`exec_overview` も呼べない
- ブラウザで `/try?tour=1` を通した：赤 → 言い換え → 20〜59人 → 練習の送信 → 担当者 → 役員。AI の確認も 200（1.0〜1.8秒）
- 権限テスト `rls-check.mjs` は production では流さない（試験用の利用者と案件を作るため）
- 無料プランのまま。計算の枠（月100 BCU 時間）は preview と production で共有する

## 担当者（2026-12-16）

- 架空の担当者「Intake (fictional)」を1人置いた。利用者・ログインのパスワード・鍵は Kento が作り、Claude は担当者の行だけを足した
- `/report` の送信先に担当者とフィンガープリントが出て、「送信できません」は消えた

## 通しの確認（2026-12-16、Kento が操作。文は架空）

- `/report` から送信 → DB には暗号文だけ（元の文は見つからない）、名前は空、種類は `safety`
- `/staff`：フィンガープリントが `/report` の表示と同じ。種類と「20 days left」が出た。返信を送れた
- `/status`：受付番号とパスフレーズで、元の文、担当者が最初に開いた日時、担当者の返信が読めた
- 試していないもの：production での写真の添付、AI の下書き、メンバーの追加、役員の画面へのログイン（preview では確認済み）
- 確認の後、Kento の指示で試しの通報1件を消した。返信・鍵の配布・閲覧の記録も一緒に消え、案件は0件。担当者1人・鍵1つ・架空の組織図120人は残っている

# 24 定期アクセス（2026-12-16）

> 2026-12-16：読む先を production に変えた。7日で止まるかはアプリのバックエンド全体で数えるので、1か所を読めば preview も止まらない。

無料プランでは、どのブランチも7日使われないとバックエンド全体が止まり、`backend resume` まで戻らない（Amplify スキル `backend-environments.md`）。審査中に止まらないよう、1日2回 DB を読む。

- `.github/workflows/keepalive.yml`：毎日 06:23（日本時間）と手動。GitHub Actions なので AWS のリソースは増えない。権限は `contents: read` だけ、checkout はコミットの SHA で固定
- `app/scripts/keepalive.mjs`：公開画面の JS から接続先と公開用の鍵を読み、`meter_table`（架空の組織図の人数表）を1回呼び、人数が120かを確かめる。だめなら間を空けて計4回試し、失敗で終わる
- Amplify には定期実行が無い（`backend-available.md`）。EventBridge Scheduler＋Lambda は、AWS のリソースと権限が増えるので選ばなかった

## 確かめたこと

- 手元：preview で成功（exit 0）、関係ない URL で失敗（exit 1）
- GitHub：手動で1回動かし、成功（run 49637175028）
- **「使った」に数えられること**（`aws amplifygen3 app get` の `LastUsedAt`、4分おきに見た）：
  - 触らない 05:28〜05:52：ずっと 05:25 のまま
  - 05:52:47 に `keepalive.mjs` を1回 → 05:56 に見ると 05:55 に進み、06:12 までそのまま
  - 何もしなくても進む値ではなく、呼ぶと進む。時刻は呼んだ時刻ちょうどにはならない（数分ずれる）
- バックエンドは READY。12月の BCU 時間は 3.83（無料枠 100）

## まだのこと

- 時刻どおりの自動実行は、まだ1回も起きていない（確かめたのは手動の実行）
- BCU の枠（月100）や保存容量を超えて止まる場合は、これでは防げない
- production に出したら、その URL も足す。審査が終わったらワークフローを消す

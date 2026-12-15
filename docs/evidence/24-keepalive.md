# 24 定期アクセス（2026-12-16）

無料プランでは、どのブランチも7日使われないとバックエンド全体が止まり、`backend resume` まで戻らない（Amplify スキル `backend-environments.md`）。審査中に止まらないよう、1日1回 DB を読む。

- `.github/workflows/keepalive.yml`：毎日 06:23（日本時間）と手動。GitHub Actions なので AWS のリソースは増えない。権限は `contents: read` だけ、checkout はコミットの SHA で固定
- `app/scripts/keepalive.mjs`：公開画面の JS から接続先と公開用の鍵を読み、`meter_table`（架空の組織図の人数表）を1回呼び、人数が120かを確かめる。だめなら間を空けて計4回試し、失敗で終わる
- Amplify には定期実行が無い（`backend-available.md`）。EventBridge Scheduler＋Lambda は、AWS のリソースと権限が増えるので選ばなかった

## 確かめたこと

- 手元：preview で成功（exit 0）、関係ない URL で失敗（exit 1）
- GitHub：手動で1回動かし、成功（run 49637175028）

## まだのこと

- **この呼び出しが、止まる条件の「使った」に数えられるかは未確認。** AWS の SSO の期限が切れていて `aws amplifygen3 app get --app nobody-in-particular` の `Last used` を見られなかった。ログインし直したら確かめる
- 時刻どおりの自動実行は、まだ1回も起きていない（確かめたのは手動の実行）
- BCU の枠（月100）や保存容量を超えて止まる場合は、これでは防げない
- production に出したら、その URL も足す。審査が終わったらワークフローを消す

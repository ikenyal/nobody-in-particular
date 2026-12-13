# HANDOFF（依頼 01）

更新：2026-12-13。結果の詳細は `docs/spikes.md`、証拠は `docs/evidence/`。

## 決まったこと

- リージョン：**ap-northeast-1（東京）**（2026-12-13 Kento）
- AWS のプロファイル：`aws-profile`（既定のプロファイルの鍵は無効なので、必ず指定する）
- Claude Code の再起動は不要だった：このセッションで `aws-amplify` スキルがすでに読み込まれており、`Skill` から呼び出して使った

## 終わったこと

- リポジトリ：ローカル `~/git/ikenyal/nobody-in-particular`、GitHub `ikenyal/nobody-in-particular`（**Private**）。git の名前とメールはこのリポジトリだけ noreply（`git config --local`）。`.gitignore` は依頼の6つと `.DS_Store`。ライセンスなし。**まだコミットしていない**
- AWS CLI を 2.40.4 → 2.43.3 に更新（Homebrew）。2.40.4 には `aws amplifygen3` が無かった
- スキル：`aws agent-toolkit add-skill --skill-name aws-amplify`（v3）。`--agent` なしなので Cursor・Kiro・`~/.agents` にも入った（`01-add-skill.md`）
- 予算 `nobody-in-particular-guard`：月 10 ドル、実額 80%・100% と予測 100% で （通知先のメールアドレス） に通知。**このアカウントには別の作品用の予算もある**（別に1つ作った）
- (a)〜(e) のスパイク。(a)(b)(c)(e) はできた。(d) は Nova ならできた、Claude は form 待ち

## 人の作業が要ること

1. **Anthropic の use case form の提出**（Bedrock のコンソールの Model catalog から Claude のモデルを選ぶ）。会社情報の入力と規約への同意なので、Claude はしない。提出しないと、アプリ（環境のロール）から Claude を呼べない。Nova 2 Lite なら form なしで動く
2. **Claude 5.5 系が「このアカウントでは使えない」**：`jp.`・`global.` とも `AccessDeniedException`。form の提出で変わるかは不明。今回の用途（手がかりの抜き出し）は Haiku 4.5 か Nova 2 Lite で足りそう
3. **PRF の確認**：Mac の Chrome・Safari、iPhone の Safari で試験ページの 5a・5b（生体認証が要る）
4. **後片付けの判断**：AWS に `nip-spike` アプリ（preview にバックエンド、Bedrock の連携2つ、秘密の変数、テスト用の利用者2人、架空の案件1件）が残っている。消すかは人が決める。本番の土台を同じアプリ名で作り直すなら消す。残すなら、7日使わないとバックエンドが止まる（無料プラン）

## 計画に影響すること（番号は報告と同じ）

1. **Docker・Finch が無い** → ローカルの DB が動かない。権限テストは preview で回せた（今回の `03-rls-tests.md` の形で自動化できる）。デプロイ時の RLS 検査（`db lint`）も動かないので、**psql 16 以上を入れて `AWS_AMPLIFY_PSQL_BIN` を指す**か、Finch を入れるかを決める
2. **Basic では OIDC のアクセス制御（環境を社員だけにする）が無い**（Pro 以上）。アプリのログインの OIDC（`genericOAuth`）とパスキーは別の機能で使える。計画 7章の「会社のログイン」はこちらで作る
3. **パスキーの PRF は、ログイン用とは別の WebAuthn の呼び出しにする前提**（バックエンドのパスキーで PRF を受け取れるかは不明。内蔵ブラウザでは PRF が無効）
4. **回数の制限は自前で**：Basic の firewall にはレート制限が無い。人数を返す関数（anon に公開）と Bedrock を呼ぶルートの両方に、サーバー側で回数の制限を付ける
5. **抜き出しは「誰についての手がかりか」を持たせる**：同僚の部署を本人の部署として拾う誤りが Haiku・Sonnet で出た。`about: reporter | other` をスキーマに入れると Nova で直った。計画 5章の「手がかり」に `about` を足す
6. **抜き出しは毎回同じとは限らない**：temperature 0 でも6件が4件になった。比較の測定（30件）では同じ文を複数回流して揺れも数字にする。メーターは辞書と規則の補完を最初から持つ
7. **モデル**：東京の `jp.` で、Haiku 4.5 は1回 約 0.0027 ドル、Nova 2 Lite は 約 0.0007 ドル以下。記事の「動かす費用」に使える。モデルの ID は連携の `--arn` で固定され、後から変えられない（変えるときは連携を作り直す）
8. **Bedrock を呼ぶルートは公開 URL から叩ける**：今回は秘密の変数と同じヘッダーを要求して 401 を確認。本番はログイン必須か回数制限が要る
9. **無料プランの止まり方**：7日無アクセスに加え、BCU の枠（バックエンドごとに月100 BCU 時間）を超えても止まり、`aws amplifygen3 backend resume` まで戻らない。定期アクセスの間隔は控えめに
10. **マイグレーションの形**：テーブルごとに grant・RLS・policy を同じファイルに書く。メンバー同士が見える形は `private` スキーマの definer 関数（`/rest/rpc` に出ない）で再帰を避ける。この型は `patterns/case-rooms-rls/` の土台になる

## 次にやること

1. 中身を確かめてから最初のコミットと push（Private）
2. use case form の提出後、`/api/extract` を `model: claude` で再試行し、`04-bedrock.md` に追記
3. 依頼 02（土台づくり）へ：暗号化の土台（案件の鍵・メンバーの鍵・鍵を配る・合言葉）を最初に

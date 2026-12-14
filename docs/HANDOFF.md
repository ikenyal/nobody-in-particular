# HANDOFF（依頼 01）

更新：2026-12-14。結果の詳細は `docs/spikes.md`、証拠は `docs/evidence/`。

## 決まったこと

- リージョン：**ap-northeast-1（東京）**（2026-12-13 Kento）
- AWS のプロファイル：`aws-profile`（既定のプロファイルの鍵は無効なので、必ず指定する）
- Claude Code の再起動は不要だった：このセッションで `aws-amplify` スキルがすでに読み込まれており、`Skill` から呼び出して使った

## 終わったこと

- リポジトリ：ローカル `~/git/ikenyal/nobody-in-particular`、GitHub `ikenyal/nobody-in-particular`（**Private**）。git の名前とメールはこのリポジトリだけ noreply（`git config --local`）。`.gitignore` は依頼の6つと `.DS_Store`。ライセンスなし。main に push 済み
- AWS CLI を 2.40.4 → 2.43.3 に更新（Homebrew）。2.40.4 には `aws amplifygen3` が無かった
- スキル：`aws agent-toolkit add-skill --skill-name aws-amplify`（v3）。`--agent` なしなので Cursor・Kiro・`~/.agents` にも入った（`01-add-skill.md`）
- 予算 `nobody-in-particular-guard`：月 10 ドル、実額 80%・100% と予測 100% で （通知先のメールアドレス） に通知。**このアカウントには別の作品用の予算もある**（別に1つ作った）
- (a)〜(e) のスパイク。(a)(b)(c)(e) はできた。(d) は Nova ならできた、Claude は form 待ち

## 人の作業が要ること

1. ~~Anthropic の use case form の提出~~：2026-12-13 に Kento が提出、UTC 07:12 に Claude Haiku 4.5 の Marketplace の契約が成立。アプリ経由で呼べることを確認済み
2. **Claude Haiku 5.5 はクォータが 0**（2026-12-14 に再確認しても 0・`NOT_AVAILABLE`・「このアカウントでは使えない」。**サポートへの問い合わせは Kento から**）（東京の `jp.`・`global.` とも、1分あたりのトークン）。単価は Haiku 4.5 の10分の1（入力 0.11／出力 0.55 ドル、100万トークンあたり）。使うには Service Quotas で引き上げを申請する（引き上げ可能。1分あたり 10 万トークンで足りる）。申請を出すかは未決。出すまでは Haiku 4.5 か Nova 2 Lite で進める
3. **PRF の確認**：Mac の Chrome・Safari、iPhone の Safari で試験ページの 5a・5b（生体認証が要る）。ついでに `app/packages/case-crypto/test/browser.html` も Safari で開き、7件が PASS か見る（`docs/crypto.md`）
4. ~~後片付けの判断~~：**`nip-spike` は全部残す**（2026-12-13 Kento）。残すもの：preview のバックエンド、Bedrock の連携2つ、秘密の変数、テスト用の利用者2人、架空の案件1件
   - 理由：use case form の提出後に Claude の再試行に使う。無料プランのバックエンドは2つまでなので、本番用アプリと並べても枠は足りる。7日無アクセスでの停止と `backend resume` を本番の前に観察できる
   - 本番用アプリは別の名前で作る（`nip-spike` と混ぜない）
   - 消す時期：依頼 02 の本番用アプリが動き、Claude の再試行が済んだあと。消す前に人の確認を取る
5. ~~SSO のログインし直し~~：2026-12-14 に済み
6. ~~担当者の画面とやり取りをブラウザで試す~~：2026-12-14 に Kento が確認（担当者のログイン → 鍵 → 案件の一覧と案件番号での絞り込み → 報告者の書き込みを読む → 返信 → 報告者の画面に「窓口の担当者」として出る）。テスト用の値は `app/.secrets/rls-check/`

## 計画に影響すること（番号は報告と同じ）

1. **Docker・Finch が無い** → ローカルの DB は動かない。ただし、**`brew install libpq` の psql 18 を `--psql` で指せば、preview の DB に `db lint` をかけられた**（`05-lint-rls-check-rules.md`）。権限テストも `scripts/rls-check.sh` で preview に何度でも回せる。Finch を入れるかは、ローカルで速く回したくなったら決めればよい
2. **Basic では OIDC のアクセス制御（環境を社員だけにする）が無い**（Pro 以上）。アプリのログインの OIDC（`genericOAuth`）とパスキーは別の機能で使える。計画 7章の「会社のログイン」はこちらで作る
3. **パスキーの PRF は、ログイン用とは別の WebAuthn の呼び出しにする前提**（バックエンドのパスキーで PRF を受け取れるかは不明。内蔵ブラウザでは PRF が無効）
4. **回数の制限は自前で**：Basic の firewall にはレート制限が無い。人数を返す関数（anon に公開）と Bedrock を呼ぶルートの両方に、サーバー側で回数の制限を付ける
5. **抜き出しはロジックが主、LLM は見落としを足すだけ**（2026-12-13 Kento と決定。PLAN.md 5章を改訂済み）
   - 理由：LLM は temperature 0 でも手がかりを落とした（6件→4件）。「物流の同僚」の「物流」を本人の部署として拾う誤りが Haiku 4.5・Sonnet 4.6 で出て、Haiku 4.5 は `about`（本人か他人か）の欄を足しても誤った。Nova 2 Lite は正しく分けたが、確率で動く判断に本人を守る役を任せない
   - 間違いの向き：他人の手がかりを本人扱い → 警告が強すぎる（安全側）。本人の手がかりの見落とし・他人扱い → 「大丈夫」と出る（危険側）。設計はすべて安全側に倒す
   - 形：組織図から作った辞書と規則で抜き出す → 本人か他人かは「本人」とみなし、他人の印は本人に確認してから外す → LLM は辞書に無い言い方を足すだけ（本文にそのまま有る・組織図の値に対応する、をコードで確認）。**LLM は手がかりを減らせない**
   - LLM を使わない設定では辞書と規則だけで動く（「AI を使えないときの方式」を兼ねる）
6. **比較の測定に「抜き出し方」の比較を足す**：ロジックだけ／LLM だけ／ロジック＋LLM を、人が付けた正解の手がかりに対する見落としの件数で比べる。LLM は同じ文を複数回流して揺れも測る
   - 練習として架空の12件で回した（`docs/evidence/06-extract-compare.md`）。**ルール＋LLM は見落とし 0/25**、ルールだけ 1/25、LLM だけ 1〜7/25。LLM には**組織図の値から選ばせる**（`roster_value`）と効く。本番の30件は、ルールを書く人とは別に作る
7. **モデル**：東京の `jp.` で、Haiku 4.5 は1回 約 0.0027 ドル、Nova 2 Lite は 約 0.0007 ドル以下。記事の「動かす費用」に使える。モデルの ID は連携の `--arn` で固定され、後から変えられない（変えるときは連携を作り直す）
8. **Bedrock を呼ぶルートは公開 URL から叩ける**：今回は秘密の変数と同じヘッダーを要求して 401 を確認。本番はログイン必須か回数制限が要る
9. **無料プランの止まり方**：7日無アクセスに加え、BCU の枠（バックエンドごとに月100 BCU 時間）を超えても止まり、`aws amplifygen3 backend resume` まで戻らない。定期アクセスの間隔は控えめに
10. **マイグレーションの形**：テーブルごとに grant・RLS・policy を同じファイルに書く。メンバー同士が見える形は `private` スキーマの definer 関数（`/rest/rpc` に出ない）で再帰を避ける。この型は `patterns/case-rooms-rls/` の土台になる

## 次にやること

1. ~~中身を確かめてから最初のコミットと push（Private）~~：済み
2. ~~use case form の提出後、`/api/extract` を `model: claude` で再試行~~：済み（Haiku 4.5 は使える）
3. Haiku 5.5：12/14 に再確認しても 0 のまま → **Kento がサポートに問い合わせる**（文面は会話で下書き済み）。通ったら、管理者のロールで最初の1回を呼んで Marketplace の契約を作り、5.5 用の Bedrock の連携を足して比較を回し直す。使えるまでは Haiku 4.5 か Nova 2 Lite
4. 依頼 02（土台づくり）：
   - ~~暗号化の土台~~ → `app/packages/case-crypto/`（2026-12-14。テスト20件、Chromium でも確認。`docs/crypto.md`）
   - ~~鍵と暗号文を置くテーブル~~ → 本番用アプリ `nobody-in-particular` を作り、preview にだけ出した（production は未デプロイ）。権限テスト `app/scripts/rls-check.mjs` は 40 PASS（`docs/evidence/07-app-crypto-rls.md`）。報告は `submit_case` 1本で出し、受付番号はハッシュだけをサーバーに送る
   - ~~画面の土台~~ → Vite＋React の静的な SPA（2026-12-14 決定）。報告する・自分の報告を見る・担当者（ログイン、鍵の作成と解錠、案件の復号）を preview に出した。CSP は `<meta>` で入れ、Trusted Types も有効（`docs/frontend.md`、`docs/evidence/08-frontend.md`）。**`<meta>` では frame-ancestors が効かず、クリックジャッキングは止められない**（守れないものに書く）
   - ~~提出時は英語が主、日本語に切り替えられる画面にする~~（2026-12-14 Kento。ハッカソンの審査は英語）→ 画面は済み（`docs/frontend.md`「言語」）
   - **英語が主になって変わること（未決を含む）**：
     - **メーターの抜き出しの規則は日本語だけ**（`spikes/extract-rules/extract.mjs`：「夜勤」「先週の火曜」「入って2週間」「私しかいなかった」などの正規表現と辞書）。英語の報告文には効かない。英語の規則（night shift／last Tuesday／two weeks after I joined／I was the only one there など）を足す。**決定（2026-12-14 Kento）：英語と日本語の両方**。規則は言語ごとに持ち、報告文の言語で選ぶ（混ざった文は両方かける＝見落としを減らす安全側）
     - 架空の会社・120人の組織図は英語。報告文と比較の測定は英語を主に、日本語も同じ形で用意する
     - 期限の時計は日本の法律（公益通報者保護法の20日、個人情報の漏えいの報告）。英語の画面では「日本の法律による」と明記して出す案。冒頭の困りごとの裏付け（報道・法改正）も英語の読み手向けに説明が要る
     - LLM に出す指示文と、要約・言い換えの候補も英語で検証し直す
   - ~~やり取り~~ → `messages`（2026-12-14。権限テスト 58 PASS、`docs/evidence/09-messages.md`）
   - ~~報告者の証明と回数の制限~~ → 2026-12-14（`docs/evidence/10-reporter-proof-rate-limits.md`）。アドレスごとの制限は WAF（有料プラン）なので人の判断待ち
   - ~~閲覧の記録~~ → 2026-12-14（権限テスト 81 PASS、`docs/evidence/11-access-log.md`）
   - ~~メンバーの追加と鍵の作り直し~~ → 2026-12-14（権限テスト 108 PASS、ブラウザでも確認済み、`docs/evidence/12-members-rotation.md`）。やり取りの読み取りも記録つきに（レビューの指摘）
   - ~~メーター（抜き出しの規則、英語と日本語）~~ → 2026-12-14 規則だけの方式を画面に入れた（`docs/evidence/13-meter.md`、権限テスト 115 PASS）
   - ~~メーターに LLM の見落とし補いと言い換えの候補~~ → 2026-12-14 Nova 2 Lite で入れた（`docs/evidence/14-meter-ai.md`）。Bedrock の連携 `nip_meter_nova` は preview だけ。悪用されたときの費用は1日最大 約1ドル
   - **Kento**：Nova 2 Lite の利用が AWS のクレジットの対象か確かめる
   - ~~言い換えで意味が残る弱点（「最近入った」）の対策~~ → 2026-12-14 規則の追加と、AI の「まだ分かる値」で塞いだ（`docs/evidence/14-meter-ai.md`）
   - ~~架空の通報文30件で測る~~ → 2026-12-14（`docs/evidence/15-meter-30.md`）。名前だけ消す：5人未満 7/30 → メーターの言い換え：2/30。抜き出しの見落とし 規則＋AI 1/67。言い換えで文が崩れた 5/30
   - **Kento**：③の判定（`app/eval/judged.json`、Claude の仮判定）を確かめる
   - ~~言い換えの崩れの対策~~ → 2026-12-14 プロンプト（句ごと・そのまま入る形）と、当てはめた文の確かめ（`rewriteProblem`）。同じ30件（調整用）で崩れ 5/30 → 2/30（`docs/evidence/15-meter-30.md` の2回目）
   - ~~規則の追加と新しい30件~~ → 2026-12-14（2セット目、`docs/evidence/15-meter-30.md` の3回目）。**記事の数字**：名前だけ消す 5人未満 4/30 → メーターの言い換え 1/30。抜き出しの見落とし 規則＋AI 3/57。メーターが甘く出た 1/30（n14「Three weeks ago」）。言い換えの崩れ 1/30
   - **Kento**：③の判定（`app/eval/judged-set2.json`・`judged.json`、Claude の仮判定）を確かめる
   - 次：相対の日時（N weeks ago）・時刻からの夜勤・「right after I joined」・「admin office」の規則。人が書いた文での測定（Claude が書いた文だけでは偏る）。配布への署名は候補。
   - ~~画面の日本語を全部見直す~~ → 2026-12-14。`app/src/i18n/messages.ts` の ja を英語と突き合わせて、社内の通報窓口の画面として自然な言い方にそろえた。主な言い換え：報告→通報、報告者→通報者、合言葉→パスワード（担当者は「鍵のパスワード」）、窓口の担当者→窓口担当者、届く先→送信先、見せる範囲→閲覧範囲、指紋→フィンガープリント、やり取り→メッセージ、閲覧の記録→操作履歴、足す→追加、鍵を閉じる／開ける→鍵をロック／ロックを解除。コードと文書の中の呼び名（報告者、合言葉など）は変えていない抜き出しは `spikes/extract-rules/` の形から

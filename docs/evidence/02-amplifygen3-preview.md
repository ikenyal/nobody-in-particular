# 証拠：aws-amplify スキルを使って `aws amplifygen3` を実行した（スパイク (a)）

- 日時：2026-12-13（UTC 06:30 ごろ）
- 実行者：Claude Code（デスクトップアプリ、Opus 5.5）。この会話で `Skill` ツールから `aws-amplify` スキルを呼び出し、その手順（`references/getting-started.md`・`backend-add.md`・`backend-migrations-create.md`）に沿って Bash で実行した
- アカウント：検証用（SSO の AdministratorAccess）。リージョン ap-northeast-1。アカウント ID は伏せ字、ホームのパスは `~`
- 場所：`spikes/amplify-hello/`

## 1. 作成とバックエンドの追加

```console
$ aws amplifygen3 app list
No apps found in this account and region.
Create one with 'aws amplifygen3 create'.
(exit 0)
$ aws amplifygen3 create --name nip-spike --yes
Waiting for IAM role to become available...
This directory has an index.html and no package.json, so there is nothing to build. Put the files the site serves in a folder of their own (public/, say) and deploy that folder as it is:
  aws amplifygen3 deploy --prebuilt public
Only that folder is published, not the rest of the project.

✓ App 'nip-spike' created successfully.

Configuration file created:
    amplify.jsonc

Website URL will be created after the first deployment.

Environments created:
  - preview  (default)
  - production

Next:
  Deploy to preview:
    aws amplifygen3 deploy --prebuilt public
  Deploy to production:
    aws amplifygen3 deploy -e production --prebuilt public
  Change app settings (build commands, WAF):
    aws amplifygen3 app edit

Using an AI coding agent? Install the Amplify Gen 3 skill so the agent knows the Gen 3 commands and config:
    aws agent-toolkit add-skill --skill-name aws-amplify
(exit 0)
$ cat amplify.jsonc
{
  "name": "nip-spike",
  "env": {
    "production": {},
    "preview": {}
  }
}
(exit 0)
$ aws amplifygen3 local backend add
Using an AI coding agent? Install the Amplify Gen 3 skill so the agent knows the Gen 3 commands and config:
  aws agent-toolkit add-skill --skill-name aws-amplify
{"ok": true, "data": {"app": "nip-spike", "type": "fullstack", "config": "amplify.jsonc (updated)", "path": "~/git/ikenyal/nobody-in-particular/spikes/amplify-hello"}, "next_steps": ["Add SQL files to migrations/", "aws amplifygen3 local run", "Put the files the site serves in public/ (only that folder is published)", "aws amplifygen3 deploy"]}
(exit 0)
$ cat amplify.jsonc
{
  "name": "nip-spike",
  "env": {
    "production": {},
    "preview": {}
  },
  "deploy": {
    "install": "true",
    "build": "true",
    "output_directory": "public"
  },
  "backend": {}
}
(exit 0)
$ ls -la
(exit 0)
```

## 2. preview へのデプロイ（バックエンドつき、マイグレーション1件）

```console
$ aws amplifygen3 deploy
Deploying to App "nip-spike"
→ App "nip-spike" has no backend; creating it from amplify.jsonc...
→ Uploading files
✓ Files uploaded in 0.2s

DeploymentID idj2u7do3x created in Environment preview!
  Visit:    URL Pending
  Monitor:  https://ap-northeast-1.console.aws.amazon.com/amplifygen3/apps/nip-spike/deployments/preview/idj2u7do3x
The deployment URL will be shown once the deployment completes.
  → Queued...
  → In progress...
  ✓ Migrations applied in 24s (1 applied)
  ✓ Built in 0.5s
  ✓ Deployed in 1.7s
  ✓ Deployment succeeded! (29s)

DeploymentID idj2u7do3x created in Environment preview!
  Visit:    https://preview-hrhk--nip-spike.amplify.app
  Monitor:  https://ap-northeast-1.console.aws.amazon.com/amplifygen3/apps/nip-spike/deployments/preview/idj2u7do3x
A new URL can take up to a minute to reach every edge location, so the first visitors may see intermittent errors. No action is needed.
✓ Backend READY on branch source-upload: 1 migration applied (20261213063500_spike_rls_and_roster); /health answers 200 after 1s
✓ https://preview-hrhk--nip-spike.amplify.app answers 200 after 2s
Warning: Security lint NOT run: row level security on the migrated tables was not checked.
  Why: The lint runs psql in the local backend image, and this machine has no verified one for this app yet. The first db lint pulls the image once, and every deploy after it lints without a pull. To lint without a container, use a psql 16+ on this machine: set AWS_AMPLIFY_PSQL_BIN to its path, which every deploy reads, or pass --psql <path> to 'aws amplifygen3 db lint --env preview'.
  Run it: aws amplifygen3 db lint --env preview
(exit 0)
```

## 3. Bedrock の連携と、Node.js のサーバーを足して再デプロイ

```console
$ aws amplifygen3 integration connect bedrock --name spike_ai --env preview --arn arn:aws:bedrock:ap-northeast-1:<ACCOUNT_ID>:inference-profile/jp.anthropic.claude-haiku-4-5-20251001-v1:0
✓ Created Bedrock integration 'spike_ai'
  Model:      jp.anthropic.claude-haiku-4-5-20251001-v1:0
✓ Connected to preview

Note: this integration's environment variables and session policy are not
available to the app until the environment is deployed again.

Next:
  Deploy preview to apply it:
    aws amplifygen3 deploy --env preview
(exit 0)

$ aws amplifygen3 deploy
Deploying to App "nip-spike"
→ Uploading files
✓ Files uploaded in 0.2s

DeploymentID l3ad4h5an0 created in Environment preview!
  Visit:    https://preview-hrhk--nip-spike.amplify.app
  Monitor:  https://ap-northeast-1.console.aws.amazon.com/amplifygen3/apps/nip-spike/deployments/preview/l3ad4h5an0
  → Queued...
  → In progress...
  ✓ Migrations applied in 23s (0 applied, 1 skipped)
  ✓ Built in 5.7s
  ✓ Deployed in 9.9s
  ✓ Deployment succeeded! (41s)
✓ Backend READY on branch source-upload: no new migrations, 1 already applied; /health answers 200
✓ https://preview-hrhk--nip-spike.amplify.app answers 200 after 1s
(exit 0)
```

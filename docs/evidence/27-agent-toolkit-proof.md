# Agent Toolkit proof: the Amplify skill was installed and used to build this app

This page is in English because the competition asks for this proof. The output below is copied from the Claude Code session that built the app.
`…` marks lines left out. The home folder is written as `~` and the AWS account ID is removed. Times are UTC.

## 1. Install the skill (13 December 2026, 06:23)

```console
$ aws agent-toolkit add-skill --skill-name aws-amplify
  Installed aws-amplify (v3) to Universal (Codex, Devin, Gemini CLI, OpenCode, Windsurf) — ~/.agents/skills.
  Installed aws-amplify (v3) to Claude Code — ~/.claude/skills.
  Installed aws-amplify (v3) to Cursor — ~/.cursor/skills.
  Installed aws-amplify (v3) to Kiro — ~/.kiro/skills.
```

Full output, with `list-installed-skills`: [01-add-skill.md](01-add-skill.md).

## 2. The agent loads the skill (13 December 2026, 06:30)

The tool call in the session log. The request is in Japanese: "Create a small test app (static page + backend) in ap-northeast-1: create → local backend add → deploy (preview). No Docker or Finch."

```json
{"skill": "aws-amplify", "args": "新規の小さな検証アプリ（静的ページ＋バックエンド）を ap-northeast-1 で create → local backend add → deploy（preview）する。Docker/Finch は無い。"}
```

```text
Launching skill: aws-amplify
```

The agent first followed the skill on that small test app: [02-amplifygen3-preview.md](02-amplifygen3-preview.md).

## 3. The agent creates and deploys this app (13 December 2026, 20:27)

```console
$ aws amplifygen3 create --name nobody-in-particular --yes
…
✓ App 'nobody-in-particular' created successfully.
…
$ aws amplifygen3 deploy
Deploying to App "nobody-in-particular"
→ App "nobody-in-particular" has no backend; creating it from amplify.jsonc...
…
DeploymentID sysq98duca created in Environment preview!
…
  ✓ Migrations applied in 22s (1 applied)
  ✓ Built in 0.5s
  ✓ Deployed in 1.4s
  ✓ Deployment succeeded! (26s)
```

Most later changes were deployed to preview in the same way. The skill tells the agent to wait for a person's own yes before a production deploy.

## 4. Production, after a person said yes (16 December 2026, 00:11)

```console
$ aws amplifygen3 deploy -e production
…
DeploymentID qo14leru9n created in Environment production!
…
  ✓ Migrations applied in 30s (25 applied)
  ✓ Built in 6.4s
  ✓ Deployed in 9.4s
  ✓ Deployment succeeded! (48s)
…
✓ https://nobody-in-particular.amplify.app answers 200 after 2s
```

What was checked after this deploy (in Japanese): [26-production.md](26-production.md).

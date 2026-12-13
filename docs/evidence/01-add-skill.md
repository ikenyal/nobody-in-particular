# 証拠：Agent Toolkit の aws-amplify スキルを入れた

- 日時：2026-12-13（UTC 06:23）
- 実行：Claude Code（デスクトップアプリ）から Bash で実行。出力はそのまま（ホームのパスは `~` に置換、アカウント ID は伏せ字）
- 補足：`--agent` を付けないと、検出されたすべてのエージェント（Claude Code・Cursor・Kiro・共通の ~/.agents）に入る

```console
$ date -u
Sun Dec 13 06:23:05 UTC 2026
$ aws --version
aws-cli/2.43.3 Python/3.15.2 Darwin/27.2.0 source/arm64
$ aws agent-toolkit add-skill --skill-name aws-amplify
  Installed aws-amplify (v3) to Universal (Codex, Devin, Gemini CLI, OpenCode, Windsurf) — ~/.agents/skills.
  Installed aws-amplify (v3) to Claude Code — ~/.claude/skills.
  Installed aws-amplify (v3) to Cursor — ~/.cursor/skills.
  Installed aws-amplify (v3) to Kiro — ~/.kiro/skills.
(exit 0)
$ aws agent-toolkit list-installed-skills
{
    "skills": [
        {
            "agent": "Universal (Codex, Devin, Gemini CLI, OpenCode, Windsurf)",
            "name": "aws-amplify",
            "path": "~/.agents/skills/aws-amplify/SKILL.md"
        },
        {
            "agent": "Claude Code",
            "name": "aws-amplify",
            "path": "~/.claude/skills/aws-amplify/SKILL.md"
        },
        {
            "agent": "Cursor",
            "name": "aws-amplify",
            "path": "~/.cursor/skills/aws-amplify/SKILL.md"
        },
        {
            "agent": "Kiro",
            "name": "aws-amplify",
            "path": "~/.kiro/skills/aws-amplify/SKILL.md"
        }
    ]
}

```

## まだ残っていること

- Claude Code の再起動後に、スキル経由で `aws amplifygen3` を実行した証拠（`02-amplifygen3-*.md`）を追加する。AWS の SSO ログインとリージョンの決定待ち

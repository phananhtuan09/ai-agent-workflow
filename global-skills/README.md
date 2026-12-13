# Global Skills

These are machine-wide skills, installed once per machine instead of once per repository.
They are intentionally separate from the project-scoped canonical skills in `skills/` and are not installed by the default coding workflow kit.

The installer (`npx ai-workflow-init`) does **not** install these.
Hand this file to an agent and ask it to install them; it fetches the content straight from GitHub.

| Skill | Role |
| --- | --- |
| `brainstorm-partner` | Manually invoked. Read-only thinking partner for vague ideas, hard bugs, and technical decisions; opt-in Grill mode interviews you until every feature or design decision is settled. |
| `diagnose-bug` | Experimental, manually invoked. Finds a bug's root cause before fixing it: red repro first, minimise, ranked falsifiable hypotheses, evidence, then a fix with a regression test; stops after three failed fixes, and works statically (unverified patch) when nothing can run. |
| `explain-topic` | Experimental, manually invoked. Explains any topic, concept, or code at the user's level in that field, in Vietnamese; handles follow-ups (still confused, go deeper, what am I missing, check my understanding) and draws terminal-friendly diagrams. Also explains an agent's last response or output file. |
| `handoff` | Manually invoked. Compacts the current conversation into one temp file for the next session to read, pointing to plans (`docs/plans/active/` when present), PRs and issues instead of copying them, with suggested skills. |
| `idea-scout` | Experimental, manually invoked. Proposes a ranked shortlist of up to 5 feature ideas grounded in project intent, GitHub issues, and chosen similar products, in the user's language. |
| `prompt-leverage` | Rewrites a raw prompt into Expected output, Effort, and How to verify, in the user's language. |
| `smart-commits` | Groups the working tree into intent-based commits, following the repository's proof rules and commit convention, and pushes on request. |
| `triage` | Labels GitHub issues as needs-info, ready-for-agent, or ready-for-human and comments with questions, an agent brief, or the decision needed; uses the `gh` account that matches the git remote. |

## Layout

`~/.claude/skills/` holds the real content and is the single source of truth.
Every other runtime gets a short pointer file that tells the agent to read the Claude copy.

```
~/.claude/skills/<skill>/SKILL.md     full content
~/.agents/skills/<skill>/SKILL.md     pointer stub
```

`~/.agents/skills/` is the documented user-scope path for Codex and is also read by OpenCode, so one stub location serves both.

## Install

Run every block in bash; zsh, the macOS default shell, does not split `$SKILLS` into words, so run `bash` first or save the block to a file and run it with `bash`.
Every block defaults to all skills from `main`.
To install only some skills, add the same `SKILLS` assignment as the first line of every block, including Verify, for example `SKILLS="brainstorm-partner"`.
To install from another branch, also add `BRANCH=<branch>` to step 1; the other blocks download nothing.
In a shell that persists between commands, you can export both once instead.

### 1. Full content into the Claude scope

```bash
: "${SKILLS:=brainstorm-partner diagnose-bug explain-topic handoff idea-scout prompt-leverage smart-commits triage}"
: "${BRANCH:=main}"
BASE="https://raw.githubusercontent.com/phananhtuan09/ai-agent-workflow/$BRANCH/global-skills"

for skill in $SKILLS; do
  mkdir -p "$HOME/.claude/skills/$skill"
  curl -fsSL "$BASE/$skill/SKILL.md" -o "$HOME/.claude/skills/$skill/SKILL.md"
done
```

### 2. Pointer stubs into the agents scope

Each stub keeps its own frontmatter, because `description` is what makes a runtime choose the skill.
Only the body is replaced by the pointer.

```bash
: "${SKILLS:=brainstorm-partner diagnose-bug explain-topic handoff idea-scout prompt-leverage smart-commits triage}"

for skill in $SKILLS; do
  src="$HOME/.claude/skills/$skill/SKILL.md"
  mkdir -p "$HOME/.agents/skills/$skill"
  {
    awk 'NR==1&&/^---$/{print;inside=1;next} inside&&/^---$/{print;exit} inside{print}' "$src"
    printf '\n# %s\n\n' "$skill"
    printf 'This file is a pointer. The full skill lives in one place only:\n\n'
    printf '`~/.claude/skills/%s/SKILL.md`\n\n' "$skill"
    printf 'Read that file in full right now, then follow it exactly.\n'
    printf 'Do not act and do not answer before finishing the read.\n'
    printf 'If the file cannot be read, stop and tell the user; never guess its contents.\n'
  } > "$HOME/.agents/skills/$skill/SKILL.md"
done
```

## Constraints

These were established by testing against real runtimes; violating them fails silently.

- **Every `SKILL.md` must be a plain regular file.**
- **Never use a symlink.** Codex skips a `SKILL.md` that is a symlink, so the skill simply never appears in its skill list, with no error.
- **Never use a hard link.** Editors that rewrite a file replace its inode, which detaches the link and lets the copies drift apart silently.
- **Do not create anything under `~/.codex/skills/`.** Codex reads `~/.agents/skills`; a second copy only adds a file that can go stale.

## Verify

```bash
: "${SKILLS:=brainstorm-partner diagnose-bug explain-topic handoff idea-scout prompt-leverage smart-commits triage}"

for skill in $SKILLS; do
  head -2 ~/.claude/skills/$skill/SKILL.md ~/.agents/skills/$skill/SKILL.md
done
find ~/.claude/skills ~/.agents/skills -name SKILL.md -type l
```

The `find` must print nothing; any output means a symlink slipped in.

## Update

Re-run step 1 to refresh the content.
Step 2 is only needed when a skill's `description` changes.

## Removed skills

`explain-output` was replaced by `explain-topic`. Delete a copy installed earlier so it does not stay available next to the new skill: `rm -rf ~/.claude/skills/explain-output ~/.agents/skills/explain-output`.

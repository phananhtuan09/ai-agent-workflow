---
phase: agent-execution-observation
schema_version: ai-agent/observation-v2
status: agent-reported-observation
recorded_at: 2026-12-08T10:20:00Z
subject: migration-save-flow-e2e
observation_scope: runtime-tool
workflow_name: unknown
workflow_version: unknown
workflow_phase: unknown
runtime: claude
model: claude-sonnet-5-5
session_reference: unknown
task_class: runtime-e2e-verification
category: tool-failure
outcome_state: completed
human_intervention: none
---

# Agent Execution Observation: Oversized tool outputs and compound shell commands denied by permissions

## Task Context
Runtime verification and cleanup of temporary containers, files and git worktrees.

## Expected Behavior
Tool calls return output of a size the agent can use, and cleanup commands are accepted or the agent knows in advance which forms are blocked.

## Observed Friction
- A code-graph query with content included returned about 79,000 characters, was saved to a file and had to be grepped.
- A DevTools accessibility snapshot of a form with large option lists returned about 700 lines, almost all irrelevant `option` entries; the agent switched to small `evaluate_script` calls afterwards.
- A single compound cleanup command (container removal, `git worktree remove --force`, file deletion, `rm -r`) was denied as a whole; splitting it worked for everything except `rm -r`, which stayed denied and left two temporary directories for the human to delete.
- A `sleep N; cat log` wait was blocked by the harness and had to be replaced by a background `until` loop.
- `gh` was unusable because the selected account token was invalid and the API rate limit was exhausted, so the planned issue creation was replaced by pushing observation files.

## First Visible Divergence
Each item surfaced on the first attempt of that command type.

## Impact
Several wasted calls and context tokens; two temporary directories left for the human to remove.

## Extra Work or Recovery
Splitting commands, switching tools, and using git over SSH instead of `gh`.

## Human Intervention
The human was asked to run two `rm -r` commands.

## Workaround or Current State
Completed with the two leftovers noted above.

## Evidence References
- tool results reporting `exceeds maximum allowed tokens`, permission-denied messages and the `gh auth status` output

## Agent Attribution Hint (Unverified)
The agent had no list of which tool forms are permitted or oversized in this environment.
Possible rule: prefer targeted queries and `evaluate_script` over full snapshots on option-heavy forms, issue one destructive command per call, and check `gh auth status` and the rate limit before planning on GitHub API calls.

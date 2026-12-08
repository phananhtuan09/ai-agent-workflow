---
phase: agent-execution-observation
schema_version: ai-agent/observation-v2
status: agent-reported-observation
recorded_at: 2026-12-08T10:20:00Z
subject: migration-save-flow-e2e
observation_scope: task-environment
workflow_name: unknown
workflow_version: unknown
workflow_phase: unknown
runtime: claude
model: claude-sonnet-5-5
session_reference: unknown
task_class: runtime-e2e-verification
category: rework
outcome_state: completed
human_intervention: none
---

# Agent Execution Observation: Temporary stacks, helper files and worktree removed too early, then rebuilt twice

## Task Context
Runtime verification needed two temporary app stacks (code after the fix, code before the fix), helper scripts for the object store, and a throw-away git worktree for the old code.

## Expected Behavior
Cleanup happens once, after all requested verification (including follow-up requests the human may add) is finished, or the environment is rebuilt from one script.

## Observed Friction
Cleanup was done as soon as the first verification round finished.
The human then approved more runtime flows (create flows and "before fix" runs), so the stacks, env files, helper scripts and the old-code worktree were rebuilt, and the helper scripts had to be re-written because they had been deleted.
Part of the rebuild was written as a single large command that the human interrupted.

## First Visible Divergence
Follow-up approval for additional runtime flows arrived after cleanup had already removed the environment.

## Impact
Roughly 10-15 minutes of rebuild work and one interrupted tool call.

## Extra Work or Recovery
Rebuilt both stacks, recreated the helper scripts and the old-code worktree, then cleaned up again.

## Human Intervention
The human interrupted one large rebuild command and chose to keep the temporary stacks.

## Workaround or Current State
Completed after a second cleanup.

## Evidence References
- two separate create/remove cycles of the same temporary containers and volumes in the session
- re-created helper script files with identical content

## Agent Attribution Hint (Unverified)
Setup was not captured in a script kept with the evidence, so the rebuild was manual.
Possible rule: keep an `up.sh`/`down.sh` pair with the evidence and clean up only when the human confirms no further runs are wanted.

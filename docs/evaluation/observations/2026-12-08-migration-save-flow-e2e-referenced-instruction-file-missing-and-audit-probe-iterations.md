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
category: instruction-conflict
outcome_state: completed
human_intervention: none
---

# Agent Execution Observation: Referenced branch/commit rules file missing; many probe-script iterations in the audit phase

## Task Context
Before changing code the agent had to create a branch and commit following a team git-flow rules file named in the project instructions, then verify behavior with browser probes.

## Expected Behavior
The rules file named in the project instructions exists in the working copy, and probe scripts run correctly in a few iterations.

## Observed Friction
- The instructions named a `GITFLOW.md` file that did not exist in the worktree or in the main checkout; branch and commit naming were inferred from recent branches and commit messages instead.
- The project instructions also state that legacy code must be read only through a code-graph tool, but the tool's search returned the controller code and not the view template needed, so the needed view behavior was taken from earlier runtime evidence.
- In the earlier audit phase (known from the session summary only, not re-verified) the probe scripts needed several fixes: evidence directory missing from the worktree, the running stack mounting a different branch so a temporary stack was built, an app URL baked into the environment that made login post to another port, search results hidden by default status filters, row matching by substring, a record that was soft-deleted, dialogs accepted twice, and a click that hit a debug-toolbar button.

## First Visible Divergence
`cat .claude/GITFLOW.md` returned "No such file or directory".

## Impact
Branch name and commit message style were guesses that matched recent history; several extra probe iterations.

## Extra Work or Recovery
Searched for the file, then followed the existing branch and commit conventions.

## Human Intervention
none observed

## Workaround or Current State
Recovered; the guessed naming matched the repository history.

## Evidence References
- failed `cat`/`ls` of the rules file; search for the file returned nothing
- summary of the earlier session listing the probe fixes (unverified here)

## Agent Attribution Hint (Unverified)
Project instructions reference files that are not installed in worktrees.
Possible rule: when a mandatory referenced file is missing, say so once and state which convention was used instead (the agent did this in its report to the human).

---
phase: agent-execution-observation
schema_version: ai-agent/observation-v2
status: agent-reported-observation
recorded_at: 2026-12-08T10:20:00Z
subject: migration-save-flow-e2e
observation_scope: coordination
workflow_name: unknown
workflow_version: unknown
workflow_phase: unknown
runtime: claude
model: claude-sonnet-5-5
session_reference: unknown
task_class: runtime-e2e-verification
category: blocker
outcome_state: completed
human_intervention: yes
---

# Agent Execution Observation: Human had to ask why a long run was taking so long

## Task Context
Long write-flow test runs (three system runs, about 10-15 minutes each) were executed in the background.

## Expected Behavior
During long runs the agent gives short status lines when it is waiting or blocked, and says what is running and how long it may take.

## Observed Friction
The agent went quiet while background jobs ran and, in another stretch, while it kept debugging a failing script.
The harness reminded the agent several times that the human had not heard from it.
The human asked "has it finished, I have not seen it complete in an hour" and later "where is it stuck".

## First Visible Divergence
No status text was written between starting the long background run and the human's first question.

## Impact
Human uncertainty and extra messages; the human could not tell a live run from a stuck one.

## Extra Work or Recovery
The agent then checked processes and logs and reported which of three runs had finished.

## Human Intervention
Two direct questions about progress.

## Workaround or Current State
Recovered; status was reported after each question.

## Evidence References
- human messages asking about completion and where it was stuck
- repeated harness reminders that the human had not heard from the agent

## Agent Attribution Hint (Unverified)
Waiting on background tasks and debugging in silence were both treated as "no need to speak".
Possible rule: send a one-line status when a background run is started (expected duration) and every few minutes while still waiting.

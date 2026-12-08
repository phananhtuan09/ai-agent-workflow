---
phase: agent-execution-observation
schema_version: ai-agent/observation-v2
status: agent-reported-observation
recorded_at: 2026-12-08T09:55:00Z
subject: migration-save-flow-e2e
observation_scope: model-execution
workflow_name: unknown
workflow_version: unknown
workflow_phase: unknown
runtime: claude
model: claude-sonnet-5-5
session_reference: unknown
task_class: runtime-e2e-verification
category: assumption
outcome_state: completed
human_intervention: none observed
---

# Agent Execution Observation: Write test assumed legacy and migrated apps share one database

## Task Context
The agent ran real save flows (create/edit/copy/revise) on both a legacy app and a migrated app, with the human's approval to write test data, snapshotting and restoring DB rows around each flow.

## Expected Behavior
Before any write test, the agent confirms which database (host and name) each stack really connects to, snapshots those rows and records max ids per stack.

## Observed Friction
The agent assumed both stacks used the same database container, because an earlier read-only comparison matched.
The legacy stack actually used a different database instance.
The first write run therefore changed rows in a database that had no snapshot, and the new-record ids in the run output were read from the wrong database.

## First Visible Divergence
Legacy flows reported success ("saved") but the agent's max-id check on the assumed database showed no new rows.

## Impact
Test rows and modified rows remained in the legacy database until the agent noticed.
Cleanup was done by deleting rows above the previous max id and restoring the edited rows from the other database's copy, which was only checked as identical for untouched rows, so the exact original state could not be proven.
The legacy flows had to be run again with the correct database.

## Extra Work or Recovery
Looked up the legacy stack's DB host from its configuration, compared untouched rows across the two databases, deleted the test rows, restored edited rows, and re-ran the legacy write flows.

## Human Intervention
none observed

## Workaround or Current State
Recovered; both databases were back at their original max ids and the 2 edited records matched the other database's copy.

## Evidence References
- run output where `newIds` was null for flows that flashed a saved message
- legacy app database configuration pointing at a different host than the assumed one

## Agent Attribution Hint (Unverified)
Read-only parity checks passing on equal data were taken as proof that the storage is shared.
Possible addition for `runtime-e2e-test`: a pre-write checklist item "confirm DB host and name per stack from its own config, snapshot per stack, record max ids per stack".

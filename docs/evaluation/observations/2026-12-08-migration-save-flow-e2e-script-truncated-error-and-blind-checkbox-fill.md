---
phase: agent-execution-observation
schema_version: ai-agent/observation-v2
status: agent-reported-observation
recorded_at: 2026-12-08T09:55:00Z
subject: migration-save-flow-e2e
observation_scope: runtime-tool
workflow_name: unknown
workflow_version: unknown
workflow_phase: unknown
runtime: claude
model: claude-sonnet-5-5
session_reference: unknown
task_class: runtime-e2e-verification
category: retry-loop
outcome_state: completed
human_intervention: yes
---

# Agent Execution Observation: Playwright flow failed with a truncated error; root cause found only after switching to DevTools MCP

## Task Context
The agent was verifying real save flows (create, edit, copy, revise) of a migrated web app against its legacy version, using a Playwright script with a generic form filler, followed by DB/object-store snapshot and cleanup after every flow.

## Expected Behavior
After the first unexplained UI failure the agent keeps the full error and an artifact of the page, or reproduces the step interactively, and finds the cause quickly.

## Observed Friction
The flow passed on the legacy app and failed on the migrated app with `locator.click: Timeout 30000ms exceeded.`
The script truncated every error to its first 200 characters, so the Playwright call log was lost, and it saved no screenshot or page text at the failure point.
The agent re-ran the whole write flow, each run wrapped in snapshot and cleanup (about 10 minutes per run), before adding more logging.

## First Visible Divergence
The first migrated-app run returned only the truncated timeout message, with no artifact showing what blocked the click.

## Impact
About an hour of wall-clock time for a step that took a few minutes once driven interactively.
Two human interruptions were needed ("where is it stuck", then "stop poking, use the DevTools MCP").

## Extra Work or Recovery
Several full re-runs of the same flow.
With Chrome DevTools MCP the agent repeated the steps by hand; the confirm page showed a framework debug page `Undefined array key "photomask_test_number"`.
Cause: the script helper that copies field values from another form set `checked = true` on every checkbox sharing a name, which ticked a "TEST" checkbox; its dependent text input stayed disabled, so the browser did not submit it and the server read a missing key.
After changing the logic to `checked = (value === copiedValue)` and skipping disabled inputs, the flow passed on the first try.

## Human Intervention
The human asked why the run was taking so long and told the agent to stop scripting and use Chrome DevTools MCP.

## Workaround or Current State
Recovered. The save flows were then verified interactively and the task completed.

## Evidence References
- Playwright result JSON showing `locator.click: Timeout 30000ms exceeded.` with no further detail
- DevTools MCP page title `Undefined array key "photomask_test_number"` on the confirm step
- Human messages asking about the delay and redirecting to DevTools MCP

## Agent Attribution Hint (Unverified)
No rule tells the agent to stop scripting after one unexplained UI failure and reproduce it interactively, or to keep the full error and a screenshot on failure.
Generic "fill whatever is invalid / copy every field" helpers can change checkbox state and enable dependent fields.
Opening a second page of the same app in the same session can also rotate a one-time form token, so values should be read before opening the target form.
Possible additions for `runtime-e2e-test`: keep full error plus call log, screenshot and first 500 characters of page text on failure; time-box to one retry before switching to DevTools MCP; forbid blind checkbox/radio toggling in fill helpers; debug a single flow without the snapshot/cleanup wrapper.

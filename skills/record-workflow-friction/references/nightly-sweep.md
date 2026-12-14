# Nightly Paseo friction sweep

Use this mode only when a schedule the human installed starts a dedicated sweep agent.
It scans the local Paseo sessions active on the run day and records the friction they show as observations, so friction is captured without a mid-task request.

## Boundaries

- Trigger: a schedule the human created, such as a Paseo schedule; never create, change, or remove a schedule, cron job, or hook from this mode.
- Sources: local Paseo-backed sessions, resolved to their provider transcript; no cloud, remote daemon, or standalone Claude Code, Codex, or Opencode sessions.
- Window: from 00:00 local time on the run day until the sweep starts; activity after the sweep starts is out of scope.
- Read-only toward audited projects and their agents: never prompt, resume, interrupt, or modify a source agent, and never write into an audited checkout.
- Requires `workflow-evaluation` installed next to this skill for `extract_session_trace.py`; the preparation script stops when it is missing.
- The sweep workspace is the working directory the schedule starts the sweep agent in; it is a folder the human chose, never an audited project. Agents of earlier sweep runs in it do not make it one; the preparation script leaves it out of discovery and stops when a projects file lists it.
- Outputs are observation files in the sweep workspace's `docs/evaluation/observations/`; extracted traces stay git-ignored under `docs/evaluation/session-traces/`.
- Observations describe other projects, so they may carry private details: quote only the minimum the evidence needs, and leave every file uncommitted for the human to review before it reaches a shared or public repository.
- Do not diagnose root cause, write a report or ledger, commit, or change any skill or instruction file.
- Acting on the observations is a separate run: `workflow-evaluation`'s improvement loop (`references/improvement-loop.md`), started by its own schedule or by the human.

## 1. Prepare

Run the preparation script from the sweep workspace; it discovers the projects, triages the run day, selects the sessions, and extracts their traces:

```bash
python3 <record-workflow-friction-root>/scripts/sweep_prepare.py [--projects-file <file>]
```

- Without `--projects-file` it audits the working directory of every Paseo agent, archived and worktree agents included. With it, it audits only the project roots listed in that file (one absolute path per line, `#` for comments) plus their Paseo-created and manual git worktrees. The human owns that file; keep it in the sweep workspace.
- It stops with an error when the sweep workspace is listed as a project or `workflow-evaluation` is missing; report that and stop.
- It keeps only sessions linked to a Paseo agent, ranks them, and selects the first 5 plus any remaining one with a `#friction` note. The sweep's own agent is excluded automatically through `PASEO_AGENT_ID`.
- It prints one JSON manifest: the window, `projects_scanned`, `paseo_sessions_in_window`, the `deep_dive` list with each session's `trace_path` (or `extract_error`) and the `existing_observations` that already cite it, and the triage `evidence_gaps`, `unknown_activity`, `issues` and `warnings`.

## 2. Deep dive

Read the `trace_path` of every `deep_dive` entry, even when `existing_observations` is not empty; existing observations never exclude a session from the deep dive.
Skip an entry whose task is a friction sweep or a workflow evaluation.
Read the trace for observable friction from the `Categories` list in `SKILL.md`.
Before recording a friction, look for reasons it is not friction: changed human intent, expected exploration, or context missing from the trace.
Triage signals are leads, not findings; record only friction with direct trace evidence.

## 3. Record

Write one observation per distinct friction, using the `SKILL.md` artifact format with these differences:

- `status: audit-detected-observation`
- `session_reference: paseo/<agent-id> (<runtime>/<session-id>)`
- `runtime` and `model` from the trace, or `unknown`
- `## Evidence References` lists the trace path and the zero-based event `index` values
- `subject` is the audited project folder name

Before writing, compare with the entry's `existing_observations` and with files written earlier in this run that have the same `session_reference` and category.
Skip a friction only when one of those observations describes the same friction, with the same first visible divergence; record a different friction of the same category in the same session as its own observation, and still record the session's other frictions.
When no friction is found, write nothing.

## 4. Finish

End with a short summary from the manifest: projects scanned, Paseo sessions in the window, sessions deep-dived, observations written, and any `evidence_gaps`, `unknown_activity`, `issues`, `warnings`, or `extract_error`.

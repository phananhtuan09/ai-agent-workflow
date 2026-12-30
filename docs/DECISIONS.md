# Decisions

Accepted product and domain rules, recurring technical conventions, and architecture, security, compatibility, or operational decisions that future work must respect.
Read the entries relevant to the change before altering behavior they may cover.

## How to record

- Record only what a human accepted: lasting behavior, a convention, or a decision stated in the conversation, or an answer to a decision question. Do not record routine implementation choices or anything merely inferred from code, tests, or history.
- Add one `##` entry per decision under Entries, newest first, in the format below. Keep it short; link a PR, proposal, or file for long rationale.
- Update the entry that owns a topic instead of adding a competing one.
- When a decision changes, edit its entry in place and update `Date` and `Source`. When it no longer applies, delete the entry. Git history keeps earlier versions.
- For a product or domain rule, write externally observable behavior from the consumer's perspective, with boundaries and failure behavior when they matter. For a technical convention, state when it applies and when it does not.
- Do not invent rules, rationale, or sources. When no accepting request can be found, write `Source: Unknown: no accepting request in repository history.` Use MUST, SHOULD, and MAY only for intentional strength.

```md
## <Short title>

Date: YYYY-MM-DD · Status: Active | Experimental
Source: Human request, YYYY-MM-DD: <one-line summary>

- Decision: <what was accepted; one rule per bullet when there are several>
- Why: <the reason, in one or two sentences>
- Constraints: <what future work must keep; omit when none>
```

## Entries

## review-pr as the single PR command

Date: 2026-12-30 · Status: Active
Source: Human request, 2026-12-29: only `review-pr` is needed, `validate-change` and `runtime-e2e-test` are not; benchmark first. Human approval, 2026-12-30, to remove both if the held-out PRs held up.

- Decision: `review-pr` reads the PR's description, comments and existing test evidence first, finds defects, gives one verdict, and proposes only the cases that evidence does not cover. It runs cases only after the human picks them, with the project's own tools.
- Decision: Missing evidence is unknown, not a defect. Evidence the author reports is accepted as reported when it is specific and later commits do not touch the behavior.
- Decision: The agent infers how a project writes its PRs; the skill holds no project-specific headings or keywords.
- Decision: On a large change it uses exactly one subagent, limited to sequence and state defects. It does not split areas across subagents and does not call other review skills: both cost more without finding enough more.
- Decision: The report is one document for two readers. Defects are numbered and rated High, Medium or Low, with certainty stated apart; only High blocks merging. Each High or Medium defect carries a part another agent can check, including what would disprove it. There is no separate machine-readable copy.
- Decision: `validate-change`, `runtime-e2e-test`, and the `validate` and `testing` bundles are removed.
- Why: Real sessions showed the human calling several skills and reconciling their output, while existing evidence was ignored. Results: `docs/evaluation/benchmark/review-pr.md`.
- Constraints: Keep it lean. Change its rules only when the same kind of miss appears at least twice, and measure on PRs not used to write the rule.

## Human review skill

Date: 2026-12-30 · Status: Experimental
Source: Human request, 2026-12-30: agents now write every PR and a person cannot read all the files; make human review feasible. After trying diff-based and long behavior pages on a real PR, the human found them too long to focus on and accepted a minimal page with one question per screen and a free-text answer.

- Decision: `skills/human-review/` is an opt-in command in its own bundle, `pr-approval`. It builds one local HTML page: what changed, at most 5 decisions, then what to fix, what was not checked, and what the agent added on its own.
- Decision: The page is organized by behavior before and after, not by diff. A result that was not produced by running both versions is marked as such.
- Decision: The script refuses text over its length limits and any changed code that is not on the page. The agent shows risky code that nobody ran open, as its own question; the script cannot check that, nor whether a result marked as run was run.
- Decision: It finds no defects, runs no test suites, and never approves or merges. It reuses a `review-pr` result when one exists and runs `review-pr` only with `--review`; without one the page says the change was not reviewed.
- Decision: The page is plain: flat surfaces, no animation, system fonts. Decoration was tried and removed because it got in the way of reading.
- Why: Attention drops as a PR grows (arXiv 2609.22610), and reviewers look only where an AI points (arXiv 2411.11401), so the page keeps the reading short and says what was left out.
- Constraints: No published evidence shows this kind of page catches more defects, and it is not yet benchmarked. Tried on one real PR.

## PR writing and questionnaire skills

Date: 2026-12-30 · Status: Experimental
Source: Human request, 2026-12-30: add `write-pr` and `to-questionnaire` to `skills/`, customizable and updatable per project.

- Decision: Both are opt-in commands (`disable-model-invocation: true`, Codex `allow_implicit_invocation: false`), each in its own bundle: `pr-writing` and `questionnaire`.
- Decision: Project settings live in `references/project-profile.md`, which survives `update --apply`. The skill fills it through `setup` and proposes a change after a lasting correction, but edits it only after the human agrees.
- Why: No skill wrote PR text or asked people other than the user. PR comments in one project were rewritten five times because reader and length were not known.
- Constraints: Not yet benchmarked.

## Address-review-feedback skill

Date: 2026-12-12 · Status: Experimental
Source: Human request, 2026-12-12: add a skill that handles review feedback on a PR, the other half of `review-pr`, adapted from obra/superpowers `receiving-code-review` (MIT) and getsentry/skills `iterate-pr` (Apache-2.0).

- Decision: `skills/address-review-feedback/` is one short `SKILL.md` with no scripts, distributed through the `review-feedback` bundle. It is an opt-in command (`disable-model-invocation: true`, Codex `allow_implicit_invocation: false`).
- Decision: Each review comment, from `@claude-ci` or a person, is a hypothesis verified against the code before any change. Valid blocking, high or medium items are fixed; wrong ones get a reply with a reason; nits are collected and asked once.
- Decision: It commits locally, asks the human before every push, and stops after 3 rounds or when the same item returns twice.
- Why: Handling bot review comments on PRs 120 and 121 by hand showed the steps are stable, and agents tend to agree with or blindly apply reviewer comments.
- Constraints: Keep it lean; no scripts. Not yet benchmarked.

## Handoff global skill

Date: 2026-12-12 · Status: Experimental
Source: Human request, 2026-12-12: add the `handoff` skill from mattpocock/skills (MIT) and open a PR.

- Decision: `global-skills/handoff/` is one short `SKILL.md` with no scripts, installed machine-wide like the other global skills. It is manual (`disable-model-invocation: true`).
- Decision: It writes one file from `mktemp`, outside the repository, holding only what the next session cannot recover: goal, state, next step, decisions, dead ends, open questions. It points to the plan (`docs/plans/active/` when present), PR, issue or command instead of copying them, and ends with `Suggested skills`.
- Why: A new session otherwise starts cold or inherits a long transcript; a pointer file keeps context small and the repository the source of truth.
- Constraints: It never edits project files and works without this kit's docs layout.

## Diagnose-bug skill

Date: 2026-12-12 · Status: Experimental
Source: Human request, 2026-12-12: add a systematic debugging skill (gap G1) adapted from mattpocock/skills `diagnosing-bugs` (MIT) with two rules from obra/superpowers `systematic-debugging` (MIT), then benchmark it on nextjs-kanban.

- Decision: `global-skills/diagnose-bug/` is one short `SKILL.md` with no scripts, installed machine-wide through `global-skills/README.md` like the other global skills (the global install downloads only `SKILL.md`). Phases: red feedback loop, minimise, ranked falsifiable hypotheses, instrument, fix with a regression test, clean up and report.
- Decision: It is an opt-in command (`disable-model-invocation: true`), started only by `/diagnose-bug`.
- Decision: It MUST NOT change product code before a probe or test shows the root cause, and after three failed fixes it stops and questions the design with the human instead of trying a fourth.
- Decision: When nothing can be executed, it switches to static mode: root cause with `file:line` by reading code, and at most a small patch marked "unverified" with the command that would confirm it; it never stops with nothing. Source: benchmark v6 on PR 121 (static-only agent shipped a correct fix, the skill stopped).
- Why: The kit had review and validation skills but nothing that stops an agent from patching symptoms when diagnosing a bug.
- Constraints: Keep it lean; do not add scripts or a mandatory brainstorm-plan-execute chain.

## Lean validation kit

Date: 2026-12-10 · Status: Active
Source: Human request, 2026-12-10: skills should not hold much script code for complex logic, to avoid fixing tool bugs; balance scripts and LLM reasoning in Markdown; "triển khai luôn phần sửa đi" after the plan in `docs/plans/completed/lean-validation.md`.

- Decision: A skill script exists only when the job is deterministic, is something an LLM does badly or riskily (process lifetime, killing a process tree, waiting for ready, worktrees), stays short and flat (no schema validation, no cross-file checks), and fails loudly. Everything else is Markdown instructions with sample commands.
- Why: About 6,600 lines of validation tooling caused much of the friction seen in real runs, while the misses came from deciding what to check, not from checking. Research found the effective tools keep code for facts and execution and leave judgment to the model.
- Constraints: Add a script back only for a step that runs show agents skip.

## Agent entry point

Date: 2026-11-30 · Status: Active
Source: Human request, 2026-11-30: make the repository easy for AI agents to research and install skills and docs from correctly.

- Decision: Root `llms.txt` is the agent-facing entry point: raw-URL reading rules, intent-to-command table, every kit, tool, project skill, bundle, and machine-wide skill, and verification steps. `README.md` keeps a short, uncollapsed "For AI agents" section that points to it.
- Decision: `install.sh` reattaches `/dev/tty` only when it can actually be opened, so `curl | bash` with full flags works without a controlling terminal (agents, CI, sandboxes).
- Decision: When a selection prompt reaches the end of stdin without an answer, the CLI exits 1 instead of exiting 0 with nothing installed.
- Constraints: Keep `llms.txt` in sync with `skills/manifest.json`, `lib/config.js` tools, and `global-skills/`; `npm test` enforces it.

## Explain-topic skill

Date: 2026-12-02 · Status: Experimental
Source: Human request, 2026-12-02: replace `explain-output` with an `explain-topic` skill (renamed from `explain` to avoid built-in name clashes) that explains any topic to the human at their level, based on research into effective explanation, with follow-up handling and terminal diagrams; 2026-11-26 for the agent-output rules, settled in a Grill session.

- Decision: `global-skills/explain-topic/` replaces `global-skills/explain-output/`. It is a manually invoked global skill that explains any topic, concept, problem, or code in any field, in Vietnamese with English terms kept, and also explains the agent's last response or an output file the human names.
- Decision: It explains rather than teaches: it adapts to the human's inferred level in that field (novice, familiar, expert), the human steers, and it checks understanding only when asked. It never quizzes unasked, never asks "hiểu chưa?", and ends with concrete follow-up questions.
- Decision: Follow-ups are handled as four cases: still confused (locate the stuck point, step down, split then join, change representation), go deeper (locate, one level down, reconnect), what am I missing (pre-mortem and fixed dimensions, at most 7 ranked items labeled by urgency), and check my understanding (explain-back or prediction, then what is right and the single most important gap).
- Decision: It draws a diagram only when the content has structure, choosing the form by that structure. The default target is the terminal: markdown tables, tree, and vertical flows with single-width symbols; an HTML diagram is written and opened only when the content is too complex and the human agrees.
- Decision: For an agent's output it keeps the earlier rules: it explains only, never checks the agent's claims or judges correctness, adds no recommendations, lists only next actions the output asks for, points to ambiguity instead of guessing, and marks added context with `[bổ sung]`.
- Why: The human could already prompt an agent to explain its output; what they need is to understand unfamiliar topics, and explanations work only when fitted to the listener's prior knowledge and structure.
- Constraints: Code review and curriculum-style teaching stay out of scope. The whole skill stays in one `SKILL.md`, since the global-skills install downloads only that file.

## Propose skill

Date: 2026-11-26 · Status: Active
Source: Human request, 2026-11-26: rename `proposal-designer` to a shorter name, make it suggest next steps so commands need not be remembered, and connect it to `impeccable` mockups and `brainstorm-partner` Grill, settled in a Grill session.

- Decision: `skills/proposal-designer/` is renamed `skills/propose/` in the `proposal` bundle; `update --apply` installs `propose` and retires earlier `proposal-designer` copies that were not edited locally; edited copies are kept.
- Decision: `propose` infers the operation from the request and the proposal's state, and every reply ends with numbered next steps with exactly one ★. Choosing the numbered step that approves the current version counts as explicit approval.
- Decision: `propose` never loads another skill. It always lists `brainstorm-partner` Grill when two or more decisions are open, whichever step carries the ★, and an `impeccable` mockup when the proposal has a user interface, as ready-to-copy commands; the `impeccable` command sets no scope limits. Grill Exit in `brainstorm-partner` likewise prints a `propose` command to record its decisions when `propose` is installed.
- Decision: A topic may hold one optional `docs/proposals/<topic>/mockup.html`. It is never required to finalize or approve; `propose` flags it as stale after a substantive change to the flows or screens it shows. Before finalizing a consequential proposal, `propose` offers independent review, again after any substantive revision. The last review is recorded as an `Independent review:` line in `proposal.md`, so later sessions do not rely on conversation memory. What counts as substantive, for review and mockup staleness, is the agent's judgment and is not enforced.
- Decision: When revising, `propose` asks the human for any choice of externally observable behavior instead of choosing it, including choices raised by review findings.
- Why: The human had to remember operation names and other skills' commands, and wants skills to stay independent.
- Constraints: Proposal paths, statuses, and the bundle name are unchanged.

## Nightly Paseo friction sweep

Date: 2026-11-10 · Status: Experimental
Source: Human request, 2026-11-09: run `record-workflow-friction` every evening at 22:00 (UTC+7) over all Paseo projects, limited to sessions created or updated that day, with a new evidence label; 2026-11-10: still deep-dive sessions that already have observations.

- Decision: `record-workflow-friction` has a nightly sweep mode defined in `references/nightly-sweep.md`. A schedule the human installs starts a dedicated sweep agent; the repository ships no schedule.
- Decision: The sweep scans every project with a Paseo agent, including archived agents, keeps Paseo-backed sessions active since 00:00 local time on the run day, and deep-dives the first 5 triaged sessions plus any with a `#friction` note, even when observations already cite them.
- Decision: Each distinct friction becomes one observation with the evidence status `audit-detected-observation`; only a friction already recorded for the same session and category is skipped.
- Why: `record-workflow-friction` ran only on an explicit mid-task request, so friction was rarely recorded.
- Constraints: The sweep is read-only toward audited projects and agents and writes only observations and git-ignored traces in its own workspace. `workflow-evaluation` must corroborate an `audit-detected-observation` before upgrading it. The weekly session audit stays manual and unscheduled.

## Grill mode in brainstorm-partner

Date: 2026-11-08 · Status: Active
Source: Human request, 2026-11-08: update issue #92 with the review fixes and the two `grilling` ideas, then implement it.

- Decision: `brainstorm-partner` has two modes. Explore is the default and unchanged; Grill is an opt-in interview that settles every open feature or design decision before implementation, adapted from mattpocock/skills `grilling` (MIT).
- Decision: Grill starts only when the user asks or accepts an offer. It asks the whole frontier of open decisions each round, looks up facts instead of asking, states purely technical choices as assumptions, and stays read-only; recording or implementing is offered as a choice at exit.
- Why: Hard feature logic was being silently assumed and reworked later, and a separate grill skill would overlap `brainstorm-partner` and `propose`.
- Constraints: Keep one thinking-partner skill and do not rename it. Grill must not override the minimal-questions default and must work in repositories without this kit's docs layout.

## Compact installed protocol docs

Date: 2026-11-08 · Status: Active
Source: Human requests, 2026-11-08: compact the installed docs; delete `docs/product/`, `docs/observed/`, `docs/runbooks/`, and `docs/patterns/`; keep decisions in one file edited in place, merge the existing records into it, and drop the plans README.

- Decision: By default the installer copies only `AGENTS.md`, `docs/WORKFLOW.md`, and `docs/DECISIONS.md`, which is seeded from `templates/DECISIONS.md` and is never this repository's own file.
- Decision: Every accepted decision, product rule, and convention is an entry in `docs/DECISIONS.md`. Entries are edited in place when they change and deleted when they stop applying.
- Decision: There is no product, observed, runbook, or pattern namespace. Knowledge inferred from code is never recorded, and `security-performance-check` keeps startup steps only in its project runtime reference.
- Decision: `docs/WORKFLOW.md` is the single index of `docs/` locations and holds the plan rules, so `docs/plans/` has no README. `AGENTS.md` keeps only the always-applicable rules.
- Why: Ten protocol files in eight directories were more than the human could track, four namespaces were never used, and decisions are few enough to fit in one file.
- Constraints: Retired protocol paths stay allowed in installed state, so `update --apply` retires unmodified copies and keeps edited ones. `docs/PRODUCT.md` stays a derived brief, and this file wins when they disagree.

## Senior code review skill

Date: 2026-11-04 · Status: Experimental
Source: Unknown: no accepting request in repository history.

- Decision: `skills/senior-code-review/` is an opt-in, report-only command (`disable-model-invocation: true`, `disallowed-tools: Edit`, Codex `allow_implicit_invocation: false`), distributed alone through the `senior-review` bundle.
- Decision: It reviews in a fixed order: context, approach, hard-to-reverse decisions, correctness, internal design, operability and tests, details. Each review picks the 2–3 dimensions that matter from the project-customizable `references/review-catalog.md`.
- Decision: It writes a Vietnamese report with at most 10 findings (at most 3 `nit`), each with location, severity, failure scenario or change cost, direction, `verified` / `suspected`, and `Sửa ngay` / `Để sau`.
- Why: No other skill gave the human a senior-level critique of their code's approach, design, and boundaries; `review-pr` reports only defects and whether a change can merge.
- Constraints: It never reads `docs/learning/` or feeds a learning assessment, produces no merge status, and does not check PR descriptions or human intent. It does not re-run `quality-code-check` rules or `security-performance-check` probes. Report-only is enforced by instruction: `Write` and `Bash` stay available.

## Security and performance check skill

Date: 2026-10-30 · Status: Experimental
Source: Human request, 2026-10-30: implement #50 PR 1–3 per the agreed plan comment.

- Decision: `skills/security-performance-check/` has `security`, `performance`, and `both` tracks, is distributed through the `security-performance` bundle, and has its own `setup`, `scripts/serve.py` (serve one commit in its own worktree) and `references/project-runtime.md`. It stays experimental until sandbox scorecards show stable true- and false-positive rates.
- Decision: The security track uses the signal table in `references/security-signals.md` and per-finding JSON plus a run summary validated by `scripts/check_findings.py`. The report has the sections `Bảo mật`, `Hiệu năng`, and `Giới hạn`.
- Decision: The performance track uses `references/performance-signals.md` (exact and noisy metrics, parseable thresholds), base and head worktrees, interleaved runs, an A/A noise floor, and NEW / PRE_EXISTING classification. Collectors need no install: the project's Playwright and build output, plus Lighthouse only when the project already has it.
- Why: Security and performance risks need a dedicated report-only check with runtime probes.
- Constraints: It never modifies application code, probes only allowed local or dev hosts, and sends no data to third parties. `Giới hạn` always states the run is not a penetration test, CVE audit, or load test. Signal files are project-customizable and survive `update --apply`; no other skill copies their rows. Statistical gates stay deferred: median, range, and the A/A floor only.

## Global brainstorm-partner, smart-commits, and triage

Date: 2026-10-23 · Status: Active
Source: Human request, 2026-10-23: move `brainstorm-partner`, `smart-commits`, and `triage` into `global-skills/` and update the READMEs.

- Decision: The three skills live only under `global-skills/` and are installed machine-wide by following `global-skills/README.md`. No bundle installs them, and the `issue-triage` bundle is removed.
- Why: Their content does not depend on this kit's docs layout, and the owner wants them in every project without installing them per repository.
- Constraints: Global skills must not assume this kit's docs layout and read kit files only when present. A skill exists in exactly one source tree, `skills/` or `global-skills/`. `update --apply` retires earlier project copies.

## Weekly session audit

Date: 2026-10-22 · Status: Experimental
Source: Human request, 2026-10-22: implement issue #31, "Add a manual weekly session audit with a findings ledger".

- Decision: `workflow-evaluation` has a weekly session audit mode defined in `references/weekly-audit.md`. The human starts it manually in a dedicated session and supplies the project folders; nothing else is scanned.
- Decision: Sources are local Claude Code and Paseo sessions, with Paseo resolved to its provider transcript. The extractor's `--triage` option inventories the projects, filters by transcript timestamps (default 7 days), and ranks sessions by observable signals, `#friction` notes first. Only the top N (default 5) are deep-dived.
- Decision: Each audit writes a Vietnamese Markdown report and updates one findings ledger under `docs/evaluation/reports/`, with the statuses, response ladder, and escalation rule from issue #31.
- Why: `record-workflow-friction` was never used, so there was no evidence for deciding which skill to improve, and the retrospective audit covered one project with no memory across audits.
- Constraints: No schedule, cron job, or hook is installed. The audit is read-only toward audited projects. It stays labeled experimental, with its hypothesis and success criteria, until audits provide runtime evidence. The full HTML evaluation stays unchanged; `record-workflow-friction` gained only the nightly sweep recorded above.

## Think in code for bulk data

Date: 2026-10-22 · Status: Experimental
Source: Human request, 2026-10-22: implement GitHub issue #28, adding the think-in-code rule for bulk data to `docs/WORKFLOW.md` with a measured real case.

- Decision: The execution rule in `docs/WORKFLOW.md` applies: for roughly five or more files or 300 or more lines of bulk data, write a small script that prints only the needed result. Reading code to understand or change it is never bulk data. Scripts live in a temporary or git-ignored directory and stay rerunnable.
- Why: Agents loaded raw logs and payloads to extract a few facts. One measured case, a 983,679-byte session transcript, cut context by about 99.9%; a realistic baseline of partial reads would save less.
- Constraints: The rule is guidance with approximate thresholds. It adds no skill, command, hook, or tool. Do not describe it as proven until more tasks support it. Success means script plus output stays below 10% of the raw data size and no review finds a change made without reading the changed component because of this rule. Removing the rule lines reverts it.

## Agent-maintained durable knowledge

Date: 2026-11-08 · Status: Active
Source: Human request, 2026-10-19: let the AI agent manage documentation instead of the human. Human request, 2026-11-08: stop recording inferred knowledge.

- Decision: The agent records accepted knowledge itself before reporting a task, with no separate human request, approval, or edit.
- Decision: Knowledge is accepted when a human explicitly states lasting behavior, a decision, or a convention, or answers a decision question. Choosing a next step accepts nothing, and a request scoped to one task is not a lasting rule unless the human says it should apply going forward.
- Decision: Knowledge inferred from code, tests, history, or runtime behavior is never recorded. When code changes no human requested disagree with an entry, the agent reports the drift and keeps the entry.
- Decision: `manage-project-knowledge` invoked without a topic maintains all project documentation: it records accepted knowledge, checks entries against code and reports drift, and tidies. The agent asks only when intended-behavior sources conflict.
- Why: When recording was a human chore, knowledge stayed empty or stale, and writing inferred knowledge as authority would turn existing defects into rules.
- Constraints: Knowledge changes appear in the task report. Record only what should outlive the task.

## Planner mode removed

Date: 2026-11-26 · Status: Active
Source: Human request, 2026-11-26: remove the `planner` skill because it is not used.

- Decision: `skills/planner/` and the `planner-mode` bundle are removed; no skill replaces them.
- Why: The human does not use planner mode, so shipping it only adds maintenance.

## Canonical skill source

Date: 2026-09-19 · Status: Active
Source: Unknown: no accepting request in repository history.

- Decision: `skills/` is the only canonical skill tree. This repository never generates or keeps `.agents/skills/` or `.claude/skills/` mirrors; runtime skill directories are installation outputs in target repositories.
- Why: Mirrors duplicate the source, drift, and make the kit look like a consumer project.
- Constraints: Change skills only under `skills/`. Maintenance commands validate skills without generating mirrors. Runtime path adaptation happens in memory or in the target repository during installation.

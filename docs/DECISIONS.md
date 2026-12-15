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

## Verify, certify, demo contract and self-fix limit

Date: 2026-12-15 · Status: Experimental
Source: Human request, 2026-12-15: add the four missing "factory mini" pieces (command contract, Stop hook, max 2 self-fixes, issue template with a test plan) and open a PR.

- Decision: Projects expose checks as package scripts `verify` (type check, lint, unit tests), `certify` (verify plus build and acceptance checks) and `demo` (run the change and produce evidence). `docs/WORKFLOW.md` owns the contract; skills call these names when they exist and fall back to project commands otherwise.
- Decision: The installed `.claude/settings.json` has a Stop hook, `.claude/scripts/verify-on-stop.js`, that runs `verify` when the agent tries to finish. It skips projects without a `verify` script, skips a git state that already passed, and is turned off with `CLAUDE_VERIFY_ON_STOP=0`.
- Decision: After a failing check the agent makes at most 2 fix attempts per request, then stops and reports the failure with its log. The hook enforces this: it blocks twice, then blocks once more asking for a report, then lets the agent stop.
- Decision: `.github/ISSUE_TEMPLATE/agent-task.yml` gives each task Goal, Acceptance criteria, Test plan (required) and Out of scope.
- Why: Stripe, CodeMySpec and Symphony show that a fixed command contract, a deterministic stop gate and a bounded fix loop keep agents from finishing on red or looping.
- Constraints: Existing installs keep their own `.claude/settings.json`, so they get the hook script but must add the Stop hook entry by hand. Not yet benchmarked on `nextjs-kanban`.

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
- Decision: The red loop may reuse `runtime-e2e-test` (`serve.py`, Playwright contract) when installed, and works without it.
- Why: The kit had review and validation skills but nothing that stops an agent from patching symptoms when diagnosing a bug.
- Constraints: Keep it lean; do not add scripts or a mandatory brainstorm-plan-execute chain.

## Lean validation kit

Date: 2026-12-10 · Status: Active
Source: Human request, 2026-12-10: skills should not hold much script code for complex logic, to avoid fixing tool bugs; balance scripts and LLM reasoning in Markdown; "triển khai luôn phần sửa đi" after the plan in `docs/plans/active/lean-validation.md`.

- Decision: A skill script exists only when the job is deterministic, is something an LLM does badly or riskily (process lifetime, killing a process tree, waiting for ready, worktrees), stays short and flat (no schema validation, no cross-file checks), and fails loudly. Everything else is Markdown instructions with sample commands.
- Decision: `runtime-e2e-test` keeps two scripts: `scripts/serve.py` (serve one commit from the project-runtime recipe in its own worktree, and stop it) and `scripts/run_tests.py` (run Playwright under a run budget and an idle watchdog, with Playwright's JSON and HTML reports and traces). Playwright's own report, trace and error context are the evidence; there is no evidence hashing, bundle audit, or test-plan validator.
- Decision: `validate-change` has no script. Its run directory holds Markdown (`expectations.md`, `review.md`, `audit.md`, `report.md`), and its report follows a template whose every section is required, with a traceability table K → code → case → head and base result.
- Decision: Expectations may also come from `base` (unchanged behavior, oracle is base) and `property` (generic properties of the feature kind, `references/properties.md`). Before the gate the composite looks for registration points R1..Rn: files that list existing siblings of a new thing but not the new thing. Each R gets a runtime case or a reasoned "no impact" with `file:line`. A project MAY keep `docs/review-aspects.md` (template in `validate-change/references/`), which the agent proposes and the human confirms.
- Decision: `review-pr` gives every out-of-diff impact item a disposition (finding, "no impact because" with `file:line`, or residual risk) and treats edge, performance and security concerns raised by reasoning as hypotheses until a test or measurement shows them.
- Why: About 6,600 lines of validation tooling caused much of the friction seen in real runs, while the misses came from deciding what to check, not from checking. Research found the effective tools keep code for facts and execution and leave judgment to the model.
- Constraints: Benchmark rounds 2–3 of the plan were skipped at the human's request; the lean kit is not yet measured against the round-1 baseline in `docs/evaluation/benchmark/validate-change.md`. Add a script back only for a step that runs show agents skip.

## Bounded runtime E2E runs and failure debugging

Date: 2026-12-09 · Status: Active
Source: Human request, 2026-12-08: E2E runs took 30–60 minutes on wrong scripts; use Chrome DevTools MCP to review failures and detect blocked tests early; apply every proposal from the observations on branch `docs/observations-e2e-script-blind-fill-and-db-assumption`. Human request, 2026-12-09: fix the gaps a validate-change dry run on three nextjs-kanban PRs found, and keep dependency preparation independent of language and framework.

- Decision: Every native run of `runtime-e2e-test` goes through `scripts/run_tests.py`, which has a run budget (default 1200 s) and an idle watchdog (default 300 s without output), kills the whole process group when either runs out, and records why. The Playwright config sets per-test, action and navigation timeouts, never 0.
- Decision: The first run covers every case on head once. Test mistakes (locator, timeout waiting for an element) are fixed and only those cases rerun with `--grep` before base or the project's suites run.
- Decision: After one unexplained failure the agent MUST NOT rerun the whole suite blind. It reads the full error, call log, trace and screenshot of that case, reruns that one case alone at most once, and then reproduces it interactively (Chrome DevTools MCP, or another browser tool the session has) on its own browser. Interactive tools debug; they never score a case.
- Decision: Test helpers never fill or toggle form fields blindly. Before a write test, the agent confirms each stack's storage from that stack's own configuration and snapshots it per stack. Long background runs get a start line with the expected duration and a status line every few minutes. Manually built environments stay up until the human confirms no further runs.
- Decision: The single-case rerun is `run_tests.py … -- npx playwright test --grep <ID>` into a new output directory; it is evidence for that case only. Before writing browser tests the agent looks at the running pages (Playwright MCP, Chrome DevTools MCP, or codegen) and writes locators from what it saw.
- Decision: `serve.py` never links or copies dependencies into a worktree; the recipe's `setup` prepares them the project's own way. A `start` that exits, or a ready URL that keeps answering a server error, is BLOCKED at once instead of waiting out the timeout.
- Why: In a recorded session, one blind checkbox fill and a truncated error cost about an hour of 10-minute full reruns. Interactive DevTools found the cause in minutes. Related friction came from an assumed shared database, a concurrent background run, early cleanup, and silence during long runs.
- Constraints: The scripts stay free of language- and framework-specific dependency handling.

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
- Decision: There is no product, observed, runbook, or pattern namespace. Knowledge inferred from code is never recorded, and `runtime-e2e-test` keeps startup steps only in its project runtime reference.
- Decision: `docs/WORKFLOW.md` is the single index of `docs/` locations and holds the plan rules, so `docs/plans/` has no README. `AGENTS.md` keeps only the always-applicable rules.
- Why: Ten protocol files in eight directories were more than the human could track, four namespaces were never used, and decisions are few enough to fit in one file.
- Constraints: Retired protocol paths stay allowed in installed state, so `update --apply` retires unmodified copies and keeps edited ones. `docs/PRODUCT.md` stays a derived brief, and this file wins when they disagree.

## Senior code review skill

Date: 2026-11-04 · Status: Experimental
Source: Unknown: no accepting request in repository history.

- Decision: `skills/senior-code-review/` is an opt-in, report-only command (`disable-model-invocation: true`, `disallowed-tools: Edit`, Codex `allow_implicit_invocation: false`), distributed alone through the `senior-review` bundle.
- Decision: It reviews in a fixed order: context, approach, hard-to-reverse decisions, correctness, internal design, operability and tests, details. Each review picks the 2–3 dimensions that matter from the project-customizable `references/review-catalog.md`.
- Decision: It writes a Vietnamese report with at most 10 findings (at most 3 `nit`), each with location, severity, failure scenario or change cost, direction, `verified` / `suspected`, and `Sửa ngay` / `Để sau`.
- Why: No other skill gave the human a senior-level critique of their code's approach, design, and boundaries; `review-pr` reports only merge-blocking defects.
- Constraints: It never reads `docs/learning/` or feeds a learning assessment, produces no merge status, and does not check PR descriptions or human intent. It does not re-run `quality-code-check` rules or `security-performance-check` probes, is not in the `validate` bundle, and `validate-change` never runs it. Report-only is enforced by instruction: `Write` and `Bash` stay available.

## Security and performance check skill

Date: 2026-10-30 · Status: Experimental
Source: Human request, 2026-10-30: implement #50 PR 1–3 per the agreed plan comment.

- Decision: `skills/security-performance-check/` has `security`, `performance`, and `both` tracks, is distributed through the `security-performance` bundle, and is included in `validate`. It stays experimental until sandbox scorecards show stable true- and false-positive rates.
- Decision: The security track uses the signal table in `references/security-signals.md` and per-finding JSON plus a run summary validated by `scripts/check_findings.py`. The report has the sections `Bảo mật`, `Hiệu năng`, and `Giới hạn`.
- Decision: The performance track uses `references/performance-signals.md` (exact and noisy metrics, parseable thresholds), base and head worktrees, interleaved runs, an A/A noise floor, and NEW / PRE_EXISTING classification. Collectors need no install: Playwright through `runtime-e2e-test` and build output, plus Lighthouse only when the project already has it.
- Decision: When the skill is installed, `validate-change` records its optional step as `SKIPPED` with `recommended` or `no-signal` (`MISSING` only when it is not installed). It turns diff matches against the installed signal files into `Cần test riêng` lines with a ready command.
- Why: Validate runs left security and performance risks as passive signals; checking them needs a dedicated report-only skill that does not tie `validate-change` status to the check.
- Constraints: It never modifies application code, probes only allowed local or dev hosts, and sends no data to third parties. `Giới hạn` always states the run is not a penetration test, CVE audit, or load test. Signal files are project-customizable and survive `update --apply`; no other skill copies their rows. Statistical gates stay deferred: median, range, and the A/A floor only.

## Validate-change composite

Date: 2026-10-29 · Status: Active
Source: Human request, 2026-10-29: implement issue #51 (validate-change composite), adopting the research ideas that fit the repository.

- Decision: `skills/validate-change/` is distributed through the `validate` bundle with the skills it calls and starts only from `/validate-change` (Claude Code `disable-model-invocation: true`, Codex `allow_implicit_invocation: false`).
- Decision: The composite performs no checks itself. It writes one expectation list, K1..Kn, each tagged `prompt`, `spec`, `pr-description`, `base`, `property`, or `assumption`. `review-pr` and `runtime-e2e-test` consume that list instead of deriving intent, and a PR description is intent to test, never confirmed intent.
- Decision: Deterministic, project-editable rules in `references/risk-rules.md` decide whether the human confirms the list before checks run. They cover money, data, and permission signals, weakened tests, size, shared files, configuration, intent with no human source, and recorded conflicts. High-risk changes also get one independent audit in a fresh context that sees only the expectations and the runtime evidence. A headless run that needs the gate ends with `NEEDS_HUMAN`.
- Decision: Steps pass state as Markdown files in one run directory (see "Lean validation kit"); the agent computes the overall status worst first from the rules in `SKILL.md`. `review-pr` writes its handoff only when the composite calls it.
- Why: Each skill derived intent separately and could disagree, review findings never reached runtime testing, and the human reconciled three outputs.
- Constraints: Each specialist skill stays independently usable, and no workflow step requires the composite. It never modifies application code. Security, performance, and accessibility signals appear only under `Cần test riêng`, never as defects, and never change the status. The risk thresholds are uncalibrated starting values.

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

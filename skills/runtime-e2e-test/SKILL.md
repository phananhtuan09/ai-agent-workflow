---
name: runtime-e2e-test
description: Plan and run real web and HTTP API runtime E2E acceptance or regression tests using Playwright scripts. Use for multi-case user flows, forms, authentication, permissions, persistence, async integrations, uploads/downloads, and approved visual baselines. Produce a human-reviewed Markdown plan, mapped executable tests, and auditable runtime evidence; never pass cases using screenshots alone, mocks, or source inspection.
argument-hint: "<scope> | plan <scope> | run <suite.json> | light <scope> | setup"
---

# Runtime E2E Test

Encode actions and assertions in native Playwright Test scripts.
Use judgment to design coverage and investigate failures, not to manually drive or score automated cases.

## Mode selection

Choose the mode first. Both modes plan and run the same way, with the same evidence tool, statuses, and evidence rules; they differ only in two switches, durable storage (plan, `suite.json` and ledger in `docs/testing/`) and a separate human approval gate.

- **Durable** (both on), when any of these holds: the human asks to keep or re-run the tests or to use them for a release; the target is existing features with no change set; the work spans sessions or needs a later audit.
- **Light** (both off), when a composite validation step invokes this skill, or when there is a change set and the goal is to prove that change now.
- **Unclear: light.** A wrong light choice is cheap, because its evidence has the same quality and the run can be promoted afterwards; a wrong durable choice costs the human a plan review they did not need.

An explicit human instruction ("keep this test", "quick run only") overrides the choice.
Declare the choice in the suite as `mode` with `modeReason` naming the signal; the first line of the chat report states the mode and that signal.
Do not rely on the implementer's summary or PR description for intent or for what was tested; derive both from the human's request and the change itself, as `review-pr` does.
When `validate-change` invokes this skill, it supplies `expectations.json` (K1..Kn) and the review handoff `review.json`; use them instead of deriving intent again. Link the list in the suite's `expectations` and cover each K with at least one case that names it in an `expects` list; a K no case can reach goes in `notCovered` with the reason (a K that only needs another server configuration gets an extra suite instead, as `validate-change` describes), and the tool rejects a suite that leaves a K out of both (see `references/playwright-contract.md`, "Expectations"), and name the review's flows and suspicions a case covers in `flows` and `suspicions` (for example `"expects": ["K1"], "flows": ["F1"], "suspicions": ["H1"]`). Derive intent cases from K, never from review findings or the implementer's summary.

Durable mode is `plan`, then explicit human approval, then `run`. Light mode does the same planning steps and runs straight away:

- The plan Markdown, `suite.json`, and bundle go under the project's evidence root (for example `.runtime-e2e/<slug>/light/`), never in `docs/testing/`; the tool refuses a light suite there. Tests go where the runner finds them, normally the runtime spec directory.
- There is no `approve` step; the tool refuses one. The run records that nobody approved the tests, and the report says so.
- The tool checks the environment before a light run, because there is no approval gate to catch it: a production-like host or a real-looking credential in the suite's env or files stops the run. Ask the human; rerun with `--confirm-environment` only after they confirm. Weaker signals, such as a shared staging host, are recorded as limits.
- After reporting, delete the light tests unless the human wants them kept; the bundle keeps their snapshot. To keep some, `scripts/evidence.py promote <run-dir>` restores the exact files and writes a durable plan and suite in `docs/testing/active/` without rediscovery; remove the unwanted cases, validate, and ask for approval as in durable mode.

## Source of truth

Read `docs/testing/README.md` before creating, executing, resuming, or auditing a plan. Store active plans in `docs/testing/active/` and useful completed plans in `docs/testing/completed/`.

Validate the artifact with:

```bash
python3 skills/runtime-e2e-test/validate_test_plan.py <plan.md> --mode plan
python3 skills/runtime-e2e-test/validate_test_plan.py <plan.md> --mode completion --bundle <run-dir>
```

After every run, whatever its outcome, validate the ledger with `--bundle <run-dir>`. It checks `Run ID`, `Tested revisions` and `Last updated` against the recorded run, each case's `Result`, `Can-fail` and `Actual path`, and each existing suite's status against the generated results. Add `--fill` to copy those generated fields (and the run summary counts) from the bundle into the ledger first, instead of typing them; `Observed`, `Evidence`, `Cleanup`, `Path match`, `Status` and the sign-off stay yours to write.
Use `--mode completion` only when claiming completion; for a `FAILED` or `BLOCKED` ledger use `--mode plan --bundle <run-dir>`, since completion mode also reports the unresolved cases.

Runtime adapters rewrite the skill path when installed.

## Project runtime reference

Before planning or execution, read `skills/runtime-e2e-test/references/project-runtime.md`.
It is project-local operational configuration (service commands, readiness signals, environment, variable names, fixtures, evidence locations, cleanup, safety limits), not product authority.
`Status: READY` means `setup` proved the main stack; `Base instance: READY` means it also served another ref from its own worktree, with the resources the human chose.
Later runs read that recipe from the reference (`"instance": "project-runtime"`) and never ask the resource question again.
Never execute placeholder commands or invent environment values, and never write secret values into the reference or a test plan.

When `Status` is not `READY`, say so and suggest `/runtime-e2e-test setup` before planning, instead of rediscovering the runtime silently; if the human wants to go on without it, record each unresolved prerequisite as a blocker and never compensate with a lower-level or mocked path.
When `Base instance` is `BLOCKED` or missing, state in the plan, before any case runs, that no case can prove it fails (every `new-behavior` case will report `Can-fail: NOT_PROVEN`) and why; `evidence.py validate` prints the same line for a suite without a base.

## Mode: `setup`

Run it when the human asks (`/runtime-e2e-test setup`) or accepts the suggestion above.
It proves how the project runs, so a later validation run never stops on environment configuration.
Only local targets are in scope: the tool refuses a ready or sibling URL on any other host, and it never swaps or restarts the human's running stack.

1. Run `scripts/setup.py detect` and read the candidates it prints; each cites the file and line it came from (`package.json`, `Makefile`, compose files, `playwright.config.*`, env-file names, `README.md`, and, only in an older project that still has it, `docs/runbooks/`, whose commands are unverified candidates rather than authority).
   It never prints an env-file value.
2. Ask the human once, before writing the recipe, which resources a worktree instance uses, and record the answer as `resources`:
   - `shared`: the local stack's ports, database, services, and local files such as `.env` (listed in `copy`). Nothing new is created; the instance runs only while the local stack is stopped.
   - `isolated`: fresh ports and its own data (database, data directories) through `env` and `setup`, beside the running local stack.
   Never choose for the human; without an answer, stop setup and report the question.
3. Write one recipe JSON outside the reference (for example `.runtime-e2e/setup/recipe.json`) from those candidates: `resources`, `copy`, `start`, `ready`, optional `stop`, `ports` (each port variable with the main stack's value), `env`, `setup` (steps a fresh worktree needs: a worktree is a clean checkout with no installed dependencies, so `setup` installs or copies them the project's own way, such as `npm ci`, `uv sync`, `bundle install`, or a copy of the checkout's dependency directory where its tools accept a copy, and copies non-secret config), `timeout`, `shares`, the one `sample` test or smoke request, `requires` (`env` variable names, `writable` directories, `siblings` with a URL each, such as the other apps a cross-app cookie needs), and `sources` naming where each field came from.
   Write the ready URL, the sample and every later `baseURL` with the host the app's dev server trusts, normally `localhost`: Next.js dev, for one, blocks its `/_next/*` dev resources for `127.0.0.1` unless `allowedDevOrigins` lists it, so the page never hydrates and every locator reports no match.
   Show the commands to the human before running them; the tool refuses a destructive-looking command (drop, truncate, reset, `down -v`).
   When the app runs in a container, never reuse a running container or one that mounts the main checkout: `start` creates the app container from the same image with the worktree mounted (for example a compose override listed in `copy` that mounts the project directory relatively and drops a fixed `container_name`, and a run-unique `COMPOSE_PROJECT_NAME` in `env`), while the database and other services stay as `resources` says.
   Add `identity`, a command run in the instance's cwd that prints `.runtime-e2e-identity` as the running app sees it (for example `["docker", "compose", "exec", "-T", "app", "cat", ".runtime-e2e-identity"]`); the tool refuses a container start without it.
   When no override can mount the worktree, record the blocker and ask the human to make the mount configurable or to choose `isolated`.
4. Prove the main stack: `scripts/setup.py prove <recipe> --out <evidence root>/setup/main`.
   It checks `requires` by name, starts the app unless it is already up, waits for the ready signal, runs the sample, stops what it started, and verifies the ports are released.
5. Prove a worktree instance for the merge base with the default branch and for a head ref, both resolved from the remote with `scripts/evidence.py refs`: `scripts/setup.py prove <recipe> --ref <sha> --out <evidence root>/setup/<name>`.
   Each runs in its own worktree and records whether the main stack's state stayed the same.
   With `identity`, the tool writes a fresh token to the worktree and requires the running instance to print it; otherwise it is `BLOCKED — identity`, because the code answering is another checkout's.
   With `shared` resources, only one run at a time holds the local ports: another run already holding them stops this one at once with `BLOCKED — lock`, naming its pid, what it is, and since when.
   Tell the human at once, with those details; stop that run only when the human asks, with `scripts/evidence.py release-lock --pid <pid>`, which stops only the named holder and waits for its cleanup (instances stopped, worktrees removed).
   A busy port with no lock holder is the human's own stack or another tool's session: never stop it yourself; ask the human.
   With `isolated` resources it runs on fresh ports beside the running stack; with `shared` resources it uses the local ports and, when one is in use, stops at once with `BLOCKED — ports`, before any step: ask the human to stop the local stack, then prove again.
   A `start` that exits, or a server whose ready URL keeps answering a server error, is `BLOCKED` at once with its log named, instead of waiting out `timeout`; read that log first.
   When one is `BLOCKED`, fix the recipe from its recorded reason (missing dependencies in the worktree, a missing key, a memory limit, an unwritable cache directory, a sibling not served) and prove again; record a resource limit you set in `env` or `setup` and a prerequisite only a human can provide in `## Known limitations`.
6. Run `scripts/setup.py fill <reference> --main <dir> [--parallel <dir> ...]`.
   It writes only proven fields: `Status`, the topology row, required variable names, `Setup sample`, `## Base instance` with the resources choice and the recipe as JSON, `Last verified`, and `Setup evidence`.
   A failed main stack sets `Status: BLOCKED — <step>: <reason>` and leaves every unproven field a placeholder; a proven main stack with no ready parallel instance keeps `Status: READY` and sets `Base instance: BLOCKED` with the reason.
   An unchanged result leaves the file untouched, so a re-run on an unchanged project makes no edits.
7. Fill the remaining fields of the reference only from what you executed; leave the rest for the human. The reference is the project's record of how to start the runtime; do not write a separate runbook.

Secret values never reach a file: the tool reads env files and the environment by name only and masks credential-like values in every log it keeps.

Retry limit, for the main stack and for each ref separately:

- Prove at most 3 times, and change the recipe before each new attempt according to the reason the last attempt recorded.
- Stop retrying early when two attempts fail at the same step for the same reason, or when the fix is not yours to make: a secret value, system-level tooling, a non-local target, a destructive command, or a change to the human's running stack.
- When retries stop, run `fill` anyway so the reference records `BLOCKED` with the last reason; never keep the run going by guessing a value or by writing a command that did not execute.

Report setup in chat in the human's language, with only these parts, in this order:

1. `Setup: READY` or `Setup: BLOCKED — <step>: <reason>`, copied from the main run.
2. `Base instance: READY` or `Base instance: BLOCKED — <ref>: <step>: <reason>`, copied from the reference.
3. One line per attempt: the target (main or the ref), its status, the reason when blocked, and what you changed in the recipe before the next attempt.
4. What only the human can do, with exact variable names, files, or commands, for example "set `APP_KEY` in the environment you start the agent from"; omit this part when nothing is needed.
5. The path of each evidence directory and whether the reference was `updated` or `unchanged`, as `fill` printed it.

## Scope and boundaries

Support browser web flows and real HTTP APIs through Playwright Test, including runtime observations of permitted downstream state.
Native mobile/desktop, CLI-only systems, hardware, load benchmarks, and comprehensive security testing are outside this capability.
Subjective UX needs human review; screenshot comparisons need an approved baseline.
Coverage means the declared cases, not a claim that the application has no bugs.

Read `references/playwright-contract.md` before writing tests or running a suite.
Reuse existing Playwright config, fixtures, and helpers.
If setup is absent, propose minimal dependencies/config for approval before installing or changing them. In light mode, which has no approval step, say in one chat line what you install and where before you do it, install it untracked into the suite's `cwd` (for example `npm install --no-save @playwright/test` there, never into a separate directory), and record it in the suite's `limits`.
A head or base worktree has only what the recipe's `setup` and the suite's `base.setup` put there: the tool never links or copies dependencies by itself, because what works differs by language and framework (a symlink that one tool accepts, another refuses). Make the suite's runner available in each worktree the same way, through those steps, or name it by an absolute path in the approved command.
Do not build a custom browser runner or JSON action DSL.

Use this capability when verification has multiple cases, crosses runtime boundaries, must survive sessions, needs fixtures or cleanup, includes release blockers, or needs later audit. Use light mode for proving a change now; create a durable plan only when a durable signal above holds.

A runtime case exercises the running system through its real user or operational entrypoint. Unit, widget, mocked, static-analysis, build, and source-inspection checks may supplement a run, but they never make a runtime case pass. List each one under `## Supporting checks` with its own result (`PASS`, `FAIL`, or `NOT_RUN` with the reason), never only in prose, and report every listed check that did not run. The project's own test suites are not supporting checks: declare them as existing suites so the tool runs them on base and head.

Interactive browser tools (Chrome DevTools MCP or another browser tool the session has) may debug a failure, as `## Failure debugging` describes, but cannot replace exploration, script execution, or score an automated case.
The fixed constraints are:

1. Exercise the declared runtime path.
2. Observe the declared outcome.
3. Record clear evidence.
4. Never convert unavailable or alternate-path proof into `PASS`.

## Mode: `plan`

In light mode, follow these steps except the approval in the last one, then continue with `run`.

1. Read the project runtime reference, current request, and the smallest relevant product, domain, architecture, code, configuration, and runtime surfaces.
2. Derive cases from observable behavior, boundaries, failures, and material negative paths. Classify each case as `new-behavior` (must fail on base) or `invariant` (expected to pass on base too); keep at least one `invariant` case as a base health probe.
   Then walk `references/blind-spots.md` for the affected flows: apply its generators (input, state, interruption, viewport) and invariants, and declare every catalog item in the suite's `blindSpots` as applied by named cases, skipped with the reason, or a question for the human when the right answer is undecidable (for example truncate or wrap). Never turn an undecidable item into a defect.
3. When validating a change, list the tests the change adds or modifies and declare each as a `pr-test` case so the run shows whether it can fail on base. A PR test never replaces a runtime case; it only proves or disproves its own ability to fail.
   When the reference's `## Regression` section still holds placeholders, skip the impact map, add `regression: not configured in project-runtime.md` to the suite's limits, and still add the `sweep` case when the reference names key routes; never fill the section yourself from code.
   When the reference has a filled `## Regression` section, declare `regression` from it and run `scripts/impact.py <suite.json>`. Add an `invariant` case for each selected route that no case covers yet, listing it in the case's `routes`; derive it from what the route already did before the change, and state the map's reason for it in the case's notes. Keep the map's `notTested` routes and warnings as they are; never trim them. Add one `sweep` case over the reference's key routes.
4. Trace each release-blocking case far enough to name the real production path: user action or operational trigger, runtime entrypoint, boundary request, and persisted or visible outcome.
5. Separate agent-verifiable behavior from subjective human judgment.
6. Define isolated fixtures, authentication, cleanup, environment restrictions, and concurrency safety.
   Before any case that writes data, confirm from each stack's own configuration which storage it writes to (database host and name, bucket, queue), and snapshot it per stack, with the max IDs or counts the cleanup will check. Equal data in a read-only comparison does not prove that two stacks share storage.
7. Write native Playwright tests and a `suite.json` contract mapping every case to one uniquely tagged test (or, for a `pr-test`, its file and title) and its required checks. Resolve head and base with `scripts/evidence.py refs --source <branch or pull/<n>/head> --into <target branch>` (it fetches from the remote; use `--local` only for a change not pushed yet, which adds the checkout's uncommitted edit), and declare `head` and `base.revision` from its output, never from a local branch name. Declare `"instance": "project-runtime"` so the tool serves head and base, each from its own worktree, with the recipe setup proved; without a proven recipe, give the base its environment in `base.env` and leave `head` out. Declare `determinism` from the same reference: frozen time, seed data, and stubbed randomness where supported, normalization rules for IDs and timestamps, and every unsupported item as a limit. Declare `mode`, `modeReason`, and `blindSpots` as chosen above. Declare `existing` from the reference too: every test suite the project has (unit, integration, e2e), whole and unfiltered, with a JUnit report where the runner supports one; only when it has none, the reason.
   Declare them even when no base instance can run: the tool then runs them on head only, a passing suite reports `PASS`, and a failing one `NOT_COMPARABLE`.
   When the Playwright project lives below the evidence root, set `cwd` to its directory instead of absolute binary or config paths in `command`.
8. For each expected outcome, name the assertion and observation source. Persistence claims require a fresh persisted-state observation; a successful response or toast is insufficient.
9. Capture baseline values before mutation when proving invariants such as unchanged totals. Assert the final UI after reload and persisted state separately where both are required.
10. Use real controls, stable unique locators, event-based waits, and bounded timeouts rather than arbitrary sleeps. No mocked production boundaries.
   Set each field to the value the case names; never fill or toggle fields generically (every invalid field, every checkbox sharing a name, every field copied from another form), because that changes state the case did not intend, such as a checkbox that enables a dependent field. Skip disabled inputs.
   Keep the run's time budget (`budget` in the suite, see `references/playwright-contract.md`, "Time budget"); raise it only for a case whose real path is slow, and say why in the plan. Measure layout, such as whether text wraps, with the helpers in `references/playwright-contract.md`, and record the measured number as the check's actual value.
   Before writing a browser test against a served head, explore it with `scripts/evidence.py explore` (see `references/playwright-contract.md`, `## Exploration`): one flow per user path, through every state a case asserts on, in each locale and viewport the cases use.
   Write locators, option values, dialog steps, and the wait for async completion from its record, not from source, and list the record in the suite's `explore`; `validate` refuses a literal locator the record does not show.
   In durable mode, explore with `writes: false` until approval.
11. Mark `READY` only when paths, expectations, scripts, and required evidence are reviewable. Validate the Markdown and suite contracts.
12. Durable mode: stop and ask the human to review the plan, tests, fixtures, config, and commands. Record approval only after an explicit decision, using the evidence tool's `approve` command. Light mode: run now.

Include imported local helpers, fixture modules, relevant dependency lockfiles, config, and visual baselines in approved files.
Any change to approved files, steps, assertions, or expected values invalidates approval.
Planning may use read-only inventory; do not exercise mutation flows until approved execution.

Do not freeze an implementation detail unless it identifies the production path or observable contract. If several valid runtime methods exist, describe the required boundary and outcome rather than one exact tool command.

## Mode: `run`

1. Read the entire plan, project runtime reference, and current repository authority.
2. Run the documented preflight where needed; do not start against a prohibited or unidentified environment.
3. Record the environment and configuration identity without storing secrets. Inspect environment variables by name only (for example `env | cut -d= -f1`), never print their values, and read config files for key names rather than echoing secret values. The tool generates the run ID and records the head and base commits and start/finish times in `run-manifest.json`. Copy them from there into the ledger.
4. Check approval (durable mode) and snapshot the declared files, then execute through `scripts/evidence.py run`. Launch independent browsers; never attach to a shared Chrome DevTools MCP/CDP session. With `head` declared, the tool runs the approved tests in a head worktree and, when the suite declares a base, again in a base worktree, each with its own app instance, so edits in the checkout never change the result. With `shared` resources it stops before anything runs when a local port is in use or another shared run holds the lock; report that to the human at once, and run `release-lock` only when they ask.
5. Let Playwright drive the declared path and assert observable outcomes. Fresh contexts isolate sessions; run-marked fixtures isolate data. Serialize shared mutations or acquire the project lock before execution.
6. Use the tool-generated native results, observations, attempts, trace, cleanup, and summary. Never hand-edit evidence or generated reports. Copy each case's `Actual path` from its recorded observations, then set `Path match` by comparing it with the case's `Runtime path`: `YES` only when both name the same entrypoint, boundary and outcome.
7. Mark:
   - `PASS` only when the declared runtime path and expected outcome were observed.
   - `FAIL` when the path runs and the outcome differs.
   - `BLOCKED` when the required runtime path cannot be exercised.
   - `INVALIDATED` when accepted intent changed and the old case no longer represents the required behavior.

   Copy each case's generated `Can-fail` value into the ledger:
   - `PROVEN`: fails on base and passes on head.
   - `NON_PROVING`: a `new-behavior` case that passes on base too. It is not a passing case and keeps the suite from completing; report it as a test that does not prove the change. Strengthening the test or reclassifying the case requires reapproval.
   - `NOT_PROVEN`: no base was declared, the base run degraded, the case was flaky on base, or the base failure disappears once IDs and timestamps are normalized; state "ability to fail not proven" and the reason. For the normalization cause, check that the normalized field is noise and not the behavior under test; if a rule hides the behavior, narrow the rule and reapprove.
   - `NOT_REQUIRED`: an `invariant` case.

   Copy each existing suite's generated status into `## Existing suites` as `- <id>: <status> — <note>`, naming its new, unstable, removed and pre-existing tests:
   - `NEW_FAILURE`: passes on base, fails on head twice. Report it as a failure of the change; the suite status is `FAILED`.
   - `NEEDS_REVIEW` or `NOT_COMPARABLE`: an unstable or removed test, or results that cannot be compared. Report them for the human; completion needs an accepted sign-off.
   - `PRE_EXISTING`: fails on base too. Report it separately as an earlier failure, never as a failure of the change, and never hide it.
8. Do not fix application code in this mode. Preserve failures and report them for a separate authorized fix. Test/config changes require reapproval and a new run; rerun the same case after a fix.
   Investigate a failure as `## Failure debugging` describes, never by rerunning the whole suite.
   When the run stops after head because cases waited out a timeout, debug those cases first; use `--continue-after-timeouts` only after reading each one and judging it a real product failure (for example, the button the case needs is truly missing on head).
9. Complete cleanup and record its status. Anything you built by hand for the run (temporary stacks, worktrees, helper scripts, test data) stays until the human confirms no further runs are wanted; keep the commands that build and remove it as `up.sh` and `down.sh` beside the evidence, so it can be rebuilt instead of rewritten.
10. Update the run summary and set the suite status:
   - `FAILED` or `BLOCKED` while material cases remain unresolved.
   - `AWAITING_HUMAN` when machine-verifiable cases pass but subjective review, an existing suite's review, a sweep difference, or a blind-spot question remains.
   - `COMPLETED` only after required human sign-off is accepted.
11. Audit the bundle and run the Markdown validator in `completion` mode before claiming completion. Copy the audit's `Audit:` line into the run summary and report it as written: exit 1 means the evidence is consistent and cases remain unresolved; only exit 2 means the evidence is inconsistent or unreadable. Update the Markdown ledger from generated results, linking the immutable run summary; never invent observations, counts, or times. Set `Last updated` from `date -u +%Y-%m-%dT%H:%M:%SZ` at the moment you write the ledger, then run the validator with `--bundle` (`--mode plan` for a `FAILED` or `BLOCKED` ledger).

Report the generated determinism limits, or that determinism was not declared, among the run's limits.

`run` also writes `report.html` in the bundle, one offline file for the human reviewer. To add cause explanations, write them to a notes JSON outside the bundle (`{"<case ID>": "...", "general": "..."}`) and regenerate with `scripts/evidence.py report <run-dir> --notes <file>`; they appear labeled as agent inference. In chat, give a short Markdown summary and the report's path.

Report the blind spots from the generated summary: items applied with their cases' results, items skipped with the reason, and each question for the human.

Report the impact map and sweep from the generated summary: selected routes with their reasons, routes found but not tested and why, shared surfaces and untraced files, and every swept route that differs, with both screenshots. A sweep difference is a finding for the human, also when it is marked "may belong to intent"; never call it expected yourself.

A degraded base run is reported with the reason the tool recorded; never compare against nothing or describe a degraded run as proven.

Do not silently resume by reusing earlier PASS results for a changed revision or environment.
Each invocation is a separate run; partial suites require an explicitly narrowed, reviewed contract and never count as full coverage.

## Long runs

- Tell the human when a run starts, in one line: what runs, where its log is, and how long it is expected to take (its budget). While you wait or debug, send one status line every few minutes; never stay silent until it ends.
- Only one runner touches shared state (database, bucket, local ports) at a time. Before you start another step on that state, check whether the earlier run is still alive (its process, its lock, the state's counts). An empty log from a background run means it is still running, not that it failed.
- Wait with a background loop on a condition (the process exits, a file appears), not with a fixed `sleep`.
- A subagent cannot reach the human while it works: the agent that delegated a run sends the status lines, and asks each subagent for its start time and expected duration when it starts the run.

## Failure debugging

The first unexplained failure of a case starts this loop. A full suite rerun is never a debugging step: it repeats every fixture, snapshot and cleanup for one question.

1. Read the full evidence of that case before you change anything: the whole error message and call log in `native.json` (the summary keeps only 300 characters), the trace, the failure screenshot, and the app's log around that time. A script of your own outside Playwright Test (a probe, a helper) must keep the same: the whole error with its call log, a screenshot, and the first 500 characters of the page text at the point of failure; never truncate an error.
2. When the evidence names the cause, fix the test or report the product failure.
3. Otherwise rerun only that case, at most once: `scripts/evidence.py run <suite.json> --out <new-directory> --case <ID>` (repeat `--case` for a few). It serves head as a full run does, runs only those cases, skips base and the existing suites, and its bundle is marked a debug run that never counts as evidence for completion. When the failure is on base (a case's `baseResult` is not what you expect; `results.json` gives its `baseReasons` and `baseError`), add `--with-base` to run the same cases on base too. Leave out the suite's snapshot and cleanup wrapper when the case does not need them.
   When no case ran at all (a config or import error), the run already stopped after head with the global error: fix that first; there is no single case to rerun.
4. Still unexplained: reproduce the same steps interactively with Chrome DevTools MCP, or another browser tool the session has, in its own browser, never one a run is using. Read what the page shows at each step (title, error page, disabled or hidden fields, dialogs). On large forms, query the elements you need with a small script instead of taking a full accessibility snapshot. Values needed from another page are read before the target form opens, because opening a page of the same app can rotate its form token.
5. Fix the test from what you saw, rerun that case once, then run the suite.

Report the cause you found and the steps it took. Interactive observations explain a failure; they never turn a case into `PASS`.

## Path fidelity

An alternate endpoint, direct database mutation, lower-level method, test double, or automation-only shortcut is not the declared production path unless the case explicitly targets it.

If the production path changes because accepted behavior changed, revise the case and note why. Do not revise a path merely because another path is easier to test.

## Evidence

Evidence must let another session determine what actually ran without replaying the entire conversation. Prefer stable repository-relative paths and identifiers:

- browser screenshot or recording path
- request method, route, and status
- correlation or trace ID
- runtime log path and relevant timestamp
- persisted resource ID and observed post-reload state
- generated file or exported document path

Every machine-verifiable expected outcome needs a mapped assertion and structured observation.
Screenshots supplement this proof; their existence is not a passing criterion.
Keep native results and all retry attempts. A retry-pass is reported as flaky, not silently counted as a clean PASS.
Retain sanitized traces for browser cases, and structured request/state evidence for API-only cases.
Avoid sensitive payloads in trace capture; establish redaction before execution and never upload artifacts without authorization.

Never copy secrets, tokens, cookies, passwords, or production-sensitive payloads into the plan.

## Human sign-off

Keep human review small: point the reviewer to the bundle's `report.html`. The reviewer checks:

1. Summary counts and release blockers.
2. `Runtime path` versus `Actual path` for important cases.
3. Evidence for failures, blockers, and subjective UI/UX cases.
4. The running product directly where judgment is subjective.

The agent may prepare the sign-off section but must never set `Decision: ACCEPTED` without an explicit human decision.

## Evidence audit (within either mode; not a third mode)

For an existing plan:

1. Run `scripts/evidence.py audit <run-directory>` and the Markdown validator.
2. Read the approved plan and test snapshots, not just the summary or PASS flags.
3. Match expected → assertions → runtime path in trace/request checkpoints → actual observations → native results. Inspect every release blocker, failure, skipped/flaky case, and suspicious PASS.
4. Verify baseline/invariant checks, persisted state, fixture identity, and cleanup. Screenshot-only claims are unsupported.
5. Classify claims as `SUPPORTED`, `UNSUPPORTED`, `INCONSISTENT`, or `HUMAN_REVIEW_REQUIRED`. Mechanical validation is necessary but cannot establish assertion quality or semantic path fidelity.
6. Request targeted reruns only for missing, contradictory, stale, or insufficient evidence. Unsupported proof is not itself a product bug.

Hashes detect changes relative to the approved snapshot; they do not prove execution authenticity against a dishonest producer.
Use independent CI logs/artifact storage when stronger provenance is required.

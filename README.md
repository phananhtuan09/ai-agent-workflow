<div align="center">

# AI Agent Workflow

**One protocol, any AI coding assistant: read the repo, make the smallest change, prove it.**

[![npm version](https://img.shields.io/npm/v/ai-workflow-init?logo=npm)](https://www.npmjs.com/package/ai-workflow-init)
[![CI](https://github.com/phananhtuan09/ai-agent-workflow/actions/workflows/ci.yml/badge.svg)](https://github.com/phananhtuan09/ai-agent-workflow/actions/workflows/ci.yml)
[![Node](https://img.shields.io/badge/node-%3E%3D14-339933?logo=node.js&logoColor=white)](package.json)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](package.json)

Claude Code · Codex · Google Antigravity · OpenCode · Pi

[Quick start](#quick-start) · [For AI agents](#for-ai-agents) · [Capabilities](#capabilities) · [Runtimes](#supported-runtimes) · [Updating](#updating-an-installation) · [Migrating](#migrating-an-existing-project)

</div>

---

A repository-driven protocol for AI coding assistants, installed by the `ai-workflow-init` CLI, with optional skills for review, testing, design, workflow evaluation, and learning.

## For AI agents

Read [`llms.txt`](llms.txt) first, as raw text: <https://raw.githubusercontent.com/phananhtuan09/ai-agent-workflow/main/llms.txt>.
It maps each request (protocol, skill, bundle, machine-wide skill, update) to the exact command, and lists how to verify the result.

- Install project skills only through the CLI and always pass `--kit` and `--tool`; never copy `skills/` by hand.
- Machine-wide skills in `global-skills/` are not installed by the CLI; follow [`global-skills/README.md`](global-skills/README.md).

To hand this repository to an agent, tell it: *Read `https://raw.githubusercontent.com/phananhtuan09/ai-agent-workflow/main/llms.txt`, then install `<skill or kit>` for `<tool>` in this project.*

## Why

- 🎯 **No ceremony.** There is no mandatory spec → plan → execute → verify chain and no coordinator state.
- 📚 **The repository is the memory.** Accepted decisions and plans live in `docs/`, so any session or contributor can pick up the work.
- ✅ **Evidence over claims.** Every change ends with the cheapest reliable proof and an honest report of what remains risky.
- 🧩 **Opt-in capabilities.** Start with the core protocol and add skills only when they materially help.

## How it works

<p align="center">
  <img src=".github/assets/workflow.svg" alt="Agent Metro, an animated transit map of the workflow: a request is checked against repository authority, routed to a read-only, bounded, durable, or decision-blocked work shape, proved, and reported, with durable knowledge recorded under docs/" width="100%">
</p>

Every request boards at **Request**, changes at **Authority**, and picks a line at **Work shape**:

- 🔵 **L1 Read-only** answers with evidence and skips mutation.
- 🟢 **L2 Bounded change** makes the smallest coherent change, proves it, and reports.
- 🟣 **L3 Durable change** keeps a resumable plan and loops through the `docs/` depot, which later work reads back as authority.
- 🟠 **L4 Decision-blocked** stops before mutation, asks the smallest human question, and reboards at Request.

The full rules live in [`AGENTS.md`](AGENTS.md) and [`docs/WORKFLOW.md`](docs/WORKFLOW.md).

## Quick start

Requires Node.js >= 14.
Run from the target application's root directory:

```bash
curl -fsSL https://raw.githubusercontent.com/phananhtuan09/ai-agent-workflow/main/install.sh | bash -s -- --kit coding-standard --tool claude
```

Replace `claude` with `codex`, `antigravity`, `pi`, or `opencode` for another runtime.
The `coding-standard` kit installs the protocol and no skills; add capabilities only when they materially help.

## Install sources

| Source | Command | Installs |
| --- | --- | --- |
| GitHub `main` | `curl -fsSL https://raw.githubusercontent.com/phananhtuan09/ai-agent-workflow/main/install.sh \| bash -s -- <flags>` | The current `main` branch, which this README describes. |
| npm release | `npx ai-workflow-init@latest <flags>` | The latest published package, which can lag behind `main` and lack newer capabilities. |
| Local checkout | `node /absolute/path/to/ai-agent-workflow/cli.js <flags>` | The checked-out revision. |

All three accept the same flags; the examples below show only the flags.
Record which source or revision you used when comparing installations.

## Capabilities

| Capability | Install flag | What it adds | Status |
| --- | --- | --- | --- |
| 🧭 Core protocol | `--kit coding-standard` | `AGENTS.md`, `docs/WORKFLOW.md`, and `docs/DECISIONS.md` | Stable |
| 🧪 Runtime E2E tests | `--bundle testing` | Playwright-based plan and run workflow; Playwright's own reports and traces are the evidence | Stable |
| ✅ Validate change | `--bundle validate` | Manually invoked `/validate-change` that runs static checks, review, and runtime E2E on one expectation list and reports one status | Experimental |
| 🔒 Security performance check | `--bundle security-performance` | Manually invoked `/security-performance-check` for targeted security and performance probes on a change | Experimental |
| 🧑‍🏫 Senior code review | `--bundle senior-review` | Manually invoked `/senior-code-review` for a deep, mentoring review of your own code | Experimental |
| 🎨 Design | `--kit design` | `docs/PRODUCT.md` and `docs/DESIGN.md` for the external Impeccable engine | Stable |
| 📊 Workflow evaluation | `--kit workflow-eval` | Trace-first evaluation standard, templates, and skills under `docs/evaluation/` | Stable |
| 🎓 Learning | `--kit learning-workflow` | Mini-project learning coordinator and helpers under `docs/learning/` | Stable |

### Skills and bundles

<details>
<summary>Show all skills and bundles</summary>

Skills are maintained in [`skills/`](skills) and declared in [`skills/manifest.json`](skills/manifest.json).
Add one with `--skill <name>` or a group with `--bundle <name>`.

| Skill | Purpose |
| --- | --- |
| `review-pr` | Reviews a PR, branch, commit range, or diff for evidence-backed blocking defects, and checks the PR description's claims against the diff and the human request. |
| `quality-code-check` | Lint, type check, build, and failing-validation debugging with project-native commands, plus an evidence-based surface review of AI-written code (`references/surface-rules.md` is project-customizable). |
| `manage-project-knowledge` | Finds and explains durable knowledge under `docs/`, keeps it current on its own after each task, and maintains all project docs when invoked without a topic. |
| `propose` | Turns a vague idea into a reviewable proposal under `docs/proposals/`, picks the next operation from the proposal's state, and ends with numbered next steps, including ready-to-copy `brainstorm-partner` Grill and `impeccable` mockup commands. |
| `runtime-e2e-test` | Plans and runs real web and HTTP API E2E tests with Playwright. |
| `validate-change` | Manually invoked composite that validates a change against one expectation list with `quality-code-check`, `review-pr`, and `runtime-e2e-test`, gates risky changes once, and reports one status (`references/risk-rules.md` is project-customizable). |
| `security-performance-check` | Manually invoked, report-only security and performance check on a PR, branch, diff, or area (`references/security-signals.md` and `references/performance-signals.md` are project-customizable). |
| `address-review-feedback` | Manually invoked, experimental. Handles review feedback on a PR from a bot (`@claude-ci`) or a person: verifies each comment as a hypothesis, fixes what is valid, answers what is wrong with a reason, asks about nits, then iterates to green CI (3 rounds max, asks before every push). |
| `senior-code-review` | Manually invoked, report-only deep review of your own code: approach, hard-to-reverse decisions, correctness, design, operability, and principles to study (`references/review-catalog.md` is project-customizable). |
| `workflow-evaluation`, `record-workflow-friction` | Evaluate AI workflows and record execution friction. |
| `response-labeling` | Experimental: hand-label real agent steps from session logs in an HTML page. |
| `learning-workflow`, `learning-case`, `learning-evidence`, `learning-review` | Run two-to-three-day learning mini-projects. |

| Bundle | Skills |
| --- | --- |
| `core` | `review-pr`, `manage-project-knowledge` |
| `common-review` | `quality-code-check`, `review-pr` |
| `proposal` | `propose` |
| `testing` | `runtime-e2e-test` |
| `validate` | `validate-change`, `quality-code-check`, `review-pr`, `runtime-e2e-test`, `security-performance-check`, `record-workflow-friction` |
| `security-performance` | `security-performance-check` |
| `review-feedback` | `address-review-feedback` |
| `senior-review` | `senior-code-review` |
| `evaluation` | `workflow-evaluation`, `record-workflow-friction`, `response-labeling` |
| `learning` | `learning-workflow`, `learning-case`, `learning-evidence`, `learning-review` |

The bundle named `core` is optional; the `coding-standard` kit does not require it.
`brainstorm-partner`, `handoff`, `smart-commits`, and `triage` are machine-wide skills in [`global-skills/`](global-skills), installed once per machine instead of by a bundle.

</details>

### Runtime E2E tests

`plan` mode writes a Markdown plan plus mapped Playwright tests for human approval; `run` mode executes approved scripts against real web or HTTP API boundaries.
Two small scripts do the exact parts: `serve.py` serves one commit from its own worktree, and `run_tests.py` runs Playwright under a time budget and an idle watchdog. Playwright's HTML report, JSON report and traces are the evidence.
After installation, run `/runtime-e2e-test setup`: it asks whether worktree instances share the local stack's ports and data or get their own, starts the app, waits for it to be ready, runs one sample, serves another commit from its own worktree, and writes the proven recipe into `<runtime-skill-root>/runtime-e2e-test/references/project-runtime.md`; then review the rest of that file (fixtures, safety limits), without secret values. Later runs fetch head and base from `origin` and test each in its own worktree with that recipe. Adjust `references/blind-spots.md`, the edge-case catalog every plan walks, to the project; an edited copy is kept on update.

### Validate change

The `validate` bundle installs `validate-change` with the three skills it calls. Type `/validate-change [PR | branch | diff] [intent or spec]` after a change is made.
It builds one expectation list from your prompt or spec, the PR description (as intent to test, not confirmed intent), unchanged base behavior and generic properties of the feature, looks for places outside the diff that should have registered the new thing, applies the risk rules in `references/risk-rules.md`, and stops once for confirmation when the change touches money, data, or permissions, is large, or has no human-stated intent.
It then runs `quality-code-check`, `review-pr`, and `runtime-e2e-test` light mode on that list, adds an independent audit for high-risk changes, and writes one Markdown report with a traceability table (expectation → code → test → result). It has no scripts of its own and never changes application code.
It is experimental. Claude Code keeps it manual with `disable-model-invocation` and Codex with `allow_implicit_invocation: false`; other runtimes rely on the skill description.

| You want to… | Command |
| --- | --- |
| Accept a PR or a change just made | `/validate-change` |
| Targeted security or performance check on a change | `/security-performance-check` |
| Deep senior-level review of your own code to learn from | `/senior-code-review` |
| Re-test existing features or build a durable suite | `/runtime-e2e-test` (durable) |
| Only runtime E2E on a change | `/runtime-e2e-test` (light) |
| Only lint, type check, or build | `/quality-code-check` |
| Review someone else's PR or a diff | `/review-pr` |
| Handle the review comments on your PR | `/address-review-feedback` |

See the [decision record](docs/DECISIONS.md#validate-change-composite) for why it is an opt-in command and not a required chain.

### Security performance check

The `security-performance` bundle installs `security-performance-check` alone; the `validate` bundle also includes it so `/validate-change` can record skip reasons and recommend a ready command under `Cần test riêng`.
Type `/security-performance-check [security | performance | both] [PR | branch | diff | area]` for a standalone run.
It ships security and performance tracks: security probes plus base/head metrics from `references/performance-signals.md` (exact counts and noisy timings with an A/A noise floor).
It never modifies application code, probes only allowed local/dev hosts, and writes a Vietnamese report plus one JSON file per exploited finding.
After installation, run `/runtime-e2e-test setup`, then complete the "Security and performance probes" fields in `runtime-e2e-test/references/project-runtime.md`, and adjust `references/security-signals.md` and `references/performance-signals.md` for the project; edited signal files are kept on update.
It is experimental. Claude Code keeps it manual with `disable-model-invocation` and Codex with `allow_implicit_invocation: false`.

See the [decision record](docs/DECISIONS.md#security-and-performance-check-skill) for scope.

### Senior code review

The `senior-review` bundle installs `senior-code-review` alone. Type `/senior-code-review [path | branch | diff | PR]` to get a senior-level critique of your own code.
It reviews in a fixed order (context, approach, hard-to-reverse decisions, correctness, internal design, operability and tests, details), focuses on the 2–3 dimensions from `references/review-catalog.md` that matter for the code, and writes a Vietnamese report with at most 10 findings, implicit decisions, questions for the author, strengths, and principles to study.
Every `blocker` or `major` finding needs a concrete failure scenario or change cost, and opinions are labeled `preference`.
It never modifies code, produces no merge status, and is independent of the learning workflow: it never reads `docs/learning/` and never feeds a learning assessment.
It is experimental. Claude Code keeps it manual with `disable-model-invocation` and Codex with `allow_implicit_invocation: false`.

### Design

The design kit installs only the project context; the [Impeccable](https://github.com/pbakaus/impeccable) engine is installed once per machine.
See [`docs/other/DESIGN_CAPABILITY.md`](docs/other/DESIGN_CAPABILITY.md) for setup and use.

### Workflow evaluation and learning

Both kits install the core protocol when it is not already tracked.
Evaluation is trace-first when runtime history exists; see [`docs/evaluation/`](docs/evaluation).
Learning is separate from ordinary coding work and supports Codex, Claude Code, and Google Antigravity; see [`docs/learning/`](docs/learning).

## Supported runtimes

| Runtime | `--tool` | Skill directory | Other installed files |
| --- | --- | --- | --- |
| Claude Code | `claude` | `.claude/skills/` | `.claude/CLAUDE.md` that imports `AGENTS.md`, plus agents, output styles, scripts, settings, and status line |
| Codex | `codex` | `.agents/skills/` | `.agents/roles/` and `.codex/` |
| Google Antigravity | `antigravity` | `.agents/skills/` | — |
| OpenCode | `opencode` | `.agents/skills/` | Native agents in `.opencode/agents/` only when a selected kit requires them |
| Pi | `pi` | `.agents/skills/` | None; Pi reads the repository protocol directly |

Existing project and global instruction files are always preserved.

## Repository docs layout

<details>
<summary>Show the <code>docs/</code> layout</summary>

```text
AGENTS.md
docs/
├── WORKFLOW.md          # authority, work shapes, durable memory, proof
├── DECISIONS.md         # accepted product rules, conventions, and decisions, one entry each
├── plans/               # durable plans, created with the first one
├── proposals/           # optional proposal drafts and human decisions
├── testing/             # optional runtime E2E plans and evidence
├── evaluation/          # optional workflow evaluation capability
├── learning/            # optional learning capability
├── PRODUCT.md           # optional design capability product brief
└── DESIGN.md            # optional design capability visual system
```

Optional namespaces are not product authority and are not loaded by ordinary coding work.
The agent maintains durable knowledge itself: it records what you accept in conversation, never records facts it only inferred from code, and asks only when intent sources conflict.
See [`docs/WORKFLOW.md`](docs/WORKFLOW.md) for the layout, the header of `docs/DECISIONS.md` for its entry format, and each optional namespace's `README.md` for its contract.

</details>

## Updating an installation

Updates are dry-run by default; use the same source as the installation:

```bash
curl -fsSL https://raw.githubusercontent.com/phananhtuan09/ai-agent-workflow/main/install.sh | bash -s -- update
curl -fsSL https://raw.githubusercontent.com/phananhtuan09/ai-agent-workflow/main/install.sh | bash -s -- update --apply
```

For an npm installation, run `npx ai-workflow-init@latest update` and then `update --apply`.

Ownership is recorded in `.ai-workflow/installed.json`, with the core protocol tracked separately from addons.
Updates change only unchanged managed files, preserve local edits and unknown collisions, and never delete pre-existing legacy files.
Pre-existing files are not adopted merely because their bytes match the installer source.

## Migrating an existing project

Installation does not migrate existing instructions.
An old `AGENTS.md` can remain alongside a newly installed `docs/WORKFLOW.md`, and neither reinstalling nor `update --apply` replaces that migration.

1. Inspect the project's instructions and the installer's preserved and skipped-file messages.
2. Compare `AGENTS.md` and `docs/WORKFLOW.md` with those from the same installer source revision.
3. Back up or commit the existing instructions and keep project-specific rules.
4. When migration is authorized, replace obsolete workflow routing with the current protocol.
5. Check parent-directory and global instructions for conflicting routing and report conflicts outside the authorized scope.

The legacy `/create-spec → /create-plan → /enrich-plan → /execute-plan → /verify-feature` chain is not the current workflow; do not install legacy skills to satisfy it, and keep historical artifacts unless their removal is requested.

For Codex and Claude, the installer also creates missing global instructions from the legacy `.claude/CLAUDE.global.md` template.
That template is not the source of the current project protocol.

### Handoff checklist for AI assistants

<details>
<summary>Show the checklist</summary>

Before reporting an installation as complete, verify that:

- `AGENTS.md` points to `docs/WORKFLOW.md`, and both describe direct execution without a mandatory phase chain.
- Project-specific rules remain intact and unresolved instruction conflicts are identified.
- For Claude, `.claude/CLAUDE.md` imports `AGENTS.md` and keeps project-specific rules.
- Only requested skills were added.
- No specification, plan, or design exercise was started merely to install the workflow.
- The handoff lists the source and revision, kit and runtime, added skills, and preserved files that still need migration.

For an A/B benchmark, also compare globally available skills and instructions, runtime versions, verification tools, and starting files across both sessions.

</details>

## Also in this repository

| Path | Contents | Installed by the CLI |
| --- | --- | --- |
| [`global-skills/`](global-skills) | Machine-wide skills (`brainstorm-partner`, `explain-topic`, `handoff`, `idea-scout`, `prompt-leverage`, `smart-commits`, `triage`) | No; follow its README |
| `cli.js`, `lib/` | The `ai-workflow-init` installer and updater | — |
| `docs/braintorm/` | Exploratory design notes, not product authority | No |
| `docs/other/` | Preserved historical workflow documents, not the active protocol | No |

## CLI

```bash
node cli.js --help
node cli.js --list-tools
node cli.js --list-kits
node cli.js --list-bundles
```

The same options are available through the GitHub installer and `npx ai-workflow-init@latest`.

## Development

Runtime skill directories are created only in target repositories; this checkout does not keep `.agents/skills/` or `.claude/skills/` mirrors.

```bash
npm test
npm run check-skills
```

## License

MIT

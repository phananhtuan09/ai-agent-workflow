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
| `review-pr` | Reviews a PR, branch, commit range, or diff in one command: judges the test evidence the PR already has, finds defects, says whether it can merge, and proposes only the missing test cases, which it runs when you pick them (`references/risk-patterns.md` is project-customizable). |
| `quality-code-check` | Lint, type check, build, and failing-validation debugging with project-native commands, plus an evidence-based surface review of AI-written code (`references/surface-rules.md` is project-customizable). |
| `manage-project-knowledge` | Finds and explains durable knowledge under `docs/`, keeps it current on its own after each task, and maintains all project docs when invoked without a topic. |
| `propose` | Turns a vague idea into a reviewable proposal under `docs/proposals/`, picks the next operation from the proposal's state, and ends with numbered next steps, including ready-to-copy `brainstorm-partner` Grill and `impeccable` mockup commands. |
| `security-performance-check` | Manually invoked, report-only security and performance check on a PR, branch, diff, or area (`references/security-signals.md` and `references/performance-signals.md` are project-customizable). |
| `address-review-feedback` | Manually invoked, experimental. Handles review feedback on a PR from a bot (`@claude-ci`) or a person: verifies each comment as a hypothesis, fixes what is valid, answers what is wrong with a reason, asks about nits, then iterates to green CI (3 rounds max, asks before every push). |
| `senior-code-review` | Manually invoked, report-only deep review of your own code: approach, hard-to-reverse decisions, correctness, design, operability, and principles to study (`references/review-catalog.md` is project-customizable). |
| `write-pr` | Manually invoked, experimental. Writes PR titles, descriptions, and short change comments for a developer or a customer, checks each claim against the diff, and publishes only after approval (`references/project-profile.md` is project-customizable). |
| `to-questionnaire` | Manually invoked, experimental. Turns open points only someone else can answer into a short questionnaire with options and a suggestion (`references/project-profile.md` is project-customizable). |
| `human-review` | Manually invoked, experimental. Builds a local HTML page that lets a person approve a large agent-written PR without reading every file: one question per screen, behavior before and after, and all code folded away but accounted for. |
| `workflow-evaluation`, `record-workflow-friction` | Evaluate AI workflows and record execution friction. |
| `learning-workflow`, `learning-case`, `learning-evidence`, `learning-review` | Run two-to-three-day learning mini-projects. |

| Bundle | Skills |
| --- | --- |
| `core` | `review-pr`, `manage-project-knowledge` |
| `common-review` | `quality-code-check`, `review-pr` |
| `proposal` | `propose` |
| `security-performance` | `security-performance-check` |
| `review-feedback` | `address-review-feedback` |
| `senior-review` | `senior-code-review` |
| `pr-writing` | `write-pr` |
| `questionnaire` | `to-questionnaire` |
| `pr-approval` | `human-review` |
| `evaluation` | `workflow-evaluation`, `record-workflow-friction` |
| `learning` | `learning-workflow`, `learning-case`, `learning-evidence`, `learning-review` |

The bundle named `core` is optional; the `coding-standard` kit does not require it.
`brainstorm-partner`, `handoff`, `smart-commits`, and `triage` are machine-wide skills in [`global-skills/`](global-skills), installed once per machine instead of by a bundle.

</details>

### Review a PR

Type `/review-pr [PR | branch | range] [focus]`.
It reads the description, comments and existing test evidence first, hunts defects, and ends with one verdict, the defects, and the test cases worth adding.
Nothing is rerun when usable evidence exists. Name the cases you want ("run 1 and 3") and it runs only those with the project's own tools.
On large changes it starts one extra subagent that looks only for sequence and state defects.
It never modifies the reviewed code and never posts to the PR.

| You want to… | Command |
| --- | --- |
| Accept a PR or a change, yours or someone else's | `/review-pr` |
| Targeted security or performance check on a change | `/security-performance-check` |
| Deep senior-level review of your own code to learn from | `/senior-code-review` |
| Only lint, type check, or build | `/quality-code-check` |
| Handle the review comments on your PR | `/address-review-feedback` |
| Write a PR description or explain a change in a comment | `/write-pr` |
| Approve a large agent-written PR without reading every file | `/human-review` |
| Ask a customer or another team about open points | `/to-questionnaire` |

`review-pr` replaced `validate-change` and `runtime-e2e-test`; see the [decision record](docs/DECISIONS.md#review-pr-as-the-single-pr-command).
`update --apply` removes their unmodified files from a project and keeps edited ones. Copy an edited `runtime-e2e-test/references/project-runtime.md` to `security-performance-check/references/` if you use that skill.

### Security performance check

The `security-performance` bundle installs `security-performance-check` alone.
Type `/security-performance-check [security | performance | both] [PR | branch | diff | area]` for a standalone run.
It ships security and performance tracks: security probes plus base/head metrics from `references/performance-signals.md` (exact counts and noisy timings with an A/A noise floor).
It never modifies application code, probes only allowed local/dev hosts, and writes a Vietnamese report plus one JSON file per exploited finding.
After installation, run `/security-performance-check setup`, then complete the "Security and performance probes" fields in its `references/project-runtime.md`, and adjust `references/security-signals.md` and `references/performance-signals.md` for the project; edited signal files are kept on update.
It is experimental. Claude Code keeps it manual with `disable-model-invocation` and Codex with `allow_implicit_invocation: false`.

See the [decision record](docs/DECISIONS.md#security-and-performance-check-skill) for scope.

### Senior code review

The `senior-review` bundle installs `senior-code-review` alone. Type `/senior-code-review [path | branch | diff | PR]` to get a senior-level critique of your own code.
It reviews in a fixed order (context, approach, hard-to-reverse decisions, correctness, internal design, operability and tests, details), focuses on the 2–3 dimensions from `references/review-catalog.md` that matter for the code, and writes a Vietnamese report with at most 10 findings, implicit decisions, questions for the author, strengths, and principles to study.
Every `blocker` or `major` finding needs a concrete failure scenario or change cost, and opinions are labeled `preference`.
It never modifies code, produces no merge status, and is independent of the learning workflow: it never reads `docs/learning/` and never feeds a learning assessment.
It is experimental. Claude Code keeps it manual with `disable-model-invocation` and Codex with `allow_implicit_invocation: false`.

### Human review

The `pr-approval` bundle installs `human-review` alone. Type `/human-review [PR | branch | base..head]` when you have to approve a change that is too large to read.
It opens a local HTML page with one screen per question: what changed, at most five decisions with the behavior before and after, then what to fix and what nobody checked. Pick an option or type your own answer, then paste the result back in chat.
Before and after come from running the same input on both versions when possible; the page marks the ones that were not run. Every changed line is on the page, folded. The agent is told to show risky code that nobody ran open; that choice, and which results were run, are its own statement and not checked by the script.
It does not look for defects: run `/review-pr` first, or add `--review`. It never approves or merges, and its page text is Vietnamese. It is experimental, and not reading all the code always carries some risk of a missed defect.

### PR writing and questionnaires

`write-pr` and `to-questionnaire` each read `references/project-profile.md`, which holds the project's language, readers, format, and wording.
After installation, run `/write-pr setup` or `/to-questionnaire setup` to fill it from the repository, or edit it by hand.
When you correct a draft in a way that should last, the skill proposes the profile line to change and waits for your answer; an edited profile is kept on update.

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

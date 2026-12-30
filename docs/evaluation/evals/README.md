# Evals

Rerunnable eval suites for the kit's skills.
A suite can show whether a skill change helped.
A finding from an audit or an observation changes a skill only after it is a case here that fails before the change and passes after it.

## Suite layout

One folder per skill or flow, for example `review-flow/` for `validate-change` and `review-pr`.

- `suite.json`: the cases, each with its fixture branch, its gold bugs, and for each bug its `suite`, `repro` and last measured catch rate.
- `cases/`: what a runner receives (the user's request and the PR description). Nothing else about the case.
- `repro/`: one automated repro per gold bug; it fails on the buggy variant and passes on the clean one. A bug without a runnable repro is not gold.
- `fixture.bundle`: the target repository's commits the cases need (`git clone --bare fixture.bundle`).
- `project/`: files laid over the target after the kit is installed (confirmed project references, the runtime recipe).
- `bin/`: short scripts to set up, create a run, print a runner prompt, and verify a repro.
- `SHA256SUMS`: frozen hashes of every input that decides a result: `suite.json`, `cases/`, `repro/`, `fixture.bundle`, `project/` and `bin/`. Freeze before the first run of a change; edit them only in a separate commit, never in the commit that changes the skill under test.

## Adding a case

A new buggy or clean variant is a commit on a new branch in a local clone of the bundle (`$BENCH/origin.git`), never on the target's remote. Regenerate the bundle with `git -C $BENCH/origin.git bundle create <suite>/fixture.bundle --all`, add the case file, the gold entry and its repro, and confirm the repro fails on the variant and passes on its clean counterpart (`bin/verify.sh`). Friction that cannot be reproduced on such a branch stays in the ledger.

## Two kinds of case

- `regression`: caught in every run of the last measurement. Expected to stay at k/k (pass^k).
- `capability`: missed or unstable. A skill change targets one of these; it moves to `regression` once it is caught k/k.

Every suite keeps clean and noise variants beside the buggy ones, so a change that makes the skill suspect everything shows up as blocked clean cases.

## Automated validate-change benchmark

`validate-change` was removed on 2026-12-30, so this suite runs only against a kit checkout that still has it. Its fixtures and gold bugs stay usable for a `review-pr` runner, which does not exist yet.

Run from the kit root on macOS or Linux with Bash, Git, Python 3.10+, Node 22, npm and Chromium system dependencies.
Use trusted, clean kit checkouts and a fresh output directory outside both checkouts.
Setup installs the fixture dependencies, Playwright 1.63.0 and its Chromium headless shell.
It never resets an earlier bench.

Start with the two-case preflight, then omit `--smoke` for all 11 inputs and five pairs of runtime controls.
Neither command starts a model.

```sh
suite=docs/evaluation/evals/review-flow
python3 -B "$suite/bin/experiment.py" /tmp/review-check --smoke
python3 -B "$suite/bin/experiment.py" /tmp/review-full
```

Preflight checks frozen inputs, commit IDs, browser startup, Playwright results, workspace refs and generated prompts.
A successful preflight writes `PREFLIGHT_ONLY` to `result.json`.
A runtime control must pass every test on the clean branch and fail exactly the marked assertions on the buggy branch.
The B4-3 test dispatches a menu click to isolate saved ordering from B4-2's overlapping drawer.
PR-111 has a synthetic clean control built from the frozen patch for the Enter repro only.
This control is never exposed as a runner case.
Timeouts, incomplete reports and setup failures invalidate the experiment.
Inspect the bench's `serve/` logs and `gold-results/` JSON before retrying in a fresh directory.

### Paid A/B runs

Use an authenticated Claude Code CLI with auto permission mode available, an explicit model version and a separate checkout of the candidate.
Use a disposable environment without unrelated credentials or data.
The CLI sends fixture content and evidence to the configured model provider.
Each runner has its own Git objects and dependency copy.
This is local process separation, not an OS sandbox.
Use only trusted fixtures and kits.
Allow space for two templates, a working dependency copy and the retained reports.

```sh
python3 -B "$suite/bin/experiment.py" /tmp/review-pilot --baseline . \
  --candidate ../kit-candidate --target B3-2 --model "$MODEL" --smoke
```

Smoke runs one paired trial for the target PR and its clean sibling, with four runner and four judge calls.
Use the full suite for B5-1 because PR-111 has no clean runner sibling.
Omitting `--smoke` starts 66 runner and 66 judge calls after preflight.
Each call has a one-hour timeout.
There is no automatic retry or spending cap.
A runner timeout, missing or malformed `runner.json`, missing proof or judge rejection is recorded as an ungraded trial that catches nothing.
A failed judge call stops the comparison without discarding finished trials.
Rerun with the same output directory and `--resume` to grade failed judge calls again and run the remaining trials.
Use `--judge-model` to grade with a different model than the runner.
After a rubric or harness change, `--regrade` with the same output directory judges the saved runner results again without starting a runner.
It also turns each buggy result into a consistent PASSED report with no findings; `probe_ok` shows the judge grades that as a supported miss.
Results go to `regrade-<time>.json` and never replace the original rows.
Use the same checkout twice for an A/A control.

The harness records the randomized order, kit SHAs and suite digest in `manifest.json`.
Each session writes its response and logs under the run directory.
A fresh tool-free judge receives the diff, case, gold, report and proof text without arm labels.
The judge's evidence assessment is a model judgment and requires human review.
The controller checks finding mappings, evidence paths, statuses, completeness and model consistency.
It removes disposable dependency copies after successful trials.
Keep the output private.

Inspect `rows.json` for per-run usage and verdicts and `result.json` for counts, runtime catches, clean blocks, false positives, costs and elapsed agent time.
Missing results or nonzero controller exit indicate invalid evidence.
The candidate is rejected when it has more ungraded trials than the baseline.
A completed comparison can still return `REJECT`, `NO_BASELINE_GAP`, `AA_NOISE` or `SMOKE_ONLY`.
The full comparison can return `REVIEW_CANDIDATE` only when the target improves to 3/3, regressions remain 3/3, no other catch counts drop, no clean or noise case is blocked and false positives do not increase.
Review legitimate new clean-case defects separately.
Verify costs, pending audits and a fresh private holdout before publishing.
No result edits, merges or publishes a skill.

## Manual sessions

Use `BENCH` as an absolute path, export it before running the suite's scripts, and work from `review-flow/`.
Run `bin/setup.sh <kit-checkout>` once.
For each trial run `bin/new-run.sh <pr> <mode> <k>` with mode `validate` or `review`, then start a fresh runner with `bin/prompt.sh <run-dir> <mode>`.
Keep the runner away from this suite and other runs.
Use a separate session with `bin/adjudicate.txt` to grade manual runs.
Report per-bug catches, blocked clean cases and per-run cost.
The local target repository is never pushed.

## Holdouts

Bugs written by the person who wrote the skill, or seen while writing it, make the score optimistic. Keep a few bugs planted by someone else outside the repository until a run has used them, then add them here (PR-111 was such a holdout).

## Judge calibration

Use the [OpenCode calibration panel](evaluator-validation/README.md) to test the review rubric against controlled Kanban examples and replay a static instruction change.

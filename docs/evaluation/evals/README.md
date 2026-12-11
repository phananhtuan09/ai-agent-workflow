# Evals

Rerunnable eval suites for the kit's skills. A suite is the evidence that a skill change helped: a finding from an audit or an observation changes a skill only after it is a case here that fails before the change and passes after it.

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

## Running

1. `BENCH=<dir> bin/setup.sh <kit checkout>` installs that kit revision into a template of the target.
2. For each run: `bin/new-run.sh <pr> <mode> <k>`, then start a fresh runner session with `bin/prompt.sh <run dir> <mode>`. Runners never read this folder.
3. A separate adjudicator session grades every `runner.json` with `bin/adjudicate.txt`.
4. Report per bug: caught k/k, sometimes, never; blocked clean cases; cost per run. Keep run evidence outside the repository.

The target repository is never changed: no commit, push or branch on it, and results stay untracked.
Runs share the template's `node_modules` through a symlink; the runner prompt forbids installs, but nothing enforces it, so rerun `bin/setup.sh` when a run may have written there.

## Holdouts

Bugs written by the person who wrote the skill, or seen while writing it, make the score optimistic. Keep a few bugs planted by someone else outside the repository until a run has used them, then add them here (PR-111 was such a holdout).

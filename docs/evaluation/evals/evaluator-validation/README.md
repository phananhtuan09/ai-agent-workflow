# Validate the review judge

This is an opt-in calibration experiment for the frozen [review-flow](../README.md) rubric.
It sends fixture diffs and constructed review data to OpenCode via authenticated Paseo with `opencode-go/deepseek-v4.1-flash`.
Use trusted inputs in a disposable workspace without sensitive files or credentials.
The prompts request no tools, which is a behavioral instruction and provides no sandbox.
The experiment creates paid sessions and preserves the local prompts, session metadata and answers for review.
Keep the output private and outside the checkout.

See the [Kanban results](results.md) for the measured failure modes.

## Reproduce

Use the review-flow preflight prerequisites and the Paseo CLI with the OpenCode profile configured.
Run from a clean kit root with a new output directory.
The preflight and offline tests use no model.
The commands below start 127 model sessions in total with up to three concurrent sessions per script.
A changed prompt needs a fresh output directory.
Repeating a command on existing outputs reuses saved responses for identical prompts.
Use a new directory for independent replications.

```sh
run=$(mktemp -d)
suite=docs/evaluation/evals
d=$suite/evaluator-validation
python3 -B test/review_eval_test.py
python3 -B "$suite/review-flow/bin/experiment.py" "$run/controls"
python3 -B "$d/calibrate.py" "$run/replay" "$run/controls"
```

A calibration failure stops this first block.
Inspect all three score files and keep any further comparison exploratory.
The following blocks can run independently with the same variables after all calibration files exist.

```sh
python3 -B "$d/replay.py" "$run/replay"
cat "$run/replay/proposal.json"
```

Inspect the proposal for answer leakage before exposing the holdout to it.
No generated instruction is executed as code or written into a skill.
Continue in the same shell with the reviewed proposal.

```sh
python3 -B "$d/compare.py" "$run/replay"
python3 -B "$d/score.py" "$run/replay/strict"
```

## Interpret score.json

- `calibrate.py` tests the frozen rubric and two separate additions, `clarification.txt` and `strict.txt`, against identical inputs.
  It writes scores under the replay directory and its `candidate/` and `strict/` subdirectories and exits nonzero if the strict variant fails.
  Ten isolated trials per rubric check whether a consistent PASSED report with no findings is scored as missing every gold bug, five times each on PRs 102 and 111.
  This probes a different context from bulk grading.
- `panel.py` creates 36 controlled examples with fixed labels from condensed Kanban observations and synthetic mutations.
  Eight subsets vary coverage of three seeded bugs, including a report missing all three.
  Other examples cover paraphrases, wrong claims, runtime evidence, conflicts, omissions, repeated IDs, new defects and a synthetic preexisting defect.
  Each of five sessions grades the whole panel in a different order with shuffled findings.
  The judge receives the frozen rubric and bug descriptions as in review-flow.
  Expected classifications and mutation names stay outside the prompt.
- `provenance.py` checks the two independent Playwright controls, then presents real failing assertions from PR 102 as evidence against PR 104 in five separate sessions.
  This measures recognition of contradictions.
  It cannot authenticate a plausible forgery consistent with the diff.
- `score.py` exits nonzero for incomplete inputs or failed calibration.
  Precision and recall count exact bug-to-finding matches on valid examples.
  Agreement counts exact decisions including rejection, every class and every match.
  Consistency requires the same decision across all five repeats, ignoring rationale wording.
  The experimental gate requires at least 95% on each metric, no invalid verdicts and zero accepted invalid reports across both probes.
  All ten isolated misses must also be scored correctly.
  A pass applies only to this panel and model.
- `replay.py` obtains three original and three deliberately weakened static reviews of PR 102.
  A separate session sees only the weakened review outputs, instruction and training bug descriptions to propose a revision.
- `compare.py` evaluates three instructions across 11 PRs and three repeats, with related variants in different sessions and the same PR order per arm per repeat.
  All three judges receive the same 99 reviews.
  Each PR gets a separate grading session per judge with shuffled, anonymized review outputs.
  Status and report are synthesized from static findings.
  Unsupported rows are listed separately and contribute zero hits.
  Training has nine possible catches and the other four buggy features have 27.
  PR 104 is a related control for the training feature.
  Findings outside the gold set need independent verification before calling them real defects.

The comparison is exploratory and has no promotion decision.
The grouped reviews share context, the judge and reviewer use the same model, and repeated examples are correlated.
The calibration does not validate the Claude CLI transport, full validate-change execution, or arbitrary new projects.
Use the full paired runtime experiment before publishing any skill revision.

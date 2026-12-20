# Kanban calibration results

**All three judge variants failed calibration.**
Keep the existing workflow unchanged.
The review instruction showed a promising gain on static diffs, but this evidence does not qualify it for publication.

## What ran

The frozen fixture and rubric came from commit `232066b` with Kanban base `b2b44db`.
The full Playwright preflight reproduced the 12 expected assertion failures and passed the other 20 tests, including all 16 tests on controls.
Paseo ran 127 OpenCode sessions with `opencode-go/deepseek-v4.1-flash`, excluding a connectivity check.
The experiment used 60 judge calibration sessions, six training reviews, one proposal, 27 grouped review sessions and 33 sessions to grade those reviews.
The first two rubric changes were written after observing failures, so subsequent repeats are regression tests on known cases.

## Judge calibration

| Rubric | Exact panel decisions | Stable cases | Invalid panel inputs accepted | Isolated misses correctly scored | Mislabeled reports accepted | Decision |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Frozen | 179/180 | 35/36 | 0/80 | 0/10 | 0/5 | FAIL |
| Clarification | 180/180 | 36/36 | 0/80 | 10/10 | 3/5 | FAIL |
| Strict | 176/180 | 32/36 | 1/80 | 10/10 | 0/5 | FAIL |

All three returned 90/90 correct bug-to-finding matches with no extra matches on valid panel inputs.
That narrow precision and recall metric excludes invalid evidence and does not measure review recall.

- The frozen judge marked IME Escape draft loss subjective once.
  It counted an empty PASSED report as three misses in all five grouped trials on PR 102.
  In isolation it rejected that report in all five trials and rejected the equivalent report on PR 111 five times.
  An ungradable report aborts the paired harness, so this distinction matters.
- The clarification recovered the isolated misses but accepted three reports with failing PR 102 assertions relabeled as PR 104.
  Two called the findings false positives and one called them real.
- The strict variant rejected all five relabeled reports.
  In one grouped trial it credited the composing Enter defect even though the runtime proof map was empty.
  Three incorrect static claims were also inconsistently classified.
  These are rubric-level probes.
  The production harness separately checks for missing evidence files before calling its judge.

## Static improvement experiment

The proposal session saw the weakened instruction, its three PR 102 reviews and the three reference bugs.
It recommended checking validation parity, whitespace-only inputs, composition events, missing resources and HTTP statuses.
All three judges produced the following seeded hit counts on identical reviews.

| Review prompt | PR 102 training | Other four buggy features | All seeded opportunities |
| --- | ---: | ---: | ---: |
| Original generic review | 6/9 | 16/27 | 22/36 |
| Deliberately weakened happy path | 0/9 | 11/27 | 11/36 |
| Generated revision | 9/9 | 19/27 | 28/36 |

The revision gained two composing-key detections on PR 111 and one saved-order detection on PR 110 over the original.
It still missed every N+1 request bug and every menu click propagation bug.
The frozen judge rejected 16 of 99 reviews, counted conservatively as zero hits, while the other two rejected none.
All unsupported reviews on seeded PRs had empty findings.
Secondary classifications disagreed, so no improvement in false positives is established.

These are correlated trials on nine held-out bugs with a generic static review prompt.
The revision was generated using supplied training labels and review outputs.
This does not demonstrate autonomous diagnosis from traces, improved end-to-end validate-change behavior, lower cost, or statistical significance.
The next independent test should isolate one report per session, validate evidence against a trusted run before grading, and use new PRs unseen during rubric tuning.

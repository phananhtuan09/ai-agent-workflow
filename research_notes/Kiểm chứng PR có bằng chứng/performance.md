# Detecting performance problems and regressions per PR with measured evidence (web apps: React/Next.js, backend API, SQL)

Research date: 2026-12-09. **Access limits:** arxiv.org, export.arxiv.org, pdf.arxiv.org, openreview.net, ece.uwaterloo.ca, research.spec.org and developer.chrome.com did not resolve in this session's network. Most academic claims below therefore come from **search-result snippets/summaries (unverified)**. Only one source was fully fetched and read (**verified**): the Lighthouse variability doc. Every claim is tagged [verified] or [unverified snippet]. The earlier research in `docs/research/Kiểm thử thay đổi bằng AI agent*` has no performance coverage (grep: no Lighthouse, N+1 or benchmark-in-CI content). Everything here is new.

## 1. Empirical studies of performance bugs/regressions: root causes, how they are found, and whether review catches them

### Takeaway
Real-world performance bugs cluster in a few recurring root-cause patterns: inefficient API usage, redundant or skippable work, and ORM access anti-patterns such as N+1. They are usually fixed with small, local edits. That makes them pattern-detectable. They often show up only with particular inputs or data scale, though, so a diff-only review misses many. I found no study that measures how often human code review catches performance regressions.

### Cited Findings
- Jin, Song, Shi, Scherpelz, Lu, "Understanding and Detecting Real-World Performance Bugs", PLDI 2012 (UW–Madison). They studied 109 bugs (the ACM abstract says 110) from Apache, Chrome, GCC, Mozilla and MySQL [unverified snippet] — [author PDF copy](https://ece.uwaterloo.ca/~wshang/soen691/current/papers/pldi118-jin.pdf), [DOI](https://www.doi.org/10.1145/2254064.2254075)
- Same paper: efficiency rules extracted from fixed bugs found **332 previously unknown performance problems** in recent MySQL, Apache and Mozilla, 219 of them by applying rules across applications. The project page lists **77 confirmed by developers and 15 already fixed** [unverified snippet] — [UCL summary](https://solar.cs.ucl.ac.uk/appoptimization.github.io/publications/JSS2012), [project page](https://pages.cs.wisc.edu/~songlh/perf-detect.html). The root-cause percentage breakdown was not retrieved (see Gaps).
- Selakovic & Pradel, "Performance Issues and Optimizations in JavaScript: An Empirical Study", ICSE 2016. They studied **98 fixed performance issues in 16 client- and server-side JS projects**, with eight root causes. **Inefficient API usage was the most prevalent.** Most fixes "modify only a few lines of code". **Only 42.68% of optimizations improve performance consistently across all versions of both V8 and SpiderMonkey** [unverified snippet] — [author page](https://marijaselakovic.github.io/publication/javascript-study), [TU Darmstadt record](https://tubiblio.ulb.tu-darmstadt.de/id/eprint/98168)
- Chen, Shang, Jiang, Hassan, Nasser, Flora, "Detecting Performance Anti-patterns for Applications Developed using Object-Relational Mapping", ICSE 2014. Static analysis flagged **hundreds of ORM anti-pattern instances** and ranked them by measured impact. Fixing them improved response time **by up to 98%** (abstract). One case in the slides showed ~35% [unverified snippet] — [author page](https://petertsehsun.github.io/publication/icse2014), [PDF](https://ece.uwaterloo.ca/~wshang/pubs/peter_icse2014.pdf), [slides](https://www.slideshare.net/slideshow/icse2014/35655125)
- Chen & Shang, ICSME 2017, "An Exploratory Study of Performance Regression Introducing Code Changes": **12.5% of the examined performance regressions could be avoided or have their impact reduced during development** [unverified snippet] — [PDF](https://ece.uwaterloo.ca/~wshang/pubs/icsme2017_jinfuchen.pdf)
- Zhao et al. (TSE) analyzed **570 real-life performance issues** from open-source projects. The snippet did not say whether review caught them [unverified snippet] — surfaced via search for [arXiv 2504.05851](https://arxiv.org/html/2504.05851v1) context. Low confidence on the attribution.
- A TU Wien thesis built a model on Firefox changes to predict performance-regressing changes. It proposes the model as a way to focus reviewer attention, which implies reviewers do not reliably spot these changes unaided [unverified snippet] — [thesis PDF](https://repositum.tuwien.at/bitstream/20.500.12708/68310/1/Boeck%20Markus%20-%202022%20-%20Machine%20learning%20for%20interactive%20performance%20prediction.pdf)

### Inferences
- Root causes recur and fixes are small (inefficient API use, redundant work, ORM N+1/eager-loading). So cheap pattern checks (lint rules, N+1 detectors, query-count asserts) can cover a large share of web-app performance bugs. Bugs that appear only at scale need a measurement with representative data.
- The 42.68% cross-engine result is a warning: a micro-optimization "proven" on one runtime version may not hold on another. Measure on the production runtime.

### Gaps
- No source found that measures the rate at which human code review catches performance regressions. A Gerrit/OpenStack-specific search found nothing.
- Jin et al. root-cause percentages and the "special input needed" ratio, plus Chen et al. 2014/2016 precision/recall, were not retrievable (hosts blocked).

## 2. Performance regression detection in CI: per-commit benchmarks, noise, change-point detection, false-positive rates

### Takeaway
Production systems (MongoDB, Netflix, Mozilla, Meta) all moved from fixed thresholds to statistical change-point or sequential detection because thresholds produced too many false alarms. Even with that, a large share of alerts still need human triage. Mozilla data suggests only about half of alerts are true regressions.

### Cited Findings
- MongoDB (Daly, Brown, Ingo, O'Leary, Bradford), "Change Point Detection in Software Performance Testing", ICPE 2020. Tests run on each commit, and **E-Divisive means** change-point detection finds changes. A human reviews the change-point list before triage. Earlier threshold-based systems were "not sufficient for finding changes in performance in a timely manner". The approach reportedly "dramatically dropped" false positives, but no exact number appeared in the snippets. The implementation is open source (`signal-processing-algorithms`) [unverified snippet] — [arXiv 2003.00584](https://arxiv.org/abs/2003.00584v1), [ICPE PDF](https://research.spec.org/icpe_proceedings/2020/proceedings/p67.pdf), [slides](https://icpe2020.spec.org/slides/Daly_Use.pdf)
- Daly 2021 (ICPE): change-point detection "was a large improvement in our ability to detect performance changes in the presence of noise" [unverified snippet] — [ICPE 2021 PDF](https://research.spec.org/icpe_proceedings/2021/proceedings/p33.pdf)
- Hunter (DataStax, arXiv 2301.03034): the original E-divisive is **non-deterministic**, and MongoDB's CI permanently remembers a point once it is flagged. Hunter is a deterministic variant [unverified snippet] — [arXiv 2301.03034](https://arxiv.org/pdf/2301.03034)
- Apache Otava (successor, arXiv 2505.06758, 2025): the Monte Carlo significance test is the dominant computational cost [unverified snippet] — [arXiv 2505.06758](https://arxiv.org/html/2505.06758v1)
- Mozilla (arXiv 2606.18377, 2026, "Exploring Statistical Change Point Detection Techniques for Performance Anomaly Detection at Mozilla"): of **3,912 alert summaries, 56.3% true alerts, 12.5% false, 31.2% uncertain, and 6.8% missed alerts** [unverified snippet; the figures sum to more than 100%, so "missed" is probably a separate denominator. Verify before citing] — [arXiv 2606.18377](https://arxiv.org/pdf/2606.18377)
- Mozilla dataset paper (arXiv 2503.16332, 2025): **17,989 performance alerts with expert validation** plus linked bugs. The valid/invalid rate was not in the snippet [unverified snippet] — [arXiv 2503.16332](https://pdf.arxiv.org/pdf/2503.16332)
- Mozilla sheriff newsletter, April 2021: **187 alerts generated, which led to 34 regression bugs filed**. Invalid alerts are identified by human performance sheriffs [unverified snippet] — [Mozilla blog](https://blog.mozilla.org/performance/2021/05/26/performance-sheriff-newsletter-april-2021/)
- A Perfherder Bugzilla discussion says noisy tests make its t-test produce false positives, and proposes Mann-Whitney U as more robust [unverified snippet] — [Bugzilla 1437895](https://bugzilla.mozilla.org/show_bug.cgi?id=1437895); workflow docs: [Performance Sheriffing](https://firefox-source-docs.mozilla.org/testing/perfdocs/perf-sheriffing.html)
- Netflix TVUI ("Fixing Performance Regressions Before they Happen"): they moved from static thresholds, which needed constant manual tuning, to anomaly detection with dynamic thresholds that widen with noise, plus change-point detection to ignore one-off spikes [unverified snippet] — [mirror listing](https://noise.getoto.net/tag/regression/)
- Netflix (Lindon, Sanden, Shirikian, arXiv 2205.14762, 2022): **sequential testing** for canaries controls the false-detection rate where fixed-sample tests raise many false alerts [unverified snippet] — [arXiv 2205.14762](https://arxiv.org/pdf/2205.14762)
- Meta ("A real-time framework for detecting efficiency regressions in a globally distributed codebase"): the previous system flooded remediation queues with **thousands of false positives**. The new system uses sequential statistics [unverified snippet] — [Meta AI](https://ai.meta.com/research/publications/a-real-time-framework-for-detecting-efficiency-regressions-in-a-globally-distributed-codebase/)

### Inferences
- For a per-PR gate, one before/after benchmark run is not credible evidence. Use repeated runs on both base and head, ideally interleaved on the same machine, and compare with a non-parametric test (Mann-Whitney) or a confidence interval. Continuous trend detection on main (change points) catches what per-PR gates miss.
- Expect a human or agent triage step. Mozilla's ~56% true-alert rate means an automated "regression" alert is a hypothesis to confirm, not proof.

### Gaps
- No published minimum detectable effect (e.g. "x% at y runs") from these systems was retrievable. MongoDB's exact false-positive reduction numbers were not retrievable.
- Google's internal regression-detection data was not found in this session.

## 3. Frontend: Lighthouse CI, Core Web Vitals budgets, bundle-size budgets, variance control

### Takeaway
Lab metrics are noisy. Google's own guidance is to run 5 times and use the median ("twice as stable as 1 run"), on dedicated hardware with simulated throttling. Bundle-size budgets (size-limit) are deterministic, which makes them the cheapest reliable per-PR frontend gate.

### Cited Findings
- Lighthouse variability doc. Sources of variance: page nondeterminism (high), local network (high), client hardware (high), resource contention (high), browser nondeterminism (medium). **Simulated throttling** mitigates the most; page nondeterminism has no mitigation. Recommended setup: at least 2 dedicated cores (4 recommended) and 2 GB RAM (4–8 GB recommended); avoid burstable, shared-core and FaaS instances; never run parallel Lighthouse runs on one machine (≈$0.0008/report on m5.large/n2-standard-2). **"The median Lighthouse score of 5 runs is twice as stable as 1 run"**; use the median, p90 or min/max for thresholds; `lhci collect -n 5` [verified] — [variability.md](https://raw.githubusercontent.com/GoogleChrome/lighthouse/HEAD/docs/variability.md)
- Lighthouse CI runs Lighthouse **3 times per URL by default**. `numberOfRuns: 5` is configurable [unverified snippet] — [web.dev Lighthouse CI](https://web.dev/articles/lighthouse-ci)
- LHCI's "median run" is chosen from the FCP and TTI metrics, not the score (DebugBear, vendor blog) [unverified snippet] — [DebugBear](https://debugbear.com/blog/web-performance-test-variability)
- University of Maribor paper: **5 consecutive runs aggregated by median reduce variability greatly** at reasonable time cost [unverified snippet] — [press.um.si](https://press.um.si/index.php/ump/catalog/view/611/788/1746)
- size-limit "checks every commit on CI, calculates the real cost of your JS for end-users and throws an error if the cost exceeds the limit". Limits can be size or time. `andresz1/size-limit-action` comments the size diff on PRs [unverified snippet] — [size-limit README](https://github.com/ai/size-limit), [web.dev budgets](https://web.dev/articles/incorporate-performance-budgets-into-your-build-tools)

### Inferences
- Per-PR frontend recipe: (a) deterministic bundle and size budgets, gated hard; (b) LHCI with at least 5 runs, median, assertions on specific metrics (LCP, TBT, CLS) with tolerance, on a dedicated runner; gate softly or require repeated confirmation; (c) field CWV (CrUX/RUM) only after deploy, since it cannot gate a PR.
- React render profiling (React Profiler API, why-did-you-render) can be turned into deterministic render-count assertions, the frontend analogue of query counts. No empirical source was found on its effectiveness.

### Gaps
- No numeric coefficient-of-variation data for LCP/TBT in CI was found. No study measured React render profiling or Next.js-specific regression detection.

## 4. Backend/DB: query-count assertions, N+1 detectors, EXPLAIN checks, k6 thresholds in CI

### Takeaway
Query-count and N+1 checks are deterministic and run in normal test suites, so they make strong per-PR evidence. Detector tools (Bullet) have both false positives and false negatives. Scaling assertions (query count must not grow with N) are more robust than exact counts. Load tests (k6) can fail CI via thresholds but carry the noise problems from section 2.

### Cited Findings
- Bullet (Rails): `Bullet.raise = true` in the test environment makes specs fail on N+1. Request specs are covered via Rack middleware; model and other non-HTTP code needs `Bullet.start_request`/`end_request`. Controller tests that do not render views miss view-triggered N+1 [unverified snippet] — [Bullet docs](https://www.rubydoc.info/gems/bullet/frames), [AppSignal blog](https://blog.appsignal.com/2021/08/11/ruby-hidden-gems-bullet-and-how-it-integrates-with-appsignal), [GitLab issue 30129](https://gitlab.com/gitlab-org/gitlab-foss/-/issues/30129)
- The `n_plus_one_control` README says Bullet "can have both false positives and true negatives". It instead asserts that query count stays constant (or logarithmic) as data size grows [unverified snippet] — [Evil Martians](https://evilmartians.com/chronicles/squash-n-plus-one-queries-early-with-n-plus-one-control-test-matchers-for-ruby-and-rails), [GitHub](https://fr.github.com/palkan/n_plus_one_control)
- Django `assertNumQueries(n)` fails the test when the query count differs. `django-test-plus` adds `assertNumQueriesLessThan`. Ticket #36327 discusses multi-database support [unverified snippet] — [Vinta blog](https://vintasoftware.com/blog/counting-queries-basic-performance-testing-in-django), [django-test-plus](https://django-test-plus.readthedocs.io/en/latest/low_query_counts.html), [Luke Plant "fuzzy testing with assertNumQueries"](https://lukeplant.me.uk/blog/posts/fuzzy-testing-with-assertnumqueries/)
- k6 thresholds: exit code 0 when all pass, **99** on breach (Grafana docs; a Mintlify mirror says 1, which conflicts). `abortOnFail` stops the run early; in cloud runs it may be delayed up to 60 s; `delayAbortEval` postpones evaluation. A wrapper script can swallow the exit code [unverified snippet] — [k6 thresholds](https://grafana.com/docs/k6/latest/using-k6/thresholds/), [k6 CI exit codes](https://grafana.com/docs/learning-paths/automate-k6-cicd/handle-exit-code/)

### Inferences
- The best per-PR DB evidence is a test that seeds N and 2N rows and asserts the query count is unchanged. This catches N+1 regardless of ORM (Prisma or TypeORM query-event logging can implement the counter). Pair it with an EXPLAIN-plan check on changed queries, e.g. no Seq Scan on large tables, run against a DB seeded at realistic size.
- k6 in PR CI works for coarse regressions (p95 threshold) but needs a stable environment and repeat runs. Absolute thresholds catch big breaks, not 5–10% drifts.

### Gaps
- Sources for `nplusone` (Python), Prisma N+1 detection and EXPLAIN-plan CI gating were not retrieved. No empirical data on detector precision/recall for Bullet or similar tools was found.

## 5. LLMs/AI reviewers and performance: detection and optimization ability versus measurement

### Takeaway
LLMs can *propose* speedups when a measurement harness checks them: PIE shows large gains on competitive programming with test execution. On real repositories they fall well short of experts (SWE-Perf, SWE-fficiency), and the benchmarks themselves are noisy. I found no rigorous peer-reviewed study measuring LLM reviewers' precision/recall at *detecting* performance regressions in PRs. Measurement remains the oracle.

### Cited Findings
- PIE, "Learning Performance-Improving Code Edits" (Shypula et al., ICLR 2024 spotlight): **77,000+ competitive C++ submission pairs** with extensive unit tests. Best combination reaches **mean speedup 6.86× with 8 generations vs 3.66× average human optimization**. With a larger sampling budget, GPT-3.5 reached **9.64× vs best human 9.56×**. Earlier versions report different numbers (e.g. 5.65× CodeLlama-13B, best human 4.06×), so cite v5/ICLR. Speedups are measured with the gem5 simulator for determinism (from paper knowledge; not verified this session) [unverified snippet] — [ICLR proceedings](https://proceedings.iclr.cc/paper_files/paper/2024/hash/ce65173b994cf7c925c71b482ee14a8d-Abstract-Conference.html), [arXiv 2302.07867v5](https://arxiv.org/abs/2302.07867v5), [GitHub](https://github.com/LearningOpt/pie)
- SWE-Perf (He et al., arXiv 2507.12415, ICML 2026): **140 instances** from real performance-improving PRs, with performance tests and expert patches. A "substantial capability gap" separates LLMs from expert optimization [unverified snippet] — [arXiv 2507.12415](https://arxiv.org/abs/2507.12415), [PMLR](https://proceedings.mlr.press/v306/he26y.html)
- SWE-fficiency (arXiv 2511.06090): agents achieve on average **less than 0.15× the expert speedup** [unverified snippet] — [arXiv 2511.06090](https://arxiv.org/pdf/2511.06090v1)
- Benchmark reliability audit (arXiv 2607.01211, 2026): on cross-machine replay, reference patches still meet the benchmark validity rules in **only 39/102 GSO, 11/140 SWE-Perf and 411/498 SWE-fficiency tasks**. Many SWE-Perf reference patches give near-zero runtime change [unverified snippet] — [arXiv 2607.01211](https://arxiv.org/pdf/2607.01211)
- Security code review study (arXiv 2401.16310): general LLMs show "limited capability" at detecting reviewer-identified defects. Not performance-specific, but it is the closest peer-reviewed analogue. A cited earlier study (Purba et al.) found LLMs had good recall but a **significantly higher false-positive rate than static analysis** [unverified snippet] — [arXiv 2401.16310](https://arxiv.org/html/2401.16310v4)
- Code-review-agent benchmark (arXiv 2603.11078) argues reviews should prioritize defect-identifying comments covering functional, performance, reliability and security regressions, and adds usefulness and signal-to-noise metrics [unverified snippet] — [arXiv 2603.11078](https://arxiv.org/pdf/2603.11078)
- Informal blog benchmark (dev.to, not peer-reviewed, methodology unverified): 54 PRs with 52 ground-truth performance problems; reports, e.g., Claude Sonnet 4.5 at 82.4% precision / 78.1% recall overall. **Treat as anecdotal** [unverified snippet] — [dev.to](https://dev.to/rahulxsingh/claude-sonnet-45-code-review-benchmark-aig)
- Industrial false-alarm filtering (Tencent, arXiv 2601.18844): hybrid LLM plus static analysis removed **94–98% of false positives** among 433 static-analysis alarms (328 false). This is about static-analysis triage, not performance review [unverified snippet] — [arXiv 2601.18844](https://arxiv.org/html/2601.18844v1)

### Inferences
- An AI reviewer is useful for *hypothesis generation*: spotting N+1, missing indexes, unmemoized heavy renders and large imports from known root-cause patterns (section 1). Its claims should become measurable checks (query-count test, bundle diff, benchmark run). Do not accept them as verdicts.
- The LLM results that look strong (PIE) all depend on executing tests and timing; the ones that look weak are realistic repository tasks. This supports "agent proposes, measurement decides".
- The 2026 audit shows that even researchers' performance oracles are fragile across machines. Per-PR performance evidence must report environment, repetition count and variance.

### Gaps
- No peer-reviewed measurement of LLM *reviewers'* recall and false-positive rate specifically on performance regressions in real PRs (web apps or otherwise) was found as of this search.
- Per-model SWE-Perf scores were not retrieved.

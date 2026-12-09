# LLM-based test generation and verification of generated tests and agent results

Method note (2026-12-09): direct fetches of arxiv.org were blocked by the session's network policy, so the figures below come from search-engine extracts of the primary papers and engineering blogs (URLs cited are the primary sources). Figures marked "(snippet)" should be checked against the full PDF before they are quoted as exact. Where versions of a paper report different numbers, this is noted.

## 1. Meta TestGen-LLM (2024) and Meta ACH mutation-guided generation (2025): filters and measured outcomes

### Takeaway
Meta's industrial results show that the value comes from **execution-based filters**, not from the LLM itself. TestGen-LLM keeps a generated test only if it builds, passes, passes reliably on reruns, and increases coverage. With these filters most candidates are thrown away, but engineers accepted about 73% of what was left. ACH (2025) replaces "raises coverage" with "kills a seeded mutant (a simulated fault)". This targets fault detection rather than coverage, and engineers again accepted about 73% of its tests.

### Cited Findings
- **TestGen-LLM** ("Automated Unit Test Improvement using Large Language Models at Meta", arXiv 2402.09171, Feb 2024; FSE 2024 Industry track). The tool extends *existing* human-written test classes. Candidate tests go through a chain of filters: builds, then passes, then passes reliably (non-flaky across repeated runs), then measurably increases coverage. Only tests that survive every filter are recommended. This "assured LLMSE" framing means the guarantees come from the filters, not from the model — [arXiv](https://arxiv.org/abs/2402.09171), [FSE 2024](https://2024.esec-fse.org/details/fse-2024-industry/18/Automated-Unit-Test-Improvement-using-Large-Language-Models-at-Meta)
- Measured: in the Instagram Reels and Stories evaluation, 75% of generated test cases built correctly, 57% passed reliably, and 25% increased coverage — [ar5iv full text](https://ar5iv.labs.arxiv.org/html/2402.09171) (snippet)
- Measured: in the Instagram and Facebook test-a-thons, TestGen-LLM improved 11.5% of the classes it was applied to, and engineers accepted 73% of its recommendations for production — [arXiv abstract](https://arxiv.org/abs/2402.09171). Discrepancy: the ar5iv introduction text says "10% of all classes" — [ar5iv](https://ar5iv.labs.arxiv.org/html/2402.09171)
- Note: 73% measures engineer acceptance of tests that already passed the filters. It is not the raw yield. The raw yield of useful tests is about 25% of candidates (those that increase coverage) — same sources as above.
- **ACH** ("Mutation-Guided LLM-based Test Generation at Meta", arXiv 2501.12862, Jan 2025; FSE Companion 2025; Foster, Gulati, Harman, Harper, Mao, Ritchey, Robert, Sengupta). An LLM generates *mutants* that simulate a specific concern (privacy faults), and then generates tests that *kill* those mutants. An LLM-based agent detects equivalent mutants so that tests are not written for faults that are not real faults — [arXiv](https://arxiv.org/abs/2501.12862), [Meta Engineering blog, 2025-02-05](https://engineering.fb.com/2025/02/05/security/revolutionizing-software-testing-llm-powered-bug-catchers-meta-ach/)
- Measured: deployment from 28 Oct to 31 Dec 2024. ACH generated 4,660 candidate mutants across 10,795 classes under test and produced 571 additional unit tests. In the Messenger and WhatsApp test-a-thons, engineers accepted 73% of the tests and judged 36% of them privacy-relevant — [arXiv html](https://arxiv.org/html/2501.12862v1) (snippet)
- Measured: about 49% of those tests (277) would have been discarded if generation had been guided by line coverage alone. In other words, mutation-killing tests can add value without adding coverage — [arXiv html](https://arxiv.org/html/2501.12862v1) (snippet)
- Measured: the LLM equivalent-mutant detector reached precision 0.79 and recall 0.47. With simple pre-filtering, these rose to 0.95 and 0.96 — [arXiv](https://arxiv.org/abs/2501.12862) (snippet)
- Reported by a secondary summary but not confirmed in the primary text: ACH killed 12–15% of mutants versus 2.0–2.4% for coverage-focused TestGen-LLM on the same classes — [search extract of arXiv 2501.12862](https://arxiv.org/html/2501.12862v1) (treat as unverified)
- Meta's later blog (Sept 2025) argues that LLMs make mutation testing practical at industrial scale for compliance work (opinion and position, not a controlled result) — [Meta Engineering, 2025-09-30](https://engineering.fb.com/2025/09/30/security/llms-are-the-key-to-mutation-testing-and-better-compliance/)

### Inferences
- The pattern that transfers to an agent workflow: generate many candidates cheaply, then keep only those that pass objective gates (build, pass, N reruns stable, then add coverage or kill a mutant or fail on base). Human review is the last step, not the filter.
- "Raises coverage" as a gate is weak for regression risk. "Kills a relevant mutant" or "fails on base" is a better gate for change-focused testing.

### Gaps
- I could not open the full PDFs (arxiv.org blocked), so I could not confirm the exact number of reruns TestGen-LLM uses for its non-flaky check, or the full per-stage funnel counts.

## 2. Other LLM test generators: CodaMosa, ChatUniTest, CoverUp, Otter / issue-reproducing tests, TDD-Bench — validity rates and failure modes

### Takeaway
Coverage-guided iterative loops, in which the LLM is shown uncovered lines and given execution feedback, clearly beat one-shot prompting and search-based tools on coverage. However, a large share of raw LLM tests do not compile or pass, and the most serious *semantic* failure mode is that LLM oracles assert the program's **actual (possibly buggy) behavior** rather than its intended behavior.

### Cited Findings
- **CodaMosa** (ICSE 2023, Microsoft). It runs search-based testing with Pynguin and, when coverage plateaus, asks Codex for example tests for under-covered functions. Evaluated on 486 Python modules, it achieved statistically significantly higher coverage on more benchmarks than the baselines (173 and 279 in the comparisons) — [Microsoft Research PDF](https://microsoft.com/en-us/research/uploads/prod/2023/03/codamosa_icse23.pdf), [ICSE 2023](https://conf.researchr.org/details/icse-2023/icse-2023-technical-track/132/CodaMOSA-Escaping-Coverage-Plateaus-in-Test-Generation-with-Pre-trained-Large-Langua) (snippet; the exact baselines for 173 and 279 were not confirmed)
- **CoverUp** (arXiv 2403.16218, Mar 2024 onward; later titled "Effective High Coverage Test Generation for Python"). The prompt names the specific lines and branches that lack coverage, and coverage feedback drives iterative refinement. v1 results: per-module median line coverage 81% vs 62% for CodaMosa, branch coverage 53% vs 35%, line+branch 78% vs 55%. Later version: overall line+branch 60.3% vs 48.6% (CodaMosa with Codex) and 45.2% (with GPT-4o). The iterative loop accounts for roughly 40–50% of successes (the figure differs by version) — [arXiv](https://arxiv.org/abs/2403.16218), [v4 html](https://arxiv.org/html/2403.16218v4). Numbers differ between arXiv versions.
- **ChatUniTest** (arXiv 2305.04764, 2023). Reported generating correct tests in about 30% of attempts and 79.67% focal-method coverage (snippet). TestART later reported a 78.55% pass rate, about 18 points above the ChatGPT-3.5-based ChatUniTest — [ChatUniTest](https://ar5iv.labs.arxiv.org/html/2305.04764), [TestART](https://arxiv.org/html/2408.03095v5) (snippet; these are the authors' own comparisons)
- **Otter** (IBM, arXiv 2502.05368; ICML 2025). Generates issue-reproducing tests before any fix exists. It produces fail-to-pass tests for 31.4% of SWT-bench Lite issues; an ensemble of 5 (Otter++) reaches 37.0%, at under $0.10 per issue with GPT-4o. The earlier baseline, SWE-Agent+, reached 19.2% — [arXiv](https://arxiv.org/html/2502.05368v2), [PMLR](https://proceedings.mlr.press/v267/ahmed25b.html)
- **TDD-Bench Verified** is derived from SWE-bench Verified. It checks that a test fails on the old code, passes on the new code, and covers the changed lines — [Otter arXiv](https://arxiv.org/html/2502.05368v2). Follow-up work, e-Otter++ (arXiv 2508.06365), reports 63.0% fail-to-pass on TDD-Bench Verified and 52.5% on SWT-bench Lite with Claude 3.7 Sonnet — [arXiv](https://arxiv.org/abs/2508.06365)
- Other issue-reproduction systems on SWT-bench Verified: AssertFlip reaches 43.6% fail-to-pass. It generates a *passing* test on buggy code and then inverts its assertion — [arXiv 2507.17542](https://arxiv.org/html/2507.17542v2). Echo reports 66.28% on SWT-Bench Verified (arXiv 2603.07326, 2026) — [arXiv](https://arxiv.org/html/2603.07326v1) (snippet)
- **Failure mode: oracles encode current behavior.** Konstantinou et al. (arXiv 2410.21136, Oct 2024) found that LLM-generated oracles tend to capture the *actual* program behavior rather than the *expected* behavior, and are heavily influenced by test and method naming — [arXiv](https://arxiv.org/html/2410.21136v1)
- **Failure mode: design choices reject bug-revealing tests.** Generators that keep only tests that pass on the current code will by construction discard tests that expose real bugs — "Design choices made by LLM-based test generators prevent them from finding bugs" (arXiv 2412.14137, Dec 2024) — [arXiv](https://arxiv.org/html/2412.14137v1)
- **Failure mode: faults are inherited.** Tests generated from faulty code inherit its faults; one study reports fault detection dropping from about 25% to about 14% on function-level benchmarks — [arXiv 2601.05542](https://arxiv.org/html/2601.05542v1) (snippet)
- VALTEST (arXiv 2411.08254) raises the validity rate of LLM-generated tests by 6.2–24% (depending on dataset and LLM) by predicting invalid tests from token-probability features — [arXiv](https://arxiv.org/html/2411.08254v1)

### Inferences
- The "passes on current code" filter that TestGen-LLM uses is right for *regression* tests on code believed to be correct. It is **wrong** for tests meant to verify a change or find bugs, because it selects for tests that lock in current behavior. For change verification, the oracle must come from the spec or issue (intended behavior), and the test should fail on base.
- Iterative execution feedback (compile errors, coverage gaps, failure messages) is the most consistently effective technique across CoverUp, TestART and Otter.

### Gaps
- No unified, comparable "fraction of meaningful tests" statistic exists across tools. Benchmarks, languages and metrics differ.
- I could not confirm CodaMosa's exact coverage deltas or ChatUniTest's compile rate from the primary text.

## 3. Differential testing and fail-on-base / pass-on-head (fail-to-pass) as an oracle; limitations

### Takeaway
Fail-to-pass (F→P) is the standard executable oracle for issue fixes (SWE-bench, SWT-bench, TDD-Bench). As a patch filter, it greatly raises precision at a large cost in recall. Its weakness is the strength of the tests themselves: weak F→P suites accept plausible but incorrect patches, and several 2025 studies show that this materially inflates SWE-bench Verified scores.

### Cited Findings
- **SWT-bench** (arXiv 2406.12952; NeurIPS 2024). 1,983 instances; 276 in Lite. Success means that at least one generated test fails before the reference fix and all generated tests pass after it. Code agents beat direct prompting: SWE-Agent+ 19.2%, SWE-Agent 15.9%, direct LLM prompting 3.6% on Lite — [arXiv](https://arxiv.org/html/2406.12952v3), [NeurIPS slides](https://neurips.cc/media/neurips-2024/Slides/96304.pdf). The leaderboard is at [swtbench.com](https://swtbench.com), where Amazon Q Developer Agent reported 37.7% on Lite and 49.0% on Verified (snippet).
- **Generated F→P tests as a patch filter** (Otter). Using Otter++ tests to filter candidate patches raised precision from 60.8% to 91.9% but cut recall to 33% — [Otter arXiv](https://arxiv.org/html/2502.05368v2). The ICML slides give precision 65–92% and recall 30–41% across 22 SWE-bench Verified systems — [ICML slides](https://icml.cc/media/icml-2025/Slides/44767.pdf)
- **Weak test oracles in SWE-bench.** "Are 'Solved Issues' in SWE-bench Really Solved Correctly?" (arXiv 2503.15223, Mar 2025) introduces PatchDiff, which generates differential tests between an agent's patch and the reference patch. It found that 29.6% of plausible patches behave differently from the oracle patch. Of those, 28.6% were certainly incorrect, giving an estimated incorrectness rate of 11.0% among "plausible" patches — [arXiv](https://arxiv.org/html/2503.15223v2)
- **UTBoost** (arXiv 2506.09289; ACL 2025). LLM-augmented test cases found 176 wrongly-passing patches in SWE-bench Lite and 169 in Verified. The corrections affected 40.9% of Lite and 24.4% of Verified leaderboard entries (18 and 11 ranking changes). Counts are inconsistent across sections of the paper — [arXiv](https://arxiv.org/abs/2506.09289), [ACL](https://preview.aclanthology.org/landing_page/2025.acl-long.189.pdf)
- **SWE-ABS** (arXiv 2603.00520, 2026). Adversarial test strengthening of SWE-bench Verified strengthened 50.2% of instances and rejected 19.78% of previously passing patches — [arXiv](https://arxiv.org/pdf/2603.00520) (snippet)

### Inferences
- F→P is necessary but not sufficient. A robust differential recipe for agent changes is: (a) the new test fails on base and passes on head, (b) the existing suite still passes on head (pass-to-pass), and (c) optionally, the test is strengthened with differential or mutation checks so it rejects plausible-but-wrong patches.
- F→P cannot apply to pure refactors or to behavior that is hard to observe. Pass-to-pass plus differential output comparison (head vs base on the same inputs) is the relevant oracle there.
- If an agent writes both the fix and the F→P test, the test may encode the agent's misunderstanding. Tests derived independently from the issue or spec (as in Otter, generated before the patch) avoid this coupling.

### Gaps
- I found no study quantifying F→P oracle quality specifically for browser or E2E tests. All evidence is from Python unit-level repositories.

## 4. Flaky tests: causes, prevalence, detection, best practices (incl. browser E2E)

### Takeaway
Flakiness is common at scale: at Google, about 1.5% of test runs and about 16% of tests. It is dominated by async waits, concurrency and order dependence, with async wait the top cause in UI tests too. Detecting flakiness by reruns works but needs many reruns for high confidence. For generated tests, a rerun gate (as in TestGen-LLM) is mandatory, and browser E2E tests must rely on condition-based waits rather than fixed sleeps.

### Cited Findings
- Google (John Micco, 2016): about 1.5% of all test runs report a flaky result, defined as both passing and failing on the same code, and almost 16% of tests show some flakiness — [Google Testing Blog, May 2016](https://testing.googleblog.com/2016/05/). Lam et al. (2020) restate this with a corpus of 4.2M tests — [Lam et al. 2020](https://cs.gmu.edu/~winglam/publications/2020/LamETAL20FaTB.pdf)
- Google also analyzed where flaky tests come from: [Google Testing Blog, 2017](https://testing.googleblog.com/2017/04/where-do-our-flaky-tests-come-from.html). Its 2020 post calls flakiness one of the main challenges of automated testing: [Google Testing Blog, 2020](https://testing.googleblog.com/2020/12/test-flakiness-one-of-main-challenges.html)
- Root causes (Luo et al., FSE 2014; 201 fix commits in Apache projects): async wait 45%, concurrency 20%, test order dependency 12%. 34% of async-wait cases used fixed time delays, and 54% of async-wait cases were fixed with waitFor-style condition waits — [Luo et al. PDF](https://huang.isis.vanderbilt.edu/cs8395/paper/flakytest.pdf). (Pre-2022 but foundational.)
- UI tests: 45.1% (105/235) of flaky UI tests were caused by async wait — [Romano et al., ICSE 2021 PDF](https://people.cs.vt.edu/nm8247/publications/empirical-study-flaky-pdf.pdf) (snippet). In Python projects, order dependency is the main cause — [Gruber et al. arXiv 2101.09077](https://arxiv.org/pdf/2101.09077)
- Microsoft: flaky tests account for about 5% of test failures in Windows and Dynamics, as cited by a secondary paper — [Multivocal review arXiv 2212.00908](https://arxiv.org/pdf/2212.00908). Lam et al. also studied Microsoft flaky tests ("Root causing flaky tests", ISSTA 2019) — [PDF](https://cs.gmu.edu/~winglam/publications/2019/LamETAL19RootFinder.pdf). I could not retrieve its specific numbers.
- Meta: Probabilistic Flakiness Score (PFS), a Bayesian model implemented in Stan. It estimates *how* flaky a test is, language- and framework-agnostic, from repeated runs — [Meta Engineering, 2020-12-10](https://engineering.fb.com/2020/12/10/developer-tools/probabilistic-flakiness/)
- Detection by reruns: being 95% confident that a passing test is not flaky would on average require about 170 reruns (Python study) — [arXiv 2101.09077](https://arxiv.org/pdf/2101.09077). Studies use anywhere from 2 to 100 reruns, and the number needed depends on the cause — [Multivocal review](https://arxiv.org/pdf/2212.00908)
- Industry example: GitHub reported an 18x reduction in flaky builds — [GitHub blog](https://github.blog/engineering/infrastructure/reducing-flaky-builds-by-18x/) (not read in detail)
- Browser E2E (Playwright official best practices): use locators, which auto-wait and retry, and web-first assertions (`expect(locator).toBeVisible()`, which retries until the default 5 s timeout) instead of one-shot checks or fixed waits — [Playwright docs](https://playwright.dev/docs/best-practices). Third-party guides (opinion): hard waits are the most common cause of Playwright flakiness; use retries to *surface* flakiness, not to accept it; and stress-test with `--repeat-each` — [Better Stack](https://betterstack.com/community/guides/testing/avoid-flaky-playwright-tests/)

### Inferences
- A practical gate for agent-generated E2E tests: run each new test N times (for example 5–20 with `--repeat-each`) on head, and on base for F→P checks. Reject the test if any run differs from the expected outcome. Ban `waitForTimeout` and other sleeps. Isolate test data and ordering.
- Because a rerun gate has a residual false-negative rate (170 reruns for 95% confidence), new tests should also be tracked in CI over time (as Meta's PFS does) rather than trusted after one gate.
- In F→P checks, a flaky test can fake a "fail on base". The base failure must be reproducible over several runs and must fail on the expected assertion, not on a timeout.

### Gaps
- Specific Microsoft numbers from Lam et al. (ISSTA 2019 / ICSE 2020) were not retrieved.
- I found no rigorous study of flakiness rates in *LLM-generated* E2E tests specifically.

## 5. LLM-as-judge reliability for pass/fail; when to replace judges with executable checks; independent verifiers

### Takeaway
On open-ended chat, strong LLM judges agree with humans about as well as humans agree with each other (>80%). For **code correctness**, judges are fragile: superficial cues flip their verdicts, they misjudge correctness often, and they prefer their own outputs. The evidence supports executable checks (tests, F→P, builds) as the primary pass/fail signal, with LLM judges limited to non-executable aspects or used as triage that triggers execution.

### Cited Findings
- Zheng et al., "Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena" (NeurIPS 2023): GPT-4 as judge agrees with human preferences above 80%, about the same as human–human agreement. It identifies position, verbosity and self-enhancement biases and limited reasoning ability (for example on math), and proposes mitigations such as swapping positions — [arXiv](https://arxiv.org/abs/2306.05685), [NeurIPS](https://neurips.cc/virtual/2023/poster/73434)
- Verbosity bias: longer answers win more often for both LLM and human judges. GPT-4 shows slight self-preference, and position bias seemed less of an issue for GPT-4 — [InspectorRAGet arXiv 2404.17347](https://arxiv.org/pdf/2404.17347)
- Self-preference: Panickssery et al. (NeurIPS 2024) found that LLM evaluators rate their own outputs higher than equal-quality outputs (as judged by humans). The bias correlates linearly with the model's ability to recognize its own text — [NeurIPS 2024](https://proceedings.neurips.cc/paper_files/paper/2024/file/7f1f0218e45f5414c79c0679633e47bc-Paper-Conference.pdf), [arXiv 2404.13076](https://arxiv.org/abs/2404.13076v1). Counterpoint: "Do LLM Evaluators Prefer Themselves…" (arXiv 2504.03846, 2025) uses ground-truth benchmarks, including code, and finds that much of the self-preference reflects genuinely better outputs. *Harmful* self-preference remains, especially when the judge is wrong — [arXiv](https://arxiv.org/html/2504.03846v3)
- Code-specific biases: "Don't Judge Code by Its Cover" (arXiv 2505.16222; EACL 2026 Findings) tested six injected superficial biases (for example authority claims in comments, variable renaming) across five languages. All tested judges were highly susceptible; larger models did not reliably resist, and verdicts flipped in both directions — [arXiv](https://arxiv.org/html/2505.16222v1)
- "On the Effectiveness of LLM-as-a-judge" for code (arXiv 2507.16587, 2025): 8 LLMs judged 1,405 Java methods and 1,281 Python functions. Even the best LLM frequently misjudged correctness — [arXiv](https://arxiv.org/html/2507.16587v1)
- Over-correction (arXiv 2603.00539, Feb 2026): LLMs often reject *correct* code as not meeting its requirement. The proposed remedy validates the judge's suggested fix against tests, which grounds the judgment in execution — [arXiv](https://arxiv.org/html/2603.00539v1)
- "Bias in the Loop" (arXiv 2604.16790, 2026) argues for using measured judge reliability to decide when to trust a verdict, when to abstain, and when to escalate to compilation, static analysis or lightweight tests (a position paper with an audit) — [arXiv](https://arxiv.org/html/2604.16790)
- Independent verification evidence from section 3: *independently generated* F→P tests (Otter) raised patch-selection precision from 60.8% to 91.9% — [Otter](https://arxiv.org/html/2502.05368v2). Independent differential test generators (PatchDiff, UTBoost) exposed incorrect patches that the original tests accepted — [PatchDiff](https://arxiv.org/html/2503.15223v2), [UTBoost](https://arxiv.org/abs/2506.09289)

### Inferences
- Decision rule: if pass/fail can be expressed as an execution (build, test, F→P, assertion on a DOM or API state, screenshot diff with tolerance), use execution. Reserve LLM judges for things that cannot be executed (spec adherence of UX copy, test-intent review, "does this test check the issue's expected behavior?"). Even there, use position swapping, a different model family from the generator to reduce self-preference, and prompts stripped of the author's claims.
- A verifier agent should not see the implementer's reasoning or claims ("this fixes X"), since authority cues demonstrably bias code judges. It should derive checks from the request or spec and run them.
- Evidence for *independent verifier agents* specifically (as opposed to independent test generators) is indirect. The strongest measured support is that independently generated tests improve patch-selection precision.

### Gaps
- I found no controlled study directly comparing "same-agent self-verification" against "independent verifier agent" on agent coding tasks with human ground truth. The closest evidence is the Otter, PatchDiff and UTBoost style of independent test generation.
- CodeT (dual execution agreement, Chen et al. 2022) was not retrieved, so it is not cited.

## 6. Mutation testing and seeded-bug benchmarks to measure test-suite or reviewer effectiveness

### Takeaway
Mutation analysis is the established way to measure whether tests (or a reviewer or verifier) actually detect faults, rather than merely executing code. Google made it practical by mutating only changed lines during code review, with heavy filtering. Meta's ACH uses LLMs to generate relevant mutants and to filter equivalent ones. Seeded-bug rejection rates (PatchDiff, UTBoost, SWE-ABS) are the analogous metric for agent-patch evaluation.

### Cited Findings
- Google, "Practical Mutation Testing at Scale" (Petrović, Ivanković, Fraser, Just; TSE 2021, arXiv 2102.11378). It mutates only changed lines at code-review time, filters out likely-irrelevant mutants ("arid" code), caps mutants per line and per review, and selects operators by historical usefulness. The evaluation covered about 17M mutants over 760K changes, with 2M surfaced in code review, deployed to more than 24,000 developers on more than 1,000 projects — [arXiv](https://arxiv.org/abs/2102.11378v1), [TSE PDF](https://homes.cs.washington.edu/~rjust/publ/practical_mutation_testing_tse_2021.pdf)
- Earlier Google result ("State of Mutation Testing at Google", ICSE-SEIP 2018): 1.1M mutants, 150K actionable findings during review across more than 70K diffs. A related ICST 2018 industrial paper argues that full mutation adequacy is "neither practical nor desirable" — [UMass PDF](https://people.cs.umass.edu:443/~rjust/publ/industrial_mutation_icst_2018.pdf), [Google mutation PDF](https://web.eecs.umich.edu/~weimerw/2022-481W/readings/mutation-google.pdf) (snippet)
- Meta ACH: LLM-generated, concern-specific mutants plus an LLM equivalent-mutant detector (precision 0.79 and recall 0.47 raw; 0.95 and 0.96 with pre-filtering). About 49% of accepted tests added no line coverage but killed mutants — [arXiv](https://arxiv.org/abs/2501.12862), [Meta blog](https://engineering.fb.com/2025/02/05/security/revolutionizing-software-testing-llm-powered-bug-catchers-meta-ach/)
- Weak oracles affect fault detection: LLM tests generated from faulty code detect fewer faults (about 25% falling to about 14%) — [arXiv 2601.05542](https://arxiv.org/html/2601.05542v1) (snippet)
- Patch-level seeded or differential checks as an evaluation of the evaluator: PatchDiff (about 11% of plausible patches estimated incorrect), UTBoost (24.4% of Verified leaderboard entries affected), SWE-ABS (19.78% of passing patches rejected) — [PatchDiff](https://arxiv.org/html/2503.15223v2), [UTBoost](https://arxiv.org/abs/2506.09289), [SWE-ABS](https://arxiv.org/pdf/2603.00520)

### Inferences
- To measure a verifier agent or reviewer, seed known bugs (mutants) into an otherwise correct change and measure the detection rate (mutation score) and the false-alarm rate on the unmutated change. Diff-scoped mutation (Google style) keeps this affordable.
- Equivalent mutants inflate apparent misses. An equivalence filter, whether an LLM or a compiler/TCE-style pre-filter, is needed before a "missed mutant" counts against the verifier.

### Gaps
- I found no published benchmark that seeds bugs specifically to measure *LLM reviewer or verifier agents* (as opposed to test suites) with human-validated ground truth. This looks like an open area.
- Primary-source confirmation of ACH's 12–15% vs 2.0–2.4% kill-rate comparison is missing.

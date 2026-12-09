# Verifying that a PR implements its specification with runtime evidence (spec conformance)

## Verification pass (2026-12-09)
A second pass opened the primary sources that the network now allows: arxiv.org abstract/HTML/PDF pages, research.google, Microsoft Research, raw.githubusercontent.com, and api.semanticscholar.org for bibliographic metadata only, because the publisher elided the abstracts for ACM papers and the API rate-limited further calls. Still blocked or unusable: dl.acm.org (403), cs.ubc.ca, people.cs.umass.edu, homes.cs.washington.edu, orbilu.uni.lu, cs.toronto.edu, openai.com, kiro.dev, docs.pact.io, greg4cr.github.io, link.springer.com. None of the four classic ACM papers (Just 2014, Inozemtseva & Holmes 2014, Papadakis 2018, Qi 2015) has an arXiv version.
- **Counts across the 36 claims checked:** 14 verified, 5 corrected, 17 still unverified. The Anthropic and spec-kit items were already verified in the first pass and are not counted.
  - Verified: Google study coverage, overlap, judge use and tokens; nl2postcond (64 bugs / 70 methods, accept@10 0.75, FSE 2024, "one in eight" restatement); Konstantinou main finding and conclusion; compiler-survey 25.04% of 603; MR roadmap bibliographic details; SWE-bench Verified = 500 (via TDD-Bench); Spec Kit Agents (all numbers); Google spec judging; Tracetest README; two 2026 arXiv titles.
  - Corrected: Google study design and headline framing, Konstantinou 16.10%, TDD-Bench filtering wording, BDD mapping-study wording.
  - Still unverified: Just 2014 (73%/17%/10%, 357 faults), Papadakis 2018, Inozemtseva & Holmes 2014, Qi 2015 "2 of 55", the OpenAI 1,699/93 figures, Konstantinou "accuracy drops on buggy code", Staats oracle studies, Chen/Segura MT surveys, Kiro, the OTel demo, the Pact cluster, the ESEM 88,052 claim, the IEEE Access SLR, Rempel & Mäder findings and the two GI-library items.
- **Most important corrections:**
  1. Google arXiv 2608.17177: 53.4% → 63.2% is detection *at k = 5* (a bug counts if detected within 5 runs), not an average over 5 runs.
     - The contract has pre-conditions, post-conditions and *undefined behaviours*, each marked Tested/Untested. There is no separate "untested conditions" field.
     - The token overhead is quantified: +38.0%.
  2. Konstantinou 2024: the 16.10% figure is an *accuracy drop* when test and variable names are anonymised (prompt variation 1). It is not a "better performance" figure.
  3. BDD mapping study: "minimal empirical evidence" is not in the abstract. The abstract's wording is substituted.
  4. TDD-Bench's extra filtering to 449 was automated. The paper does not say that instances "slipped past annotators".
  5. The SWE-bench Verified 500 count is confirmed only via TDD-Bench's description of the OpenAI campaign. 1,699 and 93 remain unconfirmed.

Method note (2026-12-09, first pass). The session's network allowed only `github.com`/`raw.githubusercontent.com` and `www.anthropic.com`. arxiv.org, export.arxiv.org, cs.ubc.ca, umass.edu, openai.com, kiro.dev, docs.pact.io, playwright.dev, engineering.fb.com, research.google, Semantic Scholar and OpenAlex were all refused by the proxy. Status labels used below:
- **verified** = I fetched and read the page myself. This applies only to the GitHub spec-kit files and the Anthropic engineering post.
- **unverified (snippet)** = the figure comes from a search-engine extract of the cited primary URL. Check it against the full text before quoting it as exact.

Scope: these notes deliberately do not repeat the earlier notes in `docs/research/Kiểm thử thay đổi bằng AI agent - notes/llm_test_generation_verification.md`. Those notes already cover:
- TestGen-LLM and ACH funnels;
- Otter, SWT-bench and TDD-Bench F→P rates;
- PatchDiff, UTBoost and SWE-ABS;
- flakiness;
- Zheng / Panickssery / "Don't Judge Code by Its Cover" LLM-judge biases;
- Google "Practical Mutation Testing at Scale".

They are referenced here only where needed. Everything in these notes is new material.

## Q1. The test oracle problem: where trustworthy expected results come from, and evidence that spec-derived oracles beat code-derived ones

### Takeaway
The strongest measured evidence comes from two kinds of study.
- **LLM oracles inferred from code capture actual rather than intended behavior.** Konstantinou et al. 2024 (not newly measured here) and the 2026 fault-inheritance result in the earlier notes show this.
- **Asking the agent to write an explicit contract or spec first, and then derive tests from it, measurably raises real-bug detection.** Google, 2026: 53.4% → 63.2% on 90 production bugs. Microsoft nl2postcond, FSE 2024: LLM postconditions generated from natural-language intent caught 64 real Defects4J bugs.

Metamorphic and differential relations are the established oracles when there is no exact expected value. Their record comes mostly from compilers and other "untestable" systems, not web apps.

### Cited Findings
- **Spec-driven vs direct test generation (Google, 2026).** "Grounding AI Agents in Contracts: An Empirical Evaluation of Spec-Driven Test Generation", arXiv 2608.17177, submitted 2026-08-17. Authors: Tufano, McClure, Cambronero, Cheng, Shi, Wei, Chen, Ivančić (Google).
  - Design: two phases. The agent first documents pre-conditions, post-conditions and undefined behaviours, marking each condition Tested or Untested against existing tests and adding a test suggestion for each Untested one. It then writes tests against that document. It is compared with an agent that writes tests directly.
    - Both agents run on Gemini 3 Flash.
    - Evaluation set: 90 historical production bugs from Google's issue tracker, in C++, Java, Python and Go.
    - **Corrected from snippet:** the contract fields are pre-conditions, post-conditions and undefined behaviours. "Untested" is a per-condition status, not a separate field.
    - [verified: Sections 1 and 3; "a dataset of 90 historical production bugs from Google's Issue Tracking System"]
  - Bug-detection rate: 53.4% [95% CI 43.3–63.3] → 63.2% [53.3–73.3] (+9.8 pp, McNemar p = 0.0352) *at k = 5*.
    - **Corrected from snippet** ("over 5 sampling runs"): a bug counts as detected if the suite passes on the fixed version and fails on the buggy one, and k = 5 is the number of attempts.
    - [verified: Table 2 and Section 5.1]
  - Branch coverage: +2.5 pp (p = 0.0034). [verified: abstract]
  - Overlap: "Both agents successfully detected a shared subset of 45 bugs"; 12 were found only by the spec-driven agent and 3 only by the baseline. [verified: Section 5.1, "Uniquely Detected Bugs"]
  - Caveats, now checked in the paper:
    - All bugs come from one organization (Google). [verified: Section 3]
    - An LLM judge (Gemini 3.1 Pro, majority of 5 runs) rates test-suite quality: spec-driven tests were preferred over the baseline in 77.8% of cases and over human tests in 56.7%. [verified: abstract and Section 4.4.2]
    - The judge also scores the specifications' "Contract Coverage". [verified: Section 4.4.3]
    - Token overhead: 336.6M vs 243.9M tokens, "a 38.0% overhead". [verified: Section 5, Table 4]
  - Sources: [arXiv abs](https://arxiv.org/abs/2608.17177), [arXiv html](https://arxiv.org/html/2608.17177). The secondary summaries (AgentPatterns, EmergentMind) are no longer needed.
- **Natural-language intent → executable postconditions (Microsoft, FSE 2024).** Endres, Fakhoury, Chakraborty, Lahiri, "Can Large Language Models Transform Natural Language Intent into Formal Method Postconditions?" (nl2postcond).
  - LLM postconditions, written as assertions from method comments, "discriminate 70 buggy methods from 64 bugs in Defects4J". The abstract says they "were able to catch 64 real-world historical bugs from Defects4J". [verified: abstract and Section 4 summary]
  - accept@10 reached up to 0.75 for test-set-correct postconditions on real-world functions. [verified: Section 4, "accept@10 up to 0.75"]
  - Not every bug was caught: GPT-4 produced discriminating postconditions for "up to 47/525 (9%) bugs" in one Defects4J configuration. [verified: Section 4, Table 4]
  - Venue: FSE 2024 / PACMSE. [verified: arXiv comments field]
  - A 2026 article by Lahiri restates the result as: postconditions "caught one in eight real bugs, including bugs missed by the classic Daikon invariant detector". Daikon infers invariants from current executions, i.e. a code-derived oracle. [verified: arXiv 2603.17150 HTML, Section on code contracts]
  - Sources: [arXiv 2310.01831](https://arxiv.org/abs/2310.01831), [Intent Formalization grand-challenge paper, arXiv 2603.17150](https://arxiv.org/html/2603.17150). The Microsoft Research page was not reopened.
- **Code-derived LLM oracles follow the implementation (2024).** Konstantinou, Degiovanni, Papadakis (arXiv 2410.21136):
  - LLMs are "more likely to generate test oracles that capture the actual program behaviour … rather than the expected one". [verified: Introduction]
  - The study covers test cases and oracles from 24 Java repositories. [verified: abstract]
  - Accuracy drops when the given code is buggy. [unverified: the paper's design compares buggy and clean versions, RQ1, but I did not extract a specific figure]
  - **Corrected from snippet:** prediction accuracy "dropped by 16,10%" for the first prompt variation when test and variable names were anonymised, EvoSuite-style. The drops were 9.80% and 2.70% for the other two prompt variations, and per model "up to 15.30%" (GPT-3.5-turbo). This is an accuracy drop under anonymisation, not "16.10% better performance with developer names". [verified: Section 5.5 and Table 2]
  - The authors conclude that, without meaningful names, LLM oracles are mainly usable for regression testing: "unless the code has meaningful test or variable names, LLMs can mainly be used to capture the actual program behaviour". [verified: Introduction]
  - The abstract adds that LLM-generated oracles have higher fault-detection potential than EvoSuite's. [verified: abstract]
  - Sources: [arXiv abs](https://arxiv.org/abs/2410.21136), [arXiv html](https://arxiv.org/html/2410.21136) (latest version). The earlier notes also cite this paper.
- **Metamorphic testing (MT).**
  - Chen, Kuo et al., "Metamorphic Testing: A Review of Challenges and Opportunities" (ACM Computing Surveys 51(1), 2018): Le et al. found "over one hundred faults in two popular C compilers (GCC and LLVM)" using one simple relation, which was later recognised as a metamorphic relation (MR). MT studies have found real bugs in compilers and search engines. Source: [UW-hosted PDF](https://homes.cs.washington.edu/~rjust/courses/CSE503/2021_02_12-reading2.pdf). [unverified: homes.cs.washington.edu still refused by the proxy]
  - Segura et al., "A Survey on Metamorphic Testing" (IEEE TSE 2016): covers 119 papers from 1998–2015. Source: [White Rose eprint](https://eprints.whiterose.ac.uk/110335/1/segura16-tse.pdf). [unverified: host not in the allowed list]
  - A 2024 review and roadmap on generating MRs: Li, Liu, Poon, Towey, Sun, "Metamorphic Relation Generation: State of the Art and Visions for Future Research", arXiv 2406.05397, June 2024. [verified: arXiv abstract page, bibliographic details only. The abstract does not mention LLM-based generation specifically, so that part is unverified.]
- **Why non-crash oracles matter.** A compiler-fuzzing survey (Ma, "A Survey of Modern Compiler Fuzzing", arXiv 2306.06884, 2023) reports that 25.04% of 603 collected DL-compiler bugs cause an incorrect result or wrong intermediate state *without crashing*, so only a semantic oracle catches them. The survey is citing Shen et al. 2021 on TVM, Glow and nGraph. Quote: "25.04% of the collected 603 DL compiler bugs induce an incorrect result or a middle status without a crash". Source: [arXiv 2306.06884](https://arxiv.org/html/2306.06884). [verified: Section 2, bug studies]
- **Kiro maps acceptance criteria to properties (vendor docs).** Kiro writes requirements as EARS ("WHEN …, THE system SHALL …"), extracts properties from them, and checks those properties with property-based tests. The docs concede that requirements that depend on external services or non-deterministic behavior "may need mocking, or may be better covered by example-based tests". Sources: [Kiro docs: correctness](https://kiro.dev/docs/specs/correctness/), [Kiro blog: property-based testing](https://kiro.dev/blog/property-based-testing/). [unverified: kiro.dev not in the allowed list]; vendor material.

### Inferences
- For PR verification, the oracle should be written from the request or spec *before* the agent reads or produces the implementation: a contract with pre/postconditions, expected values, and invariants. Two independent lines of evidence (Google 2026, nl2postcond 2024) show this finds real bugs that implementation-anchored generation misses. Konstantinou 2024 shows the opposite failure mode.
- Metamorphic relations suit web apps wherever an exact expected value is unknown. Examples: filtering then sorting should equal sorting then filtering; adding an item and then removing it should restore the DB state; an idempotent PUT called twice should equal one call.

### Gaps
- I found no head-to-head controlled study of "spec-derived vs code-derived oracle" on *web-app / E2E* tests. All quantitative evidence is unit-level (Java/Python) or Google-internal.
- Barr et al.'s test-oracle survey (TSE 2015) and BDD-specific oracle studies were not retrieved, so they are not cited.

## Q2. Multi-layer evidence (UI + API + DB + logs/traces) versus UI-only assertions; contract testing; observability-based testing

### Takeaway
Classic oracle research supports observing more than the final output. Adding internal-state variables to an output-only oracle improved fault finding by up to 27% in one study, and much more with mutation-guided selection of what to observe. Anthropic's eval guidance makes the same point for agents: grade the *environment outcome* (for example a row in the SQL database), not what the agent says it did. Contract testing and trace-based testing are mature practitioner techniques. I found no controlled study quantifying multi-layer versus UI-only E2E assertions for web apps.

### Cited Findings
- **Output-only vs output + internal state oracles.** Staats, Whalen, Heimdahl and colleagues:
  - Output-only oracles "appear to be the most common in practice".
  - "Better Testing Through Oracle Selection" (ICSE NIER 2011): adding internal state variables "often performs considerably better than an oracle using only the output variables (up to 27% improvement)", with diminishing returns as more variables are added.
  - Mutation-guided selection of which variables to observe (Staats, Gay, Heimdahl, ICSE 2012): up to 145.8% improvement over industrial practice.
  - TSE 2015 journal version: up to 1,435% at the extreme, typically tens of percent. Where the approach is not effective, results are similar to output-only oracles.
  - Setting: avionics and safety-critical Simulink/Lustre-style systems with seeded faults, not web apps.
  - Sources: [UMN PDF, ICSE 2012](https://conservancy.umn.edu/bitstream/handle/11299/217388/12oracle.pdf?sequence=1), [orbilu p391](https://orbilu.uni.lu/bitstream/10993/10976/1/p391-staats.pdf), [greg4cr TSE 2015 PDF](https://greg4cr.github.io/pdf/15oracles.pdf). [unverified: orbilu.uni.lu and greg4cr.github.io refused by the proxy; the UMN host is not in the allowed list]
- **Grade the outcome, not the agent's claim (Anthropic Engineering, "Demystifying evals for AI agents", Jan 9, 2026).**
  - On outcome vs transcript: "A flight-booking agent might say 'Your flight has been booked' … but the outcome is whether a reservation exists in the environment's SQL database."
  - Code-based graders (string match, F→P/P→P binary tests, static analysis, outcome verification, tool-call verification) are "fast, cheap, objective, reproducible" but "brittle to valid variations".
  - Model-based graders are "non-deterministic" and require "calibration with human graders".
  - "it's often better to grade what the agent produced, not the path it took."
  - Source: [Anthropic](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents). Verified (fetched).
- **Trace-based testing (observability as an oracle layer).** Tracetest runs a request against an endpoint and then asserts on the OpenTelemetry spans the request produced. Selectors pick spans, for example all DB spans or HTTP spans, and assertions check status, attributes, duration, or span counts. The OpenTelemetry project added trace-based tests to its own multi-service demo. Sources: [OpenTelemetry blog 2023](https://opentelemetry.io/blog/2023/testing-otel-demo), [Tracetest README](https://raw.githubusercontent.com/kubeshop/tracetest/main/README.md). Practitioner/vendor material (Kubeshop).
  - Tracetest capabilities: [verified: Tracetest README]. Quotes: "Assert against both the response and trace data", and "A database span executes within `100ms`".
  - The OpenTelemetry-demo adoption: [unverified: opentelemetry.io not in the allowed list].
- **Consumer-driven contract testing (Pact).** The consumer writes the contract and the provider verifies against it, so each side is tested without the other running.
  - Pact's FAQ says contract tests can reduce how many E2E tests must run in deployed environments: [Pact docs FAQ](https://docs.pact.io/faq/convinceme). Unverified (truncated snippet).
  - Microsoft ISE (2025) describes Pact as a way to avoid full integration tests for every interaction: [Microsoft DevBlogs](https://devblogs.microsoft.com/ise/pact-contract-testing-because-not-everything-needs-full-integration-tests/). Unverified (snippet).
  - GOV.UK Pay kept its E2E tests while migrating to contracts: [GOV.UK technology blog 2019](https://technology.blog.gov.uk/2019/01/29/lessons-learnt-using-contract-testing-in-gov-uk-pay/). Unverified (snippet).
  - Stronger claims that contract tests "remove the dependency" on E2E tests come from PactFlow, the commercial vendor: [PactFlow blog](https://pactflow.io/blog/contract-testing-vs-integration-testing/). Vendor claim, unverified.
  - None of the Pact-cluster hosts (docs.pact.io, devblogs.microsoft.com, technology.blog.gov.uk, pactflow.io) were in the allowed list, so all four items stay [unverified].
- **spec-kit's ordering rule (vendor/project doc).** Its spec-driven guide prescribes creating `contracts/` (API specs) first, then test files in the order "contract → integration → e2e → unit", and only then source files. A constitution article on "Integration-First Testing" prioritises "real-world testing over isolated unit tests". Source: [spec-kit spec-driven.md](https://raw.githubusercontent.com/github/spec-kit/main/spec-driven.md). Verified (fetched). This is a recommendation, not evidence.

### Inferences
- A web-app PR check can treat each layer as a separate observable oracle derived from the same acceptance criterion:
  - UI: Playwright web-first assertion.
  - API: status, schema, body.
  - DB: row present or changed, invariants hold.
  - Logs/traces: expected span or event present, no error logs or console errors.
- The Staats line of work suggests each extra observed variable adds fault-finding power with diminishing returns. That argues for a few targeted state checks chosen per requirement (or chosen by which seeded mutants they kill), not for dumping all state.
- DB-state and trace checks also defend against an agent "faking" success at the UI layer. This is the same reason Anthropic grades the environment outcome.

### Gaps
- I found no empirical study (peer-reviewed or industrial) measuring the bug-detection gain of multi-layer E2E assertions over UI-only assertions in web applications.
- I found no measured evidence that contract testing reduces escaped defects. Available sources are practitioner experience and vendor material.

## Q3. Test adequacy: does a passing test prove anything? (mutants vs real faults, coverage vs fault detection)

### Takeaway
- **Coverage is a weak adequacy signal.** Once suite size is controlled, its correlation with fault detection is low to moderate (Inozemtseva & Holmes 2014).
- **Mutants are a reasonable proxy for real faults, with limits.** 73% of real faults couple to common mutants (Just et al. 2014; still unverified, see below). Mutation-score correlation with real fault detection is weak once suite size is controlled, yet suites selected for high mutation score still find significantly more real faults than random suites of equal size (Papadakis et al. 2018).
- **Practical conclusion:** use mutants to *guide and strengthen* tests on the changed code, not as a target score. Google's and Meta's industrial practice, covered in the earlier notes, does exactly this.

### Cited Findings
- **Just et al., FSE 2014, "Are mutants a valid substitute for real faults in software testing?"**
  - 357 real faults in 5 open-source Java applications, 321K LOC (Defects4J).
  - A coupling effect exists for 73% of real faults.
  - 17% of real faults are inherently not coupled to mutants.
  - 10% would need new or stronger mutation operators.
  - Mutant detection correlates with real-fault detection independently of code coverage.
  - Sources: [UMass PDF](https://people.cs.umass.edu/%7Erjust/publ/mutants_real_faults_fse_2014.pdf), [UW abstract page](https://homes.cs.washington.edu/~mernst/pubs/mutation-effectiveness-fse2014-abstract.html).
  - Status: 73% / 17% / 10%, 357 faults, 5 programs and 321K LOC are all [unverified].
    - Why: people.cs.umass.edu and homes.cs.washington.edu are refused by the proxy, dl.acm.org returns 403, there is no arXiv version, and Semantic Scholar's record has the abstract elided by the publisher.
    - Confirmed via Semantic Scholar metadata: title, year 2014, DOI 10.1145/2635868.2635929, and authors Just, Jalali, Inozemtseva, Ernst, Holmes, Fraser.
    - Lahiri (arXiv 2603.17150) describes Defects4J (Just et al., 2014) only as "hundreds of real bugs across large Java projects", which neither confirms nor refutes 357.
- **Papadakis, Shin, Yoo, Bae, ICSE 2018, "Are Mutation Scores Correlated with Real Fault Detection?"**
  - Data: CoreBench (C) and Defects4J (Java).
  - "All correlations between mutation scores and real fault detection are weak when controlling for test suite size."
  - However, top-ranked suites by mutation score detected significantly more faults than random suites of the same size. The authors' reading: mutants give "good guidance" for improving tests, but the correlation is weak.
  - Sources: [IEEE Xplore](https://ieeexplore.ieee.org/document/8453121), [ORBilu](https://orbilu.uni.lu/handle/10993/34950). This contradicts the correlation claim in Just 2014; the two papers differ on whether suite size was controlled.
  - Status: [unverified: orbilu.uni.lu refused by the proxy, ieeexplore not allowed, ACM 403, no arXiv version, abstract elided in Semantic Scholar]
  - Semantic Scholar metadata confirms the full title, "Are Mutation Scores Correlated with Real Fault Detection? A Large Scale Empirical Study on the Relationship Between Mutants and Real Faults", and the venue ICSE 2018.
- **Inozemtseva & Holmes, ICSE 2014, "Coverage is not strongly correlated with test suite effectiveness"** (ACM SIGSOFT Distinguished Paper).
  - Design: statement, decision and MC/DC coverage on large Java programs, with effectiveness measured by mutant detection. The supporting thesis generated 5,000–7,000 random suites per subject, with suites of 3–3,000 test methods.
  - Coverage–effectiveness correlation is "low to moderate" once the number of tests is controlled.
  - Stronger coverage criteria do not give more insight.
  - Suite size correlates moderately to very highly with effectiveness.
  - Recommendation: coverage should not be used as a quality target.
  - Sources: [paper PDF](https://cs.ubc.ca/~rtholmes/papers/icse_2014_inozemtseva.pdf), [Morning Paper summary](https://blog.acolyer.org/2014/10/21/coverage-is-not-strongly-correlated-with-test-suite-effectiveness/), [UWSpace thesis](https://uwspace.uwaterloo.ca/handle/10012/6830).
  - Status: [unverified: cs.ubc.ca refused by the proxy, dl.acm.org 403, no arXiv version, abstract elided in Semantic Scholar]
  - Confirmed only bibliographically: ICSE 2014, DOI 10.1145/2568225.2568271.
  - The "low to moderate" wording, the 5,000–7,000 suites per subject and the commonly quoted "31,000 test suites" all remain unconfirmed.
- **Industrial practice (see earlier notes for details).** Google mutates only changed lines at review time; Meta ACH kills LLM-generated, concern-specific mutants. In ACH, about 49% of accepted tests added no line coverage but killed mutants. Source: earlier notes `llm_test_generation_verification.md` §1 and §6.

### Inferences
- For an agent-written PR check, the cheapest strong adequacy test is: "does each new spec-derived test fail when the changed lines are mutated, or when the change is reverted?" Reverting is F→P. Coverage of the diff is necessary but proves little.
- Mutation is a proxy, not proof. About 27% of real faults do not couple to standard mutants (Just 2014), so mutation adequacy must be combined with spec-derived oracles.

### Gaps
- I could not open the full PDFs to extract per-subject correlation coefficients (Kendall τ) or Papadakis's dataset sizes.

## Q4. Fail-to-pass verification and "plausible but incorrect" patches

### Takeaway
"Passes the tests" has overstated correctness for a decade:
- in automated program repair, most early "plausible" patches were wrong (Qi et al. 2015);
- SWE-bench needed human curation because many F→P tests rejected valid fixes or issues were underspecified (OpenAI 2024);
- agent patches that pass SWE-bench Verified are still incorrect at measurable rates (PatchDiff, UTBoost, SWE-ABS; see the earlier notes).

### Cited Findings
- **Qi, Long, Achour, Rinard, ISSTA 2015, "An Analysis of Patch Plausibility and Correctness for Generate-and-Validate Patch Generation Systems".**
  - For GenProg, RSRepair and AE, errors in the patch evaluation infrastructure meant most reported patches did not even pass the validation suite.
  - Most plausible patches were incorrect, semantically equivalent to deleting functionality.
  - Kali, a repair tool that only deletes functionality, produced at least as many correct patches as those systems.
  - Sources: [Toronto PDF](https://www.cs.toronto.edu/~fanl/papers/kali-issta2015.pdf), [MIT DSpace](https://dspace.mit.edu/entities/publication/12f1693d-a038-4179-bbe8-5821447e81f4).
  - Status: [unverified: cs.toronto.edu refused by the proxy, dspace.mit.edu not allowed, ACM 403, no arXiv version, abstract elided in Semantic Scholar]
  - Semantic Scholar confirms the title and venue, ISSTA 2015.
  - The often-quoted "2 of 55" figure is still **unresolved**: I could not open any source that states it, so it must not be quoted.
- **OpenAI, "Introducing SWE-bench Verified" (Aug 13, 2024).**
  - 93 Python-experienced developers annotated 1,699 random SWE-bench samples.
  - They labelled whether the issue was underspecified and whether the FAIL_TO_PASS tests "filter out valid solutions" (severity 0–3).
  - Any sample with either problem was removed, leaving 500 samples.
  - Environment issues can make valid solutions fail.
  - Source: [OpenAI](https://openai.com/index/introducing-swe-bench-verified/). [unverified: openai.com refused by the proxy]
  - The 500-sample result is independently confirmed by TDD-Bench Verified: "the OpenAI annotation campaign filtered the dataset down to 500 issues". [verified: arXiv 2412.02883, Section I]
  - 93 annotators, 1,699 samples and the per-criterion percentages (the commonly quoted 38.3% underspecified / 61.1% unfair tests / 68.3% filtered) remain unconfirmed.
  - If 1,699 is right, 1,699 → 500 is a roughly 70.6% reduction.
- **TDD-Bench Verified** (Ahmed, Hirzel, Pan, Shinnar, Sinha, arXiv Dec 2024) kept 449 instances. Quote: "some of the remaining issues were still problematic. Therefore, we applied additional automated filters, resulting in … 449 issues". Source: [arXiv 2412.02883](https://arxiv.org/abs/2412.02883). [verified: abstract and Section I]
  - **Corrected from snippet:** the extra filtering was *automated* (execution in the harness). The paper does not say that instances "slipped past the annotators" in those words.
- **Already covered in the earlier notes:**
  - PatchDiff: 29.6% of plausible patches behave differently from the reference; an estimated ~11% are incorrect.
  - UTBoost: 24.4% of Verified leaderboard entries affected.
  - SWE-ABS: 19.78% of passing patches rejected after test strengthening.
  - Otter: precision 60.8% → 91.9% when generated F→P tests filter patches.
  - Source: earlier notes `llm_test_generation_verification.md` §3.

### Inferences
- A passing check is trustworthy only if three conditions hold:
  1. the test was shown to fail without the change (F→P), on the expected assertion and not on a timeout;
  2. its oracle comes from the spec and not from the patch;
  3. it would fail against plausible wrong variants (mutants, or a deletion-only variant à la Kali).
- A cheap extra probe is "Kali-style": does the test still pass if the new behaviour is simply removed or short-circuited?

### Gaps
- I found no measurement of plausible-but-incorrect rates for web-app or E2E-level F→P checks.

## Q5. LLM-as-judge for code correctness and why execution should be the arbiter

### Takeaway
The earlier notes already establish that code judges are biased (self-preference, authority cues, verbosity) and often wrong. The new material reinforces this from the spec-driven side: the one published spec-kit evaluation measured "quality" with an LLM judge, which is exactly the kind of evidence that should not be treated as proof of correctness. Anthropic's 2026 guidance positions model graders as needing human calibration and code/outcome graders as objective and reproducible.

### Cited Findings
- Model-based graders are "non-deterministic" and require "calibration with human graders for accuracy". Code-based graders, including F→P and P→P, are "objective, reproducible". Good tasks are ones where "two domain experts would independently reach the same pass/fail verdict". Source: [Anthropic Engineering, Jan 2026](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents). Verified.
- pass^k (all k trials succeed) is the consistency metric. At a 75% per-trial rate, 3 trials all pass only about 42% of the time. This matters when deciding whether a single green run of an agent-written check is enough. Same source. Verified.
- **Spec Kit Agents** (Taghavi & Bhavani, arXiv 2604.05278, April 2026) evaluated a multi-agent spec-driven pipeline.
  - Scale: 128 runs, 32 feature tasks, 5 repositories.
  - Quality: +0.15 on a 1–5 LLM-as-judge composite score ("+3.0 percent of the full score; Wilcoxon signed-rank, p < 0.05"). The judge is Claude Opus 4.6.
  - Tests: repository-level test compatibility stayed at 99.7–100%.
  - SWE-bench Lite (300 issues): 56.5% → 58.2% Pass@1 with context-grounding hooks, using MiniMax-M2.5.
  - The headline quality gain is judge-based, not execution-based.
  - Source: [arXiv](https://arxiv.org/abs/2604.05278). [verified: abstract, Section 4 and Section 4.5 / Table 5]
- In the Google spec-driven test study (Q1), an LLM judge (Gemini 3.1 Pro) rates both the test suites and the specifications' "Contract Coverage". Only bug detection, which is execution-based, is the trustworthy metric there. Source: [arXiv](https://arxiv.org/html/2608.17177). [verified: Sections 4.4.2–4.4.3]
- For bias and accuracy numbers on code judges, see earlier notes §5: Zheng 2023, Panickssery 2024, arXiv 2505.16222, arXiv 2507.16587, arXiv 2603.00539.

### Inferences
- Use LLM judgement only for what cannot be executed. Examples: "does this test's assertion encode the acceptance criterion?", or "is this criterion ambiguous?". Report such verdicts separately from executed evidence, never as proof.

### Gaps
- I found no new 2026 measurement beyond the earlier notes of LLM-judge agreement with execution ground truth on PR-level web changes.

## Q6. Spec-driven development tools for AI agents (GitHub spec-kit, AWS Kiro) and evidence they improve correctness

### Takeaway
Both tools turn intent into structured acceptance criteria and checks. spec-kit uses a spec → plan → tasks → implement → converge flow, test-first articles, an analyze/consistency command and a bug-fix "verified/partial/failed" verdict. Kiro uses EARS requirements, property-based tests generated from requirements, and requirement-ambiguity analysis. Independent evidence that the *tools themselves* improve correctness is thin and mostly judge-based or secondary. The best quantitative evidence supports the underlying *technique* (contract first, then tests): Google 2026, +9.8 pp real-bug detection.

### Cited Findings
- **spec-kit (GitHub, open source).**
  - Current minimal flow: `/speckit-constitution`, `/speckit-specify`, `/speckit-plan`, `/speckit-tasks`, `/speckit-implement`, `/speckit-converge`, with "Repeat implement and converge until convergence reports `Converged`".
  - Bug-fix extension: `/speckit-bug-assess`, `/speckit-bug-fix`, `/speckit-bug-test`. The final verdict is "`verified`, `partial`, or `failed`; only `verified` confirms a successful fix."
  - Source: [spec-kit README](https://raw.githubusercontent.com/github/spec-kit/main/README.md). Verified (fetched 2026-12-09).
- **spec-kit's SDD philosophy doc.**
  - "Acceptance scenarios become tests."
  - Spec checklists act as "unit tests" for the specification ("Requirements are testable and unambiguous", "Success criteria are measurable").
  - Article III "Test-First Imperative": tests are written, approved by the user, and "confirmed to FAIL (Red phase)" before implementation.
  - `/speckit.analyze` checks compliance with the project constitution.
  - Source: [spec-driven.md](https://raw.githubusercontent.com/github/spec-kit/main/spec-driven.md). Verified. These are design claims, not measured outcomes.
- **Kiro (AWS).**
  - EARS acceptance criteria → extracted properties → property-based tests.
  - Not every requirement maps to a property.
  - The AWS DEV314 recap says PBT tasks are optional by default.
  - A Kiro blog describes "deep spec analysis" that flags acceptance criteria with multiple plausible interpretations, contradictions, and completeness gaps.
  - Sources: [Kiro correctness docs](https://kiro.dev/docs/specs/correctness/), [Kiro PBT blog](https://kiro.dev/blog/property-based-testing/), [Kiro requirements-analysis blog](https://kiro.dev/blog/deep-spec-analysis/), [AWS recap](https://builder.aws.com/content/393ZE7220eIhhxyCeBYythp5Qnm/recap-spec-driven-development-with-kiro-dev314). [unverified: kiro.dev and builder.aws.com not in the allowed list]; vendor material.
- **Evidence on outcomes.**
  - The Google contract-first test generation study (Q1) is the strongest: +9.8 pp bug detection (at k = 5) on 90 real bugs, p = 0.0352. [verified: abstract and Table 2]
  - Spec Kit Agents (Q5): small judge-based gain; +1.7 pp on SWE-bench Lite (56.5% → 58.2%). [verified: abstract and Section 4.5]
  - A secondary blog claims an "ESEM 2026 study of 88,052 pull requests" found no defect reduction from spec artifacts alone, and that no independent study yet shows SDD reduces defects. Source: [Taskade blog](https://www.taskade.com/blog/spec-driven-development). [unverified: secondary vendor blog; primary still not found, and taskade.com is not in the allowed list]
  - Also surfaced in search; only the abstract pages were opened, and their findings are not used here:
    - "A Gated Spec-Driven Workflow: An Audit-Trail Study of Coding-Agent Work" (Abdo & Brom, [arXiv 2611.05094](https://arxiv.org/abs/2611.05094), Nov 2026).
    - "Introducing Consort: A Spec-First Agent Framework for Enforced, Test-Driven Development on Live Database Branches" (Hartman, [arXiv 2609.09671](https://arxiv.org/abs/2609.09671), Sep 2026).
    - [verified: titles, authors and dates from the arXiv abstract pages]
- **BDD evidence base.**
  - A systematic mapping study (Binamungu & Maro) mapped 166 BDD papers published 2006–2021. Source: [Binamungu & Maro, arXiv 2305.05567 / JSS 2023](https://arxiv.org/abs/2305.05567). [verified: arXiv abstract]
    - Abstract findings: "scarcity of research with insights from the industry" and an "acute shortage of metrics for measuring various aspects of BDD specifications".
    - **Corrected from snippet:** the phrase "minimal empirical evidence" does not appear in the abstract. The abstract instead notes "notable use of case studies and experiments".
    - The JSS 2023 venue is unverified.
  - An IEEE Access 2023 SLR finds BDD effective for *clarifying requirements*, but reports no measured defect reduction. Source: [catalog record](https://katalog.lib.cas.cz/KNAV/EdsRecord/edsdoj,edsdoj.b3f03153d1d401695f024a2bab79f8a). [unverified: host not in the allowed list]

### Inferences
- What transfers from these tools without adopting them wholesale:
  - (a) acceptance criteria written in a testable form (EARS / Given-When-Then);
  - (b) an ambiguity check *before* implementation;
  - (c) a test-first, confirmed-red step;
  - (d) a three-valued verdict (verified / partial / failed) in which only executed evidence yields "verified".
- Claims that SDD tools improve correctness should be treated as unproven. Only the contract → test technique has controlled evidence, and only at unit level.

### Gaps
- I found no independent controlled study of spec-kit or Kiro measuring escaped defects or correctness against human ground truth.
- The "88,052 PRs" ESEM 2026 claim could not be traced to a primary source.

## Q7. Requirements traceability (requirement → code → test → result) and evidence that it catches missing implementation

### Takeaway
The key empirical paper is Rempel & Mäder (TSE 2017), "Preventing Defects: The Impact of Requirements Traceability Completeness on Software Quality". I could confirm its bibliographic details, but not its quantitative findings. Their related work shows that real projects rarely have guideline-conformant traceability. Measured evidence that traceability specifically catches *missing implementation* was not found.

### Cited Findings
- Rempel, P. & Mäder, P., "Preventing Defects: The Impact of Requirements Traceability Completeness on Software Quality", IEEE TSE 43(8):777–797, 2017 (online Oct 2016; DOI 10.1109/TSE.2016.2622264). Sources: [researchr](https://researchr.org/publication/RempelM17), [OpenAlex record](https://api.openalex.org/works/doi:10.1109%2FTSE.2016.2622264). Bibliographic details confirmed via snippet; findings **not retrieved** [unverified: no allowed host carries the text; IEEE TSE is not on arXiv].
- Rempel & Mäder's traceability gap analysis (2015) found that none of the evaluated projects had traceability fully conforming to its relevant guidelines, across 7 safety-critical systems. Source: [GI Digital Library](https://dl.gi.de/items/01c7aa2a-4a32-47c1-9a6b-6cc28ae7ce6c/full). [unverified: dl.gi.de not in the allowed list]
- A quality model defines per-element "Traceability Gate" (acceptable) and "Traceability Problem" (unacceptable) states, i.e. traceability as an automatable check. Source: [GI Digital Library](https://dl.gi.de/items/63818d09-7d63-4ae0-9e1e-b3bbb251a4d1/full). [unverified: dl.gi.de not in the allowed list]
- Tool-level traceability for AI agents (vendor/project docs, no outcome data):
  - spec-kit's `/speckit-tasks` derives tasks from contracts, entities and scenarios, and `/speckit.analyze` checks cross-artifact consistency ([spec-driven.md](https://raw.githubusercontent.com/github/spec-kit/main/spec-driven.md), verified).
  - Kiro links each property-based test to an EARS requirement ([Kiro docs](https://kiro.dev/docs/specs/correctness/), unverified).

### Inferences
- In an agent workflow, a requirement → check → result matrix is cheap to generate and directly exposes "acceptance criterion with no executed check" (the missing-implementation or missing-proof case). This follows logically from the construction, not from measured evidence.

### Gaps
- The quantitative result of Rempel & Mäder 2017 (the relationship between traceability completeness and defect rate) could not be retrieved: the hosts were blocked and the snippets had no numbers.
- I found no study measuring how often traceability matrices catch unimplemented requirements in LLM-agent-written changes.

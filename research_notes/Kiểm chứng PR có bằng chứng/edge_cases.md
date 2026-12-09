# Finding missing edge-case handling in a PR, with executable evidence (web apps: frontend + API + DB)

Method and verification status (read first):
- Research date: 2026-12-09. All fetches of primary sources failed. The session's egress proxy refused or failed DNS for arxiv.org, export.arxiv.org, ar5iv, csrc.nist.gov, dl.acm.org, openreview.net, api.semanticscholar.org, par.nsf.gov, aclanthology.org, cis.upenn.edu, nasa.gov and research.google. So **no source below was fetched and read**. Every finding is marked **(unverified: search result)**, meaning it comes from the search tool's summary of indexed pages. Numbers should be checked against the PDF before they appear in a final report. To verify, those hosts need to be allowed in the session's network settings.
- Scope: this note avoids repeating the earlier notes (`docs/research/Kiểm thử thay đổi bằng AI agent - notes/llm_test_generation_verification.md`). That note already covers TestGen-LLM, ACH, CodaMosa, CoverUp, ChatUniTest, oracle-encodes-current-behavior (Konstantinou et al.), fail-to-pass oracles, flakiness, and Google's diff-scoped mutation testing. Those are cross-referenced here only where needed.

## 1. Systematic techniques and their measured fault-finding (BVA/EP, combinatorial, PBT, web-API fuzzing)

### Takeaway
Classic systematic techniques have decades of measured evidence:
- **Boundary value analysis (BVA)** beat equivalence partitioning (EP) and random testing in an older avionics experiment.
- **NIST combinatorial data** shows most failures are triggered by 1–2 interacting parameters, and nearly all by 4–6, though web/server software has more complex interactions than simpler domains.
- **Property-based tests** each kill roughly 50× more mutants than an average unit test (Python/Hypothesis, OOPSLA 2025).
- **Schema-driven API fuzzers** (Schemathesis, EvoMaster) reliably find real server errors. Fault counts are hard to compare across tools because each defines "fault" differently.

### Cited findings
**Boundary value analysis / equivalence partitioning**
- An older experiment on about 20,000 lines of Ada avionics code found BVA the most effective technique. Neither EP nor random testing was half as effective. ("An Empirical Analysis of Equivalence Partitioning, Boundary Value Analysis and Random Testing", 1997, Reid.) (unverified: search result) — [ACM DL](https://dl.acm.org/doi/10.5555/823454.823889)

**Combinatorial / pairwise (NIST)**
- Kuhn, Wallace and Gallo, "Software Fault Interactions and Implications for Software Testing", IEEE TSE 30(6), June 2004, pp. 418–421. It argues that empirical failure data makes "effectively exhaustive" testing possible in some cases. (unverified: search result) — [NIST publication page](https://csrc.nist.gov/publications/detail/journal-article/2004/software-fault-interactions-and-implications-for-software-testin); [archived PDF](https://webarchive.library.unt.edu/eot2008/20080916140037/http://csrc.nist.gov/staff/Kuhn/kuhn-wallace-gallo-04.pdf)
- NIST summary: most faults come from interactions of 3 or fewer parameter values, with a rapidly falling share at 4- to 6-way. Testing all pairs is not enough, because many failures appear only when more than two conditions hold. Per NIST, multiple studies found that 4- to 6-way coverage detected every fault that exhaustive testing found. (unverified: search result) — [NIST ACTS: interactions involved in software failures](https://csrc.nist.gov/projects/automated-combinatorial-testing-for-software/combinatorial-methods-in-testing/interactions-involved-in-software-failures)
- NIST SP 800-142 (Practical Combinatorial Testing) states the "interaction rule": most failures are induced by single factors or 2-factor interactions, with progressively fewer by 3 or more. (unverified: search result) — [NIST SP 800-142](https://nvlpubs.nist.gov/nistpubs/legacy/sp/nistspecialpublication800-142.pdf)
- From 15 years of FDA medical-device recall data, NIST slides report that 96% of faults were caused by a single factor or a 2-way interaction, and 65% by a single factor alone. The same slides say heavily used applications (browser, server, SQL) have more complex faults than medical devices or untested database software. (unverified: search result) — [Kuhn, NIST slides 2019](https://csrc.nist.gov/CSRC/media/Projects/cyber-supply-chain-risk-management/documents/SSCA/Fall_2019/WedAM2.2_kuhn.pdf)
- For a NASA application, a NIST paper reports 67% of failures triggered by a single parameter value, 93% by 2-way combinations and 98% by 3-way. (unverified: search result) — [NIST pub 917142](https://tsapps.nist.gov/publication/get_pdf.cfm?pub_id=917142)
- Kuhn and Reilly (2002): more than 95% of errors in the studied software would be detected by tests covering all 4-way combinations. (unverified: search result) — [NIST 2002 conference paper page](https://csrc.nist.gov/pubs/conference/2002/12/06/an-investigation-of-the-applicability-of-design-of/final)
- A widely repeated "2-way catches 70%, 3-way catches 90%" figure appears second-hand in an arXiv covering-array paper. It is not attributed to a NIST primary source. (unverified: search result) — [arXiv 1606.06730](https://arxiv.org/pdf/1606.06730)

**Property-based testing (PBT)**
- Goldstein, Cutler, Dickstein, Pierce and Head, "Property-Based Testing in Practice", ICSE 2024. It is an interview study of 30 developers at Jane Street (OCaml). Developers use PBT mainly on complex components where they want confidence beyond example tests. The main pain point is building input generators whose distribution they trust exercises the property well. Proposed research directions include better random input generation, test-case reduction, and ways to evaluate test effectiveness. (unverified: search result) — [ICSE 2024 page](https://conf.researchr.org/details/icse-2024/icse-2024-research-track/90/Property-Based-Testing-in-Practice); [DOI](https://doi.org/10.1145/3597503.3639581)
- Ravi and Coblenz, "An Empirical Evaluation of Property-Based Testing in Python", OOPSLA 2025. Of a corpus of 426 Python programs using Hypothesis, mutation testing succeeded on 40 projects (100 mutants each, 500 inputs instead of Hypothesis's default 100). Each property-based test killed about 50× as many mutants as the average unit test, even when controlling for coverage. 76% of mutations were found within the first 20 inputs. Inclusion and type-checking properties were the most effective categories. (unverified: search result) — [author PDF](https://cseweb.ucsd.edu/~mcoblenz/assets/pdf/OOPSLA_2025_PBT.pdf); [ACM DL](https://dl.acm.org/doi/10.1145/3764068)
- An independent reanalysis of the released data (1,936,570 test-by-mutant rows) says the "about 50×" figure is a per-test odds-ratio framing, and flags a missing-data issue. This is a non-peer-reviewed GitHub project. (unverified: search result) — [GitHub reanalysis](https://github.com/Harsh23Kashyap/pbt-within-mutation-reanalysis)

**Web API fuzzing (Schemathesis, EvoMaster, RESTler)**
- Schemathesis (Hatfield-Dodds and Dygalo, ICSE 2022 Companion; arXiv 2112.10328) was evaluated as 8 fuzzers × 30 runs against 16 containerized open-source services. Schemathesis found 1.4× to 4.5× more unique defects than the second-best fuzzer on each target, and was the only fuzzer to find defects in 4 targets. It was less consistent across runs. A figure of "755 bugs in all-checks mode" appears in the search summary but was not confirmed. (unverified: search result) — [arXiv 2112.10328](https://arxiv.org/pdf/2112.10328); [IEEE CSDL](https://www.computer.org/csdl/proceedings-article/icse-companion/2022/959800a345/1EaPcMUQGFa)
- Kim et al., "Automated Test Generation for REST APIs: No Time to Rest Yet" / "Open Problems in Fuzzing RESTful APIs" (ISSTA 2022). It compared 9+ tools (including EvoMaster black-box, RESTler and Schemathesis) and found that handling inter-endpoint dependencies is the key unsolved problem for effective REST testing. Per-tool fault counts were not retrieved. (unverified: search result) — [arXiv 2204.08348](https://arxiv.org/pdf/2204.08348); [arXiv 2205.05325](https://arxiv.org/pdf/2205.05325)
- Sartaj and Ali (healthcare IoT, arXiv 2410.12547) ran RESTest, EvoMaster, Schemathesis, RESTler and RestTestGen on 17 APIs with 120 endpoints across 14 releases. All tools produced failures. In total they found 18 potential faults, up to 84% coverage, 23 regressions and more than 80% cost overhead. EvoMaster's tests caused the most failures. (unverified: search result) — [arXiv 2410.12547](https://arxiv.org/html/2410.12547v2)
- EvoMaster industrial (Meituan, RPC APIs not REST; TOSEM 2023): 126 real unique faults across 4 industrial APIs. Across 30 runs per system, the tool automatically reported 8,377 "potential distinct faults". So triage reduced raw reports by roughly 66×. (unverified: search result) — [arXiv 2208.12743](https://arxiv.org/pdf/2208.12743)
- Web Fuzzing Commons (arXiv 2509.01612) argues that cross-fuzzer fault comparisons are unreliable because each tool reports faults differently. It proposes shared schemas for authentication and fault cataloguing. (unverified: search result) — [arXiv 2509.01612](https://arxiv.org/html/2509.01612v1)
- 2026 EvoMaster work adds access-policy-violation and injection checks to REST fuzzing, which means oracles beyond HTTP 500. Detailed results were not retrieved. (unverified: search result) — [arXiv 2604.00702](https://arxiv.org/html/2604.00702v1)

### Inferences
- For a PR touching an API endpoint, a schema-driven fuzzer (Schemathesis or EvoMaster) run against head, restricted to the changed operations, is a cheap and well-evidenced way to surface unhandled inputs as executable 5xx or schema-violation evidence. Raw reports need dedup and triage (the Meituan 8,377 → 126 gap).
- The NIST interaction data suggests that pairwise (or 3-way) coverage over the PR's input/state dimensions catches the large majority of interaction faults. Examples of such dimensions: role × resource state × feature flag × locale. Heavily used server/browser software skews toward higher-order interactions, so 3-way is a safer default than 2-way for web stacks. This is an inference; no web-specific NIST figure was found.
- PBT's per-test fault-finding (about 50× mutants per test) favors adding a few property tests on changed pure logic (parsers, validators, money/date math) over many example tests.

### Gaps
- The exact 2-way to 6-way cumulative percentages per domain (browser, server, database) from Kuhn et al. 2004 could not be read because NIST and the PDFs were blocked.
- No per-tool fault counts from the ISSTA 2022 comparison. No fast-check (JavaScript) empirical fault-finding study was found.
- No study measured BVA/EP/pairwise specifically on PR-scoped changes in web apps.

## 2. LLMs generating edge cases and test inputs: measured effectiveness and oracle errors

### Takeaway
LLMs are reasonably good at naming equivalence classes but weaker and less exhaustive on exact boundaries. LLM-written property-based tests and example-based tests find *different* edge cases, so the two are complementary. LLM-guided API fuzzers report more 5xx errors than EvoMaster in their authors' own evaluations, and in one independent competition (SBFT 2026). The main risk remains unsound oracles and properties. Execution filters and mutation-based validation are the evidence-backed mitigations.

### Cited findings
- "Evaluating LLMs for the Generation of Unit Tests with Equivalence Partitions and Boundary Values" (arXiv 2505.09830, GPT-4 API). Both LLM and manual tests identified equivalence partitions correctly. Manual analysis showed the LLM handled boundary values differently and less exhaustively than manual tests, including exception-message validation. (unverified: search result) — [arXiv 2505.09830](https://arxiv.org/html/2505.09830v1)
- In an industry framework for continuously evaluating LLM test generation, early runs scored 71.19% on equivalence partitioning and 69.39% on boundary analysis. (unverified: search result) — [arXiv 2504.18985](https://arxiv.org/html/2504.18985v1)
- "Boundary Value Test Input Generation Using Prompt Engineering with LLMs: Fault Detection and Coverage Analysis" (arXiv 2501.14465) is directly on topic, but its numbers were not retrieved. (unverified: search result) — [arXiv 2501.14465](https://arxiv.org/pdf/2501.14465)
- Vikram, Lemieux and Padhye, "Can Large Language Models Write Good Property-Based Tests?" (arXiv 2307.04346, 2023). It defines three metrics for LLM-written PBTs: **validity** (runs without unexpected errors), **soundness** (assertions hold on correct behavior) and **property coverage** (ability to detect property violations). Their automated soundness metric matched human judgment with 100% precision and 97% recall. Per-model validity and soundness percentages were not retrieved. (unverified: search result) — [arXiv 2307.04346](https://arxiv.org/abs/2307.04346v2)
- "Understanding the Characteristics of LLM-Generated Property-Based Tests in Exploring Edge Cases" (arXiv 2510.25297) compared LLM-written PBT with LLM-written example-based tests (EBT) on HumanEval+. The LLM typically produced 3–5 PBTs versus 10–20 example tests. The two found different edge cases: PBT through broad generated inputs, EBT through explicitly anticipated edges. Case-level counts appear (for example, both succeeding in 9 of 16 cases), but the exact per-method rates were not confirmed. The authors flag the validity of the properties themselves as an open problem. (unverified: search result) — [arXiv 2510.25297](https://www.arxiv.org/pdf/2510.25297); [ResearchGate](https://www.researchgate.net/publication/397040980_Understanding_the_Characteristics_of_LLM-Generated_Property-Based_Tests_in_Exploring_Edge_Cases)
- X-PBT (ICML 2026, cross-model PBT): LLM-generated property tests catch specification violations that pass held-out tests. 3.6%–7.4% of MBPP+ programs failed this way. (unverified: search result) — [ICML 2026](https://icml.cc/virtual/2026/77983)
- PROBE (ACL Findings 2026): an adversarial "validator" agent builds semantically wrong implementations that still satisfy a candidate property, to check whether generated PBTs are strong enough. The authors report 45 previously unknown bugs in Python libraries. (unverified: search result) — [ACL Anthology](https://aclanthology.org/2026.findings-acl.683.pdf)
- LlamaRestTest (FSE 2025; small fine-tuned LMs for REST): across 10 runs on 12 real services, it triggered 204 internal server errors versus 130 for EvoMaster v3.0.0. It handled inter-parameter dependencies better than RESTGPT-enhanced specs. These are the authors' own results. (unverified: search result) — [arXiv 2501.08598](https://arxiv.org/pdf/2501.08598); [ACM DL](https://dl.acm.org/doi/10.1145/3715737)
- AutoRestTest (multi-agent LLM + semantic graph + RL): 42 operations with 500 errors, versus ARAT-RL 33, EvoMaster 20, MoRest 20 and RESTler 14. These are the authors' own results and count operations, not instances. (unverified: search result) — [arXiv 2411.07098](https://arxiv.org/pdf/2411.07098)
- SBFT 2026 Tool Competition, REST League (independent): AutoRestTest ranked first on fault detection, scoring 67.09 versus 4.31 for EvoMaster. EvoMaster crashed one API container and AutoRestTest crashed on another. (unverified: search result) — [ACM DL](https://dl.acm.org/doi/full/10.1145/3786155.3795704)
- Meta ACH: engineers accepted 73% of tests (140 of 191) in the WhatsApp/Messenger test-a-thons, and 36% were judged privacy-relevant. Engineers kept "irrelevant" mutant-killing tests when they covered edge cases or added coverage. The LLM equivalent-mutant detector reached precision 0.79 / recall 0.47, rising to 0.95 / 0.96 with simple pre-processing. (unverified: search result; already in earlier notes) — [arXiv 2501.12862](https://arxiv.org/pdf/2501.12862); [Meta Engineering 2025-09-30](https://engineering.fb.com/2025/09/30/security/llms-are-the-key-to-mutation-testing-and-better-compliance/) (vendor)
- Oracle-error findings (LLM oracles assert actual rather than intended behavior; TestGen-LLM filters; fault detection falling from about 25% to about 14% when tests are generated from faulty code) are in the earlier notes and not repeated here — `docs/research/Kiểm thử thay đổi bằng AI agent - notes/llm_test_generation_verification.md`.

### Inferences
- LLMs are best used to *propose* partitions, properties and dependency-aware inputs, which they do reasonably well. Systematic or random machinery (BVA enumeration, PBT generators, schema fuzzers) should then hit the exact boundaries, where LLMs are measurably less exhaustive.
- LLM-proposed properties need a soundness check before they count as evidence: run on known-correct base behavior, plus mutant or adversarial implementations (as in PROBE or ACH). Otherwise an unsound property yields false "missing edge case" claims.

### Gaps
- No head-to-head study measures LLM edge-case *recall* against BVA/EP/pairwise on the same web-app artifacts.
- No hallucinated-oracle rate specific to edge-case tests (as opposed to general unit tests) was found.
- An "EvoMaster + LLM" paper with measured results was not located in this pass.

## 3. Web/UI/e2e edge cases: empirical taxonomies (DOM, async/state, races, empty/pagination/permissions/i18n/timezone)

### Takeaway
The best-measured web-specific bug classes are DOM interaction faults (about 65–68% of client-side JavaScript faults, Ocariza et al.) and UI state-synchronization and async faults in reactive frameworks (12.5% UI bugs in a 2026 TypeScript study). Event races are real, but *harmful* ones are rarer than detectors suggest. Empty states, double-submit, pagination boundaries, roles, i18n and timezone have no empirical frequency data in the sources found, so they should be treated as a practitioner checklist, not a measured taxonomy.

### Cited findings
- Ocariza et al., "An Empirical Study of Client-Side JavaScript Bugs" (ESEM 2013): 317 bug reports from 12 applications. 65% of JavaScript faults were DOM-related, and 80% of the highest-impact faults were DOM-related. (unverified: search result) — [author PDF](https://people.ece.ubc.ca/~frolino/docs/js_bugs_study_paper.pdf)
- The journal extension ("A Study of Causes and Consequences of Client-Side JavaScript Bugs", TSE 2017) covered 502 bug reports from 19 repositories. About 68% were DOM-related, and that share fell only about 10% over ten years. (unverified: search result) — [author PDF](https://people.ece.ubc.ca/frolino/docs/jsbugsstudy_journal.pdf)
- "From Logic to Toolchains: An Empirical Study of Bugs in the TypeScript Ecosystem" (2026; arXiv 2601.21186) analyzed 633 bug reports from 16 repositories and built an 11-category taxonomy. UI bugs (faulty rendering, event handling or state synchronization) made up 12.5%. UI-oriented framework projects showed higher rates of UI, async/event and type-error bugs, which the authors attribute to keeping component state, DOM updates and async effects in sync. (unverified: search result) — [arXiv 2601.21186](https://arxiv.org/html/2601.21186v1); [DOI](https://doi.org/10.1145/3793302.3793379)
- Mutlu, Tasiran and Livshits, "Detecting JavaScript Races that Matter" (FSE 2015, technical report version): 19 harmful versus 621 benign races across 26 websites. The authors conclude that damaging, persistent races are much rarer than earlier work suggested. (unverified: search result) — [tech report PDF](https://www.ben-livshits.org/papers/tr/jsraces_tr.pdf)
- EventRaceCommander (ICSE 2017) repaired more than 100 (117) event-race errors in web apps of the 20 largest Fortune 500 companies, using mostly application-independent policies. (unverified: search result) — [Berkeley PDF](http://people.eecs.berkeley.edu/~ksen/papers/repairrace.pdf); [ACM DL](https://dl.acm.org/doi/10.1109/ICSE.2017.34)
- Follow-up work by the same group found that a significant share of harmful races in earlier event-race studies were *initialization* races, meaning user interaction before page or app initialization completes. (unverified: search result) — [ResearchGate](https://www.researchgate.net/publication/320388046_Practical_initialization_race_detection_for_JavaScript_web_applications)
- REST-level edge cases: Kim et al. (ISSTA 2022) identify inter-endpoint dependencies, such as resource state created by one call and used by another, as the main unsolved difficulty. This is where state-dependent edge cases live (deleted resource, wrong owner, wrong order). (unverified: search result) — [arXiv 2204.08348](https://arxiv.org/pdf/2204.08348)

### Inferences
- For a frontend PR, the measured priorities are: (1) DOM/element presence and timing, (2) state-sync and async ordering, including interaction before initialization, which maps to double-submit and click-before-load, and (3) type and nullish data. Empty and loading states, pagination off-by-one, role matrices, locale and timezone come from practitioner checklists without frequency data. They fit naturally as *dimensions* for pairwise/3-way combination (section 1).
- Races found by a detector should be confirmed with a reproducible interleaving (for example, a Playwright test that clicks before the response or init completes) before they are reported, because most detected races are benign (19 harmful of 640).

### Gaps
- No peer-reviewed React- or Vue-specific UI-state bug taxonomy was found in this pass.
- No empirical frequency data was found for double-submit, pagination, i18n, timezone or permission bugs in web apps (a security-oriented access-control literature likely exists but was not searched).

## 4. Turning a suggested edge case into proof: executable conversion and mutation adequacy

### Takeaway
The evidence-backed pattern is: an LLM or human proposes the case, then it becomes an executable test that runs on head (and base). It is kept only if it executes reliably, and its strength is measured by killing mutants or adversarial implementations. Developers who see surviving mutants write more and better tests. Raw mutant and fuzzer output needs heavy filtering to be actionable.

### Cited findings
- Petrović, Ivanković, Fraser and Just, "Does mutation testing improve testing practices?" (ICSE 2021, Google). Developers exposed to mutation testing write more tests and improve suites so fewer mutants survive. For the fault-introducing changes studied, a live mutant would have been reported that could have prevented the bug. (unverified: search result) — [ICSE 2021 page](https://conf.researchr.org/details/icse-2021/icse-2021-papers/70/Does-mutation-testing-improve-testing-practices-)
- "Practical Mutation Testing at Scale: A view from Google" (TSE 2021): developers initially classified 85% of reported mutants as unproductive, which motivated arid-node filtering. Scale numbers are in the earlier notes. (unverified: search result) — [TSE PDF](https://homes.cs.washington.edu/~rjust/publ/practical_mutation_testing_tse_2021.pdf)
- The PBT validity, soundness and property-coverage framework (Vikram et al.) is a concrete gate for LLM-suggested properties. Property coverage is measured by whether the property detects injected violations, which is mutation-style adequacy. (unverified: search result) — [arXiv 2307.04346](https://arxiv.org/abs/2307.04346v2)
- PROBE's adversarial-implementation validator and ACH's mutant-killing requirement both turn "this edge case matters" into an executable check: the test must fail on a plausible wrong implementation. (unverified: search result) — [ACL Anthology](https://aclanthology.org/2026.findings-acl.683.pdf); [arXiv 2501.12862](https://arxiv.org/pdf/2501.12862)
- Ravi and Coblenz: PBT found 76% of the mutants it eventually killed within the first 20 inputs. A short PBT run is therefore already informative as a CI-time edge-case check. (unverified: search result) — [author PDF](https://cseweb.ucsd.edu/~mcoblenz/assets/pdf/OOPSLA_2025_PBT.pdf)

### Inferences
- A practical PR edge-case protocol supported by these findings:
  1. Enumerate dimensions from the diff: inputs, state, role, locale/time, concurrency.
  2. Have an LLM propose partitions and properties.
  3. Mechanically generate boundaries, pairwise/3-way combinations, PBT inputs and schema fuzzing on changed endpoints.
  4. Convert each suspected gap into a test that fails on head for the right reason (or reproduces a 5xx or invariant violation).
  5. Gate the test on reruns (flakiness) and on killing diff-scoped mutants.
  6. Report only cases with a failing executable artifact. Other cases are "untested hypotheses".
- This is a synthesis, not a measured end-to-end pipeline.

### Gaps
- No study measured the conversion rate from LLM-suggested edge cases to valid failing tests in web apps.
- No data on mutation operators tailored to web-specific edge cases (null/empty collections, off-by-one pagination, missing auth checks), apart from general mutation tools and the 2026 EvoMaster access-policy oracles.

## 5. Which bug classes escape code review (and testing)

### Takeaway
Review finds mostly maintainability ("evolvability") issues. Only about 14–15% of review comments concern functional defects, and those are mostly small logic issues. So missing edge-case handling (a functional, often non-local defect) is exactly what review tends to miss. That argues for executable edge-case checks rather than relying on reviewer attention.

### Cited findings
- Mäntylä and Lassenius, "What Types of Defects Are Really Discovered in Code Reviews?" (TSE 2009): 9 industrial (388 defects) and 23 student (371 defects) reviews. 75% of defects found did not affect visible functionality; they were evolvability issues. (unverified: search result) — [Aalto repository PDF](https://aaltodoc.aalto.fi/server/api/core/bitstreams/cab054e8-0c06-47ab-8754-54bb09a0a6d3/content)
- Czerwonka, Greiler and Tilford, "Code Reviews Do Not Find Bugs" (ICSE-SEIP 2015, Microsoft): only about 15% of review comments indicate a possible defect, and at least 50% concern long-term maintainability. Some commentators dispute the title's framing. (unverified: search result) — [Microsoft Research PDF](https://www.microsoft.com/en-us/research/wp-content/uploads/2015/05/PID3556473.pdf); [counterpoint blog](https://entropicthoughts.com/code-reviews-do-find-bugs) (opinion)
- Bosu et al., "Characteristics of Useful Code Reviews: An Empirical Study at Microsoft" (MSR 2015): of 570 comments, 29% were code improvements and 14% (78) were defects, 65 of them small logic issues. Comments identifying functional defects were mostly rated "useful". (unverified: search result) — [Microsoft Research PDF](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/bosu2015useful.pdf)
- Sadowski et al., "Modern Code Review: A Case Study at Google" (ICSE-SEIP 2018): 12 interviews, 44 survey responses, logs of about 9M reviewed changes. "Defect finding is welcomed but not the only focus." No defect-percentage breakdown was retrieved. (unverified: search result) — [ACM DL PDF](https://dl.acm.org/doi/pdf/10.1145/3183519.3183525)
- Google's mutation work (section 4) indicates that tests reviewed under normal practice still left live mutants in fault-introducing changes, meaning test gaps escaped review. (unverified: search result) — [ICSE 2021 page](https://conf.researchr.org/details/icse-2021/icse-2021-papers/70/Does-mutation-testing-improve-testing-practices-)

### Inferences
- Unhandled edge cases are functional and often non-local (they live in states or inputs the diff does not show). They fall in the minority category that human review catches least, so an agent that produces executable edge-case evidence complements review rather than duplicating it.

### Gaps
- No Google or Microsoft study was found that specifically quantifies *edge-case or boundary* defects escaping review or testing into production. The search also did not surface a post-release defect-type breakdown (for example, an orthogonal defect classification on web apps) in this pass.

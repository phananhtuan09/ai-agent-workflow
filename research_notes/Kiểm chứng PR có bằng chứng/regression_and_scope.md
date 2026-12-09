# Regression detection, change impact analysis and scope-completeness: measured evidence for PR validation

Research date: 2026-12-09. **Access limits:** this session's network refused arxiv.org, research.google, engineering.fb.com, homes.cs.washington.edu, www.st.uni-trier.de and www.st.cs.uni-saarland.de. Most primary PDFs could not be opened, so most figures below come from search-engine snippets of the primary source and are labeled **[unverified]**. **[verified]** means the page was fetched and read in this session; only github.com fetched successfully. Items already in `docs/research/Kiểm thử thay đổi bằng AI agent - notes/llm_code_review_research.md` (Meta PTS >99.9%, TAP scale, Ekstazi#, ContextCRBench description) are not repeated except where this session adds numbers.

## 1. Change impact analysis: static, dynamic and history-based (co-change)

### Takeaway
History-based co-change mining (ROSE) is the best-measured cheap impact signal. Its top-3 suggestions contain a correct related location about 64–70% of the time, but it finds only about 26% of the further files that actually change. Treat it as a recall booster that suggests where else to look, not as proof of completeness.

### Cited Findings
- ROSE (Zimmermann, Weißgerber, Diehl, Zeller, ICSE 2004): after an initial change, ROSE correctly predicted 26% of further files to be changed and 15% of the exact functions or variables. Its top three suggestions contained a correct location with 64% likelihood. — [ICSE'04 PDF](https://www.st.uni-trier.de/diehl/pubs/icse04.pdf); [paper page](https://www.st.cs.uni-saarland.de/papers/icse2004) **[unverified, snippet; hosts blocked]**
- The TSE 2005 journal version evaluated eight open-source projects and reported the top three suggestions containing a correct location with more than 70% likelihood. — [Zimmermann thesis / TSE summary](https://thomas-zimmermann.com/publications/files/zimmermann-thesis-2004.pdf) **[unverified, snippet]**
- A benchmarking paper by Robb et al. (2010) independently restates a ~64% chance that one of three suggestions is correct "on some systems". — [Robb 2010](https://www.inf.usi.ch/faculty/lanza/PUBS/P/Robb2010b.pdf) **[unverified, snippet]**
- No measured precision or recall for purely static (call-graph or reference) impact analysis on web apps was found in this session.

### Inferences
- A `git log` co-change query is about as strong as published history-based CIA. It suits a "did you forget file Y?" prompt, but with ~26% recall, silence from it does not mean the change is complete.

### Gaps
- The ROSE precision/recall table and the missing-change and erroneous-change experiments could not be read (hosts blocked).
- No measured static-vs-dynamic CIA comparison was retrieved, including for JS/TS. Needs arxiv.org access.

## 2. Regression test selection and prioritization at scale

### Takeaway
Industrial RTS trades a small, measured miss rate for compute savings: Meta catches more than 95% (and up to >99.9%) of faulty changes, and Microsoft flags ~99% of buggy PRs while saving 15–30% of compute. Dynamic file-dependency RTS (Ekstazi) saves 32–54% of time with a safety argument. At Google, very few affected tests ever fail, and flakiness dominates test transitions.

### Cited Findings
- **Ekstazi** (Gligoric, Eloussi, Marinov, ISSTA 2015), evaluated on 615 revisions of 32 open-source Java projects (~5M LOC): end-to-end testing time fell 32% on average versus running all tests, and 54% for longer-running suites. It is described as the largest RTS evaluation to date and the first to report end-to-end RTS time. — [Gligoric PhD thesis](https://users.ece.utexas.edu/~gligoric/papers/Gligoric15PhD.pdf); [NSF PAR](https://par.nsf.gov/servlets/purl/10055460) **[unverified, snippet]**
- **Google TAP** (Memon et al., ICSE-SEIP 2017): "very few of our tests ever fail, but those that do are generally 'closer' to the code they test." Of 5.5M affected tests analyzed, only 63K ever failed (~1.15%). Recently-failed heuristics mostly rerun flaky tests. — [paper copy](https://huang.isis.vanderbilt.edu/cs8395-f23/paper/google-testing-icse-seip-17.pdf); [research.google](https://research.google/pubs/taming-google-scale-continuous-testing/) **[unverified, snippet]**
- A secondary source (BENEVOL 2019) reports that at Google 84% of test pass→fail transitions are due to flakiness, and 16% of tests show some flakiness. — [BENEVOL 2019](https://soft.vub.ac.be/benevol2019/papers/BENEVOL_2019_paper_21.pdf) **[unverified, secondary]**
- **Meta Predictive Test Selection** (Machalica et al., ICSE-SEIP 2019): the infrastructure cost of testing changes halves "while guaranteeing that over 95% of individual test failures" are caught. Per the earlier notes, it catches more than 99.9% of faulty changes. The paper notes that such approaches can fail to select tests that would detect regressions. — [arXiv 1810.05286](https://arxiv.org/pdf/1810.05286.pdf); [ar5iv](https://ar5iv.arxiv.org/html/1810.05286) **[unverified, snippet]**
- **Microsoft, "Data-driven test selection at scale"** (FSE 2021): across 22 large Microsoft repositories, 15–30% compute saved while still reporting more than ≈99% of buggy PRs, implying about a 1% miss rate on buggy PRs. — [MSR publication](https://www.microsoft.com/en-us/research/publication/data-driven-test-selection-at-scale/) **[unverified, snippet]**
- **Microsoft FastLane** (O365): test time cut 18.04% with 99.99% test-outcome accuracy. — [MSR PDF](https://www.microsoft.com/en-us/research/uploads/prod/2018/12/PID5783051.pdf) **[unverified, snippet]**
- Azure DevOps Test Impact Analysis is rule-based, not ML. It always includes impacted tests, previously failing tests and newly added tests, and no miss rate is published. — [MS Learn TIA](https://learn.microsoft.com/en-ie/previous-versions/azure/devops/pipelines/test/test-impact-analysis?view=tfs-2017) **[unverified, snippet]**

### Inferences
- Every published industrial selector accepts a nonzero miss rate (≈0.1–5%) and pairs it with a later full or batch run. For a PR agent, "selected tests passed" is weaker evidence than "full suite passed" unless a post-merge full run exists.
- Since most failures are flaky, an agent must rerun failing tests on base before calling them regressions; Diffy's primary-vs-secondary idea (section 4) generalizes this.

## 3. Diff/patch coverage and escaped defects

### Takeaway
Google shows changelist (diff) coverage at code review and developers find it useful. No retrieved source shows that diff coverage causally reduces escaped defects. Treat it as a review aid and a gap finder, not as proof of no regression.

### Cited Findings
- Code Coverage at Google (Ivanković, Petrović, Just, Fraser, ESEC/FSE 2019): coverage is computed for 1 billion LOC daily in 7 languages and surfaced per changelist in code review. Of 3,000 developers surveyed, 512 responded. About 45% found changelist coverage useful often or very often when authoring, and about 40% when reviewing. — [ResearchGate](https://www.researchgate.net/publication/334259697_Code_Coverage_at_Google); [research.google](https://research.google/pubs/code-coverage-at-google/); [IEEE Spectrum Q&A](https://spectrum.ieee.org/qa-how-google-implements-code-coverage-at-massive-scale) **[unverified, snippets]**
- These are self-reported usefulness figures from a single company; no defect-reduction measure was found. — same sources **[unverified]**
- Follow-ups "Productive Coverage" (ICSE 2024) and Google's mutation testing on changed lines (Petrović et al., TSE 2021, in the earlier notes) target the actionability of coverage. Their numbers could not be read here. — [Productive Coverage PDF](https://homes.cs.washington.edu/~rjust/publ/productive_coverage_icse_2024.pdf) **[not fetched; host blocked]**

### Inferences
- Patch coverage shows which changed lines no test executes. It cannot show that executed lines are checked, which is what mutation on changed lines measures. For "evidence of no regression", pair diff coverage with diff-scoped mutation or behavioral diffs.

### Gaps
- No retrieved study links diff coverage thresholds to post-release defect rates.

## 4. Differential testing: base vs head, record/replay, visual diff

### Takeaway
Running the old and new versions on the same inputs and comparing outputs is the most direct "no unintended impact" evidence. The proven noise control is to run the old version twice and discount differences that also appear between the two old runs (Diffy). On SWE-bench, differential testing found about 4x more divergent "passing" patches than the test suites did.

### Cited Findings
- **Twitter Diffy** (2015, archived): each request goes to candidate (new), primary (old) and secondary (old). Primary-vs-secondary differences measure non-deterministic noise, and candidate differences at a similar rate are ignored. No numeric thresholds are documented. Effectiveness depends on a "sufficiently large and diverse set of requests". POST/PUT/DELETE are ignored by default for safety. The repo is archived and unmaintained. — [GitHub twitter-archive/diffy](https://github.com/twitter-archive/diffy) **[verified]**; [Twitter blog](https://blog.twitter.com/2015/diffy-testing-services-without-writing-tests) **[unverified]**
- No published measured false-positive or bug-yield rate for Diffy was found. — [InfoQ](https://www.infoq.com/news/2015/09/twitter-diffy) **[unverified]**
- **PatchDiff** (Wang, Pradel, Liu; "Are 'Solved Issues' in SWE-bench Really Solved Correctly?", ICSE 2026):
  - 7.8% of plausible patches fail the full developer test suite.
  - 29.6% of plausible patches behave differently from the ground-truth patch.
  - Divergences come from similar-but-divergent implementations (46.8%) and patches that change more behavior than the ground truth (27.3%).
  - 28.6% of divergent patches are certainly incorrect.
  - Reported resolution rates are inflated by 6.2 points.
  — [arXiv 2503.15223](https://arxiv.org/abs/2503.15223); [ICSE 2026 page](https://conf.researchr.org/details/icse-2026/icse-2026-research-track/59/Are-Solved-Issues-in-SWE-bench-Really-Solved-Correctly-An-Empirical-Study) **[unverified, snippet]**
- Meticulous (record real sessions, replay against base and head with mocked network, diff screenshots) is covered in `ai_e2e_testing_tools.md`. No independent accuracy data exists; all figures are vendor claims.

### Inferences
- The finding that "generated patches adapt more behavior than ground truth" (27.3%) is a measured form of out-of-scope impact. A base-vs-head behavioral diff on inputs related to the issue, triaged with an old-vs-old noise baseline, directly targets it.

## 5. Where regressions come from: incomplete fixes and out-of-diff bugs

### Takeaway
Regressions are a large share of bugs (~50% of classified bugs in Linux and Chromium), and 22–33% of bug fixes need more than one attempt. Initial changes are often incomplete, which is a scope-completeness failure, not only a regression.

### Cited Findings
- Park, Kim, Ray, Bae (MSR 2012; EMSE 2017 extension): 22.46%–32.81% of bug IDs were addressed in more than one revision (Eclipse JDT core, SWT, Mozilla). 90.81% (JDT) and 72.29% (SWT) of supplementary fixes touched the same line location as the initial fix. Only a small portion of supplementary fixes are similar in content to the initial fix. — [MSR'12 bib](https://bibtex.github.io/MSR-2012-ParkKRB.html); [EMSE DOI](https://www.doi.org/10.1007/s10664-016-9432-x) **[unverified, snippet]**
- Regression bugs reportedly make up 50.1% of classified bugs in Linux and ~51.1% of labeled bugs in Chromium (as cited in Xiao et al.). Xiao, Zheng, Jiang, Sui (IEEE Trans. Reliability 2020) analyzed 1,579 Linux regression bugs: 83% of regression-bug chains affect a single subsystem, and 68% propagate across versions. — [Xiao et al. PDF](https://yuleisui.github.io/publications/trel2019.pdf); [UTS record](https://opus.lib.uts.edu.au/handle/10453/137411) **[unverified, snippet]**
- Khattar, Lamba, Sureka characterized Chromium regression bugs and their inducing changes; no numbers were retrieved. — [PDF](https://groups.google.com/a/chromium.org/group/chromium-dev/attach/2b2f972dd0693849/manisha.pdf?part=0.1) **[unverified]**
- An incomplete-security-fix study for the Linux kernel exists (arXiv 2511.17799); its numbers were not retrieved. — [arXiv](https://arxiv.org/pdf/2511.17799) **[unverified]**

### Inferences
- Supplementary fixes cluster at the same location as the initial fix, so a "was this fix complete?" check should start by re-examining the patched region against every case in the issue, then widen to co-change partners.

### Gaps
- No study was found that measures the share of regressions whose fix or root cause lies outside the inducing diff's changed lines.
- No reviewer-miss rates specific to regressions were retrieved.

## 6. Scope completeness: traceability, LLM issue-to-implementation checks, checklists

### Takeaway
There is little measured evidence that an LLM can certify scope completeness. LLM requirement-to-code traceability shows a sharp precision/recall trade-off, and evidence on review checklists comes mostly from small student studies.

### Cited Findings
- **TRACER** (LLM requirement-to-code traceability): highest average recall of 80.9%, but precision of 17.8% versus 43.6% for the retrieval baseline. Prompt choice shifts the precision/recall balance about as much as the choice of architecture. — [arXiv 2611.09162](https://arxiv.org/pdf/2611.09162) (attribution to this paper inferred from the result list) **[unverified, snippet]**
- A KIT thesis extending LiSSA (retrieval plus LLM classification) found its agentic approach's precision and recall "currently fall short of traditional IR-based techniques". — [KIT](https://publikationen.bibliothek.kit.edu/1000190417/174831090) **[unverified, snippet]**
- Wang, Pradel and Liu (section 4) show that test-passing patches are partially wrong or over-scoped at measurable rates: 29.6% divergent, 7.8% failing the full suite. This is the best quantitative evidence on the "partial fix" problem. — [arXiv 2503.15223](https://arxiv.org/abs/2503.15223) **[unverified]**
- Checklist evidence:
  - Rong et al., CSEE&T 2012: checklist versus ad hoc review for inexperienced students. Results not retrieved. — [bib](https://bibtex.github.io/CSEET-2012-RongLXZ.html) **[unverified]**
  - EMSE 2022: 70 professional developers compared ad hoc, checklist and guided-checklist review. Results not retrieved. — [Springer](https://link.springer.com/10.1007/s10664-022-10123-8) **[unverified]**
  - ICSE-JSEET 2021: 1,791 checklist questions from 394 students. — [arXiv 2101.04837](https://arxiv.org/abs/2101.04837v1) **[unverified]**

### Inferences
- For PR scope checks, high-recall LLM linking (issue requirement → code or test) can propose unmet items, but with ~18% precision a human or executed test must confirm each one. A requirement-to-test mapping proven by execution is stronger evidence than LLM judgment.

### Gaps
- No measured results were found for "LLM judges whether a PR fully implements its issue" (completeness recall) on real PRs.
- Checklist effect sizes were not retrieved.

## 7. AI code review recall on regressions and out-of-diff issues

### Takeaway
On SWR-Bench, the best automated reviewer reached only ~19% F1, mostly because of false positives. Aggregating several review passes raised F1 by up to 43.67% (relative).

### Cited Findings
- **SWR-Bench** (Zeng et al., arXiv 2509.01494; ACM DOI 10.1145/3808144): 1,000 verified PRs with full repository context. The best overall F1 was 19.38%, attributed to high false-positive rates. Simple multi-review aggregation increased F1 by up to 43.67%. Precision, recall and F1 are reported separately for functional change points, but per-system recall was not retrieved. — [alphaxiv](https://alphaxiv.org/abs/2509.01494); [arXiv](https://arxiv.org/abs/2509.01494) **[unverified, snippet]**
- ContextCRBench details (67,910 entries; textual intent context helps more than code context) are in the earlier notes. No new numbers were retrieved here.
- No measured numbers were retrieved for CodeReviewer or for the Qodo benchmark. Qodo figures would be vendor claims.

### Gaps
- No recall numbers specific to regressions or out-of-diff issues were found for any AI reviewer.
- To fill these gaps, allow arxiv.org, research.google, engineering.fb.com and homes.cs.washington.edu, then read SWR-Bench Tables 3–5, the ROSE evaluation, the Meta PTS paper and Productive Coverage.

# Regression detection, change impact analysis and scope-completeness: measured evidence for PR validation

## Verification pass (2026-12-09)
A second pass opened the primary sources the network now allows: arxiv.org abstract/HTML/PDF pages, research.google, the Google-hosted Code Coverage PDF, and microsoft.com/research. Semantic Scholar was used for metadata only; it returned no abstracts for these papers and then rate-limited.

Still blocked:
- www.st.uni-trier.de, st.cs.uni-saarland.de, thomas-zimmermann.com and inf.usi.ch (all ROSE sources);
- users.ece.utexas.edu and par.nsf.gov (Ekstazi);
- huang.isis.vanderbilt.edu (the TAP PDF; research.google hosts only the abstract);
- bibtex.github.io and link.springer.com (Park);
- yuleisui.github.io (Xiao);
- homes.cs.washington.edu (Productive Coverage);
- conf.researchr.org;
- dl.acm.org (403).

- **Counts across the 29 claims checked:** 14 verified, 0 corrected, 15 still unverified. Diffy was already verified in the first pass and is not counted.
  - Verified:
    - Meta PTS (factor of two, >95% of test failures, >99.9% of faulty changes, and the "may fail to select" caveat);
    - Microsoft data-driven selection (22 repos, 15–30%, >≈99% of buggy PRs) and FastLane (18.04%, 99.99%, O365);
    - Google TAP headline quote;
    - Code Coverage at Google (1B LOC daily, 7 languages, 512 of 3,000 responded, 45% / 40%, and no defect-reduction measure);
    - PatchDiff (all six percentages; cited twice);
    - TRACER (80.9% recall, 17.8% vs 43.6% precision, prompt-vs-architecture sentence);
    - SWR-Bench (1,000 PRs, 19.38% F1, +43.67%);
    - bibliographic details of the arXiv 2511.17799 and 2101.04837 items.
  - Still unverified: ROSE (ICSE 2004 26%/15%/64% and TSE 2005 >70%), Robb 2010, Ekstazi (615 revisions, 32 projects, 32%/54%), TAP 5.5M/63K and the flaky-rerun claim, BENEVOL flakiness, Azure TIA, Park MSR 2012 (22.46–32.81%), Xiao et al., Khattar, the KIT thesis, the two checklist experiments and Productive Coverage.
  - The ICSE 2026 (PatchDiff), ICSE-SEIP 2019 (Meta PTS), FSE 2021 (Microsoft) and ACM DOI (SWR-Bench) venue attributions are not confirmed by the pages opened.
- **No numeric corrections were needed.** Every figure that could be opened matched the snippet.
- **Clarifications:**
  - TRACER's attribution to arXiv 2611.09162 is now confirmed. "Tracer" is that paper's single-agent approach, by Banerjee, Abualhaija, Bianculli and Briand (Nov 2026). Its abstract states the precision drop as −25.8 pp, which matches 43.6% − 17.8%.
  - SWR-Bench's +43.67% is a relative F1 gain (to 21.91% F1 for Gemini-2.5-Flash Self-Agg).

Research date: 2026-12-09 (first pass). **Access limits:** this session's network refused arxiv.org, research.google, engineering.fb.com, homes.cs.washington.edu, www.st.uni-trier.de and www.st.cs.uni-saarland.de. Most primary PDFs could not be opened, so most figures below come from search-engine snippets of the primary source and are labeled **[unverified]**. **[verified]** means the page was fetched and read in this session; only github.com fetched successfully. Items already in `docs/research/Kiểm thử thay đổi bằng AI agent - notes/llm_code_review_research.md` (Meta PTS >99.9%, TAP scale, Ekstazi#, ContextCRBench description) are not repeated except where this session adds numbers.

## 1. Change impact analysis: static, dynamic and history-based (co-change)

### Takeaway
History-based co-change mining (ROSE) is the best-measured cheap impact signal. Its top-3 suggestions contain a correct related location about 64–70% of the time, but it finds only about 26% of the further files that actually change. Treat it as a recall booster that suggests where else to look, not as proof of completeness.

### Cited Findings
- ROSE (Zimmermann, Weißgerber, Diehl, Zeller, ICSE 2004): after an initial change, ROSE correctly predicted 26% of further files to be changed and 15% of the exact functions or variables. Its top three suggestions contained a correct location with 64% likelihood. — [ICSE'04 PDF](https://www.st.uni-trier.de/diehl/pubs/icse04.pdf); [paper page](https://www.st.cs.uni-saarland.de/papers/icse2004) **[unverified: both hosts still refused by the proxy; IEEE paper with no arXiv version; Semantic Scholar has no abstract. Only the title and venue (ICSE 2004) are confirmed via Semantic Scholar metadata.]**
- The TSE 2005 journal version evaluated eight open-source projects and reported the top three suggestions containing a correct location with more than 70% likelihood. — [Zimmermann thesis / TSE summary](https://thomas-zimmermann.com/publications/files/zimmermann-thesis-2004.pdf) **[unverified: thomas-zimmermann.com refused; Semantic Scholar confirms only that a TSE 2005 version with the same title exists]**
- A benchmarking paper by Robb et al. (2010) independently restates a ~64% chance that one of three suggestions is correct "on some systems". — [Robb 2010](https://www.inf.usi.ch/faculty/lanza/PUBS/P/Robb2010b.pdf) **[unverified: www.inf.usi.ch refused by the proxy]**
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
- **Ekstazi** (Gligoric, Eloussi, Marinov, ISSTA 2015), evaluated on 615 revisions of 32 open-source Java projects (~5M LOC): end-to-end testing time fell 32% on average versus running all tests, and 54% for longer-running suites. It is described as the largest RTS evaluation to date and the first to report end-to-end RTS time. — [Gligoric PhD thesis](https://users.ece.utexas.edu/~gligoric/papers/Gligoric15PhD.pdf); [NSF PAR](https://par.nsf.gov/servlets/purl/10055460) **[unverified: users.ece.utexas.edu and par.nsf.gov refused by the proxy; ACM DL 403; no arXiv version. Semantic Scholar confirms only the title "Practical regression test selection with dynamic file dependencies" and the venue ISSTA 2015.]**
- **Google TAP** (Memon et al., ICSE-SEIP 2017; venue confirmed via Semantic Scholar).
  - Quote: "very few of our tests ever fail, but those that do are generally 'closer' to the code they test." [verified: research.google abstract]
  - The abstract also reports that "code recently modified by multiple developers (more than 3) breaks more often". [verified: research.google abstract]
  - Of 5.5M affected tests analyzed, only 63K ever failed (~1.15%). [unverified: these figures are not in the research.google abstract, which links no PDF; the Vanderbilt copy is refused by the proxy]
  - Recently-failed heuristics mostly rerun flaky tests. [unverified: same reason]
  - Sources: [paper copy](https://huang.isis.vanderbilt.edu/cs8395-f23/paper/google-testing-icse-seip-17.pdf); [research.google](https://research.google/pubs/taming-google-scale-continuous-testing/).
- A secondary source (BENEVOL 2019) reports that at Google 84% of test pass→fail transitions are due to flakiness, and 16% of tests show some flakiness. — [BENEVOL 2019](https://soft.vub.ac.be/benevol2019/papers/BENEVOL_2019_paper_21.pdf) **[unverified, secondary; host not in the allowed list]**
- **Meta Predictive Test Selection** (Machalica, Samylkin, Porth, Chandra; arXiv 1810.05286, v2 May 2019, "Camera-ready"). The ICSE-SEIP 2019 venue is not stated on the arXiv page, so it is unverified.
  - The strategy "reduces the total infrastructure cost of testing code changes by a factor of two, while guaranteeing that over 95% of individual test failures and over 99.9% of faulty changes are still reported back to developers". [verified: abstract and Section 1 contributions]
  - The paper says its approach "is approximate in the same sense as one based on dynamic analysis is – it may fail to select tests that would detect regressions". [verified: Section 1]
  - Sources: [arXiv 1810.05286](https://arxiv.org/abs/1810.05286); [PDF](https://arxiv.org/pdf/1810.05286).
- **Microsoft, "Data-driven test selection at scale"** (August 2021): across 22 large Microsoft repositories, "we can save 15%−30% of compute time while reporting back more than ≈99% of buggy pull requests", implying about a 1% miss rate on buggy PRs. — [MSR publication](https://www.microsoft.com/en-us/research/publication/data-driven-test-selection-at-scale/) **[verified: abstract on the MSR page. The FSE 2021 venue is not shown on the page, so it is unverified.]**
- **Microsoft FastLane** (Philip, Bhagwan, Kumar, Maddila, Nagappan; O365): "save 18.04%, i.e., almost a fifth of test-time while obtaining a test outcome accuracy of 99.99%". — [MSR PDF](https://www.microsoft.com/en-us/research/uploads/prod/2018/12/PID5783051.pdf) **[verified: abstract and Table VIII discussion]**
- Azure DevOps Test Impact Analysis is rule-based, not ML. It always includes impacted tests, previously failing tests and newly added tests, and no miss rate is published. — [MS Learn TIA](https://learn.microsoft.com/en-ie/previous-versions/azure/devops/pipelines/test/test-impact-analysis?view=tfs-2017) **[unverified: learn.microsoft.com not in the allowed list]**

### Inferences
- Every published industrial selector accepts a nonzero miss rate (≈0.1–5%) and pairs it with a later full or batch run. For a PR agent, "selected tests passed" is weaker evidence than "full suite passed" unless a post-merge full run exists.
- Since most failures are flaky, an agent must rerun failing tests on base before calling them regressions; Diffy's primary-vs-secondary idea (section 4) generalizes this.

## 3. Diff/patch coverage and escaped defects

### Takeaway
Google shows changelist (diff) coverage at code review and developers find it useful. No retrieved source shows that diff coverage causally reduces escaped defects. Treat it as a review aid and a gap finder, not as proof of no regression.

### Cited Findings
- **Code Coverage at Google** (Ivanković, Petrović, Just, Fraser; ESEC/FSE 2019, pp. 955–963).
  - Scale: "coverage information is computed for one billion lines of code daily, for seven programming languages", and it is surfaced per changelist in code review. [verified: abstract on research.google and in the PDF]
  - Survey: "sent to 3000 contributors … out of which 512 (17%) responded". [verified: Section 4]
  - Survey results: about 45% of respondents found changelist coverage useful "Often" or "Very Often" when authoring (25% "Sometimes"), and about 40% when reviewing (28% "Sometimes"). "10% of respondents never use coverage." [verified: Section 4, survey question "How often do you find coverage useful, when you are..." and Figure 11 text]
  - Sources: [research.google](https://research.google/pubs/code-coverage-at-google/); [PDF](https://storage.googleapis.com/gweb-research2023-media/pubtools/5172.pdf); [ResearchGate](https://www.researchgate.net/publication/334259697_Code_Coverage_at_Google); [IEEE Spectrum Q&A](https://spectrum.ieee.org/qa-how-google-implements-code-coverage-at-massive-scale).
- These are self-reported figures from a single company, and the paper reports no defect-reduction measure. — [PDF](https://storage.googleapis.com/gweb-research2023-media/pubtools/5172.pdf) **[verified: a search of the full text for defect and bug results found none from Google's own data]**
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
  — [arXiv 2503.15223](https://arxiv.org/abs/2503.15223); [ICSE 2026 page](https://conf.researchr.org/details/icse-2026/icse-2026-research-track/59/Are-Solved-Issues-in-SWE-bench-Really-Solved-Correctly-An-Empirical-Study)
  - Status: **[verified: all six numbers appear verbatim in the arXiv abstract (Wang, Pradel, Liu, March 2025), e.g. "an inflation of reported resolution rates by 6.2 absolute percent points"]**
  - The study covers plausible patches from three issue-solving tools on SWE-bench Verified.
  - The ICSE 2026 venue is unverified: conf.researchr.org was refused and the arXiv page lists no venue.
- Meticulous (record real sessions, replay against base and head with mocked network, diff screenshots) is covered in `ai_e2e_testing_tools.md`. No independent accuracy data exists; all figures are vendor claims.

### Inferences
- The finding that "generated patches adapt more behavior than ground truth" (27.3%) is a measured form of out-of-scope impact. A base-vs-head behavioral diff on inputs related to the issue, triaged with an old-vs-old noise baseline, directly targets it.

## 5. Where regressions come from: incomplete fixes and out-of-diff bugs

### Takeaway
Regressions are a large share of bugs (~50% of classified bugs in Linux and Chromium), and 22–33% of bug fixes need more than one attempt. Initial changes are often incomplete, which is a scope-completeness failure, not only a regression.

### Cited Findings
- Park, Kim, Ray, Bae (MSR 2012; EMSE 2017 extension): 22.46%–32.81% of bug IDs were addressed in more than one revision (Eclipse JDT core, SWT, Mozilla). 90.81% (JDT) and 72.29% (SWT) of supplementary fixes touched the same line location as the initial fix. Only a small portion of supplementary fixes are similar in content to the initial fix. — [MSR'12 bib](https://bibtex.github.io/MSR-2012-ParkKRB.html); [EMSE DOI](https://www.doi.org/10.1007/s10664-016-9432-x) **[unverified: bibtex.github.io, www.doi.org and link.springer.com refused by the proxy; no arXiv version found]**
- Regression bugs reportedly make up 50.1% of classified bugs in Linux and ~51.1% of labeled bugs in Chromium (as cited in Xiao et al.). Xiao, Zheng, Jiang, Sui (IEEE Trans. Reliability 2020) analyzed 1,579 Linux regression bugs: 83% of regression-bug chains affect a single subsystem, and 68% propagate across versions. — [Xiao et al. PDF](https://yuleisui.github.io/publications/trel2019.pdf); [UTS record](https://opus.lib.uts.edu.au/handle/10453/137411) **[unverified: yuleisui.github.io refused by the proxy; the UTS host is not in the allowed list]**
- Khattar, Lamba, Sureka characterized Chromium regression bugs and their inducing changes; no numbers were retrieved. — [PDF](https://groups.google.com/a/chromium.org/group/chromium-dev/attach/2b2f972dd0693849/manisha.pdf?part=0.1) **[unverified: groups.google.com not in the allowed list]**
- An incomplete-security-fix study for the Linux kernel exists: Liu, Zhang, Jiang, Wu, Zhou, "Characteristics, Root Causes, and Detection of Incomplete Security Bug Fixes in the Linux Kernel", arXiv 2511.17799, Nov 2025. Its numbers were not retrieved: the arXiv abstract is truncated and gives none. — [arXiv](https://arxiv.org/abs/2511.17799) **[verified: title, authors and date only]**

### Inferences
- Supplementary fixes cluster at the same location as the initial fix, so a "was this fix complete?" check should start by re-examining the patched region against every case in the issue, then widen to co-change partners.

### Gaps
- No study was found that measures the share of regressions whose fix or root cause lies outside the inducing diff's changed lines.
- No reviewer-miss rates specific to regressions were retrieved.

## 6. Scope completeness: traceability, LLM issue-to-implementation checks, checklists

### Takeaway
There is little measured evidence that an LLM can certify scope completeness. LLM requirement-to-code traceability shows a sharp precision/recall trade-off, and evidence on review checklists comes mostly from small student studies.

### Cited Findings
- **TRACER** (LLM requirement-to-code traceability). Paper: Banerjee, Abualhaija, Bianculli, Briand, "Rethinking Requirement-to-Code Traceability Through Single-Agent and Multi-Agent Approaches", arXiv 2611.09162, Nov 2026. "Tracer" is the paper's single-agent approach. — [arXiv 2611.09162](https://arxiv.org/abs/2611.09162) **[verified: abstract and Conclusion; the attribution, previously inferred, is now confirmed]**
  - Quote: "With a recall-oriented prompt, Tracer achieves the highest average recall (80.9%) … at a significant cost in precision (17.8% vs. 43.6%)".
  - "Across all approaches, the choice of prompt shifts the precision-recall balance as strongly as the choice of architecture."
  - The abstract expresses the same trade-off as a "25.8 pp reduction in precision".
- A KIT thesis extending LiSSA (retrieval plus LLM classification) found its agentic approach's precision and recall "currently fall short of traditional IR-based techniques". — [KIT](https://publikationen.bibliothek.kit.edu/1000190417/174831090) **[unverified: host not in the allowed list]**
- Wang, Pradel and Liu (section 4) show that test-passing patches are partially wrong or over-scoped at measurable rates: 29.6% divergent, 7.8% failing the full suite. This is the best quantitative evidence on the "partial fix" problem. — [arXiv 2503.15223](https://arxiv.org/abs/2503.15223) **[verified: abstract]**
- Checklist evidence:
  - Rong et al., CSEE&T 2012: checklist versus ad hoc review for inexperienced students. Results not retrieved. — [bib](https://bibtex.github.io/CSEET-2012-RongLXZ.html) **[unverified: bibtex.github.io refused]**
  - EMSE 2022: 70 professional developers compared ad hoc, checklist and guided-checklist review. Results not retrieved. — [Springer](https://link.springer.com/10.1007/s10664-022-10123-8) **[unverified: link.springer.com refused]**
  - Chong, Thongtanunam, Tantithamthavorn, 2021: 1,791 checklist questions from 394 students. A qualitative study; it concludes that students "are able to anticipate potential defects and create a relatively good code review checklist". — [arXiv 2101.04837](https://arxiv.org/abs/2101.04837) **[verified: title and abstract. The ICSE-JSEET 2021 venue is not on the arXiv page, so it is unverified.]**

### Inferences
- For PR scope checks, high-recall LLM linking (issue requirement → code or test) can propose unmet items, but with ~18% precision a human or executed test must confirm each one. A requirement-to-test mapping proven by execution is stronger evidence than LLM judgment.

### Gaps
- No measured results were found for "LLM judges whether a PR fully implements its issue" (completeness recall) on real PRs.
- Checklist effect sizes were not retrieved.

## 7. AI code review recall on regressions and out-of-diff issues

### Takeaway
On SWR-Bench, the best automated reviewer reached only ~19% F1, mostly because of false positives. Aggregating several review passes raised F1 by up to 43.67% (relative).

### Cited Findings
- **SWR-Bench** (Zeng et al., arXiv 2509.01494, Sep 2025; the ACM DOI 10.1145/3808144 is unverified). — [arXiv](https://arxiv.org/abs/2509.01494); [arXiv html](https://arxiv.org/html/2509.01494) **[verified: abstract, RQ2 discussion of Table 4, and RQ4]**
  - Benchmark: "1000 manually verified Pull Requests" with full project context.
  - Best F1: "PR-Review leveraged with Gemini-2.5-Pro, achieved an [F1] score of only 19.38%". The paper attributes this to "low precision, indicative of a high false positive rate".
  - Aggregation: "increasing F1 scores by up to 43.67%". This is relative: Gemini-2.5-Flash Self-Agg reached F1 21.91%.
  - Per-system recall is in Table 4 but was not extracted here.
- ContextCRBench details (67,910 entries; textual intent context helps more than code context) are in the earlier notes. No new numbers were retrieved here.
- No measured numbers were retrieved for CodeReviewer or for the Qodo benchmark. Qodo figures would be vendor claims.

### Gaps
- No recall numbers specific to regressions or out-of-diff issues were found for any AI reviewer.
- To fill these gaps, allow arxiv.org, research.google, engineering.fb.com and homes.cs.washington.edu, then read SWR-Bench Tables 3–5, the ROSE evaluation, the Meta PTS paper and Productive Coverage.
  - Update (verification pass): SWR-Bench, Meta PTS and Code Coverage at Google were read.
  - ROSE and Productive Coverage remain unread because their hosts are still refused.

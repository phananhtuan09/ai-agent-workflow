# Empirical evidence: LLM-based code review effectiveness and finding regressions outside the diff

Research date: 2026-12-09. Method note: direct fetches of arxiv.org, research.google and devblogs.microsoft.com were blocked by this session's network allowlist, so the figures below come from web-search result text quoting the primary papers or their abstracts, not from full-text reads. Each item cites the primary URL. Figures marked **[unverified]** appeared only in secondary or summarized text and should be checked against the full paper before they are quoted as fact.

## (a1) Google: AutoCommenter, ML resolution of review comments

### Takeaway
Google's measured outcomes are modest but real: ML-suggested edits resolve about 7.5% of all human reviewer comments, and AutoCommenter (an LLM that flags violations of coding best practices) runs for tens of thousands of developers a day. Google narrowed both systems to high-confidence, narrow tasks rather than open-ended bug hunting.

### Cited Findings
- **Resolving Code Review Comments with ML** (ICSE-SEIP 2024; blog post May 2023): "code-change authors at Google address 7.5% of all reviewer comments by applying an ML-suggested edit" (paper abstract). — [research.google pub](https://research.google/pubs/resolving-code-review-comments-with-machine-learning/); [ICSE 2024 SEIP listing](https://conf.researchr.org/details/icse-2024/icse-2024-software-engineering-in-practice/35/Resolving-Code-Review-Comments-with-Machine-Learning)
- An earlier version of the abstract said "almost 5% … likely to reach 10% with a promising new version". The 7.5% figure is the later, published one. — [ICSE 2024 listing](https://conf.researchr.org/details/icse-2024/icse-2024-software-engineering-in-practice/35/Resolving-Code-Review-Comments-with-Machine-Learning)
- The blog says suggested edits are often not applicable because the author made conflicting changes during review. It gives no single percentage. — [Google Research blog](https://research.google/blog/resolving-code-review-comments-with-ml/)
- **AutoCommenter** (arXiv 2405.13565, May 2024; "AI-assisted Assessment of Coding Practices in Industrial Code Review"): the LLM detects best-practice violations in C++, Java, Python and Go. It is used daily by tens of thousands of developers, and posts comments in the IDE and in the code-review tool. — [arXiv 2405.13565](https://arxiv.org/abs/2405.13565); [research.google pub](https://research.google/pubs/ai-assisted-assessment-of-coding-practices-in-industrial-code-review/)
- **[unverified]** About 40% of AutoCommenter comments were "actively resolved", and it covered roughly 66–68% of the best practices that human reviewers cite most often. These two figures conflict across secondary summaries. — [DX newsletter summary](https://newsletter.getdx.com/p/ai-assisted-code-reviews-at-google); [themoonlight review](https://www.themoonlight.io/en/review/ai-assisted-assessment-of-coding-practices-in-modern-code-review)
- ByteDance's BitsAI-CR paper describes Google's approach as focusing on issue classification against a fixed best-practice set, not on free-form review comments. This is a characterization by another team, not a Google statement. — [arXiv 2501.15134](https://arxiv.org/abs/2501.15134)

### Inferences
- Google scoped both systems to a closed set (one reviewer comment to resolve; a catalog of known best practices) and filtered aggressively. Neither system is evidence that LLMs find arbitrary functional bugs or regressions outside the diff.

### Gaps
- Could not read the AutoCommenter full text: precision figures, A/B results and false-positive rates are unconfirmed.

## (a2) Meta, Microsoft, ByteDance, GitHub and other industrial deployments

### Takeaway
Industrial results report acceptance or resolution rates of about 20–75%, depending on how the task is defined. The higher rates come from heavily filtered, rule-scoped comments. Deployments also show real costs: added reviewer time and longer PR closure. Most of these figures are self-reported by vendors or operators.

### Cited Findings
- **Meta: MetaMateCR** (arXiv 2507.13499, July 2025; FSE 2026 Industry). It suggests AI fixes for reviewer comments, trained on about 64k ⟨comment, patch⟩ pairs. The best model (LargeLSFT) reached **19.75% production acceptance** and 68% exact match offline. — [arXiv 2507.13499](https://arxiv.org/abs/2507.13499); [FSE 2026 listing](https://conf.researchr.org/details/fse-2026/fse-2026-industry-papers/16/AI-Assisted-Fixes-to-Code-Review-Comments-at-Scale)
- In Meta's first safety trial, showing AI patches to reviewers slowed reviews by more than 5%. Showing patches only to authors (reviewers could expand them) brought review time back to normal and kept acceptance unchanged. A secondary summary gives 6.7% for the slowdown. — [arXiv 2507.13499](https://arxiv.org/abs/2507.13499); [RDEL #109](https://rdel.substack.com/p/rdel-109-how-do-ai-assisted-code)
- **Microsoft** (Engineering@Microsoft blog, July 2025). An internal AI reviewer runs on more than 90% of PRs (more than 600K PRs a month) as an automatic reviewer. Faster PR completion is reported as team anecdote, not as a controlled measurement. The lessons fed into GitHub Copilot PR review (GA April 2025). — [Microsoft blog](https://devblogs.microsoft.com/engineering-at-microsoft/enhancing-code-quality-at-scale-with-ai-powered-code-reviews/)
- **ByteDance: BitsAI-CR** (FSE 2025 Industry; arXiv Jan 2025). Two stages: RuleChecker (219-rule taxonomy) followed by a ReviewFilter LLM that validates findings. Results: **75.0% precision**; Outdated Rate (flagged lines later modified) **26.7%** for Go; more than 12,000 weekly active users. — [arXiv 2501.15134](https://arxiv.org/abs/2501.15134); [FSE 2025 listing](https://conf.researchr.org/details/fse-2025/fse-2025-industry-papers/24/BitsAI-CR-Automated-Code-Review-via-LLM-in-Practice)
- **Beko-type industrial study: "Automated Code Review In Practice"** (Cihan et al., ICSE-SEIP 2025). Qodo PR-Agent was deployed to 238 practitioners across 10 projects; 4,335 PRs were analyzed, 1,568 of them auto-reviewed. **73.8% of AI comments were labeled resolved.** Average PR closure time **rose from 5h52m to 8h20m**. Practitioners reported minor code-quality gains, faster bug detection and more awareness, but also noise and irrelevant comments. — [arXiv 2412.18531](https://arxiv.org/abs/2412.18531); [ICSE 2025 listing](https://conf.researchr.org/details/icse-2025/icse-2025-software-engineering-in-practice/8/Automated-Code-Review-In-Practice)
- A secondary blog claimed this study showed a "23% reduction in review time". That contradicts the paper's closure-time finding; do not use it. — [arXiv 2412.18531](https://arxiv.org/abs/2412.18531)
- **GitHub Copilot code review:** GitHub's "addressed rate" metric (Nov 2026) is computed by an AI model at merge time. A comment counts as addressed if the fix was applied, a fix was pushed, or the fix was explicitly deferred, so the metric is an LLM-judged proxy rather than a human label. — [GitHub changelog 2026-11-05](https://github.blog/changelog/2026-11-05-usage-metrics-api-adds-code-review-details-and-addressed-rate); [GitHub docs](https://docs.github.com/en/copilot/reference/copilot-usage-metrics/repository-insights-metrics); [60 million Copilot code reviews](https://github.blog/news-insights/product-news/60-million-copilot-code-reviews-and-counting/)
- **Open-source GitHub studies.** "Go Home Copilot, You're Drunk" (arXiv 2607.21997, 2026) analyzed about 54.7k agent-generated review comments (Copilot, Cursor, Codex, Devin, Claude) in about 342 Python repositories. Resolution rates vary widely by agent; per-agent figures not retrieved. A separate study covers 16 GenAI review GitHub Actions in 178 repositories with more than 22k comments (arXiv 2508.18771). — [arXiv 2607.21997](https://arxiv.org/pdf/2607.21997); [arXiv 2508.18771](https://arxiv.org/html/2508.18771v2)
- Comment types: readability, bug and maintainability comments are resolved more often than design comments. — [arXiv 2510.05450](https://arxiv.org/html/2510.05450v1)
- Static analysis combined with LLM filtering at Tencent (LLMPFA) removed 94–98% of false-positive static-analysis alarms. This is evidence for the "deterministic tool proposes, LLM filters" design. — [arXiv 2601.18844](https://arxiv.org/abs/2601.18844v1)

### Inferences
- Acceptance and resolution metrics are not comparable across studies: Google counts resolved comments as a share of all human comments, Meta counts accepted patches, BitsAI uses precision and lines modified, Cihan uses "resolved" labels, and GitHub uses an LLM judgment. None of them measures recall of real defects.
- Across studies, the recurring design that works is a narrow detector followed by a validation filter, with output shown only to the right audience. Unfiltered output adds review time (Meta trial, Cihan study).

### Gaps
- Found no peer-reviewed Microsoft study with measured defect-detection outcomes for its internal AI reviewer; the July 2025 post is self-reported.
- Found no engineering.fb.com post on AI code review beyond the arXiv paper.

## (a3) Academic benchmarks: what fraction of real bugs LLM reviewers catch, the effect of context, and hallucination

### Takeaway
On benchmarks built from real PRs with full-repository context, LLM reviewers recover only a minority of the issues human reviewers raised. They do better on functional bugs than on non-functional issues, and textual context (issue and PR descriptions) helps more than code context alone. Multi-run aggregation and validation filters improve results. Precise recall and precision numbers were not retrievable in this session.

### Cited Findings
- **SWR-Bench** (arXiv 2509.01494, Sept 2025; FSE 2026 listing): 1,000 manually verified PRs from 12 Python projects, each with a full repository snapshot. An LLM judge scores whether ground-truth issues appear in the review, with about 90% agreement with humans. Current automated review (ACR) systems underperform, and are better at functional errors than at non-functional issues such as outdated documentation. — [arXiv 2509.01494](https://arxiv.org/abs/2509.01494); [FSE 2026 listing](https://conf.researchr.org/details/fse-2026/fse-2026-research-papers/78/SWR-Bench-Assessing-LLM-Performance-in-Real-World-Code-Review-Comment-Generation)
- **ContextCRBench** (arXiv 2511.07017, Nov 2025; FSE 2026 Industry): 67,910 entries. Tasks are hunk-level quality assessment, line-level defect localization and comment generation, with issue and PR text plus function or class context. Eight LLMs were evaluated. **Textual context helped more than code context alone**, and models remain far from human level. Used as a reward signal at ByteDance, it reportedly improved the review tool by 61.98%. — [arXiv 2511.07017](https://arxiv.org/abs/2511.07017v1); [FSE 2026 listing](https://conf.researchr.org/details/fse-2026/fse-2026-industry-papers/33/Benchmarking-LLMs-for-Fine-Grained-Code-Review-with-Enriched-Context-in-Practice)
- **CR-Bench** (arXiv 2603.11078, 2026) focuses on real, preventable defects, tagged with bug category, impact and severity. — [arXiv 2603.11078](https://arxiv.org/html/2603.11078v1)
- **[unverified, title not confirmed]** A 2026 study of agentic review on vulnerabilities reports that about 68% of pooled direct-review misses fall where the reviewer did not search the root-cause files, and that the effect persists when controlling for diff size; the authors call it observational. — [arXiv 2610.33509](https://arxiv.org/pdf/2610.33509)
- A 2026 vision paper argues that detecting functional defects needs change-wide comprehension, while maintainability comments can be produced from the diff alone. It also notes that regressions in dependent modules are not visible in the diff. This is opinion, not measurement. — [arXiv 2605.17548](https://arxiv.org/pdf/2605.17548)
- Adversarial risk: Sevra-Bench tests whether LLM reviewers approve PRs that reintroduce known CVE vulnerabilities when an attacker controls the diff and the PR text. — [arXiv 2606.13757](https://arxiv.org/html/2606.13757)
- Practitioner and vendor opinion: CodeRabbit notes that a PR can expose an old flaw by adding a new caller or by making a dependency reachable. HackerOne describes an agent that walked the call graph and caught an XSS bug that a diff-only review missed. Both are vendor anecdotes. — [CodeRabbit guide](https://www.coderabbit.ai/guides/ai-security-code-review); [HackerOne blog](https://www.hackerone.com/blog/how-ai-can-navigate-code-and-catch-complex-vulnerabilities)
- Pre-LLM baseline: a SmartSHARK study examines which bug types escape human code review. — [arXiv 2205.09428](https://arxiv.org/pdf/2205.09428)

### Inferences
- The best available evidence (SWR-Bench, ContextCRBench, the vulnerability-miss study) points the same way: a reviewer limited to the diff misses defects whose cause is elsewhere. Giving it intent (issue and PR text) and making it actively retrieve the root-cause files are the main levers.
- No benchmark result found here supports an LLM review pass as a sufficient regression check by itself.

### Gaps
- Could not retrieve exact precision, recall and F1 numbers or hallucination rates from SWR-Bench, ContextCRBench or CR-Bench (arxiv.org blocked).
- Older but foundational, not verified this session: Microsoft's "Code Reviews Do Not Find Bugs" (Czerwonka et al., 2015) argues that review practice needs better guidelines; the snippet seen did not give its figures. — [Microsoft Research](https://www.microsoft.com/en-us/research/?p=168182)

## (b) Change impact analysis and catching bugs whose cause lies outside the diff

### Takeaway
Cheap, proven techniques fall into three groups:
- **Dependency-based regression test selection:** file- or module-level tracking such as Ekstazi or Google TAP.
- **Learned test selection:** Meta reports that predictive test selection catches more than 99.9% of faulty changes while running a fraction of the tests.
- **Co-change (evolutionary coupling) mining:** the ROSE approach.

LLM-based impact analysis (2025–2026) is still immature. The best results come from hybrids in which static analysis proposes the impacted set and an LLM filters it, and these trade recall for precision.

### Cited Findings
- **Meta Predictive Test Selection** (2018, ICSE-SEIP 2019): catches more than 99.9% of faulty changes and more than 95% of individual test failures while running only a fraction of tests. Flaky tests are handled by retrying them when collecting training data. — [Meta engineering blog](https://engineering.fb.com/2018/11/21/developer-tools/predictive-test-selection/); [arXiv 1810.05286](https://arxiv.org/pdf/1810.05286.pdf)
- **Google TAP** (ICSE-SEIP 2017): more than 13K projects, 800K builds and 150M test runs per day. Dependencies are coarse (module-level), so a change can select all tests. Later work skips tests that are very unlikely to fail. — [Google testing ICSE-SEIP'17 PDF](https://huang.isis.vanderbilt.edu/cs8395-f23/paper/google-testing-icse-seip-17.pdf); [arXiv 2204.10899](https://www.arxiv.org/pdf/2204.10899)
- **Ekstazi** (Gligoric et al., ISSTA 2015, ACM Distinguished Paper): RTS based on dynamic file dependencies, with no VCS integration. The .NET port Ekstazi# cut executed test methods by 75.61% and test time by 65.26% (ESEC/FSE 2017); this is a different system from the 2015 paper. — [Ekstazi abstract](https://users.ece.utexas.edu/~gligoric/papers/abstracts/GligoricETAL15Ekstazi.txt); [Ekstazi# paper](https://users.ece.utexas.edu/~gligoric/papers/VasicETAL17EkstaziSharp.pdf)
- **Co-change mining (ROSE)** (Zimmermann et al., ICSE 2004): association rules over VCS transactions ("programmers who changed X also changed Y") at the level of functions and variables, evaluated on predicting future and missing changes. Hassan and Holt found history-based prediction beats several other change-prediction approaches. Exact precision and recall figures not retrieved. — [ICSE 2004 paper](https://www.st.cs.uni-saarland.de/papers/icse2004/); [Robbes et al. benchmark](https://www.inf.usi.ch/faculty/lanza/PUBS/P/Robb2010b.pdf)
- **LLM impact analysis:**
  - GPT-5 and GPT-5-mini were evaluated on predicting entities impacted by seed changes, with the Alextend dataset (arXiv 2512.19481, Dec 2025). The study is preliminary; numbers not retrieved. — [arXiv 2512.19481](https://arxiv.org/abs/2512.19481)
  - A hybrid of static dependence analysis plus an LLM filter (katIA) raises precision at some cost in recall. The authors say even the best multi-agent configuration misses many impacted entities. — [arXiv 2611.10958](https://arxiv.org/pdf/2611.10958)
  - CodePlan (2023) uses a dependency graph to find blocks that a change may affect. — [arXiv 2309.12499](https://arxiv.org/pdf/2309.12499)
- **Checklists and "what else touches this?" heuristics:** a controlled experiment (Gonçalves et al., EMSE 2022; MSR 2020 registered report) with 70 developers compared ad hoc, checklist and guided-checklist review. Secondary commentary says guidance was not always better, short checklists were preferred, and understanding the code mattered more than guidance. Effect sizes not retrieved. — [EMSE 2022](https://link.springer.com/10.1007/s10664-022-10123-8); [MSR 2020 RR](https://efregnan.github.io/publications/msr2020rr.pdf); [blog commentary](https://metrics.blogg.gu.se/?p=747)

### Inferences
- **For a small repository**, the cheapest reliable stack is:
  1. Run the full test suite. Regression test selection only pays off at scale.
  2. Use grep or LSP "find references" on changed symbols, data entities and config keys to list callers and touch points. This is a manual static call graph.
  3. Use a `git log` co-change query: files historically changed together with the touched files. This is ROSE-style and needs no tooling beyond git.
  4. Run an LLM review that is explicitly given the issue and PR intent plus the retrieved call sites, and told to filter or validate its findings.

  This follows the evidence that textual context and root-cause-file retrieval matter, and that "propose then filter" improves precision. It is an inference, not a measured result for small repositories.
- A short cross-cutting checklist (reset, seed, migrations, export/import, serialization, config defaults) is plausible and cheap. The controlled-experiment evidence suggests short checklists are preferred but do not substitute for understanding the code. I found no study measuring a "data lifecycle" checklist specifically.

### Gaps
- No found study measures, for LLM reviewers, the share of real regressions whose cause lies outside the diff across general (non-security) bugs; the 68% figure is security-specific and unverified.
- No Microsoft test impact analysis outcome data was found.
- No empirical study was found on checklists for data-lifecycle concerns (reset, seed, migrations, export).
- Exact numbers for ROSE precision and recall, the Ekstazi 2015 savings, and the GPT-5 impact-analysis results were not retrieved. To verify these and the other **[unverified]** figures, the session's network settings must allow arxiv.org, research.google and devblogs.microsoft.com.

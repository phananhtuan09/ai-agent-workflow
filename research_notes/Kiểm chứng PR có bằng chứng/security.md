# Detecting security defects per PR with trustworthy evidence: LLM review vs deterministic tools vs runtime tests

**How these notes were collected (December 2026).** This session's network blocked WebFetch and curl to arxiv.org, export.arxiv.org, api.semanticscholar.org, owasp.org, and semgrep.dev. Only github.com could be fetched. Each claim has one of two labels:
- **[verified]**: I fetched and read the page myself. This applies only to the SecPRBench GitHub README.
- **[unverified: search snippet]**: the claim comes from a search-engine summary or snippet of the URL. The page itself was not read. Treat these numbers as probable but not confirmed.

**Vendor** marks a claim from a party that sells a competing or the evaluated product.

**To finish verifying:** allow arxiv.org, owasp.org, and semgrep.dev in the session network settings, then re-check the [unverified] numbers.

---

## 1. How well LLMs and agentic reviewers detect vulnerabilities (precision, recall, false positives)

### Takeaway
On function-level benchmarks with realistic labels, independent studies found LLMs near random (PrimeVul) and unreliable (SecLLMHolmes: non-deterministic, high false positives, brittle).

A 2026 agentic, repository-context benchmark on real vulnerability-introducing commits (SecPRBench) found much higher recall: 32.5–78.1% across models. That benchmark does not report precision. In independent web-app tests (Semgrep, a SAST vendor), Claude Code and Codex produced 82–86% false positives. Vendor headline claims (Aardvark "92%") have no independent replication.

### Cited Findings

**SecPRBench (arXiv 2610.33509, "Can Agentic Code Review Catch Vulnerabilities Before They Are Merged?", Oct 2026 preprint, not peer-reviewed).** This is the stat the earlier research cited.
- **Title confirmed.** The paper exists under this title. [unverified: search snippet] — [arXiv PDF](https://arxiv.org/pdf/2610.33509); [Semantic Scholar](https://www.semanticscholar.org/paper/Can-Agentic-Code-Review-Catch-Vulnerabilities-They-Yang-Yang/655a1d9ab0303d2c7a25d3bdf116d2a9951bf2dc)
- **Dataset.** 265 cases and 530 paired tasks from nine OSS C/C++/Rust projects, including FFmpeg, OpenSSL, V8, and Firefox.
  - Each case is the upstream commit that introduced a vulnerability.
  - The reviewer gets the diff, the commit message, and a source snapshot. It gets no advisory and no git history.
  - The paired task shows the repaired change.
  - Most cases are validated by proof-of-concept replay.
  - [verified] — [SecPRBench GitHub README](https://github.com/secprbench/secprbench)
- **Recall, direct review (8 models).** [verified] — [README](https://github.com/secprbench/secprbench)
  - Grok 4.6: 78.1% (207 found)
  - GPT-6 sol: 76.2%
  - GLM 5.3: 74.7%
  - Claude Opus 5.5: 74.0%. The README says these top four are statistically tied.
  - Claude Sonnet 5: 59.2%
  - GPT-5.6 sol: 55.8%
  - GPT-6 luna: 55.5%
  - MiniMax M3: 32.5%
  - At least one model found 242 of 265 cases (91.3%). This suggests ensembles or multiple runs help.
- **Security-specific harnesses.** [verified] — [README](https://github.com/secprbench/secprbench)
  - Anthropic's "Defending Code" harness with Opus 5.5 reached 80.0% on the 260 tasks it completed. That is +7.7 points over direct review by the same model, "at a higher cost."
  - OpenAI's Codex Security with GPT-5.6 sol reached 47.5%. That is −8.3 points, mostly from abstaining.
- **Scoring rule.** A finding counts only if it explains the root cause of the target vulnerability. The root-cause file set includes the location of the reference finding, the affected files, and other annotated files needed to explain the mechanism. [unverified: search snippet] — [arXiv PDF](https://arxiv.org/pdf/2610.33509)
- **Precision, judge reliability, and scope.**
  - The README reports **no precision or false-positive rate**.
  - The LLM judge agreed with the authors' audit on 46 of 50 records (92%).
  - [verified] — [README](https://github.com/secprbench/secprbench)
  - Per a search summary of the paper, the benchmark measures finding and diagnosing known vulnerabilities, not how often ordinary PRs are vulnerable. [unverified] — [arXiv](https://arxiv.org/pdf/2610.33509)
- **Recall by vulnerability class.** Averaged over direct-review agents: 51.5% on logic errors, 73.1% on memory-safety flaws. [unverified: search snippet] — [arXiv](https://arxiv.org/pdf/2610.33509)
- **The 68% figure is real but its meaning is contested.**
  - The README contains no 68% figure. [verified] — [README](https://github.com/secprbench/secprbench)
  - Search summaries of the paper say "in 68% of misses, the agent reports on a file that holds the flaw but argues for a different mechanism." In other words, in most misses the agent did reach the flawed file. [unverified: search snippet] — [arXiv PDF](https://arxiv.org/pdf/2610.33509); [alphaXiv](https://www.alphaxiv.org/abs/2610.33509)
  - **This contradicts** the earlier note in `docs/research`, which reads it as "68% of misses fall where the reviewer did not search the root-cause files." — [earlier note's citation](https://arxiv.org/pdf/2610.33509)
  - A press-release site headlines "Automated Review Misses Up to 68% of Vulnerability-Introducing Changes." This is low-quality marketing (a secure-code-training ranking). [unverified] — [openPR](https://www.openpr.com/news/4680122/automated-review-misses-up-to-68-of-vulnerability-introducing)

**Other LLM vulnerability-detection studies**
- **Ullah et al., IEEE S&P 2024 (SecLLMHolmes).** [unverified: search snippet] — [arXiv 2312.12575](https://arxiv.org/abs/2312.12575v2); [BU PDF](https://www.bu.edu/peaclab/files/2024/05/saad_ullah_llm_final.pdf)
  - Setup: 228 code scenarios, 8 CWEs in C and Python, 8 LLMs.
  - Outputs are non-deterministic: every model changed answers across runs.
  - Reasoning is often wrong even when the verdict is right.
  - All models had high false-positive rates and flagged patched code as vulnerable.
  - Trivial changes (whitespace, renamed functions) confused the models.
  - The models failed on real-world projects.
- **PrimeVul (Ding et al., arXiv 2403.18624, ICSE 2025).** [unverified: search snippet] — [arXiv html v2](https://arxiv.org/html/2403.18624v2); [NSF PAR](https://par.nsf.gov/biblio/10594574)
  - StarCoder2 F1 drops from 68.26% on BigVul to 3.09% on PrimeVul.
  - GPT-3.5 and GPT-4 were "akin to random guessing in the most stringent settings."
  - On paired vulnerable/patched functions, GPT-4 two-shot had pair-correct (P-C) of 5.14 vs. 22.70 for random guessing. Chain-of-thought gave P-C 12.94.
  - Column meanings, as I recall them and not confirmed this session: P-C = both functions correct, P-V = both predicted vulnerable, P-B = both predicted benign, P-R = reversed.
- **CASTLE (arXiv 2503.09433, TASE 2025).** [unverified: search snippet] — [arXiv](https://arxiv.org/pdf/2503.09433); [author PDF](https://ssvlab.github.io/lucasccordeiro/papers/tase2025.pdf)
  - Setup: 250 compact C micro-benchmarks, 25 CWEs. v1 compared 11 SASTs and 11 LLMs. The later version compares 13 SASTs, 10 LLMs, and 2 formal verifiers.
  - LLMs do well on small snippets, but "accuracy declines and hallucinations increase as code size grows."
  - Per-tool scores were not retrieved.
- **RealVuln (arXiv 2604.13764, Apr 2026).** Written by Kolega.Dev, a vendor of one evaluated scanner. [unverified: search snippet] — [arXiv](https://arxiv.org/abs/2604.13764)
  - Setup: 15 scanners (3 rule-based SAST, 10 general LLM configurations, 2 security-specialized), 676 hand-labeled vulnerabilities plus 120 false-positive traps, 26 intentionally vulnerable Python repos.
  - Claude Sonnet 4.6 had the highest F1 at 60.9. Kolega.Dev was second at 52.4.
  - Main ranking uses F3, which weights recall 9x.
  - Repos are small educational/CTF code, so results may not transfer to production apps.
- **Semgrep's test of Claude Code and Codex (Sept 2025).** Vendor: Semgrep sells SAST. [unverified: search snippet] — [Semgrep blog](https://semgrep.dev/blog/2025/finding-vulnerabilities-in-modern-web-apps-using-claude-code-and-openai-codex); [IDOR follow-up](https://semgrep.dev/blog/2025/can-llms-detect-idors-understanding-the-boundaries-of-ai-reasoning)
  - Setup: 11 open-source Python web apps.
  - Claude Code: 46 findings, 14% true positives (86% false positives).
  - Codex: 21 findings, 18% true positives (82% false positives).
  - IDOR: Claude 13 of 59 correct (22%); Codex 0 of 5 in the first study, 2 of 44 (4.5%) in the follow-up.
  - Injection classes (SQLi, XSS, SSRF) were especially noisy.
  - False positives rose sharply when authorization lived in middleware or across files.
  - A later 2026 Semgrep post reports IDOR F1 of 39% for GLM 5.2 vs. 32% for Claude Code. That is a different setup and metric. [unverified] — [Semgrep 2026](https://semgrep.dev/blog/2026/we-have-mythos-at-home-glm-52-beats-claude-in-our-cyber-benchmarks)
- **Checkmarx Zero tests of Claude Code `/security-review` (2025).** Vendor: competitor. [unverified: search snippet] — [Checkmarx](https://checkmarx.com/zero-post/bypassing-claude-code-how-easy-is-it-to-trick-an-ai-security-reviewer/); [The Register](https://www.theregister.com/2025/09/09/ai_security_review_risks/)
  - It found simple XSS and an authorization bypass.
  - It dismissed a real pandas RCE as a false positive.
  - Splitting and obfuscating a payload defeated it.
  - The reviewer runs self-generated tests, which is itself a risk when it reviews untrusted PRs.
- **"Coding Agents Propagate Vulnerabilities in Code Bases" (arXiv 2611.11455).** [unverified: search snippet] — [arXiv](https://arxiv.org/pdf/2611.11455); [secondary summary](https://agentpatterns.ai/patterns/anti-patterns/vulnerability-propagation-from-existing-code/)
  - Frontier agents copy existing insecure patterns into new code. Prompting reduces this but does not prevent it.
  - When asked to review their own output, agents often recognize the flaw.
  - A secondary site gives about 69.9% self-recognition and a gap of 35.4 points in correct-and-secure output between secure and insecure analog code. Those figures are doubly unverified.

**Vendor tools (unreplicated claims)**
- **OpenAI Aardvark, Oct 2025, later folded into "Codex Security."** [unverified, vendor-relayed through secondary sources] — [secondary](https://sigintzero.com/blog/ai-security-claude-vs-openai); [secondary](https://www.cotool.ai/learn/what-is-a-defense-factory)
  - Claimed "92% detection rate on benchmark repositories" and 10 CVEs found.
  - Described workflow: a threat model per repo, scanning each commit, then a sandbox attempt to trigger the bug before proposing a patch.
  - No independent replication found. In SecPRBench, Codex Security scored *below* direct review by the same model (see above).
- **Google Big Sleep.** [unverified: search snippet] — [secondary summary](https://sigintzero.com/blog/ai-security-claude-vs-openai)
  - Found an exploitable SQLite stack buffer underflow in late 2024; Google called it "highly experimental."
  - Found CVE-2025-6965 (SQLite) in July 2025 before exploitation.
  - These are anecdotal finds with no precision/recall reported.
- **Anthropic.**
  - Claude Code `/security-review` was added in Aug 2025.
  - "Claude Code Security" launched as a research preview on Feb 20, 2026.
  - No vendor precision/recall figures were retrieved.
  - [unverified: search snippet] — [DevOps.com](https://devops.com/claude-code-security-finds-the-bugs-that-static-analysis-cant-and-wall-street-noticed/); [CSIS](https://www.csis.org/blogs/strategic-technologies-blog/ai-driven-code-analysis-what-claude-code-security-can-and-cant-do)

### Inferences
- **Context changes the picture.** Function-only benchmarks (PrimeVul, SecLLMHolmes) are pessimistic. Agentic review with repository context on real introducing commits (SecPRBench) reaches 55–78% recall for frontier models. Recall without precision cannot justify trusting a "no findings" or "finding" verdict.
- **Expect false positives in the high double digits** on real web apps unless findings are validated (Semgrep's 82–86% figures).
- **Run the reviewer more than once.** The SecPRBench union (91.3% found by at least one model) vs. the best single model (78.1%), combined with SecLLMHolmes's non-determinism, suggests multiple runs or models raise recall. Each extra run also adds false positives, so a validation step (PoC or test) is needed.
- **The openPR "up to 68%" headline** likely restates the weakest model's miss rate (100 − 32.5 = 67.5%). This is my arithmetic, not a source's claim.
- **Security wrappers are not automatically better.** Codex Security scored lower and Defending Code higher than plain review with the same model. Measure them on your own corpus.

### Gaps
- The exact definition behind SecPRBench's 68% figure is not resolved: "wrong mechanism in the right file" vs. "did not search root-cause files." It needs the paper body; arxiv.org was blocked.
- No SecPRBench precision or false-positive rate on the paired *fixed* tasks was found, though the paired design should make one computable. Benign-change false positives are the key missing number.
- No independent evaluation of Aardvark/Codex Security, Big Sleep, or Claude Code Security on web-app (JS/TS/Python/Java) PRs was found, except Semgrep's vendor test and SecPRBench, which covers C/C++/Rust only.
- I did not retrieve CyberSecEval detection metrics (it measures generation, see §6), nor an NDSS 2025 LLM-precision figure of "23–65%" relayed by Apiiro.

---

## 2. SAST in CI: measured detection and false positives, and LLM triage of SAST findings

### Takeaway
On real (not synthetic) vulnerabilities, single SAST tools miss roughly half or more, and most warnings in changed code are irrelevant:
- ISSTA 2024: a warning in the vulnerable function for 52% of vulnerability-contributing commits (VCCs), with at least 76% of those warnings irrelevant.
- ISSTA 2022: 47–80% of real vulnerabilities missed.

LLM triage of SAST alerts reports large false-positive cuts (88–93%) with small recall loss, but only in self-reported preprints.

### Cited Findings
- **Charoenwet, Thongtanunam, Pham, Treude, "An Empirical Study of Static Analysis Tools for Secure Code Review," ISSTA 2024 (DOI 10.1145/3650212.3680313).** [unverified: search snippet] — [arXiv 2407.12241](https://arxiv.org/abs/2407.12241); [ISSTA page](https://2024.issta.org/details/issta-2024-papers/56/An-Empirical-Study-of-Static-Analysis-Tools-for-Secure-Code-Review)
  - Setup: 319 real vulnerabilities, 815 VCCs, 92 C/C++ projects. Tools: Cppcheck, CodeChecker, CodeQL, Flawfinder, Infer.
  - A single SAST warns in the vulnerable functions of 52% of VCCs.
  - At least 76% of warnings in vulnerable functions are irrelevant to the VCC.
  - 22% of VCCs go undetected because the rules don't cover them.
  - Combining tools reaches 78% detection at function level.
  - Prioritizing changed functions that carry SAST warnings improves precision by 12% and recall by 5.6%, and reduces Initial False Alarm by 13%.
  - Average runtimes: CodeChecker 213 s, CodeQL 306 s, Infer 456 s, Cppcheck about 45 min.
- **Lipp, Banescu, Pretschner, ISSTA 2022.** [unverified: search snippet] — [TUM PDF](https://mediatum.ub.tum.de/doc/1659728/1659728.pdf); [ISSTA listing](https://conf.researchr.org/details/issta-2022/issta-2022-technical-papers/20/An-Empirical-Study-on-the-Effectiveness-of-Static-C-C-Analyzers-for-Vulnerability-D)
  - Setup: 5 free/open-source and 1 commercial C analyzer; 27 projects, 1.15M LOC, 192 CVE-validated vulnerabilities.
  - The tools miss 47–80% of real vulnerabilities.
  - Combining tools brings misses to 30–69%, at the cost of about 15 points more functions flagged.
  - The tools do well on synthetic-bug benchmarks, which overstates real-world effectiveness.
- **Synthetic benchmarks overstate SAST.** RealVuln's authors make the same argument about the OWASP Benchmark (synthetic Java cases). In their Python benchmark the rule-based SAST tier ranked below LLM scanners. Vendor-authored. [unverified] — [arXiv 2604.13764](https://arxiv.org/abs/2604.13764)
- **LLM triage of SAST alerts (all self-reported preprints).** [unverified: search snippet]
  - SAST-Genius, Semgrep plus a fine-tuned LLM, on 25 projects. — [arXiv 2509.15433](https://arxiv.org/pdf/2509.15433)
    - Precision 89.5%, vs. 35.7% for Semgrep alone and 65.5% for GPT-4.
    - False positives drop from 225 to 20.
    - Triage time drops 91%.
  - QASecClaw, a multi-agent filter on Semgrep: 88.6% fewer false positives at a 3.1% recall cost. — [arXiv 2605.01885](https://arxiv.org/pdf/2605.01885)
  - "Sifting the Noise," LLM agents on CodeQL alerts: up to 93.3% of false positives identified. Results depend strongly on the backbone model and the CWE. — [arXiv 2601.22952](https://arxiv.org/pdf/2601.22952)
  - ZeroFalse, 9 LLMs: reasoning models with CWE-specific prompts reduce false positives most reliably. Scale alone does not. — [arXiv 2510.02534](https://arxiv.org/html/2510.02534v1)
  - IRIS (GPT-4 plus CodeQL), as reported by SAST-Genius: about 5 points better false discovery rate and 28 more vulnerabilities found. — [arXiv 2509.15433](https://arxiv.org/pdf/2509.15433)

### Inferences
- In a per-PR gate, SAST gives cheap, deterministic, reproducible evidence for pattern-shaped bugs (injection sinks, dangerous APIs, path traversal, SSRF). A clean SAST run is weak evidence of absence: the C/C++ studies show 22% of VCCs fall outside the rules entirely.
- **Diff-scoping helps.** Scoping SAST to changed functions measurably improved precision (ISSTA 2024), which fits PR-time gating.
- **LLM triage is the best-supported role for an LLM next to SAST:** it filters alerts and does not decide alone. The recall loss (about 3% in QASecClaw) must be measured locally.

### Gaps
- I found no independent, peer-reviewed measurement of Semgrep, CodeQL, SonarQube, Bandit, or ESLint-security detection and false-positive rates on real web-app (JS/TS/Python/Java) vulnerabilities in PRs. The ISSTA studies are C/C++.
- No independent replication of the LLM-triage false-positive numbers was found.

---

## 3. Dependency and supply-chain scanning: reachability and noise

### Takeaway
Package-level software composition analysis (SCA), such as npm audit or Dependabot, is mostly noise for exploitability. A peer-reviewed NDSS 2026 study finds 68.28% of package-level "impacts" in npm are unreachable at function level. Vendor figures are higher (about 98% unreachable in a Semgrep case study). Reachability tools themselves warn that "unreachable" is not a safety guarantee.

### Cited Findings
- **NDSS 2026 (paper F1902, Zhang et al.).** [unverified: search snippet] — [NDSS PDF](https://www.ndss-symposium.org/wp-content/uploads/2026-f1902-paper.pdf)
  - In the npm ecosystem, 68.28% of potential impacts found by package-level analysis are noise, because the vulnerable code is unreachable.
  - Their function-level method cuts npm audit false positives by 94%.
- **Semgrep (vendor).** Of 1,614 Dependabot alerts, only 31 (about 2%) were reachable. [unverified] — [Semgrep blog 2024](https://semgrep.dev/blog/2024/overrated-and-underperforming-transitive-reachability-analysis)
- **Socket (vendor).** Claims up to 35% false-positive reduction from package-level filtering, and that more than 80% of vulnerabilities are unreachable. It also says it is "intentionally conservative," and that phantom dependencies can be misclassified as unreachable. [unverified] — [Socket docs](https://docs.socket.dev/docs/static-reachability-analysis)
- **GitHub (Dependabot).** Reachability analysis is in public preview for JS/TS only (changelog dated 2026-10-28). The docs say an "Unreachable" verdict does not guarantee safety. [unverified] — [GitHub changelog](https://github.blog/changelog/2026-10-28-prioritize-dependabot-alerts-with-reachability-analysis/); [GitHub docs](https://docs.github.com/en/code-security/concepts/supply-chain-security/about-reachability-analysis-for-dependabot-alerts)

### Inferences
- **Per-PR rule:** block on *new* vulnerable dependencies (or upgrades) that a PR introduces and that are reachable. Report unreachable ones as advisory, not as proof of safety. A PR that adds a new caller can turn a previously unreachable advisory into a reachable one, so re-run reachability on every PR.

### Gaps
- No measurements of OSV-Scanner's own reachability or noise were found.
- No measured data on malicious-package (typosquat or compromised) detection rates at PR time were found.

---

## 4. Runtime security testing per PR: DAST, authorization tests, and broken access control

### Takeaway
Broken access control is #1 in OWASP Top 10 2021 and 2025. Static tools and generic DAST handle it poorly, because it is an *absence* of a check, and showing it requires comparing behavior across identities. The best evidence is a deterministic multi-identity test (user A tries B's object, a low role tries an admin action) added for each PR that touches an endpoint. Peer-reviewed measurement of DAST on access control is thin.

### Cited Findings
- **OWASP Top 10:2025, A01 Broken Access Control (#1).** [unverified: search snippet] — [OWASP A01:2025](https://owasp.org/Top10/2025/A01_2025-Broken_Access_Control/); [OWASP 2025 intro](https://owasp.org/Top10/2025/0x00_2025-Introduction/); [The Register](https://www.theregister.com/2025/11/11/new_owasp_top_ten_broken/)
  - Average incidence rate 3.73–3.74%; maximum 20.15%; 40 CWEs; 1,839,701 occurrences.
  - The often-quoted "100% of applications tested had some form" is the *max coverage* figure (average coverage 42.93%), not average prevalence.
- **Why static and DAST tools miss it.** These are vendor explanations, not measurements. [unverified, vendor] — [Snyk](https://snyk.io/blog/ai-coding-agents-broken-access-control/); [Apiiro](https://apiiro.com/?p=12975); [Endor Labs](https://www.endorlabs.com/learn/detecting-business-logic-flaws-and-idor-with-ai-sast)
  - Rule-based SAST cannot pattern-match a *missing* ownership check.
  - Catching IDOR requires correlating behavior across at least two authenticated sessions.
  - Static analysis does still cover the parts of A01 with traceable shapes, such as path traversal and SSRF.
- **LLM IDOR detection degrades when authorization spans files or middleware.** Claude Code had 22% true positives on IDOR (vendor test). [unverified] — [Semgrep IDOR](https://semgrep.dev/blog/2025/can-llms-detect-idors-understanding-the-boundaries-of-ai-reasoning)
- **DAST evidence (PeerJ CS 2025).** [unverified: search snippet] — [PeerJ cs-2821](https://peerj.com/articles/cs-2821); [PMC copy](https://pmc.ncbi.nlm.nih.gov/articles/PMC12190248)
  - Setup: 75 real web apps, 4 SAST and 5 DAST tools.
  - OWASP ZAP was the most effective DAST tool, including for broken access control, insecure design, and misconfiguration.
  - Per-category rates were not retrieved.
- **DAST on modern apps (Springer IJIS 2025).** Tested ZAP, Wapiti, w4af, and SCNR on Juice Shop and VulnerableApp. Scanners "struggle with scanning modern applications and detecting vulnerabilities belonging to OWASP Top 10 categories." Cost did not correlate with effectiveness. [unverified] — [Springer s10207-025-01054-8](https://link.springer.com/article/10.1007/s10207-025-01054-8)
- **Multi-identity BOLA detection.** AuthProbe (arXiv 2607.20574) is a specification-driven, multi-identity detector for broken object-level authorization. Related work includes MACE and BolaRay. [unverified] — [arXiv 2607.20574](https://arxiv.org/pdf/2607.20574)

### Inferences
- **Use authorization tests as per-PR proof.** For each new or changed endpoint or query, require a test matrix: anonymous, owner, other user of the same role, lower role, other tenant. The expected status and data are taken from the authorization policy, not from the code. This is deterministic, replayable evidence for the #1 category, which SAST, DAST, and LLM review each handle poorly.
- **Use DAST (ZAP baseline/API scan) against a preview deployment** as a cheap net for misconfiguration and headers. Do not count a clean DAST run as evidence about authorization.

### Gaps
- No peer-reviewed study was found that measures per-PR authorization-test effectiveness, or what share of access-control bugs static tools miss, on real web apps.
- PeerJ's per-category DAST numbers were not retrieved.

---

## 5. Security in human and AI code review

### Takeaway
Human code review rarely raises security issues: about 1% of Chromium review comments. It systematically misses language-specific and domain-specific flaws. Reviewers do raise a broad range of weakness types when they engage (35 of 40 categories in OpenSSL/PHP).

### Cited Findings
- **di Biase et al., Chromium (2016).** Security issues are raised in about 1% of reviewer comments. Reviews mostly miss language-specific (C++, buffer overflow) and domain-specific issues. [unverified: search snippet] — [TU Delft report](https://zenodo.org/records/1685674/files/TUD-SERG-2016-019.pdf); [TU Delft record](https://research.tudelft.nl/en/publications/a-security-perspective-on-code-review-the-case-of-chromium)
- **Paul, Turzo, Bosu (ICSE 2021), Chromium OS case-control study.** 516 reviews that caught security defects vs. 374 where defects escaped. The study analyzes which defect categories are missed. Percentages were not retrieved. [unverified] — [arXiv 2102.06909](https://ar5iv.labs.arxiv.org/html/2102.06909)
- **Charoenwet et al., OpenSSL and PHP.** [unverified] — [arXiv 2311.16396](https://arxiv.org/html/2311.16396v2)
  - Corpus: 135,560 review comments.
  - Security concerns were raised in 35 of 40 weakness categories.
  - In OpenSSL, 188 concerns came from 202 comments across 164 PRs.
  - Authentication/privilege issues were the most common; crypto and RNG issues were also frequent.
- **OpenStack and Qt.** A security-defect detection study exists. — [arXiv 2307.02326](https://arxiv.org/html/2307.02326v1)
  - Figures were not retrieved.
- **AI review:** see §1 (SecPRBench, Semgrep, Checkmarx).
- **Earlier repo notes (not re-verified):** SWR-Bench shows automated reviewers recall a minority of human-raised issues. — [arXiv 2509.01494](https://arxiv.org/abs/2509.01494)

### Inferences
- Human review alone is not a security control with measurable recall. LLM review on real introducing commits reaches a few tens of percent recall at best, so either can be one layer but not the gate.

### Gaps
- No measured study was found on the effect of security checklists on code-review detection rates.
- No Microsoft-internal measurements were found.

---

## 6. Security of AI-generated code (base rates)

### Takeaway
Across independent and vendor studies, about 25–45% of LLM-generated code samples are insecure on security-relevant tasks. About half of functionally correct backends are exploitable (BaxBench). Users with an assistant wrote less secure code and were *more* confident in it.

### Cited Findings
- **Pearce et al., "Asleep at the Keyboard?" (IEEE S&P 2022).** 89 CWE scenarios produced 1,689 Copilot programs; about 40% were vulnerable. [unverified: search snippet] — [arXiv 2108.09293](https://arxiv.org/abs/2108.09293)
- **Perry et al., "Do Users Write More Insecure Code with AI Assistants?" (CCS 2023).** [unverified] — [arXiv 2211.03622](https://arxiv.org/html/2211.03622)
  - Participants using codex-davinci-002 wrote significantly less secure code.
  - They were more likely to believe their code was secure.
  - Participants who trusted the AI less and reworked their prompts produced fewer vulnerabilities.
- **BaxBench (Vero et al., ICML 2025).** [unverified] — [arXiv 2502.11844](https://arxiv.org/abs/2502.11844); [PMLR](https://proceedings.mlr.press/v267/vero25a.html)
  - Setup: 392 backend tasks (28 scenarios across 14 frameworks), with functional tests plus end-to-end exploits.
  - The best model (o1) was about 62% correct.
  - About half of correct programs were exploitable.
  - Flagship models produced correct *and* secure code no more than about 35% of the time.
- **CyberSecEval (Meta, Dec 2023).** [unverified] — [arXiv 2312.04724](https://arxiv.org/abs/2312.04724); [CyberSecEval 3](https://arxiv.org/html/2408.01605v2)
  - The Insecure Code Detector uses 189 static rules covering 50 practices.
  - LLMs suggested vulnerable code about 30% of the time; CodeLlama-34b-instruct about 25%.
  - More capable coders were more prone to insecure suggestions.
  - CyberSecEval 3: Llama 3 models failed insecure-autocomplete cases about 31% of the time.
- **Veracode 2025 GenAI Code Security Report (vendor, 30 Jul 2025).** [unverified] — [Veracode press release](https://www.veracode.com/press-release/ai-generated-code-poses-major-security-risks-in-nearly-half-of-all-development-tasks-veracode-research-reveals/)
  - Setup: 80 tasks, more than 100 LLMs.
  - 45% of outputs had OWASP-Top-10-aligned vulnerabilities.
  - Failure rate on XSS (CWE-80) was 86%; on log injection (CWE-117), 88%.
  - Java exceeded 70%; Python, C#, and JS ranged 38–45%.
  - Security performance did not improve with newer models.
- **Agents propagate existing insecure patterns into new code** (§1, arXiv 2611.11455). SecureVibeBench also reports insecure output in reconstructed vulnerability-introducing scenarios. [unverified] — [arXiv 2509.22097](https://arxiv.org/pdf/2509.22097)

### Inferences
- **Assume a non-trivial base rate of security defects in AI-authored PRs.** Exploit-based checks (BaxBench style) are the stronger evidence than static rules (CyberSecEval style).
- **Prioritize per-PR checks on the weak classes:** injection/XSS output encoding and authorization.

### Gaps
- Newer (2026) frontier-model rates on BaxBench-style exploits were not retrieved.
- No measurement was found of the rate in real merged PRs, as opposed to benchmark tasks.

---

## Cross-cutting: combining LLM judgment with deterministic evidence (synthesis for the report writer)

These are inferences from the cited findings above. They are not source claims.

1. **Deterministic layer (always on, cheap, reproducible):**
   - Diff-scoped SAST (Semgrep/CodeQL)
   - Secrets scanning
   - Reachability-aware SCA on dependencies added or changed
   - Each is evidence of presence only, never proof of absence (SAST misses 22–80% per §2).
2. **Runtime proof for the categories static tools can't see:**
   - Multi-identity authorization tests for changed endpoints, with expected results from policy
   - Exploit or regression tests for injection sinks the PR touches
   - A ZAP baseline against a preview deployment
3. **LLM role A: triage.** Filter SAST/SCA noise (preprints report 88–93% false-positive cuts).
4. **LLM role B: hypothesis generator with repository context.**
   - It can catch a minority to a majority of real introducing changes (SecPRBench 32–78%).
   - Its precision on web apps can be poor (Semgrep's 82–86% false positives).
   - Require each LLM finding to come with a failing test or proof-of-concept before it blocks a merge, as Aardvark's sandbox-validation workflow does.
   - Several runs or models raise recall (SecPRBench's 91.3% union).
5. **Treat the reviewer as an attack surface.**
   - Obfuscation and prompt injection can bypass LLM security review.
   - Reviewers that execute code from untrusted PRs need sandboxing (Checkmarx).

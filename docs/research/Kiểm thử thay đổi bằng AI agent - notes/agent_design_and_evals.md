# Agent/skill design simplicity and agent-workflow evaluation

Research date: 2026-12-09. Access limits: cdn.openai.com, hamel.dev and arxiv.org could not be fetched from this session (DNS blocked). Findings for those sources come from search-engine summaries of the pages and are marked "(via search summary)". Anthropic pages (anthropic.com, platform.claude.com, code.claude.com) were fetched directly.

## (a) Deterministic code/tools vs prompts; avoiding over-engineered scaffolding; tool/interface design

### Takeaway
The guidance agrees on a few points. Start with the simplest design. Put anything that must always happen, or that is fragile, exact or computational, into code: scripts, hooks, validators and tools that are hard to misuse. Put judgment and heuristics into short instructions. Add scaffolding only when an eval shows a gap it closes. Rigid prompt logic, bloated tool sets and strict output contracts can hurt more than they help, and stronger models need less prescriptive engineering.

### Cited Findings
**Simplicity first (Anthropic, "Building effective agents", Dec 19 2024)**
- "we recommend finding the simplest solution possible, and only increasing complexity when needed." — [Anthropic](https://www.anthropic.com/engineering/building-effective-agents)
- Workflows "offer predictability and consistency for well-defined tasks"; agents fit "when flexibility and model-driven decision-making are needed at scale." — [Anthropic](https://www.anthropic.com/engineering/building-effective-agents)
- Frameworks "often create extra layers of abstraction that can obscure the underlying prompts"; "Incorrect assumptions about what's under the hood are a common source of customer error." — [Anthropic](https://www.anthropic.com/engineering/building-effective-agents)
- The three core principles are "Maintain simplicity in your agent's design," "Prioritize transparency by explicitly showing the agent's planning steps," and "Carefully craft your agent-computer interface (ACI) through thorough tool documentation and testing." — [Anthropic](https://www.anthropic.com/engineering/building-effective-agents)
- ACI: "plan to invest just as much effort in creating good agent-computer interfaces (ACI)"; "Poka-yoke your tools. Change the arguments so that it is harder to make mistakes." In the SWE-bench agent, "we changed the tool to always require absolute filepaths" after the model made relative-path errors. — [Anthropic](https://www.anthropic.com/engineering/building-effective-agents)

**Prompt "altitude" and minimal tools (Anthropic, "Effective context engineering for AI agents", Sep 29 2025)**
- The post names two failure modes. Too rigid: "engineers hardcoding complex, brittle logic in their prompts to elicit exact agentic behavior". Too loose: "vague, high-level guidance that fails to give the LLM concrete signals". Its aim is the "right altitude" between them. — [Anthropic](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)
- It warns against "bloated tool sets that cover too much functionality or lead to ambiguous decision points"; "If a human engineer can't definitively say which tool should be used in a given situation," an agent can't be expected to do better. It recommends "a minimal viable set of tools." — [Anthropic](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)
- "smarter models require less prescriptive engineering, allowing agents to operate with more autonomy"; "do the simplest thing that works" stays the core advice. — [Anthropic](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)
- Just-in-time context: agents "maintain lightweight identifiers" (paths, queries) and load data at runtime instead of preloading it. — [Anthropic](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)

**Code vs instructions in Skills (Anthropic, Agent Skills blog Oct 16 2025; Skill authoring best practices doc)**
- "many applications require the deterministic reliability that only code can provide." Sorting by token generation is far costlier than running a sort algorithm. Skills "can also include code for Claude to execute as tools at its discretion." — [Anthropic blog](https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills)
- "keep the core of the skill lean"; progressive disclosure is "the core design principle." — [Anthropic blog](https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills)
- "Default assumption: Claude is already very smart. Only add context Claude doesn't already have." The doc suggests asking of each paragraph: "Does this paragraph justify its token cost?" — [Skill best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)
- Degrees of freedom: "Match the level of specificity to the task's fragility and variability." High freedom (text) fits when "Multiple approaches are valid." Low freedom (exact scripts) fits when "Operations are fragile and error-prone / Consistency is critical." The doc's analogy is a "Narrow bridge with cliffs on both sides" versus an "Open field with no hazards." Its example of a high-freedom task is code review. — [Skill best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)
- Utility scripts "Are more reliable than generated code / Save tokens / Ensure consistency"; "Prefer scripts for deterministic operations." — [Skill best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)
- "Solve, don't defer": scripts should handle errors themselves rather than pass them to Claude. The doc also warns against "voodoo constants." — [Skill best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)
- Feedback loops: "Run validator → fix errors → repeat ... greatly improves output quality." Plan-validate-execute with a machine-checked intermediate file is advised for "Batch operations, destructive changes, complex validation rules, high-stakes operations." — [Skill best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)
- "Avoid offering too many options"; give one default with an escape hatch. Keep SKILL.md under 500 lines and references one level deep. — [Skill best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)

**Deterministic vs advisory enforcement (Claude Code best practices, current docs)**
- The docs split instructions into two kinds. Prompts, CLAUDE.md and skills are "Non-deterministic ... there's no *guarantee*". Hooks, deny rules and managed settings are "Deterministic: ... Claude Code applies this every time." — [Claude Code best practices](https://code.claude.com/docs/en/best-practices)
- "If you keep adding emphasis to a `CLAUDE.md` line and Claude still misses it, that's a sign the line belongs in a hook. The reverse holds too: if you have hooks for things that are only preferences, delete them and let Claude decide." — [Claude Code best practices](https://code.claude.com/docs/en/best-practices)
- "a hook is for a rule with *zero* exceptions"; "keep the enforced set small. Every hook and deny rule will occasionally fire when it shouldn't ... If you ever find yourself at forty of them, most are probably preferences." — [Claude Code best practices](https://code.claude.com/docs/en/best-practices)
- Current models are "very good" at reading code: "Claude already knows most of what you might be tempted to write down for it." The docs say to keep CLAUDE.md short. If a line is ignored, "adding IMPORTANT probably won't fix it." — [Claude Code best practices](https://code.claude.com/docs/en/best-practices)
- "Claude stops when the work looks done. If it has nothing to run that tells it whether the work actually *is* done, 'looks done' is all it has." The docs say to ask for evidence, meaning the command run and its output. — [Claude Code best practices](https://code.claude.com/docs/en/best-practices)
- On reviewers and over-engineering: "A reviewer that's asked to find problems will always find *something*. If you fix every finding, you end up with extra abstraction layers and tests for cases that can't happen." The docs advise telling it to "skip style." — [Claude Code best practices](https://code.claude.com/docs/en/best-practices)
- Subagents give "a fresh pair of eyes ... but not a smarter answer." A read-only reviewer subagent (`tools: Read, Grep, Glob`) has that limit "enforced by Claude Code rather than requested in a prompt." — [Claude Code best practices](https://code.claude.com/docs/en/best-practices)

**Tool design (Anthropic, "Writing effective tools for agents", Sep 11 2025)**
- Consolidation: tools can handle "multiple discrete operations (or API calls) under the hood". Namespacing "can help delineate boundaries". Tools should "return only high signal information". Use "pagination, range selection, filtering, and/or truncation". Parameters "should be unambiguously named". Small description edits "can yield dramatic improvements." — [Anthropic](https://www.anthropic.com/engineering/writing-tools-for-agents)

**SWE-agent ACI (Yang et al., 2024; NeurIPS 2024)**
- The edit command runs a linter and blocks syntactically invalid edits. Without a dedicated edit command, agents fall back to whole-file overwrites or sed, which are error-prone. Directory search lists only the files that match, because more context "proved to be too confusing for the model." A baseline agent without a tuned ACI does much worse. The paper reports 12.5% pass@1 on SWE-bench. (via search summary) — [SWE-agent ACI docs](https://princeton-nlp.github.io/SWE-agent/background/aci); [arXiv 2405.15793](https://arxiv.org/abs/2405.15793v3)

**Counterpoint: minimal harnesses now competitive**
- mini-swe-agent is about 100 lines of Python with bash as its only tool and no tool-calling interface. It reports >74% on SWE-bench Verified with frontier models; the figure is self-reported in the README. (via search summary) — [mini-swe-agent GitHub](https://github.com/SWE-agent/mini-swe-agent)
- Inference: SWE-agent's 2024 ACI gains came with weaker models. With stronger models, a bash-only harness reaches high scores. This fits the Bitter Lesson argument that "general methods that leverage computation are ultimately the most effective" (Sutton, 2019; quoted from memory, page not fetched) — [Sutton, The Bitter Lesson](http://www.incompleteideas.net/IncIdeas/BitterLesson.html)

**Multi-agent and harness simplicity (Cognition, Jun 12 2025)**
- "Don't Build Multi-Agents" (Walden Yan) argues that context engineering drives reliability. Principles 1 and 2, share full context and avoid conflicting implicit decisions, are "so critical, and so rarely worth violating, that you should by default rule out any agent architectures that don't abide by them." A follow-up post (Apr 22 2026) says a narrower pattern works: agents contribute intelligence while writes stay single-threaded. (via search summary) — [Cognition](https://cognition.ai/blog/dont-build-multi-agents); [Cognition follow-up](https://cognition.ai/blog/multi-agents-working)
- LangChain: "Multi-agent systems that primarily 'read' are easier than those that 'write'." (via search summary) — [LangChain](https://blog.langchain.com/how-and-when-to-build-multi-agent-systems)

**OpenAI "A practical guide to building agents" (2025)**
- The guide's first step is to "Set up evals to establish a performance baseline." It recommends prototyping with the most capable model and then trying smaller ones, starting with a single agent, and splitting into multiple agents only as tool count and complexity grow. (via search summary; PDF host blocked) — [OpenAI guide page](https://openai.com/business/guides-and-resources/a-practical-guide-to-building-ai-agents/); [PDF](https://cdn.openai.com/business-guides-and-resources/a-practical-guide-to-building-agents.pdf)

**Structured-output contracts: do they hurt reasoning?**
- Tam et al., "Let Me Speak Freely?" (EMNLP 2024 Industry; arXiv 2408.02442) found "declines in LLMs' reasoning abilities under format restrictions, with stricter constraints generally leading to greater performance degradation in reasoning tasks." The most relaxed method, NL-to-Format, which reasons in natural language first and formats afterward, "decouples content generation from format adherence." (via search summary) — [arXiv](https://arxiv.org/abs/2408.02442v3); [ACL Anthology](https://aclanthology.org/2024.emnlp-industry.91)
- This is contradicted by the dottxt rebuttal ("Say What You Mean", Will Kurt), which says structured generation does not hurt and can help when prompted properly ("the answer is a clear no"). Dylan Castillo partly replicated the rebuttal: structured output was as good or better for LLaMA3-8B, but this "did not hold for GPT-4o-mini". The effect appears to depend on the model and the prompt. (via search summary) — [dottxt](https://blog.dottxt.ai/say-what-you-mean.html); [Castillo](https://dylancastillo.co/posts/say-what-you-mean-sometimes.html)

### Inferences
- Rule of thumb from these sources: deterministic code for invariants, exact or computational steps, and zero-exception rules such as running tests or blocking writes. Short natural-language guidance for judgment-heavy work such as code review, bug hunting and risk assessment.
- For an agent that reviews or tests changes, require a strict schema only at the final machine-consumed boundary. Let the agent reason freely first and format afterward, as in NL-to-Format. Avoid forcing every intermediate step into rigid contracts.
- Every added rule, hook, checklist or reviewer pass should be justified by an eval failure it fixes. Scaffolding added "just in case" has documented costs: ignored instructions, false-positive hooks, and reviewer-driven over-abstraction.

### Gaps
- No controlled study found that directly measures heavy validation scaffolding in coding-agent workflows (as opposed to output formats). The evidence is practitioner guidance plus the format-restriction debate.
- The full OpenAI guide text and SWE-agent ablation numbers were not read directly because the hosts were blocked.

## (b) Evaluating and improving an agent workflow reliably

### Takeaway
Start with 20–50 tasks drawn from real failures. Grade outcomes, with code where possible, an LLM judge calibrated against humans where necessary, and humans sparingly. Run several trials per task and report pass@k or pass^k with error bars and paired comparisons. Keep a held-out set so prompt and skill edits do not overfit to the examples you iterated on. Error analysis, meaning reading transcripts, comes before building metrics.

### Cited Findings
**Anthropic, "Demystifying evals for AI agents" (Jan 9 2026)**
- "20-50 simple tasks drawn from real failures is a great start." — [Anthropic](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)
- pass@k "measures the likelihood that an agent gets at least one correct solution in k attempts". pass^k is "the probability that all k trials succeed." Example: a 75% per-trial rate gives roughly 42% pass^3. Use pass^k when consistency matters. — [Anthropic](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)
- Graders: code-based graders are fast, cheap and reproducible but brittle. Model-based graders are flexible but non-deterministic and need calibration against humans. Human graders are the gold standard but slow and expensive. Use deterministic graders where possible, LLM graders where necessary, and humans judiciously. — [Anthropic](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)
- "we run multiple trials to produce more consistent results." — [Anthropic](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)
- Capability evals start at a low pass rate. Regression evals should "have a nearly 100% pass rate." Capability tasks graduate into the regression suite. — [Anthropic](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)
- "grade what the agent produced, not the path it took"; give partial credit for multi-part tasks. — [Anthropic](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)
- You can't trust scores "unless you read the transcripts and grades from many trials." Shared state between trials can "artificially inflate performance." Graders should be "resistant to bypasses or hacks." Saturated evals only catch regressions. — [Anthropic](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)

**Anthropic, "Writing effective tools for agents" (Sep 11 2025)**
- "We relied on held-out test sets to ensure we did not overfit to our 'training' evaluations." "Avoid overly strict verifiers that reject correct responses." The post says to track runtime, number of tool calls and tokens, and to "Review the raw transcripts (including tool calls and tool responses)." — [Anthropic](https://www.anthropic.com/engineering/writing-tools-for-agents)

**Anthropic Skill best practices (eval-driven development)**
- "Create evaluations BEFORE writing extensive documentation." Steps: identify gaps by running without the skill, build three scenarios, measure a baseline without the skill, write minimal instructions, iterate against the baseline. The checklist asks for "At least three evaluations created" and testing with Haiku, Sonnet and Opus. — [Skill best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)
- The Claude A / Claude B loop: one instance writes the skill, a fresh instance uses it on real tasks, and you observe "Unexpected exploration paths," "Missed connections," and "Ignored content." — [Skill best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)

**Statistics (Anthropic, Evan Miller, "Adding Error Bars to Evals", Nov 2024)**
- Five recommendations: report the standard error of the mean (CLT); "cluster standard errors on the unit of randomization" (clustered SEs can be more than 3x naive SEs); "resampling answers from the same model several times" to reduce within-question variance; use a "paired-differences test" to "eliminate the variance in question difficulty"; and use power analysis to "calculate the number of questions that an eval should have." — [Anthropic](https://www.anthropic.com/research/statistical-approach-to-model-evals); [arXiv 2411.00640](https://arxiv.org/abs/2411.00640v1)
- The third-party `errorbars` package implements paired tests and exact McNemar tests for binary outcomes. (via search summary) — [PyPI](https://pypi.org/project/errorbars/)

**Practitioners: error analysis, binary labels, judge calibration**
- Hamel Husain and Shreya Shankar's FAQ (Jul 31 2025) calls error analysis the most important eval activity, reportedly 60–80% of development time. The minimum viable practice is to hand-read about 20–50 outputs after significant changes. A judge's raw agreement is misleading at low error rates, since an always-"Pass" judge scores 95% when 5% of cases are failures. Validate judges with TPR/TNR against human labels and scope each judge to one failure mode. (via search summary; host blocked) — [Hamel FAQ](https://hamel.dev/blog/posts/evals-faq/); [Pragmatic Engineer](https://newsletter.pragmaticengineer.com/p/evals)
- Eugene Yan recommends binary pass/fail labels because "Binary labels lead to faster and more consistent labels ... and make it easier to align our LLM-evaluators." He suggests aiming for 50–100 fail cases, avoiding a single "God Evaluator", and using one evaluator per dimension. He notes that off-the-shelf evals often barely correlate with application performance. (via search summary) — [Eugene Yan, Product Evals](https://eugeneyan.com/writing/product-evals/); [Eval process](https://eugeneyan.com/writing/eval-process/); [Task-specific evals](https://www.eugeneyan.com/writing/evals/)

**Seeded-bug / code-review benchmarks (recipes to borrow)**
- Qodo Code Review Benchmark 1.0: 1–3 functional bugs injected into each of 100 real merged PRs (race conditions, resource leaks, error handling), for 580 issues across 7 languages. Recall is the share of ground-truth issues found. Precision is the share of tool comments that match a ground-truth issue. Results are reported as F1. Qodo is a vendor, and most tools showed high precision with low recall. (via search summary) — [Qodo benchmark](https://qodo.ai/ai-code-review-benchmark/); [Qodo blog](https://qodo.ai/blog/how-we-built-a-real-world-benchmark-for-ai-code-review)
- CR-Bench (Mar 2026) uses real bugs and adds usefulness rate and signal-to-noise. It notes the tradeoff that agents "either prioritize precision and risk missing critical vulnerabilities, or prioritize recall at the cost of producing noisy ... feedback." (via search summary) — [arXiv 2603.11078](https://arxiv.org/html/2603.11078v1)
- Greptile's benchmark traces 50 historical bug-fix PRs back to the bug-introducing commit, so the bugs are real rather than seeded. Qodo itself says there is no standard AI code-review benchmark. (via search summary) — [Qodo glossary](https://www.qodo.ai/glossary/what-is-ai-code-review-benchmarks/)

### Inferences
Practical recipe for a small seeded-bug benchmark, synthesized from the sources above:
1. **Corpus.** Collect 20–50 real PRs or diffs from the target repo or repos. Into each, seed 1–3 bugs per PR drawn from observed failure classes: logic, boundary, error handling, concurrency, security, test gaps. Include some clean PRs with no seeded bug to measure false positives. Where possible, also mine historical bug-introducing commits, because seeded bugs may not resemble natural ones.
2. **Split.** Iterate on a dev set, keep about 30–50% as a held-out set you look at rarely, and refresh it over time. Report held-out results for every workflow or prompt change.
3. **Grading.** Matching a finding to a seeded bug is best done by code (file and line range plus bug ID) or by a narrowly scoped LLM judge validated with TPR/TNR against human labels. Record recall per bug class, precision as valid findings over all findings, false positives on clean PRs, wall time, tokens and tool calls.
4. **Trials.** Run k ≥ 3 trials per PR. Report per-bug detection rate, pass@k for "found at least once" and pass^k for "found every time," with SEM clustered by PR. Compare variants with paired differences on the same PRs, or McNemar for binary outcomes.
5. **Error analysis.** Read transcripts for misses and false positives before changing the workflow. Make one change at a time and require it to improve held-out paired results, not only the example that motivated it.
6. **Graduation.** Bugs caught reliably (pass^k near 1) move to a regression suite. Keep adding new real-world misses as capability tasks.

### Gaps
- No authoritative published standard was found for minimum trials or sample size for agent code-review evals. Power analysis from the error-bars paper is the principled route.
- Hamel's FAQ text and the Qodo/CR-Bench numbers were seen only through search summaries; the vendor-reported figures are unverified.
- No source quantified how far seeded bugs differ from natural bugs in detection difficulty for LLM reviewers.

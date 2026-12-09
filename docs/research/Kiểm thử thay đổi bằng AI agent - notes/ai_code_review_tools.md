# Architecture of AI code review tools and coding agents (PR review loop)

Research date: 2026-12-09. Network note: in this session only github.com / raw.githubusercontent.com and web search were reachable. Direct fetches of qodo-merge-docs.qodo.ai, aider.chat, arxiv.org, greptile.com, coderabbit.ai, docs.coderabbit.ai, github.blog and princeton-nlp.github.io failed with DNS errors, so claims about those sources come from search-result summaries. They are marked "(via search summary)" and should be spot-checked. Star counts were read from GitHub repo pages on 2026-12-09. The GitHub API was blocked, so only some repos have counts.

## Q1. qodo-ai/pr-agent (PR-Agent): tools, prompt/token strategy, extra context, self-reflection

### Takeaway
PR-Agent is mostly deterministic preprocessing (diff parsing, file filtering, language prioritization, token-budgeted packing, ticket fetching), followed by a single LLM call per tool. Since v0.50–0.51, /improve has been folded into /review, and the separate self-reflection scoring call has been removed.

### Cited Findings
- Repo: https://github.com/qodo-ai/pr-agent, about 17.0k stars and 2.3k forks (seen 2026-12-09). Commands listed include /review, /describe, /ask, /similar_issue. After v0.50.0 "/improve was folded into /review", so /review now also emits code suggestions, fixes and committable suggestions — [GitHub README](https://github.com/qodo-ai/pr-agent)
- Self-reflection, old behavior: a follow-up model call in which /improve scored and re-ranked its own suggestions. Since v0.51, /improve runs /review, which does not make that call, and the old `pr_code_suggestions` scoring/reflection settings were removed — [self_reflection.md](https://raw.githubusercontent.com/qodo-ai/pr-agent/main/docs/docs/core-abilities/self_reflection.md)
- Older docs (mirrors) described self-reflection as removing invalid suggestions and scoring the valid ones, with results sorted by score. Suggestions scored 0 were dropped, and a user threshold was available via `pr_code_suggestions.suggestions_score_threshold` (via search summary; secondary mirror) — [Gitee mirror](https://gitee.com/imlaji/pr-agent), [pr-agent docs (codium)](https://pr-agent-docs.codium.ai/core-abilities/)
- Compression, deterministic:
  - Binary and non-code files are excluded.
  - Files are grouped by language and ordered by how common the language is in the repo.
  - For large PRs, deleted files are collapsed into a single "deleted files" list, and deletion-only hunks are dropped.
  - Tokens are counted with tiktoken. Within each language, files are sorted by token count, largest first, and added until a buffer below the max is reached. The rest go in as "other modified files" (names only) up to a hard limit, and anything after that is skipped. Deleted files are added last if room remains.
  - [compression_strategy.md](https://raw.githubusercontent.com/qodo-ai/pr-agent/main/docs/docs/core-abilities/compression_strategy.md)
- Dynamic context:
  - Context is asymmetric. Defaults are `patch_extra_lines_before=5` and `patch_extra_lines_after=1` on top of git's 3 lines, giving 8 before and 4 after.
  - With `allow_dynamic_context=true`, the before-context extends up to the enclosing function or class, capped by `max_extra_lines_before_dynamic_context=10`.
  - `.md` and `.txt` files are skipped.
  - Stated rationale: "larger context can overwhelm the model and bury the actual changes", quality drops as context grows, and cost and latency rise.
  - [dynamic_context.md](https://raw.githubusercontent.com/qodo-ai/pr-agent/main/docs/docs/core-abilities/dynamic_context.md)
- Ticket context:
  - Sources: GitHub/GitLab Issues, Jira Cloud, Asana, Linear and Azure DevOps.
  - Links are detected in the PR title, description and branch name.
  - Fetched: title, description, labels, acceptance criteria (Jira custom fields / ADO) and GitHub sub-issues. Images are not fetched.
  - /review runs a ticket compliance check on by default: Fully / Partially / Not Compliant / "PR Code Verified" (code meets the requirement but needs manual testing, e.g. UI). Disable with `require_ticket_analysis_review=false`.
  - [fetching_ticket_context.md](https://raw.githubusercontent.com/qodo-ai/pr-agent/main/docs/docs/core-abilities/fetching_ticket_context.md)
- The core-abilities docs folder also contains `metadata.md` and `agent_skills.md`, which were not read — [docs dir](https://github.com/qodo-ai/pr-agent/tree/main/docs/docs/core-abilities)

### Inferences
- PR-Agent's context beyond the diff is shallow and deterministic: enclosing scope plus tickets. It does not build a call graph. Bugs in callers or consumers outside the diff are therefore only caught if the model infers them from the hunk.
- Dropping the self-reflection call suggests the maintainers judged a second scoring pass not worth its cost and latency once the review prompt itself improved. This is inferred: no rationale was given.

### Gaps
- Exact prompt templates (the YAML prompts in `pr_agent/settings/*.toml`) were not read.
- The old self-reflection scale (0–10?) could not be confirmed from a primary source because qodo-merge-docs.qodo.ai was unreachable.
- No published effectiveness numbers were found for PR-Agent.

## Q2. Commercial reviewers: CodeRabbit, Greptile, Graphite Diamond, Ellipsis, Sourcery, Copilot code review

### Takeaway
Commercial reviewers converge on a hybrid design. Deterministic tools (linters, SAST/CodeQL, code-graph indexing) run first. An LLM or agent then gathers more context through tools. False positives are mainly reduced by learning from team feedback (thumbs, addressed or not) and by aggregation or verification steps, not by asking the LLM to self-rate severity. Most effectiveness numbers are vendor-reported.

### Cited Findings
- **CodeRabbit** (via search summary; vendor sources):
  - A dependency/code graph is built each time a review is triggered "to catch edge cases and breaking dependencies", and PRs and issues are indexed — [CodeRabbit blog: context engineering (Jul 2025)](https://coderabbit.ai/blog/context-engineering-ai-code-reviews)
  - Code Graph Analysis maps symbol definitions and references across the codebase and mines commit history for files that often change together (co-change). Available on the Lite tier and above — [docs: code graph analysis](https://docs.coderabbit.ai/integrations/code-graph-analysis)
  - The architecture page says CodeRabbit "orchestrates an entire system for every single review" rather than sending the diff to an LLM in one prompt — [docs: architecture](https://docs.coderabbit.ai/overview/architecture)
  - Other context sources: linked Jira/Linear issues, past PRs, path-specific instructions, architecture standards, team "learnings" — [CodeRabbit blog: massive codebases](https://www.coderabbit.ai/blog/how-coderabbit-delivers-accurate-ai-code-reviews-on-massive-codebases)
  - A third-party write-up claims CodeRabbit avoids chunk/embed/retrieve RAG in favor of a per-review structural graph. This is commentary, not official — [The AI Engineer substack](https://theaiengineer.substack.com/p/how-coderabbit-actually-works)
  - The archived open-source predecessor is coderabbitai/ai-pr-reviewer. Its star count was not retrieved.
- **Greptile** (vendor blog, Dec 2024, via search summary):
  - An internal analysis of bot comments found about 19% good, 2% incorrect and 79% nits.
  - Few-shot prompting did not fix it. An LLM-as-judge severity filter also failed: "LLMs are poor evaluators of comment severity", and what counts as a nit varies by team.
  - What worked: embedding past comments that developers addressed, upvoted or downvoted into a per-team vector DB, then filtering new comments by similarity to those clusters.
  - Vendor claim: within two weeks, address rate rose from 19% to 55+%.
  - [Greptile: How to Make LLMs Shut Up](https://www.greptile.com/blog/make-llms-shut-up), [ZenML LLMOps summary](https://www.zenml.io/llmops-database/improving-ai-code-review-bot-comment-quality-through-vector-embeddings)
  - Current docs: Greptile compares the first and last commit of each PR to infer which comments were addressed, and also uses thumbs reactions — [Greptile docs: nitpicks](https://www.greptile.com/docs/how-greptile-works/nitpicks)
  - Greptile runs its own benchmark and claims an 82% catch rate vs Graphite's 6%. Vendor-run; false positives do not count against catch rate — [Greptile benchmarks](https://www.greptile.com/benchmarks.md)
- **Graphite Diamond** (vendor, via search summary):
  - Graphite's guide claims a 5–8% false-positive rate, with no methodology given — [Graphite guide](https://graphite.com/guides/ai-code-review-false-positives)
  - An AI Engineer World's Fair 2025 talk claims a downvote rate below 4% (denominator unspecified). It says about 50% of human review comments lead to changes vs a 52% within-PR action rate for Diamond — [AI Engineer talk](https://www.ai.engineer/talks/TswQeKftnaw-ai-powered-entomology-lessons-from-millions-ai)
- **Sourcery / Ellipsis:** No vendor acceptance or false-positive numbers were found.
  - A small 2025 trial of 8 tools rated Sourcery as having the most false alarms. The author later said a bug was fixed. Ellipsis got 2 stars for low detection. Anecdotal — [BlueDot blog](https://blog.bluedot.org/p/best-ai-code-review-tools-2025)
- **GitHub Copilot code review** (vendor, via search summary):
  - October 2025 public preview: "blends LLM detections and tool calling with deterministic tools like ESLint and CodeQL". Tool calling gathers broader project context — [GitHub changelog 2025-10-28](https://github.blog/changelog/2025-10-28-new-public-preview-features-in-copilot-code-review-ai-reviews-that-see-the-full-picture/)
  - November 2025: a repository rule toggles CodeQL, ESLint and PMD. CodeQL is on by default, ESLint off — [changelog 2025-11-20](https://github.blog/changelog/2025-11-20-linter-integration-with-copilot-code-review-now-in-public-preview/)
  - March 2026: GA on an agentic tool-calling architecture, claiming lower noise — [changelog 2026-03-05](https://github.blog/changelog/2026-03-05-copilot-code-review-now-runs-on-an-agentic-architecture/)
  - Multiple agents' findings are deduplicated and false positives removed. GitHub compared majority voting with "agentic aggregation" and found aggregation costlier but higher quality in their experiments — [GitHub blog: More agents, fewer blind spots](https://github.blog/ai-and-ml/github-copilot/more-agents-fewer-blind-spots-inside-github-copilot-code-review/)
  - Unverified third-party numbers: 56.5% precision and 36.7% recall — [Morph guide](https://www.morphllm.com/copilot-code-review)
- Industry baselines for tolerable noise:
  - Google Tricorder kept analyzers only while their effective false-positive rate was under 10%.
  - Coverity (2010) said a false-positive rate above 30% causes problems.
  - Both cited secondarily in [Graphite guide](https://graphite.com/guides/ai-code-review-false-positives) (via search summary).

### Inferences
- "Address rate" or "action rate" (the comment led to a code change before merge) is the de facto effectiveness metric. The vendor-claimed range is roughly 50–55%, comparable to human comments at about 49–50% per Graphite. None of these numbers is independently audited.
- Converging pattern:
  1. Deterministic analyzers first.
  2. Graph or co-change retrieval for out-of-diff context.
  3. LLM or agent judgment.
  4. Aggregation or dedupe.
  5. A team-specific learned filter.

### Gaps
- No primary-source acceptance numbers for CodeRabbit, Ellipsis or Sourcery.
- Diamond's internal architecture was not found.
- No independent benchmark that measures both precision and recall across tools.

## Q3. Deterministic pipelines: reviewdog, Danger

### Takeaway
reviewdog and Danger show the pure-deterministic pattern. Run existing linters or rules, filter results to the diff, and post as review comments or check annotations, non-blocking by default. This is the cheap, zero-hallucination layer that the AI tools now also run, as Copilot does with CodeQL and ESLint.

### Cited Findings
- reviewdog, about 9.8k stars (seen 2026-12-09) — [GitHub](https://github.com/reviewdog/reviewdog):
  - Takes any linter's output and "filter[s] results by diff".
  - `-filter-mode` options:
    - `added` (default): only added or modified lines
    - `diff_context`: changed lines ±N
    - `file`: anywhere in changed files
    - `nofilter`
  - Reporters: github-pr-review, github-pr-check, github-annotations, gitlab-mr-discussion, gerrit-change-review, bitbucket-code-report, local and others.
  - `-fail-level=none` is the default, so it exits 0 even when it finds issues. With `any/info/warning/error` it exits 1.
- Danger (danger-js), about 5.5k stars (seen 2026-12-09) — [GitHub](https://github.com/danger/danger-js):
  - "Runs after your CI, automating your team's conventions surrounding code review".
  - Example rules: enforce CHANGELOG updates, require Jira/Trello links, require labels, flag anti-patterns, warn when specific files change. There is a plugin system.

### Inferences
- The "post only on changed lines" default (`added`) suppresses pre-existing noise, but it also hides bugs in unchanged callers. `diff_context` and `file` widen the net at the cost of noise.
- Danger-style "when file X changes, also require Y" rules are a cheap deterministic way to catch out-of-diff coupling, e.g. "migration changed → seed/reset script must change".

### Gaps
- Original Ruby danger/danger star count not retrieved.

## Q4. Coding agents: Aider, SWE-agent, OpenHands, Sweep (tool design, context retrieval)

### Takeaway
The strongest lessons are about interface design. Use compact structural maps (Aider), small windowed, guarded tools (SWE-agent ACI), and increasingly very simple bash-only agents (mini-SWE-agent). Lexical or agentic search is often favored over pure embedding RAG.

### Cited Findings
- **Aider** repo map (blog 2023-10-22):
  - tree-sitter (via py-tree-sitter-languages) parses ASTs to extract definitions (functions, classes, types) and where they are referenced.
  - Ranking uses a "graph ranking algorithm" on a graph where "each source file is a node and edges connect files which have dependencies".
  - The budget is `--map-tokens`, default 1k, and it is expanded when no files are in the chat. Identifiers that are referenced often rank higher.
  - It replaced ctags because tree-sitter gives full signatures and installs via pip.
  - [aider repomap post](https://raw.githubusercontent.com/Aider-AI/aider/main/aider/website/_posts/2023-10-22-repomap.md), [repomap docs](https://raw.githubusercontent.com/Aider-AI/aider/main/aider/website/docs/repomap.md)
  - The source says only "graph ranking algorithm". PageRank (in the code) was not confirmed in the fetched text.
  - Star count not retrieved.
- **SWE-agent**, about 21.0k stars (seen 2026-12-09), NeurIPS 2024, Princeton/Stanford — [GitHub](https://github.com/SWE-agent/SWE-agent):
  - The README says mini-SWE-agent has "superseded SWE-agent", matching its performance "while being much simpler". It reaches 65% on SWE-bench Verified "in 100 lines of python".
  - Design stance: "Simple & hackable", "leaves maximal agency to the LM".
- SWE-agent ACI lessons — [docs/background/aci.md](https://raw.githubusercontent.com/SWE-agent/SWE-agent/main/docs/background/aci.md):
  - "good ACI design leads to much better results".
  - A linter runs on every edit, and syntactically invalid edits are rejected.
  - The custom file viewer works best showing "just 100 lines in each turn".
  - Search lists only the files with matches, because more context per match "proved to be too confusing for the model".
  - Empty output becomes an explicit "Your command ran successfully and did not produce any output."
  - The paper's ablations ran on SWE-bench Lite (300 instances). Search results are capped (about 50). Secondary sources report that swapping summarized search for iterative search was among the largest drops. Exact numbers were not verified because arxiv.org was unreachable — [paper](https://arxiv.org/abs/2405.15793), [Towards AI summary](https://pub.towardsai.net/harness-engineering-how-interface-design-quietly-tripled-ai-coding-performance-swe-8f08e80eba9b)
- **Sweep** (2023 blog):
  - Pure RAG "would take a lot of luck" to surface the right files.
  - Vector search was combined with lexical TF-IDF (whoosh) plus n-grams so call patterns carry context.
  - [Sweep: AI code planning](https://docs.sweep.dev/blogs/ai-code-planning)
- Retrieval lessons from elsewhere (via search summary):
  - Augment found embedding retrieval was not the bottleneck, and agentic grep did well on SWE-bench — [jxnl.co, Sep 2025](https://jxnl.co/writing/2025/09/11/why-grep-beat-embeddings-in-our-swe-bench-agent-lessons-from-augment/)
  - Sourcegraph's analysis of 1,281 agent runs found grep cannot tell definitions from call sites, mocks or docs, and common names flood results — [Sourcegraph blog](https://sourcegraph.com/blog/why-coding-agents-fail-large-codebases)

### Inferences
- For a review loop, the transferable patterns are:
  - a compact symbol map ranked by references
  - bounded, explicit tool outputs
  - guardrails on writes (lint before accepting)
  - a preference for few, simple tools over elaborate frameworks

### Gaps
- OpenHands (All-Hands-AI/OpenHands): no architecture source or star count retrieved in budget.
- Sweep's later status and any post-mortem were not found.
- Aider and OpenHands star counts are missing.

## Q5. Catching bugs outside the diff; over-engineering vs simplicity; reported failure modes

### Takeaway
Out-of-diff bugs are addressed by three things:
1. Symbol definition and reference graphs (CodeRabbit, Aider).
2. Co-change history (CodeRabbit).
3. Agentic tool calls that let the model fetch callers on demand (Copilot GA 2026, SWE-agent-style tools).

Diff-only filtering (reviewdog `added`) and enclosing-scope context (PR-Agent) do not reach them. On simplicity, the SWE-agent maintainers themselves moved to a roughly 100-line agent.

### Cited Findings
- Definitions/references plus co-change history are used to find related files — [CodeRabbit code graph docs](https://docs.coderabbit.ai/integrations/code-graph-analysis) (via search summary)
- Copilot uses tool calling to "understand how your changes fit within the broader project architecture" — [GitHub changelog 2025-10-28](https://github.blog/changelog/2025-10-28-new-public-preview-features-in-copilot-code-review-ai-reviews-that-see-the-full-picture/) (via search summary)
- PR-Agent extends context only to the enclosing function or class, capped at 10 lines, explicitly to avoid burying the change — [dynamic_context.md](https://raw.githubusercontent.com/qodo-ai/pr-agent/main/docs/docs/core-abilities/dynamic_context.md)
- Simplicity: mini-SWE-agent at about 100 lines matches SWE-agent and reaches 65% on SWE-bench Verified — [SWE-agent README](https://github.com/SWE-agent/SWE-agent). PR-Agent removed its self-reflection second pass — [self_reflection.md](https://raw.githubusercontent.com/qodo-ai/pr-agent/main/docs/docs/core-abilities/self_reflection.md)
- Reported failure modes:
  - Nit floods: 79% of comments were nits, and LLM self-judging of severity fails — [Greptile](https://www.greptile.com/blog/make-llms-shut-up)
  - Too much search context confuses the model — [SWE-agent ACI](https://raw.githubusercontent.com/SWE-agent/SWE-agent/main/docs/background/aci.md)
  - Large context degrades quality and raises cost — [PR-Agent dynamic context](https://raw.githubusercontent.com/qodo-ai/pr-agent/main/docs/docs/core-abilities/dynamic_context.md)
  - Grep ambiguity in large codebases — [Sourcegraph](https://sourcegraph.com/blog/why-coding-agents-fail-large-codebases)

### Inferences
- For shared routines (reset, seed, migrations, fixtures), no tool documents a specific mechanism. The general mechanisms that would catch them are reference graphs (who calls the changed function), co-change mining (files historically edited together) and Danger-style deterministic path rules. A practical design is:
  1. deterministic "changed symbol → list its references" plus co-change lookup
  2. feed that list to the LLM
  3. post only findings that survive a dedupe or learned filter
- The trend is from single-prompt (PR-Agent, 2023) to agentic tool-calling with deterministic analyzers (Copilot 2025–26, CodeRabbit). But the strongest effectiveness lever reported, Greptile's jump from 19% to 55%, came from a simple feedback-similarity filter, not from more model reasoning.

### Gaps
- No source found that measures how often AI reviewers catch out-of-diff bugs specifically.
- No public ablations of code-graph vs no-graph review quality.

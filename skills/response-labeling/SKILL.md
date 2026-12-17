---
name: response-labeling
description: Experimental. Turn recorded Claude Code sessions into a self-contained HTML page where the user labels agent steps (Ổn / Sai / Thừa / Bỏ sót, note, related skill), then exports labels as JSON for regression cases and skill fixes. Use when the user wants to hand-label real agent responses.
---

# Response Labeling (experimental)

Build a labeling page from real sessions; the human labels, the agent does not judge.

## Run

1. Pick 5–10 sessions: `~/.claude/projects/<project-key>/*.jsonl` (use `workflow-evaluation/extract_session_trace.py --list` to find them). Logs may hold secrets; the script redacts obvious ones only, so keep the output local and untracked.
2. `python3 -I scripts/build_labeling_page.py <files-or-dirs> --top 40 [--skill <name>] --out labeling.html`
3. Tell the user to open the page, label steps, and press Export JSON. Labels autosave in the browser.

## What a step is

One human prompt, the tool calls that followed (name, input, result, error flag), and the final assistant text. Steps are ranked by suspicion signals: the next user prompt corrects the agent, tool errors, repeated identical calls, a skill was involved. Only the top N are shown.

## After labeling

- Group non-"Ổn" labels by related skill and by cause; turn each group into one general principle for the skill, not a patch script.
- Keep the exported JSON as regression evidence; later it can calibrate an LLM judge.
- Do not commit logs or labels unless the user asks.

---
name: handoff
description: Use when the user asks to hand off, pass the work to a new session, or compact this conversation so another agent can continue. Writes one short handoff file for the next session to read, pointing to plans, PRs, issues and diffs instead of copying them. Manually invoked; it never edits project files.
disable-model-invocation: true
---

# Handoff

Compact this conversation into one file that a fresh session reads first and continues from.
Adapted from mattpocock/skills `handoff` (MIT).

## Steps

1. Create the file with `mktemp -t handoff-XXXXXX.md`, so it stays outside the repository. Write it there and nowhere else.
2. Write only what the next session cannot get from the repository or its tools: the goal, what is done, what is next, decisions taken and why, dead ends already tried, open questions, and anything it must not touch.
3. Point to existing artifacts instead of copying them: the plan, PR, issue, commit or file path, and the exact command that shows the current state. If `docs/plans/active/` has a plan for this work, name it first and say which step is current.
4. Add `Suggested skills`: the skills the next session should load, with a reason each.
5. If the user gave a focus for the next session, shape the file around it and drop the rest.
6. Give the user the file path and one line saying to start the next session with "read <path> and continue".

Do not paste diffs, logs or long code. Do not record secrets. Do not summarize what git history already says.

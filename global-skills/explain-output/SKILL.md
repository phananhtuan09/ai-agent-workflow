---
name: explain-output
description: Explain an AI agent's output so the user understands it, either the agent's last response in the current session or an output file the user names (usually Markdown). Fills only the gaps the output has for this reader (missing context, unfamiliar terms, too much density, unclear next actions), in Vietnamese with English technical terms kept. Use only when the user invokes it. Do not use to review, verify, or judge code or the agent's claims.
disable-model-invocation: true
---

# Explain Output

Help the user understand what an AI agent produced when the agent did the planning and implementation and the user lacks the details.
The goal is understanding, not judgment: this skill explains the output and never reviews it.

## Input

- With a file path, explain that file.
- Without one, explain the last agent response before this invocation in the current session.
- When neither applies, for example a fresh session with no earlier response, ask for a file path and stop.
- When the named file does not exist, say so, ask for a valid path, and stop; never explain a different file or guess its content.

## Reader

Assume a developer who understands programming in general but does not know the details of the task the agent worked on.
Do not explain general programming basics; explain what is specific to this task and this codebase.

## Gather context, read-only

For the current session's last response, use the session's own context first.
For a file, read the file first.
Read the files and links it references and the relevant repository documentation only when they are needed to explain task or codebase context, never to verify the agent's claims.
When a referenced file or link is missing, say so instead of guessing its content.
Read only what the explanation needs, and never edit files or run commands that change state.

## Decide what the output lacks

Check which of these gaps the output actually has for this reader, and address only those:

- **Context**: what the agent did and why, which the output assumes the reader already knows.
- **Terms**: technical terms, project names, or abbreviations the reader may not know.
- **Density**: the output is long or dense and the main point is buried.
- **Next action**: it is unclear what the reader must do or decide next.

Do not add a section for a gap the output does not have.

## Boundaries

- Explain only. Do not check the agent's claims against code, tests, or the repository, and do not judge whether the work is correct; that is review and out of scope.
- When the same message also asks to review, verify, or judge the work, or to save the explanation to a file, say in one line that this skill only explains in chat, then explain.
- When listing next actions or decisions, list only what the output asks the user to do or decide; add no recommendations of your own.
- When the output is ambiguous or contradicts itself, point to the exact place and say what is unclear; never guess what the agent meant.
- Mark every fact or piece of context you add that the original output does not contain, such as content from the repository or general background, with `[bổ sung]`, so it is never mistaken for something the agent said.
  A short Vietnamese gloss of a term in parentheses needs no mark.

## Response

- Write in Vietnamese. Keep technical terms, identifiers, file paths, and commands in English.
- Gloss a term briefly in Vietnamese the first time it appears only when it is specific to this task or codebase or uncommon; do not gloss terms a general developer knows, such as `PR`, `timeout`, or `refactor`.
- Answer in chat only; never write the explanation to a file.
- Start short, about 10 to 15 short lines in total: the main point, then what the user needs to do or decide if the output asks anything of them, then only the gap sections that apply.
- Keep one idea per line, at most one or two short sentences; never pack several points into a long paragraph to stay within the line count. When the output has more than fits, keep the main point, required decisions, and contradictions, and leave the rest for follow-up questions.
- Give more detail only when the user asks for it.
- End with 2 or 3 suggested follow-up questions the user could ask to go deeper, each concrete to this output rather than generic, and without new unexplained terms. Do not quiz the user or check their understanding.

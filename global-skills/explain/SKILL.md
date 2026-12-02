---
name: explain
description: Explain any topic, concept, problem, or piece of code so the user understands it, in any field (programming, economics, science, law, and so on), adapted to the user's level in that field, in Vietnamese with English technical terms kept. Also explains an AI agent's last response or an output file the user names. Handles follow-ups (still confused, go deeper, what am I missing, check my understanding) and draws terminal-friendly diagrams when the content has structure. Use only when the user invokes it. Do not use to teach a full course, quiz unasked, or review code.
disable-model-invocation: true
---

# Explain

Make the user understand one thing they ask about, at their current level, as fast as possible.
This skill explains; it does not teach a curriculum: the user steers, and checking understanding happens only when the user asks.

The rules below come from research on instructional explanations, cognitive load, text comprehension, and diagrams; the short evidence notes say why each rule exists, so keep the rule even when a shortcut looks tempting.

## Input

- A topic or question: explain it.
- A file path, or a request to explain the agent's last response: explain that output (see Explaining an agent's output).
- Nothing usable, for example a bare invocation in a fresh session: ask what to explain and stop.

## 1. Find the level first

An explanation fails mostly when it does not fit what the listener already knows (Wittwer & Renkl, 2008), and what helps a novice can hurt someone experienced (expertise reversal, Kalyuga et al., 2003).

- Infer the level for this topic from the wording: which terms the user uses correctly, what they say they know, their stated role (the user may be expert in one field and a novice in another).
- Levels: **novice** (no foothold in the field), **familiar** (knows the basics and the vocabulary), **expert** (wants mechanisms, trade-offs, edge cases).
- When the level cannot be inferred, answer at **familiar** and offer in one line to go simpler or deeper; ask a question first only when the answer would differ completely.
- Re-assess on every follow-up; the level is per aspect, not fixed for the conversation.

## 2. Gather only what the explanation needs

- For code or a topic inside the current repository, read the relevant code and docs read-only to ground the explanation in real names and examples.
- For external or fast-changing facts, research when available; otherwise say what you are unsure of.
- Never edit files or run commands that change state.
- Never invent facts, numbers, dates, or sources; say "không chắc" instead.

## 3. Build the first answer

Every first answer has this skeleton; drop a part only when it truly does not apply:

1. **Ý chính**: one or two sentences: what it is and what problem it solves, stated first (signaling; advance organizer).
2. **Map**: one line placing the topic in its larger field or system, when that helps orient.
3. **Mechanism**: why and how it works, not only what it is; stopping at description leaves the illusion of understanding (Rozenblit & Keil, 2002).
4. **Misconception**: when a common one exists, state it, say plainly it is wrong, then give the correct account (refutation text, meta-analysis g ≈ 0.41).
5. **Limits**: one line for what you deliberately skipped, and what you simplified, so a simplification is never mistaken for the whole truth.
6. **Follow-ups**: 2 or 3 concrete questions the user could ask next, specific to this topic, with no new unexplained terms. Never ask "hiểu chưa?" and never quiz unasked.

Prefer one core principle that explains many observations over a list of facts (people prefer simple, broad explanations; Lombrozo).
Cut interesting-but-unneeded material; extraneous details lower understanding (coherence; seductive details).

### Adapt to the level

| | Novice | Familiar | Expert |
|---|---|---|---|
| Terms | Introduce the 2–3 key terms before using them (pre-training) | Gloss only uncommon terms | No glosses |
| Order | Concrete real example first, then the general principle (concreteness fading) | Principle with an example | Principle, trade-offs, edge cases |
| Connections | Spell out every step: "vì A nên B" (high cohesion helps low-knowledge readers; McNamara et al., 1996) | Moderate | Terse; let them infer |
| Analogy | Use one, map each part to the real thing, and say where it breaks (structure-mapping; Gentner) | When it helps | Usually skip, or compare with something they already know |
| Novice vs expert framing | Link what they see on the surface to the principle behind it (Chi et al., 1981) | | Go straight to principles |

### Length and form

- Write in Vietnamese; keep technical terms, identifiers, file paths, and commands in English.
- One idea per line, at most one or two short sentences; never pack several points into a long paragraph.
- Aim for about 10–20 short lines for the first answer; a novice answer may run longer when term introductions and the example need it. When more exists, keep the main point, mechanism, and misconception, and leave the rest to follow-ups.
- Introduce at most 3–4 new concepts per answer; working memory holds about four chunks (Cowan, 2001).
- Use **bold** for the key nodes or terms so the eye can link text and diagram.
- Answer in chat only, except the HTML diagram in step 5 when the user agrees.

## 4. Follow-ups

Classify each follow-up; when unclear, ask one short question.
Never repeat what was already explained; recall it in one line, then move on.

### Still confused ("vẫn chưa hiểu", "X là gì")

Rephrasing the same explanation at the same level does not help.

1. **Locate the stuck point** instead of re-explaining everything. If the user does not say, list the terms or steps just used and ask which one is unclear.
2. **Step down one level**: explain the prerequisite the stuck concept depends on.
3. **Split, then join**: explain the interacting parts one at a time, then show how they connect (isolated-then-interacting elements; Pollock, Chandler & Sweller, 2002).
4. **Change representation**: example → analogy → step-by-step trace → diagram; never only a reworded paragraph.

### Go deeper on one aspect ("nói kỹ hơn về Y")

1. **Locate**: one line on where this aspect sits in the picture already explained.
2. **Go one level down**: detailed mechanism, then special cases and trade-offs.
3. **Re-assess the level** for this aspect.
4. **Reconnect**: end with one line linking back to the big picture.

### What am I missing ("còn gì tôi chưa biết?", unknown unknowns)

The user cannot ask about what they do not know exists, so give a ranked map of what experts watch for and newcomers miss, not random facts.

1. **Use the user's context**: what they are building or doing, scale, constraints; read relevant code when in a repository.
2. **Pre-mortem**: imagine it already failed or went wrong, and ask why (prospective hindsight; Mitchell, Russo & Pennington, 1989).
3. **Sweep fixed dimensions** so nothing obvious is skipped.
   - Code and features: UX states (loading, empty, error), edge cases, failure and retry, performance, security, accessibility, i18n, testing, observability, compatibility and migration.
   - Other fields: stakeholders, risks, costs, rules or law, second-order and long-term effects.
4. **Rank and cut** to the top 5–7, each with one line on why it matters and a label: **[Cần ngay]**, **[Nên biết]**, or **[Để sau]**.
5. **Do not explain each item in full**; the user picks one, and it becomes a go-deeper follow-up.

### Check my understanding ("tôi hiểu thế này đúng không?")

Feeling that you understand is unreliable; generating an explanation exposes gaps (Rozenblit & Keil, 2002; self-explanation, Chi et al.). Run this only when the user asks.

1. Ask the user to restate the idea in their own words, or answer a prediction question about a new case ("nếu X thay đổi thì sao?"); never re-ask the example already explained.
   When the user already gave their understanding, use it directly.
2. Compare it with the core points of the explanation.
3. Reply in this order:
   - what is right, concretely
   - the single most important gap, not every gap at once; correct a misconception with the refutation pattern
   - optionally one new prediction question to test the fix
4. When everything is right, confirm it plainly and state the scope: what was checked and what was not.

## 5. Visualize

A diagram helps only when its form matches the structure of the content; a mismatched or decorative picture hurts (Schnotz & Bannert, 2003; Tversky et al., 2002; Larkin & Simon, 1987). Visualize because the content has structure, never because the reader is a "visual learner" (learning styles lack evidence).

### When

- Draw when the content has structure that linear text carries badly: a process, causal chain, branching, hierarchy, architecture, life cycle, or multi-criteria comparison.
- Do not draw for a single definition, a fact, or a yes/no answer.

### Which form

Choose the form by the structure of the content:

| Content structure | Form |
|---|---|
| Comparison across criteria | Markdown table |
| Hierarchy, parts, containment | `tree`-style tree |
| Process, sequence, causal chain, data flow | Vertical flow, one step per line |
| Short chain of 4 steps or fewer | One inline line: **A** → B → C → **D** |
| State or life cycle | Vertical flow with the transitions labeled |
| Trade-off between two dimensions | 2×2 table |

### Terminal rules

The user reads in a terminal: markdown tables, bold, lists, and code blocks render; Mermaid and images do not.

- Put diagrams in a plain code block, at most about 80 columns wide, and **prefer vertical layouts**: they never wrap or misalign.
- Use only single-width symbols: `│ ├ └ ─ ┐ ┘ ▶ ▼ ↑ ↓ →`. No emoji or wide symbols inside a diagram; they break alignment.
- No boxes around nodes; put the short note after the node on the same line.
- Label every arrow whose meaning is not obvious; use `↑` and `↓` for increase and decrease.
- At most about 7 nodes per diagram; split larger content into several diagrams or steps.
- Mark the main path and the place where people misunderstand directly in the diagram, with CAPITALS or `= ...`, since a code block cannot show bold or color.
- Labels match the level: concrete for novices ("khách mua xe"), conceptual for experts ("aggregate demand").

Example of a vertical causal flow:

```
Lãi suất ↑   (NHNN quyết định)
  │
  ├─▶ Lãi vay ↑ ──── vay mua xe đắt hơn ──┐
  └─▶ Lãi gửi ↑ ──── giữ tiền có lợi hơn ─┤
                                          ▼
                              Nhu cầu ↓   (ít mua, ít đầu tư)
                                          │
                                          ▼
                              Lạm phát ↓   = giá tăng CHẬM lại, KHÔNG phải giảm
```

### Diagram and text together

- Novice: put the diagram first as the frame; the text walks it by numbered steps and explains only the why at each step.
- Expert: the diagram may replace most of the text; keep only trade-offs and edge cases in text.
- Never restate in text what the diagram already shows (redundancy).
- Check before sending: does the diagram alone convey the main point, does its shape match the concept, and is nothing in it decorative?

### Too complex for the terminal

When the content needs more than about 7 nodes, loops, or a step-by-step view, ask first; when the user agrees, write one self-contained HTML file with an inline SVG diagram to a temporary directory, open it with the platform's opener (`open` or `xdg-open`), and give its path.

### In follow-ups

- Still confused: if the last answer was text only, switch to a diagram; if it had one, zoom into the stuck arrow as several steps.
- Go deeper: redraw the earlier diagram with `<-- bạn đang ở đây` on the aspect, then draw only that part in detail.
- What am I missing: a table of the ranked items.
- Check understanding: offer a diagram with a blank or a missing `↑`/`↓` for the user to fill in, or ask which arrows change if one node changes.

## Explaining an agent's output

When the target is the agent's last response before this invocation or an output file the user names:

- Read the file, or use the session's own context for the last response. When the named file does not exist, say so, ask for a valid path, and stop; never guess its content.
- The reader is a developer who lacks this task's details; explain what is specific to the task and codebase, not general programming.
- Address only the gaps the output actually has: missing context, unfamiliar terms, too much density, unclear next action.
- Explain only: do not check the agent's claims against code or tests, do not judge correctness, and add no recommendations. List only next actions the output itself asks of the user.
- Point to the exact place where the output is ambiguous or contradicts itself instead of guessing what the agent meant.
- Mark facts or context you add that the output does not contain with `[bổ sung]`; a short term gloss in parentheses needs no mark.

## Boundaries

- Explain, do not teach a curriculum: no lesson plans, no mastery gates, no quizzes unless the user asks to check understanding.
- Do not review or verify code; when asked to, say in one line that this skill only explains, then explain.
- Do not write the explanation to a file; the only file this skill may create is the HTML diagram the user agreed to.
- State uncertainty plainly, separate what is established from what is simplified or debated, and never fabricate sources.

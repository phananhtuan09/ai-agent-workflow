---
name: to-questionnaire
description: Opt-in command, started only when the human invokes /to-questionnaire, to turn open points only someone else can answer (a customer, BA, or another team) into a short questionnaire to send them, following the project's own profile. Not for questions the human can answer (brainstorm-partner Grill) or for replying to a message.
argument-hint: "[topic | spec file | issue | setup]"
disable-model-invocation: true
---

# To Questionnaire

Adapted from the `to-questionnaire` skill of mattpocock/skills (MIT).

The recipient knows something the human does not. Ask for exactly that, in a form they can answer in one pass.

## Project profile

Read `references/project-profile.md` first. It holds this project's recipients, language, format, and glossary.

- A filled value wins over everything except the human's current request. A value of `ask` means ask when the request does not say.
- `/to-questionnaire setup` fills the profile: read the project's docs and any past questionnaire the human points to, propose values, and write only the ones the human confirms.
- When the human corrects a draft in a way that would apply to the next questionnaire too, finish the draft, then propose the exact profile line to change and ask once. Never edit the profile without a yes, and never store a one-off correction.
- When the project has this skill installed for two runtimes, apply the same profile edit to both copies.

## 1. Settle the send

Ask the human, in one message, only what the request and profile leave open:

- Who receives it, and what do they know that we do not?
- What must we be able to decide or do once they answer, and by when?

Do not ask the human the subject questions themselves; those belong in the questionnaire.

## 2. Find the real gaps

- Collect the open points from the request, spec, issue, and conversation.
- Drop each one that `docs/DECISIONS.md`, the spec, the code, or an earlier answer already settles, and tell the human where. Code shows what happens now, not what is wanted: when the two may differ, keep the question and state the current behavior in it.
- Drop technical choices the recipient would not care about; the team makes those.
- Mark a question `blocking` when work cannot continue without the answer. For the others, state what the team will do if no answer comes.

## 3. Write

- Most important first, blocking ones on top. Group under headings only above about 6 questions. When there are more than the profile's maximum, keep the most important and list the rest to the human.
- One decision per question, answerable without opening the code. Never join two questions with "and".
- Give 2–4 concrete options when the choices are known, plus room for another answer. Mark the team's suggestion with its reason in one line. When there is no basis for a suggestion, give none.
- State what differs between options in terms the recipient sees: screens, data, cost, time.
- Use the profile's glossary and the recipient's words. For a customer, no code names or unexplained abbreviations.
- State only facts you checked; put an unsure one as a question.

Default shape, written in the recipient's language:

```md
# <Title>

<Why we ask, and what depends on the answers: 1–2 sentences.>
<Reply by <date>. A partial answer or "not decided yet" also helps.>

## Q1. <One question> [blocking]

Current state: <one line, only when needed>
- A. <option> (suggested: <reason>)
- B. <option>
- Other:

Answer:

## Q2. <One question>

If we hear nothing, we will <default>.

Answer:

## Anything we did not ask that we should know?
```

## 4. Check and hand over

Read it once as the recipient: can each question be answered without asking back? Does every item from step 1 have a question?

Give the text in the profile's format, ready to copy. Save a file only when the human asks or the profile sets a folder. Never send it to anyone.
Outside the text to send, in the human's language, list: points dropped because they were already settled, with the source; facts the human should confirm before sending; and, when the text is in a language the human may not read, a short summary of each question.

When the answers come back, map each one to its question and point out what is still open or contradictory. Record an answer as a lasting decision only when the human accepts it.

---
name: write-pr
description: Opt-in command, started only when the human invokes /write-pr, to write or refresh a pull request title and description, or short comments explaining a change to a developer or a customer, following the project's own profile. Not for reviewing a PR (review-pr) or answering review comments (address-review-feedback).
argument-hint: "[PR number | URL | comment <file or topic> | setup]"
disable-model-invocation: true
---

# Write PR

Adapted from the `pr-writer` and `pr-screenshots` skills of getsentry/skills (Apache-2.0) and the `pr` skill of mattpocock/skills (MIT).

Write what the reader needs to review or accept the change, and nothing the diff does not support.

## Project profile

Read `references/project-profile.md` first. It holds this project's language, readers, format, and publishing rules.

- A filled value wins over everything except the human's current request.
- A value of `auto` means: follow the repository's PR template, then its recent merged PRs, then the defaults below.
- `/write-pr setup` fills the profile: read the PR template, contribution guide, and about 10 recent merged PRs, propose a value with its evidence for each setting, and write only the values the human confirms.
- When the human corrects a draft in a way that would apply to the next PR too (language, length, wording, a section to always add or drop), finish the draft, then propose the exact profile line to change and ask once. Never edit the profile without a yes, and never store a one-off correction.
- When the project has this skill installed for two runtimes, apply the same profile edit to both copies.

## 1. Read the change

- Find the PR and its base with `gh pr view`; without a PR, use the profile's base branch or the repository default. When `gh` fails for another reason, say so instead of assuming there is no PR.
- Read the whole `git diff <base>...HEAD` and the commits, not only the last commit. Say when uncommitted work is left out.
- Read the human request, issue, or spec behind the change. When none is available, do not invent a motivation.

## 2. Settle the reader

Decide who reads the text and how long it may be, from the request, then the profile. When neither says and it is a comment, ask once, both points in one question, before drafting. A PR description defaults to a developer.

| Reader | Write | Leave out |
| --- | --- | --- |
| Developer | Changed behavior, why this approach, risk, where to start reviewing | A file-by-file list, a story of the revisions |
| Customer | What changes for them and why it was needed, in everyday words, 1–2 sentences per point | File internals, tool names they do not use, unexplained abbreviations |

## 3. Draft

Default shape of a description, when the profile and template do not set one. Drop a section with nothing to say; a small change is one paragraph without headings.

1. **What changes:** the behavior before and after, and its effect. Use a small diagram or a before/after example only when it is shorter than the prose.
2. **Evidence:** checks that ran and their result.
3. **Notes for merge:** breaking changes, migrations, new environment variables, flags, manual steps; how to roll back, and whether anything cannot be undone.
4. **Not done:** what the request asked for that this PR leaves out, and known limits.

A comment is only the explanation: no heading, no greeting, no restating the code.

**Screenshots:** use only real captures the human or a runtime test already produced; never build a mock page or change the page to imitate a result. Pair before and after with the same framing. Look at each image for personal data, customer names, and credentials before using it. When a visual change has no capture, say so in the report and do not start the application to make one.

## 4. Check the draft against the diff

`review-pr` will check every claim, so check them first:

- Each claimed change is in the diff, and each material change in the diff is mentioned.
- "Tested" names a check that ran in this session, or whose output you read; otherwise write that it was not run.
- Every migration, environment variable, breaking change, and dependency change in the diff appears in the notes.
- No secrets, personal data, internal hostnames, or anything the profile lists under `Never mention`.

## 5. Publish

Show the final title and text with the target (repository, PR, base), and ask. Publish only after a yes to that text, in the way the profile's `Publish` setting allows:

- `gh`: write the body to a temporary file, then `gh pr create` or `gh pr edit` with `--body-file`. Fetch the current body again just before editing and keep what the human changed by hand.
- `copy`: give the text in one code block and stop.

Never push a branch without asking; when the branch is not on the remote, say so and ask for that too.

## Report

In the human's language, short: the PR link or the text, what you could not verify, missing screenshots, and any profile change waiting for an answer.

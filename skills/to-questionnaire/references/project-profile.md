# Project profile: to-questionnaire

This file is project-customizable: change any value, add or remove rows. An edited copy is kept by `update --apply`.
Fill it with `/to-questionnaire setup`, or by hand. `ask` means the skill asks when the request does not say.

## Settings

| Setting | Value | Meaning |
| --- | --- | --- |
| Default recipient | ask | A name from the recipients table, or `ask`. |
| Format | markdown | `markdown`, `plain` for chat or email, or `table` to paste into a spreadsheet (one row per question). |
| Maximum questions | 10 | Extra questions are reported to the human instead of sent. |
| Show suggestion | yes | `yes` marks the team's suggested option; `no` lists options without one. |
| Save to | chat | `chat`, or a folder such as `docs/questions/`. |

## Recipients

| Recipient | Language | Knows | Technical level | Tone |
| --- | --- | --- | --- | --- |
| customer | ask | Business rules, wanted behavior | none | polite |
| ba | ask | Requirements, customer background | some | direct |
| other-team | ask | Their system and its interface | high | direct |

## Glossary

Terms the recipient uses, one per line: `our term -> their term`.

- (none)

## Good example

Paste one questionnaire that worked well for the skill to match in tone and length.

(none)

# Project profile: write-pr

This file is project-customizable: change any value, add or remove rows and rules. An edited copy is kept by `update --apply`.
Fill it with `/write-pr setup`, or by hand. `auto` means the skill follows the PR template and recent merged PRs.

## Settings

| Setting | Value | Meaning |
| --- | --- | --- |
| Language | auto | Language of titles, descriptions, and comments, such as `vi`, `en`, `ja`. |
| Description reader | developer | `developer` or `customer`. |
| Comment reader | ask | `developer`, `customer`, or `ask`. |
| Comment length | ask | Such as `1 sentence`, `1-2 sentences`, or `ask`. |
| Title format | auto | Such as `<type>(<scope>): <subject>` or `[TICKET-123] <subject>`. |
| Base branch | auto | Branch that PRs target. |
| Issue reference | auto | Such as `Refs #123` or a tracker URL pattern. |
| New PR state | draft | `draft` or `ready`. |
| Publish | gh | `gh` publishes after the human approves the text; `copy` only gives the text. |

## Sections

Headings to use, in order, one per line. Leave `auto` to use the PR template or the skill's default shape.

- auto

## Always mention

Things this project's reviewers expect every time they apply.

- (none)

## Never mention

Names, systems, or details that must stay out of the text.

- (none)

## Wording

Preferred terms, one per line: `use X, not Y`.

- (none)

## Good example

Paste one approved description or comment for the skill to match in tone and length.

(none)

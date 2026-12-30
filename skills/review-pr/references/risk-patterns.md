# Risk patterns

Used to hunt defects and to choose test cases. Walk only the groups that match what the change touches.
This file is project-customizable; an edited copy is kept by `update --apply`.

## Sequences and state

For any flow that sends requests, saves data, or keeps state on screen:

- **Failure then retry:** the server saved but the answer was lost; the user retries, unchanged or after editing. Is a stale key, token, version or cached answer reused? Does the screen say what is really stored?
- **Repeat:** double click, a second submit, a job run twice.
- **Late answer:** a slow response arrives after a newer one, or after the user moved to another record, closed the dialog, or reset the form. What does it overwrite?
- **Change of mind:** change A to B to C, or back to A; undo, cancel, reset. Are choices made in between kept, dropped silently, or reported?
- **Dependent fields:** a parent value changes. Are children cleared, kept, disabled or re-read, and is the user told?
- **Refresh in the background:** focus, polling or reload replaces data under unsaved input.
- **Two actors:** two tabs, two users, or a user and a background job change the same record. Who wins, and does the loser know?
- **Partial success:** one of several steps fails. What is already stored, and what is shown?
- **Session or permission lost midway:** is the input kept, and is the action refused by the server?
- **Load failure:** a list or lookup fails or is still loading while the user acts. Is saved or linked state lost?

## Save, restore and share

- Every saved field comes back after a reload, and nothing extra. Links and URLs restore the same state as the controls.
- Filters, search and sort reset paging; counts match the list.
- Data written by the previous version still works after a schema or format change; old and new versions running together during a rollout do not lose fields.

## Something new of a kind that already exists

- A new table, field, role, status, route or key appears in every place that lists its siblings: reset, seed, export, import, delete cascade, history, permission map, menu, translations.
- A new state or role is handled by every switch, filter and label over that type, and records can move into and out of it.

## Permission

- The server enforces the rule on every route that serves or changes the data, for each role and for another owner's ID. A hidden button is not enforcement.
- Removing a right takes effect on lists, exports, notifications, open sessions and background jobs.

## Input and data shape

- Empty, whitespace, maximum length and one past it, zero, negative, duplicate, special characters, long unbroken text, many rows.
- Invalid input is refused by the server with a useful answer, not a server error, and changes nothing stored. Corrupt stored or cached values do not break the screen.
- Dates across time zones and at range ends.

## Shared code and appearance

- A changed default, shared component, style or helper alters callers that did not ask for it.
- Narrow screens, long content, theme, zoom, keyboard and focus on changed screens.

## Release

- Migrations, new configuration, cached assets after deploy, rollout order, and resource use on large data.
- Behavior that a mock or local substitute hides: real sign-in, storage, mail, HTTPS and cookies.

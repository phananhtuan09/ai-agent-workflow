# Project Runtime E2E Reference

This file is a project-local operational reference, not product authority.
Run `/runtime-e2e-test setup` after installing the skill: it proves how the app runs and fills this file from what it executed; review the rest.
Keep commands and paths current, and never store secret values here.

- Status: UNCONFIGURED
- Base instance: —
- Last verified: —
- Setup evidence: —

`Status` is `UNCONFIGURED`, `READY` (setup served the app from the recipe below and the sample passed), or `BLOCKED — <step>: <reason>`.
`Base instance` is `READY` when the recipe also served another commit from its own worktree, or `BLOCKED — <reason>`.
Never set `READY` for a command that was not executed.

## Runtime recipe

`scripts/serve.py` reads the first JSON block of this section. Keys:

- `resources`: `shared` (the local stack's ports and data; runs only while the local stack is stopped) or `isolated` (fresh ports and its own data beside the running stack). The human's choice, asked once at setup.
- `cwd`: directory of the app, relative to the repository root.
- `copy`: untracked local files a worktree needs (such as `.env`), copied from the checkout without being read.
- `setup`: argument arrays run in a fresh worktree before start. A worktree has no installed dependencies: install or copy them the project's own way (`npm ci`, `uv sync`, `bundle install`, a copy of the dependency directory), and the test runner too when the base commit's lockfile lacks it.
- `start`: argument array that starts the app in the foreground (or detaches and exits 0).
- `ready`: `{"url": "http://localhost:{PORT}/"}` or `{"log": "<regex>"}`.
- `stop`: optional argument array run before the process group is killed.
- `ports`: port variables with the main stack's values; `isolated` gives each worktree instance (`--ref`) fresh ones. The checkout itself (no `--ref`) always runs on these values.
- `env`: variables for setup and start; `{PORT}`-style names and `{tree}` (the worktree path) are filled in.
- Placeholders (`{PORT}`-style names, `{tree}`, and `env` names) are filled in `env`, `ready`, `setup`, `start` and `stop`, for example `["npx", "next", "start", "-p", "{PORT}"]`.
- Keep data files the app writes (SQLite files, uploads) outside the directories the dev server watches, or start a production build: a dev server that watches its own database rebuilds in a loop.
- `timeout`: seconds to wait for ready (default 120).
- `sample`: one command or URL that shows the app works, for the setup report.

```json
{
  "resources": "<shared or isolated>",
  "cwd": ".",
  "copy": [],
  "setup": [],
  "start": ["<command>"],
  "ready": {"url": "http://localhost:{PORT}/"},
  "ports": {"PORT": "3000"},
  "env": {},
  "timeout": 120,
  "sample": "<command or URL>"
}
```

## Environment

- Required variable names: `<names only; never values>`
- Secret acquisition method: `<approved secret manager or human-provided session>`
- Prohibited targets: `<production or shared environments that must not be used>`
- Storage each stack writes to: `<database host and name, bucket, queue; per stack>`

## UI, API and data

- Application URL: `<URL on the host the dev server trusts, normally http://localhost:<port>/>`
- Authentication: `<fixture account, login flow, or approved session method>`
- Persisted-state observation: `<API read, UI reload, or read-only query>`
- Seed and cleanup: `<command or procedure; run marker convention>`
- Forbidden shortcuts: `<direct writes, internal endpoints>`

## Existing test suites

Run on head, and on base when one runs, so a new failure is told apart from an earlier one.

| ID | Command | Notes |
| --- | --- | --- |
| `<unit>` | `<e.g. npx vitest run>` | `<env, duration>` |
| `<e2e>` | `<e.g. npx playwright test>` | `<env, duration>` |

## Known limitations

- `<Missing tooling, unsupported platform, flaky dependency, or NONE>`

## Security and performance probes

Used by `security-performance-check` for local/dev runtime probes.
Never put secret values here; name accounts and commands only.

- Allowed hosts: `<localhost / 127.0.0.1 / declared dev hostnames only; probes stop on any other host>`
- Test accounts per role: `<two same-role accounts that each own distinct data, plus one higher-privilege account; non-secret identifiers or fixture creation method>`
- Access-denied fingerprint: `<HTTP status and/or redirect location and/or response text that means "denied" in this app>`
- Data reset command: `<argument array or procedure that restores baseline data after probes that write>`
- Probe budget: `<maximum probe requests or flows per run, e.g. 30; stop and report probes not run: N when exhausted>`

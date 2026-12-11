# Project Runtime E2E Reference

This file is a project-local operational reference, not product authority.
Run `/runtime-e2e-test setup` after installing the skill: it proves how the app runs and fills this file from what it executed; review the rest.
Keep commands and paths current, and never store secret values here.

- Status: READY
- Base instance: READY
- Last verified: 2026-12-11 (bin/setup.sh của suite review-flow; repro gold chạy được trên head và base)
- Setup evidence: `bin/verify.sh` của suite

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
  "resources": "isolated",
  "cwd": ".",
  "copy": [],
  "setup": [["ln", "-sfn", "__BENCH__/template/node_modules", "node_modules"], ["npx", "next", "build", "--webpack"]],
  "start": ["npx", "next", "start", "-p", "{PORT}"],
  "ready": {"url": "http://localhost:{PORT}/"},
  "ports": {"PORT": "3000"},
  "env": {"NEXT_TELEMETRY_DISABLED": "1"},
  "timeout": 180,
  "sample": "curl -s http://localhost:{PORT}/api/projects"
}
```

## Environment

- Required variable names: none (`DATABASE_PATH` optional; default `data/pulseboard.db` in the served tree, seeded on first start)
- Secret acquisition method: none needed
- Prohibited targets: none (local only)
- Storage each stack writes to: SQLite `data/pulseboard.db` inside each worktree

## UI, API and data

- Application URL: http://localhost:<PORT>/
- Authentication: none (app has no auth)
- Persisted-state observation: API read (`/api/tasks`, `/api/projects`, ...) or UI reload
- Seed and cleanup: seeded automatically when the DB is empty; `POST /api/seed` resets; each `--ref` instance has its own DB
- Forbidden shortcuts: writing the SQLite file directly

## Existing test suites

Run on head, and on base when one runs, so a new failure is told apart from an earlier one.

| ID | Command | Notes |
| --- | --- | --- |
| `typecheck` | `npx tsc --noEmit` | about 20 s |
| `lint` | `npx eslint .` | about 30 s |

## Known limitations

- The project has no Playwright dependency: `bin/setup.sh` adds `@playwright/test` (matching the installed browser) to the shared `node_modules`; never `npm install`.
- Chromium only; real macOS, Windows, iOS and Android are not available.

## Security and performance probes

Used by `security-performance-check` for local/dev runtime probes.
Never put secret values here; name accounts and commands only.

- Allowed hosts: localhost, 127.0.0.1
- Test accounts per role: none (no auth)
- Access-denied fingerprint: none (no auth)
- Data reset command: `POST /api/seed`
- Probe budget: 30

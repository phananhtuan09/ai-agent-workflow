# Playwright plan and evidence contract

Use native Playwright Test files, not a restricted action language.
Paths below are relative to the project root; suite files live beside the Markdown plan, in `docs/testing/active/` for a durable plan and under the evidence root for a light one.

## Suite file

```json
{
  "plan": "docs/testing/active/orders.md",
  "mode": "durable",
  "modeReason": "the human asked to keep these tests for the release",
  "files": ["tests/orders.spec.ts", "playwright.config.ts", "package-lock.json"],
  "command": ["npx", "--no-install", "playwright", "test", "tests/orders.spec.ts"],
  "environment": "isolated-local",
  "revision": "web@<commit>; dirty-tree identity recorded in approved file hashes",
  "budget": {"test": 60, "idle": 300, "run": 1800},
  "base": {
    "revision": "<merge-base commit>",
    "env": {"WEB_PORT": "5274", "DATA_DIR": ".data-base"},
    "setup": [["npm", "ci"]],
    "keep": ["package-lock.json"]
  },
  "determinism": {
    "env": {"FIXED_NOW": "2026-01-01T00:00:00Z", "SEED": "1"},
    "normalize": [{"pattern": "ord_[0-9a-f]{8}", "replacement": "ord_<ID>"}],
    "limits": ["Server-generated UUIDs are not seeded"]
  },
  "existing": {
    "suites": [
      {"id": "unit", "command": ["npx", "--no-install", "vitest", "run", "--reporter=junit", "--outputFile={report}"]},
      {"id": "e2e", "command": ["npx", "--no-install", "playwright", "test", "--reporter=junit"], "env": {"PLAYWRIGHT_JUNIT_OUTPUT_NAME": "{report}"}}
    ]
  },
  "regression": {
    "sources": ["src"],
    "aliases": {"@/": "src/"},
    "routes": [{"route": "/invoices", "file": "src/pages/InvoicesPage.tsx"}, {"route": "/invoices/:id", "file": "src/pages/InvoicePage.tsx"}],
    "shared": ["src/styles/**", "src/i18n/**"],
    "fanIn": 3,
    "budget": 5
  },
  "blindSpots": [
    {"item": "interrupt-double-submit", "cases": ["E2E-01"]},
    {"item": "viewport-mobile", "question": "Should long staff names truncate or wrap on a phone?"},
    {"item": "input-unicode", "skipped": "No form field changed"}
  ],
  "cases": [
    {
      "id": "E2E-01",
      "kind": "browser",
      "classification": "new-behavior",
      "checks": [
        {"id": "ui_staff", "expected": "Staff B after reload", "source": "rendered DOM"},
        {"id": "saved_staff", "expected": "staff-b persisted", "source": "fresh API read"},
        {"id": "total", "expected": "unchanged from captured baseline", "source": "fresh API read"},
        {"id": "no_overflow", "expected": false, "source": "measured scrollWidth > clientWidth"}
      ],
      "routes": ["/invoices/:id"]
    },
    {
      "id": "SWEEP-01",
      "kind": "sweep",
      "classification": "invariant",
      "routes": ["/invoices", "/invoices/:id"]
    },
    {
      "id": "PR-01",
      "kind": "pr-test",
      "classification": "new-behavior",
      "test": {"file": "e2e/orders.spec.ts", "title": "assigns staff"}
    }
  ]
}
```

`command` runs in the project root, or in `cwd` when the suite sets it: a directory relative to the root, for a test project nested below it (for example `"cwd": "verify/e2e"` with `"command": ["npx", "--no-install", "playwright", "test", "specs/orders.spec.ts"]`).
`files`, `plan`, and every other path stay relative to the root; on base the command runs in the same directory of the base worktree.

`classification` is `new-behavior` (default; the case must fail on base) or `invariant` (expected to pass on base too).
Include at least one `invariant` case when declaring a base: invariant cases double as a base health probe, and if none of them passes on base the base run is treated as degraded.
A `pr-test` case runs a test the change itself added or modified, matched by file and title; it needs no tag or observations and its PASS is a native result only.
List PR test files in `files` (the tool rejects a `pr-test` whose file is not listed) and target them in `command` like any other test.
A suite needs at least one runtime case besides `pr-test` and `sweep` cases.
`routes` on a case names the key routes from `regression.routes` it exercises; it is how impact-map routes count as covered.

## Mode

`mode` is `durable` or `light`, and `modeReason` names the signal that chose it; both appear first in the summary and the report.
A durable suite needs `approve` before `run`. A light suite lives with its plan outside `docs/testing/`, refuses `approve`, and runs without approval; its bundle records `approval.json` as `{"mode": "light", "reviewer": null}` with the hashes of what ran, and the audit accepts that only for a light suite.
Before every run the tool checks the suite's env values and files for production-like hosts (anything but loopback, `.localhost`, `.local`, `.test`, `.internal`), real-looking credentials (live API keys, cloud access keys, tokens, private keys), shared stage hosts (`staging`, `dev`, `qa`, private networks), and credential-named variables with values. It stores the result as `environmentCheck` in `run-manifest.json`.
In a light run a strong signal (production-like host, real-looking credential) stops the run before anything executes; rerun with `--confirm-environment` only after the human confirms, and the confirmation is recorded. Weak signals are listed among the limits. A durable run records the same check without stopping, because the human approved its environment.

## Expectations

`expectations` names an expectation list (`validate-change/expectations@1`, relative to the project root) when one exists, such as the `expectations.json` that `validate-change` supplies.
With it, every K in the list must be named in some case's `expects`, or declared in `notCovered` as `{"k": "K5", "reason": "needs a data set the local stack cannot load"}`.
`validate` and `run` reject a K that is neither, a K named in both, and an `expects` entry the list does not have; `validate` prints each `notCovered` K with its reason so the human hears about the gap before any case runs.
The list is snapshotted with the other inputs, so editing it after a run makes that run stale.

## Blind spots

`blindSpots` accounts for every item in the installed `references/blind-spots.md`, by the IDs in its table: `cases` lists the cases that apply it, `skipped` gives the reason it does not apply, and `question` asks the human when the right behavior is undecidable (it may also name cases).
The tool rejects a suite that misses an item, names an item twice or one the catalog does not have, or names an unknown case. Editing the catalog changes what every new suite must account for.
A suite written before the catalog existed fails `validate` and `run` until it declares `blindSpots` (and `mode` with `modeReason`); adding them changes the suite, so it needs reapproval like any other edit.
The results list each applied item with its cases' results, each skipped item with its reason, and each question; a question needs an accepted human sign-off, like a sweep difference.

## Measuring layout

Record layout as numbers so a check compares JSON values. Count rendered lines with a function, never a string: a string passed to `evaluate` is not called, its result is `undefined`, and JSON drops it.

```ts
import type { Locator } from '@playwright/test';

// Rendered text lines inside one element; typed by hand so it compiles where the e2e tsconfig has no DOM lib.
export async function lineCount(locator: Locator): Promise<number> {
  return locator.evaluate((element) => {
    const doc = element.ownerDocument;
    const rects: { top: number; bottom: number; width: number }[] = [];
    const walker = doc.createTreeWalker(element, 4); // 4 = NodeFilter.SHOW_TEXT: text only, not padded inline boxes
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const range = doc.createRange();
      range.selectNodeContents(node);
      rects.push(...Array.from(range.getClientRects() as ArrayLike<{ top: number; bottom: number; width: number }>));
    }
    // Rects that overlap vertically share one line, even with mixed font sizes.
    let lines = 0;
    let bottom = -Infinity;
    for (const rect of rects.filter((r) => r.width > 0).sort((a, b) => a.top - b.top)) {
      if (rect.top >= bottom - 1) {
        lines += 1;
        bottom = rect.bottom;
      } else {
        bottom = Math.max(bottom, rect.bottom);
      }
    }
    return lines;
  });
}
```

When the request is about narrow screens, wrapping, or overflow, measure at the project's mobile viewport and at 320 and 360 px wide, one check per width, since a device profile such as Pixel 7 is 412 px wide.
Set the viewport first (`await page.setViewportSize({ width: 375, height: 667 })`), wait for the data with a web-first assertion, then record `{ id: 'heading_lines', expected: 1, actual: await lineCount(heading) }`.
Horizontal overflow is `await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)` in a project whose e2e tsconfig includes the DOM lib; otherwise compare `element.scrollWidth` and `clientWidth` inside `locator.evaluate`.
A check with no `actual` value is reported by name as unmeasured: the case is a test defect to fix, not evidence about the app.

## Base revision

`base` is optional.
When present, `run` creates a detached worktree at `base.revision`, copies the approved `files` from the snapshot over it except those named in `keep`, runs each `setup` step there, then runs the same `command` with `base.env` added.
The tests therefore come from head and only the application comes from base; keep application code out of `files`, and list in `keep` any dependency manifest or lockfile that must stay at its base version.
`base.env` must give the base instance its own ports and data so the two instances share no mutable state; setup steps and the test command both receive it.
It may be left out when the suite declares an `instance`.
Setup must reproduce what the head run relies on (dependencies, seed data, fixtures) so a base failure reflects the behavior rather than a missing prerequisite.
The rest of the environment is inherited as for the head run, so every shared or stateful endpoint the app reads must be overridden there.
`base.env` values are snapshotted into the bundle: use non-secret values only.
Setup steps run with a 30-minute timeout and log both output streams to `base/setup.log`.
The worktree is removed after the run and the outcome is recorded as `worktreeCleanup` in `base/run-manifest.json`.

## Head and served instance

Resolve both revisions with `scripts/evidence.py refs --source <branch or pull/<n>/head> --into <target branch>`; it fetches from `origin` (`--remote` to change it) and prints the head commit and the merge base as full SHAs, so a stale local branch never decides what is tested.
For a change that is not on the remote yet, `refs --local --into <target branch>` gives the checkout's `HEAD` and marks `uncommitted` when the checkout has edits.
Copy its `head` object into the suite's `head` and its base revision into `base.revision`.

```json
{
  "instance": "project-runtime",
  "head": {"revision": "<40-hex SHA>", "source": "origin/feature"},
  "base": {"revision": "<40-hex SHA>"}
}
```

`instance` is `"project-runtime"`: the tool reads the recipe under `## Base instance` in the installed project runtime reference, which `scripts/setup.py fill` writes from a proven setup run, and refuses the suite when that section is not `READY`.
An inline recipe object is accepted too, for example in a fixture.
Approval pins the recipe it read; editing it in the reference makes the approval stale, and the bundle keeps the recipe used as `instance.json`.

With `head`, `run` tests no file of the checkout: it creates a head worktree at `head.revision`, and with `"uncommitted": true` (allowed only when `head.revision` is the checkout's `HEAD`) applies the checkout's `git diff --binary HEAD` and copies its untracked files once, keeping the patch as `head.patch`.
Each worktree, head and base, then gets the approved test files from the snapshot, the recipe's `copy` files from the checkout (for example `.env`, never read), and the recipe's `setup` steps, run in the recipe `cwd` as `setup.py prove` runs them (after `base.setup`, which runs in the worktree root, on base).
The tool starts `start` there, waits up to `timeout` seconds for `ready` (`{"url": ...}` answering below 500, or `{"log": <regex>}` in its log), runs the tests and the existing suites, runs `stop` (or terminates the start process group), and records whether the ports were released.
Head and base run one after the other, and both worktrees are removed afterwards (`worktreeCleanup`).
A head that cannot be built or never becomes ready stops the run with the reason; a base that never becomes ready degrades the base run with the reason and the log in `base/instance.log`.

`resources` is the human's choice at setup:

- `shared`: each worktree instance uses the local stack's ports, database, and services, so it runs only while the local stack is stopped. A suite with `base` must then declare `head` too, and `run` stops before anything runs when a port is in use, naming it, or when another shared run holds the repository's lock.
- `isolated`: each instance gets fresh ports, and `env` (with `{NAME}` and `{tree}` placeholders) gives it its own data, beside the running local stack.

With `identity` in the recipe, each instance must print the token the tool writes to `.runtime-e2e-identity` in its worktree once it is ready; a mismatch fails that instance like a missing ready signal.

`shares` names what an instance shares with the local stack (database, queues, storage); keep the run marker and lock rules from the reference's `## Parallel execution` for each of them.
Without `head`, the head run uses the checkout and whatever stack is already running, as before.

## Exploration

A suite with `head` and a `browser` case needs an exploration of that head before its first run: tests are written from what the served page shows, not from source.
Write an exploration file outside `docs/testing`, for example next to the light suite:

```json
{
  "head": {"revision": "<40-hex SHA>", "source": "origin/feature"},
  "instance": "project-runtime",
  "baseURL": "http://localhost:{WEB_PORT}",
  "writes": true,
  "env": {"TZ": "UTC"},
  "cwd": "e2e",
  "flows": [
    {"id": "admin-confirm", "viewport": {"width": 320, "height": 640}, "locale": "vi-VN", "steps": [
      {"request": {"method": "POST", "path": "/api/test/reset"}},
      {"goto": "/login"},
      {"fill": {"label": "Email"}, "value": "admin@example.test"},
      {"click": {"role": "button", "name": "Sign in"}},
      {"goto": "/orders/2"},
      {"click": {"role": "button", "name": "Confirm"}},
      {"waitFor": {"text": "Sent"}},
      {"reload": true}
    ]}
  ]
}
```

- `head` and `instance` are the suite's; `env` is the suite's `determinism.env`, so the explored app is configured as the run's.
- `cwd` is the suite's `cwd` and must match it when its Playwright project is not at the root; `explore` loads Playwright from that directory in the head worktree, then in the project checkout (where an untracked `node_modules` lives), then from the recipe's `cwd` and the root.
- `baseURL` names the app's URL with the recipe's port variables.
- `writes` is `true` in light mode. Before approval in durable mode it is `false`: every request other than GET, HEAD, and OPTIONS is blocked and listed.
  A GET that changes data (a logout link, a confirm link with a token) and WebSocket messages still reach the app, so such a step does not belong in a read-only flow.
  With shared resources a write reaches the local stack's data, as a run's does.
- A flow starts with `goto` and walks one user path to every state a case asserts on: each step is `goto` (a path), `click`, `fill` and `select` (with `value`), `check`, `press` (with `key`), `waitFor`, or `reload: true`.
  Flows run one after another on the same app data, so a flow after one that changes data starts with the reset the project's test fixtures use, as `{"request": {"method": "POST", "path": "/api/test/reset"}}` before its `goto`; with `writes: false` such a request is blocked and listed.
  A target is one of `{"role", "name"}`, `label`, `text`, `placeholder`, `testId`, `title`, or `altText`, with `exact` when the test will use it: the same locator the test will use.
  When several elements share that locator, scope it with `within` (another target, as `column.getByRole(...)` does in the test) or pick one with `nth` (0-based, as `.nth(1)`), for example `{"role": "button", "name": "Add card", "within": {"testId": "column-todo"}}`. Prefer `within`: it names which one, where `nth` depends on order.
- Explore each locale and viewport whose text or layout a case asserts.

```bash
python3 <skill-root>/scripts/evidence.py explore <explore.json> --root <project> --out <new-directory>
```

`explore` serves the head worktree from the recipe, as `run` does (the shared-resources lock and port check included), and drives each flow in Chromium with the project's own Playwright.
After each step it waits until no request has been in flight for 300 ms, then records the URL, the accessibility snapshot (the roles and names `getByRole` matches), test IDs, placeholders, titles, image alt texts, each select's option values, the requests the step made with their status, console errors, and blocked writes.
A target must match exactly one visible element within 5 seconds, as a strict Playwright locator does; hidden matches, such as an option inside a closed select, count too.
Otherwise the flow fails at that step with what matched (nothing, only hidden elements, or several), and the output names what the page shows instead, such as the buttons that exist.
Values typed into a field whose target names a password, secret, token, key, OTP, or PIN, and the project's secret values, are replaced with `[REDACTED]`.
It writes `record.json`, the flows as run in `explore.json`, and the instance and setup logs, and exits 1 when a flow failed.
Fix the flow and explore again until every flow passes, then write the tests from the record.

List each record in the suite's `explore` (a path or a list of paths).
`validate` and `run` then refuse the suite when:

- a record explored another commit than `head.revision`;
- a record explored with another `cwd` than the suite's (a record written before explore took `cwd` is not checked);
- a literal locator in a listed test or helper file (`getByRole` with its `name`, `getByLabel`, `getByText`, `getByPlaceholder`, `getByTestId`, `getByTitle`, `getByAltText`) appears in no recorded step, compared case-insensitively as a substring, the way Playwright matches by default.
  The check proves that the text was shown somewhere on that step, not that the locator matches one element; the run proves that.
  A role's name is compared with the accessibility snapshot line, so a name computed differently there (such as from `aria-describedby`) can be refused and goes in `unexplored`.

The change's own tests (`pr-test` files) are not checked.
A locator for a state no flow can reach, such as an error only a failing partner service shows, goes in `unexplored` as `{"locator": "<as the refusal prints it>", "reason": "..."}`; the human sees it in the suite.
`validate` counts the locators built at runtime (a variable, a template with `${}` as the target or the role's name, a regular-expression name), which it cannot check.
Records are hashed with the suite, so approval pins them and the run bundle keeps them under `inputs/`.

## Determinism

`determinism` is optional; without it the summary states that time, seed data, randomness, and IDs are uncontrolled.
Copy its settings from the project runtime reference.

- `env`: non-secret variables that freeze time, seed data, or stub randomness where the app supports it. Both the head and base runs, and base setup, receive them; `base.env` must not override them.
  A variable the instance recipe also sets (such as `DATABASE_PATH`) takes the suite's value for this suite's instances, with `{tree}` and port variables filled in, so an extra suite can start the app on other data (for example `"DATABASE_PATH": "{tree}/fixtures/legacy.db"`). A port the recipe assigns cannot be set; the tool refuses it.
- `normalize`: regular-expression rules applied to observed values before head and base are compared, for IDs, timestamps, and other values that differ between two correct instances. Normalize only noise; a rule that hides the behavior under test makes every case unprovable.
- `limits`: what the app cannot make deterministic. They appear in the summary and belong in the report's limits.

## Existing suites

`existing` lists the project's own test suites (unit, integration, e2e), copied from the project runtime reference.
A suite with a `base` must declare it; when the project has no suites of its own, write `"existing": {"suites": [], "reason": "<why>"}`.
Without a `base` it still runs them on head only: a passing suite is `PASS` ("no usable base run"), and a failing one is `NOT_COMPARABLE`, since head failures cannot be told apart from earlier ones.
`run` runs each suite on head in the project root (or the head worktree) and on base in the base worktree, after putting every file it copied from the head snapshot back to its base version, so each revision runs its own tests. Base runs also receive `base.env`; neither receives `determinism.env`.
Write `{report}` where the suite takes its JUnit XML output path, in an argument or an `env` value; the tool replaces it with a file in the bundle.
With a report the tool compares each test; without one it compares exit codes only.
Tests in one of the suite's `files` whose name carries one of the plan's case tags (`[E2E-01]`) are left out: the plan's own cases are judged as cases. Tagged tests in other files, such as earlier plans' committed specs, stay existing tests.
A red exit with no failing test in the report, the plan's own included, counts as a failure of the whole suite.
A test that passes on base and fails on head is run once more on head, with the whole suite, before it counts as a new failure.

Each test is classified from its base and head outcomes:

- `NEW_FAILURE`: fails on head on both attempts, and passed or did not exist on base.
- `UNSTABLE`: fails on head, then passes on the rerun.
- `PRE_EXISTING`: fails on base and head; not caused by the change.
- `FIXED`: fails on base, passes on head.
- `REMOVED`: passes on base, missing or skipped on head.

Each suite gets one status:

- `NEW_FAILURE`: at least one new failure. The suite cannot complete.
- `NEEDS_REVIEW`: an unstable or removed test and no new failure. Completion needs an accepted human sign-off.
- `PRE_EXISTING`: only failures that base has too. Report them apart from the change's results; they do not block it.
- `NOT_COMPARABLE`: a report is missing or unreadable, there was no usable base and head has failures, or both revisions exit non-zero without a per-test report. Completion needs an accepted human sign-off.
- `PASS`: none of the above.

When the app has no server-side clock control, freeze browser time in the test with `page.clock.setFixedTime()` or `page.clock.install()` and say so in `limits` if server time still varies.
Read rendered values only after a web-first assertion (for example `await expect(row).toBeVisible()`) has confirmed the data loaded; `innerText()` and `textContent()` do not wait for data and make results timing-dependent.
The same holds for `count()`, `isVisible()` and `allInnerTexts()`: first wait for the state the value describes, such as the toast or the loaded rows, not only for the page around it, because a heading often renders while the list is still loading.
An absence check needs the same wait: confirm that a sibling row is visible before counting a button that should be missing, or the count can be 0 only because nothing has loaded yet.

List every executed local dependency in `files`, including helpers, fixture modules, configs, dependency manifests/lockfiles, and approved baselines.
Use one test per case, titled `[E2E-01] descriptive title`.
The command must target exactly these tests with one configured browser project and one repeat.
Expand cases explicitly when multiple roles, inputs, browsers, or viewports are acceptance requirements.
Do not use `test.fail`, conditional skips, or retries to turn an unmet outcome into acceptance.
Configure `trace: 'on'` for browser cases after reviewing privacy implications, and `screenshot: 'only-on-failure'` (or `'on'`) so a failed step shows what the page displayed.
Set `actionTimeout` and `navigationTimeout` in the config (for example 10 and 30 seconds); with neither, a click on a wrong locator waits out the whole test timeout.
Fill helpers set the fields a case names, to the values it names: never set `checked` on every checkbox or radio sharing a name, never fill every field a form marks invalid, and skip disabled inputs.
The evidence tool adds native JSON reporting and a per-run output directory.
The environment label and revision are declarations; record actual service versions/config identity separately when they differ from the checkout.

## Regression impact map

`regression` comes from the project runtime reference and needs a `base`.
`scripts/impact.py <suite.json> --root <project>` prints the map during planning; `evidence.py validate` prints the selected routes that no case covers yet; `run` computes the same map against the resolved base commit and stores it as `impact-map.json`.
The script reads the files under `sources` (test files excluded), follows `import`, `export ... from`, dynamic `import()`, `require()` and CSS `@import` through relative paths and `aliases`, and walks back from each changed file to the files in `routes`.

- A changed file that reaches at most `fanIn` key routes puts those routes in the `direct` tier; every direct route is selected, and a warning says so when they exceed `budget`.
- A changed file that reaches more routes is shared code; its routes form the `shared` tier, closest first, and at most `budget` of them are selected.
- Shared-tier routes over the budget are listed in `notTested` with the reason; nothing found is dropped.
- Changed files matching `shared` (global CSS, i18n, store, API client) are listed as shared surfaces, and changed source files that reach no key route as `untraced`; both call for a sweep case, because the import graph cannot place them.
- Changed files outside `sources` (server code, tests, config) are listed in `outsideSources`.

Each selected route carries its reason, such as `src/pages/InvoicePage.tsx imports src/lib/money.ts (changed)`.
A selected route without a case that lists it keeps the run from completing; cover it with an invariant case on that route, normally a flow that existed before the change.

## Visual sweep

A `sweep` case captures the key routes it lists on base and head; it has no checks and is never scored PASS or FAIL on what it sees.
Its single test, titled `[SWEEP-01] ...`, visits each route and attaches one `runtime-sweep` JSON document plus one screenshot per route:

```ts
test('[SWEEP-01] key routes', async ({ page }, testInfo) => {
  const routes = [];
  // Each key route with a concrete URL to open; the key route is what the case lists.
  for (const [route, url] of [['/invoices', '/invoices'], ['/invoices/:id', '/invoices/1']]) {
    const requests: string[] = [];
    const consoleErrors: string[] = [];
    // Record synchronously, and only data and document requests: script and style URLs vary with the dev server.
    page.on('response', (r) => ['fetch', 'xhr', 'document'].includes(r.request().resourceType()) &&
      requests.push(`${r.request().method()} ${new URL(r.url()).pathname} ${r.status()}`));
    page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
    await page.goto(url);
    await expect(page.locator('main')).toBeVisible(); // a web-first wait for the loaded page
    const name = `sweep${url.replaceAll('/', '-')}`;
    const file = testInfo.outputPath(`${name}.png`);
    await page.screenshot({ path: file, fullPage: true, animations: 'disabled' });
    await testInfo.attach(name, { path: file, contentType: 'image/png' });
    routes.push({ route, text: await page.locator('body').innerText(), requests, consoleErrors, screenshot: name });
    page.removeAllListeners('response');
    page.removeAllListeners('console');
  }
  await testInfo.attach('runtime-sweep', { body: JSON.stringify({ routes }), contentType: 'application/json' });
});
```

Screenshots must be file attachments under the test's output path; an attachment with a `body` stays inline in the JSON report and blocks the sweep.
Log in and seed data as the project's other tests do, with the same frozen time; the `route` values must equal the case's `routes`.
In any case that checks console errors, attach the listener after login: an error the flow expects, such as a 401 the login page handles, is not a new error.
The tool compares each route between base and head after the suite's normalization rules: visible text lines removed and added, the set of requests, console errors new on head, and the screenshot's changed pixel count, counting a pixel only when a channel moves by more than 16 of 255, so rendering jitter is ignored (a resized or undecodable screenshot counts as changed).
Every difference is reported with both screenshots for human review; a route that a `new-behavior` case also covers is marked "may belong to intent", but nothing is excused automatically.

## Structured observations

Tests attach one `runtime-observations` JSON document after recording checkpoints.
Register cleanup in `finally`/fixture teardown and attach the final cleanup outcome even on failure where possible.
Use Playwright `expect` assertions in addition to attaching observations.
Do not manually fabricate actual values or pass flags.

```ts
const baseline = await readPersistedOrder(orderId);
// Drive the real UI save path, then reload and read the persisted order again.
const actual = await readPersistedOrder(orderId);
const observations = {
  actualPath: `Order Detail -> Edit -> Save -> Reload; PATCH /api/orders/${orderId}`,
  checks: [
    { id: 'ui_staff', source: 'rendered DOM after reload',
      expected: 'Staff B', actual: await page.getByTestId('staff').innerText() },
    { id: 'saved_staff', source: `GET /api/orders/${orderId}`,
      expected: 'staff-b', actual: actual.staffId },
    { id: 'total', source: `GET /api/orders/${orderId}`,
      expected: baseline.total, actual: actual.total }
  ],
  cleanup: 'COMPLETE'
};
await test.info().attach('runtime-observations', {
  body: Buffer.from(JSON.stringify(observations)),
  contentType: 'application/json'
});
for (const check of observations.checks) {
  expect(check.actual, check.id).toEqual(check.expected);
}
```

This is a shape example, not a fixture implementation: emit `COMPLETE` only after cleanup actually succeeds.
Use `NOT_REQUIRED` for read-only cases; incomplete cleanup prevents acceptance.
Check evidence uses equality of JSON values; express other predicates as observed boolean comparisons and retain the underlying measurements in extra fields.
For invariants, retain baseline resource identity, values, observation time, and source in the document.
For requests, retain method/route/status and sanitized checkpoint values.
API cases use `kind: "api"` and retain request/downstream observations rather than a browser trace.
Boolean-only observations without supporting values are weak proof for an auditor.
Declared expectations are human-reviewed semantics; the tool cannot infer whether an observed value was derived honestly or whether a query bypasses the intended boundary.

## Time budget

`budget` bounds each native run, in seconds; every key is optional and the defaults are `{"test": 60, "idle": 300, "run": 1800}`.

- `test`: passed as Playwright `--timeout`, unless the approved command already sets `--timeout`.
- `run`: passed as `--global-timeout`, unless the command already sets it.
- `idle`: the tool's watchdog stops the run when neither the logs nor the per-run artifacts change for this long, and also when the run outlives `run` by a minute. It interrupts first, so Playwright still writes the report of the tests that finished, then terminates the process group. `idle` must exceed `test`.

A run the watchdog stopped is recorded in its manifest as `watchdog` (reason, seconds, last log lines) and in the summary and report. A base run the watchdog stopped is degraded and proves nothing.

After the head run, the tool checks for cases that waited out a timeout or met an ambiguous locator (`Timeout …ms exceeded`, `Test timeout of`, `strict mode violation`, `Test was interrupted`), for a watchdog stop, for a global error (a config or import that failed to load), and for a run where no case ran at all. If it finds any, it stops there. Running base and the existing suites would only repeat the wait. The run records `stoppedEarly`, base reads `Not run: …` (so every new-behavior case is `NOT_PROVEN`), the existing suites read `NOT_COMPARABLE`, and the audit lists the stop as unresolved.
Debug those cases first (`SKILL.md`, "Failure debugging"). Pass `--continue-after-timeouts` only when each one is a real product failure.

The budget is part of the approved suite: raising it needs reapproval.

### Waiting on base

Each run sets `RUNTIME_E2E_REVISION` to `head` or `base`. On base, a `new-behavior` case usually fails by waiting out an assertion for something base does not have, so base takes longer than head.
Keep that wait short without weakening the proof:

- Before asserting what the change adds, wait for something both revisions render (the list loaded, the form shown), so the wait that remains is only for the new element.
- A project MAY shorten Playwright's `expect.timeout` on base in its config, for example `expect: { timeout: process.env.RUNTIME_E2E_REVISION === 'base' ? 3000 : 10000 }`. A shorter wait never turns a missing feature into a pass; it can make a slow base fail, which the invariant cases catch, because they run with the same timeout and a base where none passes is reported as degraded. Say so in the plan when you use it.

### Debug runs

`run --case <ID>` (repeatable) runs only the named cases on head: the tool adds `--grep` with each case's `[ID]` tag (a `pr-test`'s own title), records `debug` in the manifest, writes base as `Not run` (with `--with-base`, runs the same cases on base instead), skips the existing suites and the impact map, and the audit always lists the bundle as unresolved. Use it for the single-case rerun of `SKILL.md`, "Failure debugging", never as the run a report cites.

## Commands

```bash
python3 <skill-root>/scripts/evidence.py explore <explore.json> --root <project> --out <new-directory>
python3 <skill-root>/scripts/evidence.py validate <suite.json> --root <project>
# Durable mode, only after explicit human approval, never as an agent's own decision:
python3 <skill-root>/scripts/evidence.py approve <suite.json> --root <project> --reviewer <human-id>
python3 <skill-root>/scripts/evidence.py run <suite.json> --root <project> --out <new-run-directory> [--confirm-environment] [--continue-after-timeouts] [--case <ID> ... [--with-base]]
# Light mode: restore a light run's files and write a durable plan and suite for approval.
python3 <skill-root>/scripts/evidence.py promote <run-directory> --root <project> [--to docs/testing/active]
python3 <skill-root>/scripts/evidence.py audit <run-directory>
python3 <skill-root>/scripts/evidence.py report <run-directory> [--notes <notes.json>]
```

`approve` snapshots the suite and declared files in `<suite.json>.approval.json` by hash.
`run` rejects stale approval for a durable suite, creates a new directory, snapshots approved inputs, records the command/environment/revision and git identity, and executes without a shell.
The project must perform authorized preflight and acquire any required shared-state lock before invoking `run`.
Keep the lock through fixture cleanup; release it using the project's interruption-safe procedure.
`RUNTIME_E2E_RUN_ID` is available to fixtures, and `PLAYWRIGHT_JSON_OUTPUT_NAME` selects the native result file.
Do not permit tests to write generated output into approved files.

The bundle includes `inputs/`, `approval.json`, `run-manifest.json`, `native.json`, `artifacts/`, `stdout.log`, `stderr.log`, `results.json`, `summary.md`, and `integrity.json`.
With a base, `base/` holds the base run's manifest, native results, artifacts, and logs.
`existing/<id>/` holds each existing suite's head and rerun report and log; `base/existing/<id>/` holds the base ones. Their exit codes are in the two manifests.
`impact-map.json` holds the impact map when the suite declares `regression`.
`report.html` is a single offline file that `run` writes after the audit and `report` regenerates; it is a view of the bundle, outside `integrity.json`, and `report` refuses a bundle that fails the audit.
It holds the claims table, the items needing a decision, the impact map, sweep differences side by side with the changed area outlined, existing suites, one card per case (checks with expected, head and base values, steps and frames read from the Playwright trace, with the target of clicks and fills outlined, and the last base and head frames), limits, and what needs human confirmation.
`--notes` takes a JSON object of agent explanations by case ID or `general`; the report shows each one labeled as agent inference, never as evidence.
Snapshots make the audit independent of later working-tree changes.
Attachment paths in native results are normalized to bundle-relative locations.
Only per-run artifact files and inline observations are accepted as attachments.
Keep the bundle locally unless its privacy/retention policy authorizes sharing it.

## Result and audit semantics

- `PASS`: native execution passed on the first attempt, all declared observation checks match, required evidence exists, and cleanup completed or was unnecessary.
- `FAIL`: native failure or a recorded expected/actual mismatch, including flaky retry-pass.
- `BLOCKED`: passing native execution lacks required proof/cleanup; malformed or missing output prevents acceptance.
- `NOT_RUN`: skipped or absent test; never coverage credit.

Each case also gets a `proof` value, computed from the head and base results:

- `PROVEN`: head PASS and base FAIL.
- `NON_PROVING`: a `new-behavior` case with head PASS and base PASS; it does not count as a passing case.
- `NOT_PROVEN`: no base declared, base degraded (unresolvable revision, worktree or setup failure, unusable native report, or global errors such as an app that did not start), base NOT_RUN/BLOCKED, a base failure where a retry attempt passed (flaky on base), or a base failure whose mismatched checks all match once normalized (the difference was only IDs, timestamps, or other normalized noise).
- `NOT_REQUIRED`: an `invariant` case.
- `NOT_EVALUATED`: head did not PASS.

When both runs recorded observations, `baseDiff` lists the checks whose actual values still differ between base and head after normalization.
When a case does not pass on base, its row gives `baseReasons` and, for a native failure, `baseError`, so a base-only failure is read from `results.json` first.
A base failure counts as proof only when the base run itself was not degraded; the reason names the base error or mismatched checks so an auditor can confirm the failure came from the behavior, not the environment.
`promote` audits a light run first, then writes its plan and suite (as `durable`) to `--to` and restores each declared file at its path; it refuses to overwrite a file that changed since the run or an existing plan, and never approves.
`run` and `audit` exit nonzero when any case is `NON_PROVING`, when a blind-spot question awaits the human, when an existing suite is `NEW_FAILURE`, `NEEDS_REVIEW`, or `NOT_COMPARABLE`, when a selected impact-map route has no case or the map could not be computed, and when a swept route differs from base or could not be compared.
A `sweep` case's `proof` is `NOT_REQUIRED`; its findings are in the `sweep` section of the results.
Impact-map routes without a case block completion; sweep differences need an accepted human sign-off, like an existing suite needing review.

The tool exits nonzero for any result other than PASS or an execution failure.
It records all attempts, and rejects duplicate/undeclared tests rather than silently broadening coverage.
`audit` checks bundle integrity and recomputes the generated results/summary, including `proof`, from the raw head and base results.
It does not automatically establish `SUPPORTED`: Agent B still inspects assertions, trace/request checkpoints, baseline values, persistence sources, safety and approval provenance.
Do not alter the bundle to repair failures; create a newly approved run instead.
For prerequisites discovered before execution, record the blocker in the Markdown ledger; do not manufacture a native PASS or a fake run bundle.

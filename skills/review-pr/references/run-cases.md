# Running the chosen cases

1. **Find how this project runs.** Read its README, agent instructions, scripts, CI and existing tests, and use its own runner, fixtures and test data. Use an environment the project allows; never production.
2. **Match the code.** The running app must be the reviewed head. Use the running stack when it is that commit; otherwise serve the head beside it, or ask before replacing the human's stack or writing to shared data.
3. **Use what exists first.** Run an existing test when it covers the case; otherwise write a temporary one outside the reviewed tree. Mark created data so it can be removed. For a browser test:
   - Open the real page first and write locators from what you saw: role, label, text or test id before CSS. Scope a name that several elements share; never take the first match.
   - Wait for the data or response the step depends on, with an assertion that retries, never a fixed sleep. Start waiting for a response before the action that causes it.
   - Give actions, navigation and each test a time limit, never none, and the whole run a budget.
   - Set only the fields the case names; never fill or toggle fields generically.
4. **Observe the outcome where it matters.** Read stored results again after a reload or through the API. A success message or a 200 is not proof of persistence.
5. **Run only the chosen cases.** On a failure, read the whole error, trace and log before anything else. A mistake in the test or the environment is fixed, looked for in the other chosen cases, and only the failed case rerun; when one rerun does not explain it, repeat the steps by hand in a browser instead of rerunning again; a product failure is reported, not fixed.
6. **Run the base only when it decides something:** whether a failure is new, or whether a test really proves a fix.
7. **Report each case** as passed, failed, or could not run, with the reason and what was seen. Never report a pass for a path that did not run or was replaced by a mock. For a screen change, attach a screenshot, and before and after when that shows the difference.
8. Say what is running and its expected length before a long run, and clean up only what you started.

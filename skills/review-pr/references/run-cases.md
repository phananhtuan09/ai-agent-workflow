# Running the chosen cases

1. **Find how this project runs.** Read its README, agent instructions, scripts, CI and existing tests, and use its own runner, fixtures and test data. Use an environment the project allows; never production.
2. **Match the code.** The running app must be the reviewed head. Use the running stack when it is that commit; otherwise serve the head beside it, or ask before replacing the human's stack or writing to shared data.
3. **Use what exists first.** Run an existing test when it covers the case; otherwise write a temporary one outside the reviewed tree. Look at the real page before writing locators, wait for data instead of sleeping, and mark created data so it can be removed.
4. **Observe the outcome where it matters.** Read stored results again after a reload or through the API. A success message or a 200 is not proof of persistence.
5. **Run only the chosen cases.** On a failure, read the error, trace and log before anything else. A mistake in the test or the environment is fixed and only that case rerun; a product failure is reported, not fixed.
6. **Run the base only when it decides something:** whether a failure is new, or whether a test really proves a fix.
7. **Report each case** as passed, failed, or could not run, with the reason and what was seen. Never report a pass for a path that did not run or was replaced by a mock. For a screen change, attach a screenshot, and before and after when that shows the difference.
8. Say what is running and its expected length before a long run, and clean up only what you started.

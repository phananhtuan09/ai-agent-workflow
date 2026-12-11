"""Tests for runtime-e2e-test's two scripts: serve.py and run_tests.py."""
import importlib.util
import io
import json
import os
import socket
import subprocess
import sys
import tempfile
import textwrap
import time
import unittest
from contextlib import redirect_stdout
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parents[1] / "skills/runtime-e2e-test/scripts"
SERVE = SCRIPTS / "serve.py"
RUN_TESTS = SCRIPTS / "run_tests.py"

APP = textwrap.dedent("""\
    import http.server, os, pathlib, sys
    status = int(os.environ.get("APP_STATUS", "200"))
    label = pathlib.Path("app.txt").read_text().strip()
    class H(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            self.send_response(status); self.end_headers(); self.wfile.write(label.encode())
        def log_message(self, *a): pass
    print("listening", flush=True)
    port = int(sys.argv[1]) if len(sys.argv) > 1 else int(os.environ["PORT"])
    http.server.HTTPServer(("localhost", port), H).serve_forever()
""")


def free_port():
    with socket.socket() as s:
        s.bind(("localhost", 0))
        return str(s.getsockname()[1])


def port_open(port):
    with socket.socket() as s:
        s.settimeout(0.5)
        return s.connect_ex(("localhost", int(port))) == 0


def git(root, *args):
    return subprocess.run(["git", *args], cwd=root, check=True, capture_output=True, text=True).stdout.strip()


def fetch(url):
    import urllib.request
    with urllib.request.urlopen(url, timeout=3) as r:
        return r.read().decode()


class ServeTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name) / "repo"
        self.root.mkdir()
        git(self.root, "init", "-q")
        git(self.root, "config", "user.email", "t@example.com")
        git(self.root, "config", "user.name", "T")
        (self.root / "app.py").write_text(APP)
        (self.root / "app.txt").write_text("base\n")
        git(self.root, "add", ".")
        git(self.root, "commit", "-qm", "base")
        self.base = git(self.root, "rev-parse", "HEAD")
        (self.root / "app.txt").write_text("checkout edit\n")  # uncommitted: a worktree must not see it
        self.port = free_port()
        self.started = []

    def tearDown(self):
        for out in self.started:
            if (out / "instance.json").exists() and not json.loads((out / "instance.json").read_text()).get("stopped"):
                self.serve("stop", out)
        self.tmp.cleanup()

    def recipe(self, **changes):
        recipe = {"resources": "isolated", "start": [sys.executable, "app.py"],
                  "ready": {"url": "http://localhost:{PORT}/"}, "ports": {"PORT": self.port}, "timeout": 20}
        recipe.update(changes)
        path = Path(self.tmp.name) / "recipe.json"
        path.write_text(json.dumps(recipe))
        return path

    def serve(self, cmd, out, recipe=None, ref=None):
        args = [sys.executable, str(SERVE), cmd, "--recipe", str(recipe or Path(self.tmp.name) / "recipe.json"), "--out", str(out)]
        if ref:
            args += ["--ref", ref]
        if cmd == "start":
            self.started.append(Path(out))
        return subprocess.run(args, cwd=self.root, capture_output=True, text=True, timeout=120)

    def test_serves_a_commit_from_its_own_worktree_on_fresh_ports_and_stops_it(self):
        self.recipe()
        out = Path(self.tmp.name) / "head"
        result = self.serve("start", out, ref=self.base)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        state = json.loads((out / "instance.json").read_text())
        self.assertEqual(state["status"], "READY")
        self.assertEqual(state["sha"], self.base)
        self.assertNotEqual(state["ports"]["PORT"], self.port, "isolated resources take a fresh port")
        self.assertEqual(fetch(state["url"]), "base", "the worktree serves the commit, not the checkout's edit")
        stopped = self.serve("stop", out)
        self.assertEqual(stopped.returncode, 0, stopped.stdout + stopped.stderr)
        state = json.loads((out / "instance.json").read_text())
        self.assertTrue(state["treeRemoved"])
        self.assertFalse(port_open(state["ports"]["PORT"]))
        self.assertNotIn(str(out / "worktree"), git(self.root, "worktree", "list"))

    def test_a_branch_only_on_origin_resolves_through_its_remote_ref(self):
        git(self.root, "update-ref", "refs/remotes/origin/trunk", self.base)  # a fresh clone: origin/trunk but no local trunk
        self.recipe()
        out = Path(self.tmp.name) / "base"
        result = self.serve("start", out, ref="trunk")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(json.loads((out / "instance.json").read_text())["sha"], self.base)
        self.assertEqual(self.serve("stop", out).returncode, 0)

    def test_placeholders_are_filled_in_the_start_command(self):
        self.recipe(start=[sys.executable, "app.py", "{PORT}"], env={"PORT": "1"})  # the app must get the port from argv
        out = Path(self.tmp.name) / "argv"
        result = self.serve("start", out, ref=self.base)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        state = json.loads((out / "instance.json").read_text())
        self.assertEqual(fetch(f"http://localhost:{state['ports']['PORT']}/"), "base")
        self.assertEqual(self.serve("stop", out).returncode, 0)

    def test_stop_runs_the_stop_command_saved_at_start_even_if_the_recipe_changed(self):
        mark = Path(self.tmp.name) / "stopped-by"
        say = lambda who: [sys.executable, "-c", f"open({str(mark)!r}, 'w').write({who!r})"]
        self.recipe(stop=say("start recipe"))
        out = Path(self.tmp.name) / "saved"
        self.assertEqual(self.serve("start", out, ref=self.base).returncode, 0)
        self.recipe(stop=say("edited recipe"))
        self.assertEqual(self.serve("stop", out).returncode, 0)
        self.assertEqual(mark.read_text(), "start recipe")

    def test_checkout_start_uses_the_recipe_port_and_stop_releases_it(self):
        self.recipe(resources="shared")
        out = Path(self.tmp.name) / "main"
        result = self.serve("start", out)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(fetch(f"http://localhost:{self.port}/"), "checkout edit")
        self.assertEqual(self.serve("stop", out).returncode, 0)
        self.assertFalse(port_open(self.port))

    def test_a_start_that_exits_is_blocked_at_once(self):
        self.recipe(start=[sys.executable, "-c", "import sys; print('boom'); sys.exit(3)"], timeout=60)
        out = Path(self.tmp.name) / "exit"
        began = time.monotonic()
        result = self.serve("start", out, ref=self.base)
        self.assertEqual(result.returncode, 1)
        self.assertLess(time.monotonic() - began, 30)
        state = json.loads((out / "instance.json").read_text())
        self.assertEqual(state["status"], "BLOCKED")
        self.assertIn("start exited 3", state["reason"])
        self.assertIn("boom", (out / "app.log").read_text())

    def test_a_failing_setup_step_is_blocked_with_its_log(self):
        self.recipe(setup=[[sys.executable, "-c", "import sys; print('no deps'); sys.exit(2)"]])
        out = Path(self.tmp.name) / "setup"
        result = self.serve("start", out, ref=self.base)
        self.assertEqual(result.returncode, 1)
        self.assertIn("setup step", json.loads((out / "instance.json").read_text())["reason"])
        self.assertIn("no deps", (out / "setup.log").read_text())

    def test_a_busy_port_with_shared_resources_is_blocked_before_any_step(self):
        self.recipe(resources="shared", setup=[[sys.executable, "-c", "open('ran', 'w')"]])
        with socket.socket() as busy:
            busy.bind(("localhost", int(self.port)))
            busy.listen()
            out = Path(self.tmp.name) / "busy"
            result = self.serve("start", out, ref=self.base)
        self.assertEqual(result.returncode, 1)
        self.assertIn("port in use", json.loads((out / "instance.json").read_text())["reason"])
        self.assertFalse((out / "worktree" / "ran").exists())

    def test_a_server_error_on_the_ready_url_is_blocked_after_the_grace_period(self):
        self.recipe(env={"APP_STATUS": "500"}, timeout=60)
        spec = importlib.util.spec_from_file_location("serve_under_test", SERVE)
        serve = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(serve)
        serve.ERROR_GRACE = 1
        out = Path(self.tmp.name) / "error"
        self.started.append(out)
        argv, cwd = sys.argv, os.getcwd()
        try:
            os.chdir(self.root)
            sys.argv = ["serve.py", "start", "--recipe", str(Path(self.tmp.name) / "recipe.json"), "--out", str(out), "--ref", self.base]
            with redirect_stdout(io.StringIO()):
                code = serve.main()
        finally:
            sys.argv = argv
            os.chdir(cwd)
        self.assertEqual(code, 1)
        self.assertIn("answered 500", json.loads((out / "instance.json").read_text())["reason"])

    def test_a_recipe_without_the_humans_resources_choice_is_refused(self):
        path = self.recipe()
        data = json.loads(path.read_text())
        del data["resources"]
        path.write_text(json.dumps(data))
        result = self.serve("start", Path(self.tmp.name) / "x")
        self.assertEqual(result.returncode, 2)
        self.assertIn("resources", result.stderr)

    def test_reads_the_recipe_from_project_runtime_md(self):
        reference = Path(self.tmp.name) / "project-runtime.md"
        recipe = json.loads(self.recipe().read_text())
        reference.write_text("# Ref\n\n- Status: UNCONFIGURED\n\n## Runtime recipe\n\nKeys...\n\n```json\n" + json.dumps(recipe) + "\n```\n")
        out = Path(self.tmp.name) / "md"
        result = self.serve("start", out, recipe=reference, ref=self.base)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(self.serve("stop", out, recipe=reference).returncode, 0)


FAKE_PLAYWRIGHT = textwrap.dedent("""\
    import json, os, sys, time
    from pathlib import Path
    mode = os.environ.get("FAKE_MODE", "pass")
    Path(os.environ["FAKE_ARGS"]).write_text(json.dumps(sys.argv[1:]))
    if mode == "silent":
        import subprocess
        subprocess.Popen([sys.executable, "-c", "import time; time.sleep(60)"])  # a grandchild the kill must reach
        time.sleep(60)
    if mode == "chatty":
        while True:
            print("tick", flush=True); time.sleep(0.2)
    print("Running 2 tests", flush=True)
    failed = mode == "fail"
    def test(title, ok):
        result = {"status": "passed" if ok else "failed"}
        if not ok:
            result["error"] = {"message": "Error: expect(locator).toHaveCount(3)\\nReceived: 0"}
        return {"title": title, "tests": [{"status": "expected" if ok else "unexpected", "results": [result]}]}
    report = {"stats": {"expected": 1 if failed else 2, "unexpected": 1 if failed else 0},
              "suites": [{"title": "saved.spec.ts", "specs": [test("E2E-01 saves", True), test("E2E-02 restores", not failed)]}]}
    Path(os.environ["PLAYWRIGHT_JSON_OUTPUT_NAME"]).write_text(json.dumps(report))
    sys.exit(1 if failed else 0)
""")


class RunTestsTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name)
        (self.dir / "fake_pw.py").write_text(FAKE_PLAYWRIGHT)
        self.out = self.dir / "out"

    def tearDown(self):
        self.tmp.cleanup()

    def run_tests(self, mode, *extra, budget=60, idle=30):
        env = {**os.environ, "FAKE_MODE": mode, "FAKE_ARGS": str(self.dir / "args.json")}
        cmd = [sys.executable, str(RUN_TESTS), "--out", str(self.out), "--budget", str(budget), "--idle", str(idle),
               "--base-url", "http://localhost:1", "--", sys.executable, str(self.dir / "fake_pw.py"), *extra]
        result = subprocess.run(cmd, cwd=self.dir, env=env, capture_output=True, text=True, timeout=120)
        summary = json.loads((self.out / "summary.json").read_text())
        return result, summary

    def test_a_passing_run_adds_reporters_and_traces_and_summarizes(self):
        result, summary = self.run_tests("pass")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        args = json.loads((self.dir / "args.json").read_text())
        self.assertIn("--reporter=list,json,html", args)
        self.assertIn("--trace=retain-on-failure", args)
        self.assertEqual(summary["stats"]["expected"], 2)
        self.assertEqual(summary["failed"], [])
        self.assertIsNone(summary["stopped"])
        self.assertIn("Running 2 tests", (self.out / "stdout.log").read_text())

    def test_a_failing_run_names_each_failed_test_with_its_first_error_line(self):
        result, summary = self.run_tests("fail", "--reporter=line")
        self.assertEqual(result.returncode, 1)
        self.assertNotIn("--reporter=list,json,html", json.loads((self.dir / "args.json").read_text()))
        self.assertEqual(summary["failed"], [{"title": "saved.spec.ts › E2E-02 restores", "status": "unexpected",
                                              "error": "Error: expect(locator).toHaveCount(3)"}])

    def test_a_silent_run_is_stopped_by_the_idle_watchdog_with_its_process_group(self):
        began = time.monotonic()
        result, summary = self.run_tests("silent", idle=2)
        self.assertEqual(result.returncode, 3)
        self.assertLess(time.monotonic() - began, 30)
        self.assertIn("stuck", summary["stopped"])
        self.assertIn("reportError", summary)
        leftover = subprocess.run(["pgrep", "-f", "time.sleep\\(60\\)"], capture_output=True, text=True).stdout.strip()
        self.assertEqual(leftover, "", "a grandchild survived the kill")

    def test_a_run_past_its_budget_is_stopped_even_while_it_prints(self):
        result, summary = self.run_tests("chatty", budget=2, idle=30)
        self.assertEqual(result.returncode, 3)
        self.assertIn("budget", summary["stopped"])
        self.assertTrue(summary["lastOutput"])


if __name__ == "__main__":
    unittest.main()

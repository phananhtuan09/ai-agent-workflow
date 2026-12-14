import json
import os
import runpy
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import patch


ROOT = Path(__file__).resolve().parents[1]
SWEEP = runpy.run_path(str(ROOT / "skills/record-workflow-friction/scripts/sweep_prepare.py"), run_name="sweep_test")
LOOP = runpy.run_path(str(ROOT / "skills/workflow-evaluation/loop_candidates.py"), run_name="loop_test")


class SweepPrepareTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="sweep-test-")
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        projects = self.root / "paseo/projects"
        projects.mkdir(parents=True)
        (projects / "projects.json").write_text(json.dumps([
            {"projectId": "p1", "rootPath": "/work/app"},
            {"projectId": "p2", "rootPath": "/work/app-e2e"},
            {"projectId": "p3", "rootPath": "/work/other"},
        ]))
        (projects / "workspaces.json").write_text(json.dumps([
            {"workspaceId": "w-main", "projectId": "p1", "mainRepoRoot": None},
            {"workspaceId": "w-paseo-tree", "projectId": "p1", "mainRepoRoot": "/work/app"},
            {"workspaceId": "w-manual-tree", "projectId": "p2", "mainRepoRoot": "/work/app"},
            {"workspaceId": "w-other", "projectId": "p3", "mainRepoRoot": None},
        ]))
        env = patch.dict(os.environ, {"PASEO_HOME": str(self.root / "paseo")})
        env.start()
        self.addCleanup(env.stop)
        self.agents = [
            {"cwd": "/work/app", "workspaceId": "w-main"},
            {"cwd": "~/.paseo/worktrees/x/tree", "workspaceId": "w-paseo-tree"},
            {"cwd": "/work/app-e2e", "workspaceId": "w-manual-tree"},
            {"cwd": "/work/other", "workspaceId": "w-other"},
            {"cwd": "/sweep", "workspaceId": "w-sweep"},
        ]

    def projects_file(self, *roots):
        path = self.root / "projects.txt"
        path.write_text("# audited\n" + "\n".join(roots) + "\n\n")
        return str(path)

    def test_projects_file_keeps_listed_roots_and_their_worktrees(self):
        cwds, warnings = SWEEP["discover"](self.agents, "/sweep", self.projects_file("/work/app", "/work/gone"))
        self.assertEqual(cwds, sorted(["/work/app", "/work/app-e2e", "/work/gone",
                                       os.path.expanduser("~/.paseo/worktrees/x/tree")]))
        self.assertEqual(warnings, ["not a Paseo project: /work/gone"])

    def test_without_projects_file_audits_every_agent_except_the_workspace(self):
        cwds, _ = SWEEP["discover"](self.agents, "/sweep", None)
        self.assertNotIn("/sweep", cwds)
        self.assertIn("/work/other", cwds)

    def test_listing_the_workspace_as_a_project_stops(self):
        with self.assertRaises(SystemExit):
            SWEEP["discover"](self.agents, "/work/app", self.projects_file("/work/app"))

    def test_select_takes_top_paseo_sessions_and_later_friction_notes(self):
        triage = [{"session_id": str(i), "paseo_agent_ids": [] if i == 1 else ["a"], "friction": i == 6}
                  for i in range(8)]
        in_window, selected = SWEEP["select"](triage, 3)
        self.assertEqual(len(in_window), 7)
        self.assertEqual([e["session_id"] for e in selected], ["0", "2", "3", "6"])


class LoopCandidatesTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="loop-test-")
        self.addCleanup(self.temp.cleanup)
        self.folder = Path(self.temp.name)

    def observation(self, name, recorded_at):
        (self.folder / name).write_text(f"---\nrecorded_at: {recorded_at}\ncategory: rework\n---\n# x\n")

    def test_new_observations_skip_linked_old_and_readme(self):
        self.observation("linked.md", "2026-12-14T10:00:00Z")
        self.observation("old.md", "2026-12-01T10:00:00Z")
        self.observation("new.md", "2026-12-14T10:00:00Z")
        (self.folder / "README.md").write_text("readme")
        since = datetime(2026, 12, 13, tzinfo=timezone.utc)
        found = LOOP["observations"]([self.folder], "| row | linked.md |", since)
        self.assertEqual([Path(o["path"]).name for o in found], ["new.md"])
        self.assertEqual(found[0]["category"], "rework")

    def test_confirmed_entries_without_experiment(self):
        ledger = ("# Findings ledger\n\n## WSA-001: ready\n\n- Status: confirmed\n- Experiment: none\n\n"
                  "## WSA-002: running\n\n- Status: confirmed\n- Experiment: branch x\n\n"
                  "## WSA-003: fresh\n\n- Status: new\n- Experiment: none\n")
        self.assertEqual(LOOP["confirmed_without_experiment"](ledger), [{"id": "WSA-001", "title": "ready"}])


if __name__ == "__main__":
    unittest.main()

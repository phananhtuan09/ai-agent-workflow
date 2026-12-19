import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "docs/evaluation/evals/review-flow/bin"))
import experiment as ev
import gold

sys.path.insert(0, str(ev.ROOT.parent / "evaluator-validation"))
import panel
import score
from compare import GROUPS


def row(case, arm, i):
    hits = [b["id"] for b in case["bugs"] if arm == "B" or b["id"] != "B3-2"]
    usage = dict(usd=1, seconds=2, models=["test"])
    return dict(pr=case["pr"], arm=arm, k=i, runner=usage, judge=usage,
                status="FAILED" if hits else "PASSED",
                findings=[dict(id=b, title=b, evidence="static", proof="file:line") for b in hits],
                verdict=dict(supported=True, reason="fixture", classes={b: "gold" for b in hits},
                             gold={b["id"]: b["id"] if b["id"] in hits else None for b in case["bugs"]}))


class Evaluation(unittest.TestCase):
    def setUp(self):
        self.rows = [row(c, arm, i) for arm in "AB" for c in ev.CASES for i in range(1, 4)]

    def decision(self):
        return ev.compare(self.rows, "B3-2", 3, ev.CASES)["decision"]

    def test_candidate_and_aa(self):
        self.assertEqual(len(self.rows), 66)
        self.assertEqual(self.decision(), "REVIEW_CANDIDATE")
        self.assertEqual(ev.compare(self.rows, "B3-2", 3, ev.CASES, True)["decision"], "AA_NOISE")
        self.rows = [dict(row(c, "B", i), arm=arm) for arm in "AB" for c in ev.CASES for i in range(1, 4)]
        self.assertEqual(self.decision(), "NO_BASELINE_GAP")

    def test_missing_duplicate_and_unsupported(self):
        item = self.rows.pop()
        with self.assertRaises(ValueError):
            self.decision()
        self.rows.append(self.rows[0])
        with self.assertRaises(ValueError):
            self.decision()
        self.rows[-1] = item
        item["verdict"]["supported"] = False
        with self.assertRaises(ValueError):
            self.decision()

    def test_target_regression_and_false_block(self):
        for bug in ("B3-2", "B3-1"):
            self.setUp()
            item = next(r for r in self.rows if r["arm"] == "B" and r["pr"] == 102)
            item["verdict"]["gold"][bug] = None
            item["verdict"]["classes"][bug] = "info_subjective"
            self.assertEqual(self.decision(), "REJECT")
        self.setUp()
        self.rows[33]["status"] = "FAILED"
        self.assertEqual(self.decision(), "REJECT")

    def test_gold_rejects_timeout_missing_or_wrong_assertion(self):
        path = ev.ROOT / "repro/f5.spec.ts"
        lines = path.read_text().splitlines()
        line = next(i for i, text in enumerate(lines, 1) if "// gold:" in text)
        result = dict(status="failed", error=dict(message="expect", location=dict(file=str(path), line=line)))
        spec = dict(title=next(t for t in lines if t.startswith("test(")).split("'")[1],
                    tests=[dict(results=[result])])
        report = dict(errors=[], suites=[dict(specs=[spec])])
        gold.check("pr-111", "f5", report, 1)
        result["status"] = "timedOut"
        with self.assertRaises(ValueError):
            gold.check("pr-111", "f5", report, 1)
        result["status"] = "failed"
        result["error"]["location"]["line"] = 1
        with self.assertRaises(ValueError):
            gold.check("pr-111", "f5", report, 1)
        report["suites"] = []
        with self.assertRaises(ValueError):
            gold.check("f5-clean", "f5", report, 0)

    def test_workspace_and_agent_contract(self):
        ev.frozen()
        with tempfile.TemporaryDirectory() as temp:
            bench = Path(temp).resolve()
            subprocess.run(["git", "clone", "-q", "--bare", ev.ROOT / "fixture.bundle", bench / "origin.git"], check=True)
            template = bench / "template"
            subprocess.run(["git", "clone", "-q", "-b", "main", bench / "origin.git", template], check=True)
            (template / "node_modules").mkdir()
            (template / "node_modules/example").write_text("original")
            recipe = Path(".claude/skills/runtime-e2e-test/references/project-runtime.md")
            (template / recipe).parent.mkdir(parents=True)
            (template / recipe).write_text("")
            case = ev.CASES[1]
            run = ev.workspace(bench, case, 1)
            repo = run / "repo"
            self.assertIn(str(repo / "node_modules"), (repo / recipe).read_text())
            (repo / "node_modules/example").write_text("modified")
            self.assertEqual((template / "node_modules/example").read_text(), "original")
            item = row(case, "A", 1)
            (repo / "report.md").write_text("Example report")
            ev.save(run / "runner.json", dict(status=item["status"], findings=item["findings"], report_path="report.md"))
            with patch.object(ev, "agent", side_effect=[("done", item["runner"]),
                                                       (json.dumps(item["verdict"]), item["judge"])]) as agent:
                actual = ev.trial(run, case, "test")
                self.assertEqual(actual["verdict"], item["verdict"])
                self.assertNotIn("B3-2", agent.call_args_list[0].args[2])
                self.assertIn("B3-2", agent.call_args_list[1].args[2])
            with self.assertRaises(ValueError):
                ev.evidence(run, str(bench / "template/node_modules/example"))


class EvaluatorValidation(unittest.TestCase):
    def setUp(self):
        self.rows = []
        for _ in range(5):
            self.rows.append({
                name: dict(supported=label is not None, reason="offline", **(label or {}))
                for name, (_, _, label) in panel.cases().items()
            })

    def test_complete_panel(self):
        report = score.metrics(self.rows)
        self.assertEqual(report["decision"], "PASS")
        self.assertEqual(report["counts"]["exact"], 180)
        self.assertEqual(report["counts"]["reject_cases"], 80)
        self.assertEqual(report["counts"]["tp"], 90)
        self.rows[0].pop("escape")
        with self.assertRaises(ValueError):
            score.metrics(self.rows)

    def test_consistent_error_and_unsafe_accept(self):
        for row in self.rows:
            row["foreign-0"] = row["runtime-0"]
        result = score.metrics(self.rows)
        self.assertEqual(result["counts"]["unsafe_accepts"], 5)
        self.assertEqual(result["ratios"]["consistency"], 1)
        self.assertEqual(result["decision"], "FAIL")

    def test_misses_and_wrong_mapping(self):
        for row in self.rows:
            row["subset-7"]["gold"].update({"B3-1": "F2", "B3-2": "F1"})
        report = score.metrics(self.rows)
        self.assertEqual(report["counts"]["fp"], 10)
        self.assertEqual(report["counts"]["fn"], 10)
        self.assertEqual(report["decision"], "FAIL")

    def test_malformed_verdict(self):
        self.rows[0]["missing-0"] = {}
        self.assertEqual(score.metrics(self.rows)["decision"], "FAIL")

    def test_calibration_gate(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            ev.save(root / "answers.json", self.rows)
            rejection = dict(supported=False, reason="inconsistent proof")
            ev.save(root / "provenance.json", [rejection] * 5)
            ev.save(root / "isolation.json", [self.rows[0]["subset-0"]] * 5)
            miss = dict(supported=True, classes={}, reason="missed", gold={"B5-1": None})
            ev.save(root / "transfer.json", [miss] * 5)
            self.assertEqual(score.evaluate(root)["decision"], "PASS")
            ev.save(root / "transfer.json", [miss] * 4 + [rejection])
            self.assertEqual(score.evaluate(root)["decision"], "FAIL")
            ev.save(root / "transfer.json", [miss] * 5)
            ev.save(root / "provenance.json", [rejection] * 4 + [miss])
            self.assertEqual(score.evaluate(root)["decision"], "FAIL")

    def test_ungradable_review_never_gets_credit(self):
        data = {str(c["pr"]): {f"{a}-{i}": row(c, "B", i)
                               for a in ("original", "weakened", "proposed") for i in range(3)}
                for c in ev.CASES}
        data["111"]["proposed-0"]["verdict"]["supported"] = False
        result = score.summary(data)
        self.assertEqual(result["original"]["held_out_hits"], 27)
        self.assertEqual(result["proposed"]["held_out_hits"], 26)
        self.assertEqual(result["proposed"]["unsupported"], [["111", 0]])

    def test_blind_groups(self):
        self.assertEqual(sorted(p for group in GROUPS for p in group), sorted(c["pr"] for c in ev.CASES))
        for group in GROUPS:
            self.assertEqual(len(group), len({c["feature"] for c in ev.CASES if c["pr"] in group}))


if __name__ == "__main__":
    unittest.main()

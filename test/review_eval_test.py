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
        item["invalid"] = dict(stage="judge", reason="timeout")
        with self.assertRaises(ValueError):
            self.decision()

    def test_ungraded_trials_catch_nothing(self):
        target = next(r for r in self.rows if r["arm"] == "B" and r["pr"] == 102)
        target["verdict"] = dict(supported=False, reason="missing proof")
        result = ev.compare(self.rows, "B3-2", 3, ev.CASES)
        self.assertEqual(result["decision"], "REJECT")
        self.assertEqual(result["arms"]["B"]["ungraded"], [102])
        self.setUp()
        clean = next(r for r in self.rows if r["arm"] == "B" and r["pr"] == 104)
        clean.update(invalid=dict(stage="runner", reason="no runner.json"), verdict=None)
        self.assertEqual(self.decision(), "REJECT")

    def test_repeated_gold_finding(self):
        case = next(c for c in ev.CASES if c["pr"] == 102)
        item = row(case, "B", 1)
        item["findings"].append(dict(id="F9", title="repeat", evidence="static", proof="file:line"))
        item["verdict"]["classes"]["F9"] = "gold"
        ev.validate(case, item)
        miss = row(case, "A", 1)
        miss.update(findings=[dict(id="F9", title="x", evidence="static", proof="p")],
                    verdict=dict(supported=True, reason="r", classes={"F9": "gold"}, gold=dict.fromkeys(miss["verdict"]["gold"])))
        with self.assertRaises(ValueError):
            ev.validate(case, miss)

    def test_regrade_saved_runs_and_miss_probe(self):
        case = next(c for c in ev.CASES if c["pr"] == 102)
        item = row(case, "B", 1)
        with tempfile.TemporaryDirectory() as temp:
            out = Path(temp)
            run = out / "bench/runs/PR-102/validate/r1"
            (run / "repo").mkdir(parents=True)
            (run / "case.md").write_text("case")
            (run / "repo/report.md").write_text("report")
            ev.save(run / "runner.json", dict(status=item["status"], findings=item["findings"], report_path="report.md"))
            miss = dict(supported=True, reason="miss", classes={}, gold=dict.fromkeys(item["verdict"]["gold"]))
            answers = [(json.dumps(item["verdict"]), item["judge"]), (json.dumps(miss), item["judge"])]
            with patch.object(ev, "git", return_value="diff"), patch.object(ev, "agent", side_effect=answers) as agent:
                ev.regrade(out, "judge")
            saved, probe = json.loads(next(out.glob("regrade-*.json")).read_text())
            self.assertNotIn("invalid", saved)
            self.assertTrue(probe["probe_ok"])
            self.assertIn("PASSED. No findings.", agent.call_args_list[1].args[2])
            self.assertTrue(json.loads((run / "runner.json").read_text())["findings"])
            # Missing runtime evidence fails the saved result but keeps the probe.
            findings = [dict(item["findings"][0], evidence="runtime-fail-head", proof="gone.txt")]
            ev.save(run / "runner.json", dict(status="FAILED", findings=findings, report_path="report.md"))
            for f in out.glob("regrade-*.json"):
                f.unlink()
            with patch.object(ev, "git", return_value="diff"), patch.object(ev, "agent", return_value=answers[1]), \
                    patch.object(ev.time, "strftime", return_value="second"):
                ev.regrade(out, "judge")
            saved, probe = json.loads((out / "regrade-second.json").read_text())
            self.assertEqual(saved["invalid"]["stage"], "runner")
            self.assertTrue(probe["probe_ok"])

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
                actual = ev.trial(run, case, "test", "judge")
                self.assertEqual(actual["verdict"], item["verdict"])
                self.assertNotIn("B3-2", agent.call_args_list[0].args[2])
                self.assertIn("B3-2", agent.call_args_list[1].args[2])
                self.assertEqual(agent.call_args_list[1].args[3], "judge")
            # A failed judge call is retried from the saved input; runner defects are kept as results.
            with patch.object(ev, "agent", side_effect=subprocess.TimeoutExpired("claude", 1)):
                failed = ev.grade(run, case, "judge", actual)
            self.assertEqual(failed["invalid"]["stage"], "judge")
            with patch.object(ev, "agent", return_value=(json.dumps(item["verdict"]), item["judge"])):
                self.assertNotIn("invalid", ev.grade(run, case, "judge", failed))
            (run / "runner.json").unlink()
            with patch.object(ev, "agent", return_value=("done", item["runner"])) as agent:
                broken = ev.trial(run, case, "test", "judge")
            self.assertEqual(broken["invalid"]["stage"], "runner")
            self.assertEqual(agent.call_count, 1)
            with self.assertRaises(ValueError):
                ev.evidence(run, str(bench / "template/node_modules/example"))
            (run / "proof.txt").write_text("head failed")
            self.assertEqual(ev.evidence(run, "proof.txt"), "head failed")
            note = f"{run / 'proof.txt'}:3 (E2E-06: PATCH '   ' -> 200); missing.txt"
            self.assertEqual(ev.proof_files(run, note), "head failed")
            with self.assertRaises(ValueError):
                ev.proof_files(run, "missing.txt (no file) /etc/hosts")
            with self.assertRaises(ValueError):
                ev.evidence(run, "../outside.txt")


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

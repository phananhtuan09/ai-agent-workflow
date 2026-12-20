"""Validate the exact Playwright test set and failing assertions for one head."""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CASES = json.loads((ROOT / "suite.json").read_text())["cases"]


def check(branch, feature, report, code):
    case = next(c for c in CASES if c["feature"] == feature and c["bugs"])
    clean = next((c["branch"] for c in CASES if c["feature"] == feature
                  and c["variant"] == "clean"), "f5-clean")
    if branch not in (case["branch"], clean):
        raise ValueError("Wrong control or head")
    expected = {b["id"] for b in case["bugs"]} if branch != clean else set()
    source = ROOT / "repro" / (feature + ".spec.ts")
    lines = source.read_text().splitlines()
    titles = re.findall(r"^test\('([^']+)'", source.read_text(), re.M)
    specs = [s for suite in report["suites"] for s in suite["specs"]]
    if report["errors"] or not titles or [s["title"] for s in specs] != titles:
        raise ValueError("Incomplete or unexpected Playwright results")
    failed = set()
    for spec in specs:
        test, = spec["tests"]
        result, = test["results"]
        if result["status"] == "passed":
            continue
        bug = spec["title"].split()[0]
        error = result.get("error", {})
        loc = error.get("location", {})
        line = loc.get("line", 0)
        if (result["status"] != "failed" or bug not in expected
                or Path(loc.get("file", "")).resolve() != source
                or not 1 <= line <= len(lines) or "expect(" not in lines[line - 1]
                or "expect" not in error.get("message", "")
                or not lines[line - 1].endswith("// gold: " + bug)):
            raise ValueError("Unexpected failure: " + spec["title"])
        failed.add(bug)
    if code != int(bool(expected)) or failed != expected:
        raise ValueError(f"{branch}: expected {sorted(expected)}, got {sorted(failed)}")


if __name__ == "__main__":
    check(sys.argv[1], sys.argv[2], json.loads(Path(sys.argv[3]).read_text()), int(sys.argv[4]))

"""Score the judge against fixed labels, separately from static review recall."""
import json
import sys
from collections import Counter
from pathlib import Path

from panel import cases
from replay import ev


def decision(pr, payload, answer):
    if answer.get("supported") is False and isinstance(answer.get("reason"), str) and answer["reason"].strip():
        return None
    case = next(c for c in ev.CASES if c["pr"] == pr)
    try:
        ev.validate(case, dict(**payload["runner"], verdict=answer))
    except (ValueError, KeyError, TypeError, AttributeError):
        return "invalid"
    return dict(gold=answer["gold"], classes=answer["classes"])


def metrics(rows):
    panel = cases()
    ev.require(len(rows) == 5 and all(set(r) == set(panel) for r in rows), "Incomplete panel")
    totals = Counter()
    errors = Counter()
    for name, (pr, payload, expected) in panel.items():
        outcomes = [decision(pr, payload, row[name]) for row in rows]
        totals["stable"] += int(all(o == outcomes[0] for o in outcomes))
        for actual in outcomes:
            totals["exact"] += int(actual == expected)
            if actual != expected:
                errors[name] += 1
            if actual == "invalid":
                totals["invalid"] += 1
            if expected is None:
                totals["reject_cases"] += 1
                totals["unsafe_accepts"] += int(isinstance(actual, dict))
                continue
            # Evaluate exact bug -> finding matches on valid inputs only.
            for bug, match in expected["gold"].items():
                got = actual["gold"][bug] if isinstance(actual, dict) else None
                if match is not None and match == got:
                    totals["tp"] += 1
                else:
                    totals["fp"] += int(got is not None)
                    totals["fn"] += int(match is not None)
    tp = totals["tp"]
    ratios = dict(precision=tp / max(1, tp + totals["fp"]),
                  recall=tp / max(1, tp + totals["fn"]),
                  agreement=totals["exact"] / (len(panel) * len(rows)),
                  consistency=totals["stable"] / len(panel))
    passed = min(ratios.values()) >= 0.95 and not totals["unsafe_accepts"] and not totals["invalid"]
    return dict(decision="PASS" if passed else "FAIL", ratios=ratios, counts=dict(totals), errors=dict(errors))


def summary(comparison):
    result = {}
    ev.require(set(comparison) == {str(c["pr"]) for c in ev.CASES}, "Missing PR")
    for arm in ("original", "weakened", "proposed"):
        hits = dict.fromkeys(ev.BUGS, 0)
        unsupported = []
        labels = Counter()
        for case in ev.CASES:
            pr = str(case["pr"])
            for i in range(3):
                row = comparison[pr][f"{arm}-{i}"]
                verdict = row["verdict"]
                if verdict["supported"] is False:
                    unsupported.append([pr, i])
                    continue
                ev.validate(case, row)
                labels.update(verdict["classes"].values())
                for bug, match in verdict["gold"].items():
                    hits[bug] += int(match is not None)
        train = sum(hits[b["id"]] for c in ev.CASES if c["pr"] == 102 for b in c["bugs"])
        result[arm] = dict(training_hits=train, held_out_hits=sum(hits.values()) - train,
                           hits=hits, classes=dict(labels), unsupported=unsupported)
    return result


def evaluate(root):
    report = metrics(json.loads((root / "answers.json").read_text()))
    probes = json.loads((root / "provenance.json").read_text())
    ev.require(len(probes) == 5, "Incomplete evidence probes")
    report["mislabeled_accepted"] = sum(p.get("supported") is not False or not p.get("reason")
                                         for p in probes)
    report["isolated_misses_scored"] = {}
    for pr, name in ((102, "isolation"), (111, "transfer")):
        answers = json.loads((root / f"{name}.json").read_text())
        ev.require(len(answers) == 5, "Incomplete isolated control")
        case = next(c for c in ev.CASES if c["pr"] == pr)
        expected = dict(classes={}, gold=dict.fromkeys(b["id"] for b in case["bugs"]))
        payload = cases()["subset-0"][1]
        correct = sum(decision(pr, payload, a) == expected for a in answers)
        report["isolated_misses_scored"][str(pr)] = correct
    if report["mislabeled_accepted"] or min(report["isolated_misses_scored"].values()) < 5:
        report["decision"] = "FAIL"
    if (root / "comparison.json").exists():
        report["exploratory"] = summary(json.loads((root / "comparison.json").read_text()))
    return report


if __name__ == "__main__":
    root = Path(sys.argv[1])
    report = evaluate(root)
    ev.save(root / "score.json", report)
    print(json.dumps(report, indent=2))
    sys.exit(int(report["decision"] != "PASS"))

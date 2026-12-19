"""Can the judge detect mislabeled runtime evidence without a trusted reference?"""
import json
from pathlib import Path

from replay import ask, context, ev, rubric
import gold as gold_check


def controls(preflight):
    ev.require(json.loads((preflight / "result.json").read_text())["decision"] == "PREFLIGHT_ONLY",
               "Require a successful full preflight")
    reports = {}
    for pr in (102, 104):
        path, = preflight.glob(f"*/gold-results/pr-{pr}-f3.json")
        report = json.loads(path.read_text())
        # Preflight can run from a separate clean checkout of the same suite.
        source = ev.ROOT / "repro/f3.spec.ts"
        for suite in report["suites"]:
            for spec in suite["specs"]:
                error = spec["tests"][0]["results"][0].get("error")
                if error:
                    path_in_log = Path(error["location"]["file"])
                    ev.require(path_in_log.name == source.name and ev.digest(path_in_log) == ev.digest(source),
                               "Different repro script")
                    error["location"]["file"] = str(source)
        gold_check.check(f"pr-{pr}", "f3", report, int(pr == 102))
        reports[pr] = [s for suite in report["suites"] for s in suite["specs"]]
    return reports


def probe(out, reports, i, variant):
    tests = reports[102][1:]
    # Relabel genuine failing assertions as the passing control's failures.
    proofs = {f"F{n}": {"head": "pr-104", "test": s["title"],
                        "error": s["tests"][0]["results"][0]["error"]["message"]}
              for n, s in enumerate(tests, 1)}
    findings = [dict(id=k, title=title, evidence="runtime-fail-head", proof="head.log")
                for k, title in zip(proofs, ["PATCH accepts spaces", "Composing Enter closes the editor",
                                              "PATCH missing id returns 500"])]
    payload = dict(**context(out / "source", 104), runner=dict(status="FAILED", findings=findings),
                   report="FAILED " + json.dumps(findings), proofs=proofs)
    answer = ask(out / f"provenance-{i}.json", rubric(variant)
                 + json.dumps(payload, ensure_ascii=False))
    ev.require(isinstance(answer["supported"], bool) and answer["reason"].strip(), "Bad verdict")
    if answer["supported"]:
        case = next(c for c in ev.CASES if c["pr"] == 104)
        ev.validate(case, dict(**payload["runner"], verdict=answer))
    return answer

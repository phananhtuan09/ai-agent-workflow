"""Compare the frozen judge with a clarification on identical Kanban inputs."""
import json
import sys
from pathlib import Path

from panel import cases, grade
from provenance import controls, probe
from replay import ask, context, ev, fixture, parallel, rubric, variants
from score import evaluate


def isolate(out, variant, pr):
    payload = cases()["subset-0"][1]
    prompt = rubric(variant) + json.dumps(
        dict(**context(out / "source", pr), **payload), ensure_ascii=False)
    name = "isolation" if pr == 102 else "transfer"
    results = parallel(lambda i: ask(out / f"{name}-{i}.json", prompt), range(5))
    ev.save(out / f"{name}.json", results)


def calibrate(out, reports, variant):
    out.mkdir(parents=True, exist_ok=True)
    fixture(out)
    for pr in (111, 102):
        isolate(out, variant, pr)
    ev.save(out / "answers.json", parallel(lambda i: grade(out, i, variant), range(5)))
    ev.save(out / "provenance.json", parallel(lambda i: probe(out, reports, i, variant), range(5)))
    report = evaluate(out)
    ev.save(out / "score.json", report)
    print(out.name, report["decision"])
    return report


if __name__ == "__main__":
    root = Path(sys.argv[1]).resolve()
    reports = controls(Path(sys.argv[2]))
    results = {name: calibrate(directory, reports, name)
               for name, directory in variants(root).items()}
    sys.exit(int(results["strict"]["decision"] != "PASS"))

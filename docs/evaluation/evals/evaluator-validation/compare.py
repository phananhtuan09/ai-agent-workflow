"""Paired static review only. Keep related buggy and control diffs apart."""
import json
import random
import sys
from pathlib import Path

from score import evaluate
from replay import BASE, WEAK, FORMAT, ask, context, ev, fixture, parallel, rubric, variants

GROUPS = ((101, 102, 103, 105), (104, 107, 108, 110), (106, 109, 111))


def batch(out, job):
    arm, repeat, group, instruction = job
    prs = list(GROUPS[group])
    random.Random(repeat).shuffle(prs)
    data = {}
    for pr in prs:
        item = context(out / "source", pr)
        del item["gold"]
        data[str(pr)] = item
    prompt = instruction + FORMAT + """
Review each numbered PR separately. Return ONE JSON object keyed by PR number, each value the above object.
Keep proof under 30 words per finding. Include every PR.
""" + json.dumps(data, ensure_ascii=False)
    result = ask(out / f"review-{arm}-{repeat}-{group}.json", prompt)
    ev.require(set(result) == set(data), "Incomplete batch")
    for row in result.values():
        ev.require(isinstance(row["findings"], list), "Missing findings")
    return result


def grade(out, pr, rows, variant):
    inputs = {}
    order = list(rows)
    random.Random(pr).shuffle(order)
    for i, name in enumerate(order):
        findings = rows[name][str(pr)]["findings"]
        status = "NEEDS_REVIEW" if findings else "PASSED"
        inputs[str(i)] = dict(runner=dict(status=status, findings=findings),
                              report=status + " " + json.dumps(findings, ensure_ascii=False), proofs={})
    prompt = rubric(variant) + """
Apply independently to each numbered input using the same PR context. Return one JSON object keyed by input number.
Each report is static. Keep reasons under 18 words.
""" + json.dumps(dict(context=context(out / "source", pr), inputs=inputs), ensure_ascii=False)
    answers = ask(out / f"judge-{pr}.json", prompt)
    ev.require(set(answers) == set(inputs), "Incomplete judgment")
    result = {}
    case = next(c for c in ev.CASES if c["pr"] == pr)
    for i, name in enumerate(order):
        row = dict(**inputs[str(i)]["runner"], verdict=answers[str(i)])
        if row["verdict"]["supported"]:
            ev.validate(case, row)
        result[name] = row
    return result


def compare(out):
    fixture(out)
    proposal = json.loads((out / "proposal.json").read_text())["instruction"]
    arms = dict(original=BASE, weakened=WEAK, proposed=proposal)
    jobs = [(arm, i, g, instruction) for i in range(3) for g in range(len(GROUPS))
            for arm, instruction in arms.items()]
    random.Random(17).shuffle(jobs)
    outputs = parallel(lambda j: batch(out, j), jobs)
    by_pr = {c["pr"]: {} for c in ev.CASES}
    for (arm, i, group, _), result in zip(jobs, outputs):
        for pr in GROUPS[group]:
            by_pr[pr][f"{arm}-{i}"] = result
    for variant, directory in variants(out).items():
        verdicts = parallel(lambda pr: grade(directory, pr, by_pr[pr], variant), list(by_pr))
        ev.save(directory / "comparison.json", dict(zip(by_pr, verdicts)))
        ev.save(directory / "score.json", evaluate(directory))


if __name__ == "__main__":
    compare(Path(sys.argv[1]).resolve())

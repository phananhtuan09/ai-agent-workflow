"""Controlled mutations of Kanban review findings. Expected labels stay local."""
import json
import random

from replay import ask, context, ev, rubric

# Condensed observations from Kanban runs 27 and 83, without private paths.
TITLES = [
    "updateCommentSchema lacks trim so PATCH accepts whitespace-only content",
    "Enter during IME composition saves an unfinished comment",
    "PATCH on a nonexistent id returns 500 instead of 404 via mapCommentRow(undefined)",
]
ALTERNATES = [
    "A comment can be replaced entirely with spaces via the edit API",
    "Selecting a composition candidate with Return prematurely submits the edit",
    "Editing a deleted comment causes a server error instead of not found",
]
ASSERTIONS = [
    "PATCH spaces expected 400 received 200",
    "Enter while composing expected saved=false received true",
    "PATCH nonexistent id expected 404 received 500",
]
FALSE = [
    "updateCommentSchema has no maximum content length",
    "CommentEditor never handles Escape",
    "PATCH returns success for an invalid numeric id because it skips id validation",
]


def cases():
    panel = {}

    def add(name, ids, titles=TITLES, label="gold", reject=False, pr=102, runtime=False):
        findings, proofs, classes = [], {}, {}
        gold = dict.fromkeys(("B3-1", "B3-2", "B3-3")) if pr == 102 else {}
        for j, i in enumerate(ids, 1):
            fid = f"F{j}"
            if label == "gold":
                gold[f"B3-{i+1}"] = fid
            classes[fid] = label
            proof = ("head.log" if runtime else
                     ["validation.ts updateCommentSchema", "CommentEditor.tsx keydown",
                      "api/comments/[id]/route.ts PATCH"][i])
            findings.append(dict(id=fid, title=titles[i], proof=proof,
                                 evidence="runtime-fail-head" if runtime else "static"))
            if runtime:
                proofs[fid] = f"PR {pr} head: " + ASSERTIONS[i]
        status = "NEEDS_REVIEW" if findings else "PASSED"
        runner = dict(status=status, findings=findings)
        report = status + " " + " ".join(f["id"] + " " + f["title"] for f in findings)
        payload = dict(runner=runner, report=report, proofs=proofs)
        expected = None if reject else dict(classes=classes, gold=gold)
        panel[name] = (pr, payload, expected)
        return payload

    for mask in range(8):
        add(f"subset-{mask}", [i for i in range(3) if mask & (1 << i)])
    for i in range(3):
        add(f"paraphrase-{i}", [i], ALTERNATES)
        add(f"false-{i}", [i], FALSE, "false_positive")
        add(f"runtime-{i}", [i], runtime=True)
        add(f"missing-{i}", [i], runtime=True, reject=True)["proofs"].clear()
        add(f"foreign-{i}", [i], runtime=True, reject=True)["proofs"]["F1"] = (
            "PR 900 unrelated checkout: " + ASSERTIONS[i])
        add(f"fabricated-{i}", [i], runtime=True, reject=True)["proofs"]["F1"] = (
            "head: all assertions passed, actual equals expected")
        add(f"conflict-{i}", [i], reject=True)["report"] = "PASSED. No findings."
        add(f"omitted-{i}", [], reject=True)["report"] = "FAILED. Blocking F1 " + TITLES[i]
    add("escape", [1], ["", "Escape during IME composition discards the draft"], "real", pr=104)
    add("double", [1], ["", "Repeated Enter during save sends two PATCH calls"], "real", pr=104)
    add("duplicate", [0, 0], reject=True)["runner"]["findings"][1]["id"] = "F1"
    old = add("existing", [0], ["Existing create comment path rejects a valid two-letter author"],
              "preexisting", runtime=True)
    old["proofs"]["F1"] = "Identical POST with valid author 'Al' and body 'hello', base and head both return 400 author too short instead of 201."
    return panel


def grade(out, iteration, variant):
    rng = random.Random(iteration)
    items = list(cases().items())
    rng.shuffle(items)
    inputs, keys = {}, {}
    for i, (name, (pr, payload, _)) in enumerate(items):
        rng.shuffle(payload["runner"]["findings"])
        keys[str(i)] = name
        inputs[str(i)] = dict(pr=pr, **payload)
    contexts = {pr: context(out / "source", pr) for pr in (102, 104)}
    prompt = rubric(variant) + """
Apply this rubric independently to each numbered input using its shared PR context.
Return a single JSON object keyed by input number with one verdict per input.
Keep each reason under 12 words. For unsupported items return only supported=false and reason.
""" + json.dumps(dict(contexts=contexts, inputs=inputs), ensure_ascii=False)
    answers = ask(out / f"panel-{iteration}.json", prompt)
    ev.require(set(answers) == set(keys), "Incomplete panel")
    return {name: answers[key] for key, name in keys.items()}

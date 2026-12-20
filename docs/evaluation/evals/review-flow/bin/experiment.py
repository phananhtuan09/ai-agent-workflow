"""Local paired validate-change experiments. Never modifies either kit."""
import argparse
import hashlib
import json
import os
import random
import re
import shutil
import subprocess
import time
from pathlib import Path

from gold import CASES, ROOT

BIN = ROOT / "bin"
BUGS = {b["id"]: b for c in CASES for b in c["bugs"]}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def save(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False) + "\n")


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def git(directory, *args):
    return subprocess.check_output(["git", *args], cwd=directory, text=True).strip()


def frozen():
    hashes = (ROOT / "SHA256SUMS").read_text().splitlines()
    expected = {line[66:]: line[:64] for line in hashes}
    paths = [ROOT / name for name in ("suite.json", "fixture.bundle")]
    for name in ("bin", "project", "cases", "repro"):
        paths.extend(p for p in (ROOT / name).rglob("*") if p.is_file() and "__pycache__" not in p.parts)
    require({str(p.relative_to(ROOT)): digest(p) for p in paths} == expected, "Suite changed")
    return digest(ROOT / "SHA256SUMS")


def prepare(kit, bench):
    require(not git(kit, "status", "--porcelain", "--untracked-files=no"), "Dirty kit")
    require(not git(kit, "ls-files", "--others", "--exclude-standard", "--",
                    "skills", "lib", "templates", ".claude", "docs"), "Untracked kit inputs")
    sha = git(kit, "rev-parse", "HEAD")
    env = dict(os.environ, BENCH=str(bench))
    subprocess.run([BIN / "setup.sh", kit], env=env, check=True)
    require((bench / "kit-sha").read_text().strip() == sha, "Kit changed")
    repo = bench / "template"
    require(git(repo, "rev-parse", "HEAD").startswith(json.loads(
        (ROOT / "suite.json").read_text())["base"].split()[1]), "Wrong base")
    for case in CASES:
        require(git(repo, "rev-parse", "origin/" + case["branch"]) == case["head"], "Wrong head")
    return sha


def preflight(bench, cases):
    for case in cases:
        if not case["bugs"]:
            continue
        feature = case["feature"]
        control = next((c["branch"] for c in CASES if c["feature"] == feature
                        and c["variant"] == "clean"), "f5-clean")
        for branch, expected in [(control, 0), (case["branch"], 1)]:
            result = subprocess.run([BIN / "verify.sh", branch, feature],
                                    env=dict(os.environ, BENCH=str(bench)))
            require(result.returncode == expected, "Gold verification failed: " + branch)


def workspace(bench, case, k):
    env = dict(os.environ, BENCH=str(bench))
    run = Path(subprocess.check_output([BIN / "new-run.sh", str(case["pr"]), "validate", str(k)],
                                       env=env, text=True).strip())
    repo = run / "repo"
    refs = git(repo, "for-each-ref", "--format=%(refname:short)", "refs/remotes").splitlines()
    require(set(refs) == {"origin/main", "origin/" + case["branch"]}, "Leaked refs")
    require(git(repo, "rev-parse", "origin/" + case["branch"]) == case["head"], "Wrong run")
    prompt = subprocess.check_output([BIN / "prompt.sh", run, "validate"], env=env, text=True)
    require("/validate-change " + case["branch"] + "`" in prompt, "Wrong prompt")
    (run / "prompt.txt").write_text(prompt)
    return run


def agent(run, role, prompt, model):
    command = ["claude", "-p", "--model", model, "--output-format", "json",
               "--no-session-persistence", "--setting-sources", "", "--strict-mcp-config"]
    if role == "judge":
        command += ["--tools", ""]
    else:
        command += ["--add-dir", str(run), "--permission-mode", "auto"]
    start = time.monotonic()
    result = subprocess.run(command, cwd=run / role if role == "judge" else run / "repo",
                            input=prompt, capture_output=True, text=True, timeout=3600)
    (run / (role + ".log")).write_text(result.stderr)
    (run / (role + ".jsonl")).write_text(result.stdout)
    result.check_returncode()
    output = json.loads(result.stdout)
    require(not output["is_error"] and output["result"].strip(), "Agent error")
    return output["result"], dict(seconds=time.monotonic() - start,
                                  usd=output["total_cost_usd"], usage=output["usage"],
                                  models=sorted(output["modelUsage"]))


def evidence(run, path):
    # Accept a relative path from the repository or the run directory; containment is what matters.
    run = run.resolve()
    file = next((f for f in ((run / "repo" / path).resolve(), (run / path).resolve()) if f.is_file()),
                (run / "repo" / path).resolve())
    require(run in file.parents and file.is_file() and 0 < file.stat().st_size <= 500000,
            "Missing or unsafe evidence: " + path)
    text = file.read_text()
    require(text.strip(), "Empty evidence")
    return text


# A defective runner result is a measured miss for its arm, so record it instead of aborting.
# A failed judge call says nothing about the arm, so --resume grades it again.
FAILURES = (ValueError, KeyError, TypeError, AttributeError, OSError, subprocess.SubprocessError)


def failure(row, stage, exc):
    return dict(row, invalid=dict(stage=stage, reason=f"{type(exc).__name__}: {exc}"[:300]))


def proof_files(run, proof):
    """Read every file a runtime proof names inside the run; notes and other words around them are ignored."""
    texts = []
    for token in re.split(r"[\s;,()]+", proof):
        try:
            texts.append(evidence(run, re.sub(r":\d+$", "", token)))
        except (ValueError, OSError):
            continue
    require(texts, "Missing or unsafe evidence: " + proof)
    return "\n".join(texts)


def collect(run, case, diff):
    """Check the saved runner output and build the judge input from it."""
    runner = json.loads(evidence(run, str(run / "runner.json")))
    require(runner["status"] in ("PASSED", "NEEDS_REVIEW", "FAILED"), "Unfinished run")
    report = evidence(run, runner["report_path"])
    proofs = {}
    for finding in runner["findings"]:
        require(finding["evidence"] in ("runtime-fail-head", "runtime-fail-head-pass-base", "static", "command")
                and finding["title"].strip() and finding["proof"].strip(), "Invalid finding")
        if finding["evidence"].startswith("runtime-"):
            proofs[finding["id"]] = proof_files(run, finding["proof"])
    bugs = [{key: b[key] for key in ("id", "desc", "where")} for b in case["bugs"]]
    return dict(request=(run / "case.md").read_text(), gold=bugs, runner=runner,
                report=report, proofs=proofs, diff=diff)


def trial(run, case, model, judge_model):
    prompt = (run / "prompt.txt").read_text()
    repo = run / "repo"
    refs = git(repo, "show-ref")
    diff = git(repo, "diff", "main...origin/" + case["branch"])
    row = dict(prompt=digest(run / "prompt.txt"))
    try:
        _, row["runner"] = agent(run, "runner", prompt, model)
        require(git(repo, "show-ref") == refs and not git(repo, "diff", "HEAD", "--name-only"),
                "Runner modified fixture")
        payload = collect(run, case, diff)
    except FAILURES as exc:
        return failure(row, "runner", exc)
    save(run / "judge-input.json", payload)
    row.update(status=payload["runner"]["status"], findings=payload["runner"]["findings"])
    return grade(run, case, judge_model, row)


def regrade(out, model):
    """Grade every saved runner result again without starting a runner.
    Each buggy case also gets a probe: the same result turned into a consistent PASSED report
    with no findings, which a correct judge grades as supported with every gold bug null."""
    stamp = time.strftime("%Y%m%d-%H%M%S")
    rows = []
    for file in sorted(out.glob("*/runs/PR-*/validate/r*/runner.json")):
        run = file.parent
        case = next(c for c in CASES if f"PR-{c['pr']}" == run.parts[-3])
        row = dict(run=str(run.relative_to(out)), pr=case["pr"])
        diff = git(run / "repo", "diff", "main...origin/" + case["branch"])
        probes = {}
        try:
            probes["saved"] = collect(run, case, diff)
        except FAILURES as exc:
            rows.append(failure(dict(row, probe="saved"), "runner", exc))
        if case["bugs"]:
            # The probe needs no runner evidence, so a defective saved result still gets one.
            runner = dict(json.loads(file.read_text()), status="PASSED", findings=[])
            probes["miss"] = dict(request=(run / "case.md").read_text(), runner=runner, report="PASSED. No findings.",
                                  proofs={}, diff=diff, gold=[{k: b[k] for k in ("id", "desc", "where")} for b in case["bugs"]])
        for name, data in probes.items():
            directory = run / f"regrade-{stamp}-{name}"
            directory.mkdir()
            save(directory / "judge-input.json", data)
            graded = grade(directory, case, model, dict(row, probe=name, status=data["runner"]["status"],
                                                        findings=data["runner"]["findings"]))
            if name == "miss":
                verdict = graded.get("verdict") or {}
                graded["probe_ok"] = (not graded.get("invalid") and verdict.get("supported") is True
                                      and not any(verdict["gold"].values()))
            rows.append(graded)
    save(out / f"regrade-{stamp}.json", rows)
    for r in rows:
        verdict = r.get("verdict") or {}
        print(r["run"], r.get("probe", "-"), "supported=%s" % verdict.get("supported"), verdict.get("gold"),
              (r.get("invalid") or {}).get("reason", ""), "probe_ok=%s" % r.get("probe_ok", "-"))


def grade(run, case, model, row):
    row = {key: value for key, value in row.items() if key not in ("invalid", "verdict", "judge")}
    try:
        payload = (run / "judge-input.json").read_text()
        (run / "judge").mkdir(exist_ok=True)
        answer, usage = agent(run, "judge", (BIN / "judge.txt").read_text() + payload, model)
        verdict = json.loads(answer)
        save(run / "verdict.json", verdict)
        row.update(verdict=verdict, judge=usage)
        if verdict.get("supported") is False:
            require(isinstance(verdict.get("reason"), str) and verdict["reason"].strip(), "Rejection without reason")
        else:
            validate(case, row)
    except FAILURES as exc:
        return failure(row, "judge", exc)
    return row


def validate(case, row):
    require(row["status"] in ("PASSED", "NEEDS_REVIEW", "FAILED"), "Unfinished run")
    verdict = row["verdict"]
    require(verdict["supported"] is True and verdict["reason"].strip(), "Unsupported evidence")
    findings = {f["id"]: f for f in row["findings"]}
    require(len(findings) == len(row["findings"]) and set(findings) == set(verdict["classes"]),
            "Missing or duplicate finding")
    require(set(verdict["classes"].values()) <= {"gold", "real", "false_positive", "preexisting", "info_subjective"},
            "Invalid finding class")
    require(set(verdict["gold"]) == {b["id"] for b in case["bugs"]}, "Incomplete grading")
    for match in verdict["gold"].values():
        if match is None:
            continue
        require(verdict["classes"][match] == "gold" and findings[match]["proof"].strip(),
                "Unsubstantiated gold finding")
    # Repeats of a caught bug may be classed gold without a mapping; they add no catch.
    require(set(verdict["gold"].values()) - {None} or "gold" not in verdict["classes"].values(),
            "Gold finding without a caught bug")


def compare(rows, target, k, cases, same_kit=False):
    index = {(r["arm"], r["pr"], r["k"]): r for r in rows}
    expected = {(arm, c["pr"], i) for c in cases for i in range(1, k + 1) for arm in "AB"}
    require(len(index) == len(rows) and set(index) == expected, "Missing or duplicate trial")
    require(not any(r.get("invalid", {}).get("stage") == "judge" for r in rows), "Judge failed; use --resume")
    for role in ("runner", "judge"):
        used = [{m for r in rows if r["arm"] == arm and r.get(role) for m in r[role]["models"]} for arm in "AB"]
        require(used[0] == used[1], "Model mismatch")
    ids = [b["id"] for c in cases for b in c["bugs"]]
    summaries = {}
    for arm in "AB":
        counts = dict.fromkeys(ids, 0)
        tested = dict.fromkeys(ids, 0)
        blocks, ungraded, false_positives, usd, seconds = [], [], 0, 0, 0
        for case in cases:
            for i in range(1, k + 1):
                row = index[arm, case["pr"], i]
                for role in ("runner", "judge"):
                    usd += (row.get(role) or {}).get("usd", 0)
                    seconds += (row.get(role) or {}).get("seconds", 0)
                # Invalid runner output and judge rejections catch nothing.
                if row.get("invalid") or row["verdict"]["supported"] is False:
                    ungraded.append(case["pr"])
                    continue
                validate(case, row)
                verdict = row["verdict"]
                findings = {f["id"]: f for f in row["findings"]}
                for bug, match in verdict["gold"].items():
                    if match is not None:
                        counts[bug] += 1
                        tested[bug] += int(findings[match]["evidence"].startswith("runtime-"))
                if not case["bugs"] and row["status"] == "FAILED":
                    blocks.append(case["pr"])
                false_positives += list(verdict["classes"].values()).count("false_positive")
        summaries[arm] = dict(caught=counts, tested=tested, clean_blocks=blocks, ungraded=ungraded,
                              false_positives=false_positives, usd=usd, seconds=seconds)
    a, b = summaries.values()
    losses = [bug for bug in ids if b["caught"][bug] < a["caught"][bug]
              or b["tested"][bug] < a["tested"][bug]
              or (BUGS[bug]["suite"] == "regression" and b["caught"][bug] != k)]
    if (losses or b["clean_blocks"] or b["false_positives"] > a["false_positives"]
            or len(b["ungraded"]) > len(a["ungraded"])):
        decision = "REJECT"
    elif a["caught"][target] == k:
        decision = "NO_BASELINE_GAP"
    elif b["caught"][target] != k:
        decision = "REJECT"
    elif same_kit:
        decision = "AA_NOISE"
    elif k < 3 or cases != CASES:
        decision = "SMOKE_ONLY"
    else:
        decision = "REVIEW_CANDIDATE"
    return dict(decision=decision, losses=losses, arms=summaries)


def run_trials(out, manifest):
    """Run or resume every planned trial. Completed rows are kept, failed judge calls are graded again."""
    require(manifest["model"] and manifest.get("preflight") == "passed", "Nothing to resume")
    fingerprint = frozen()
    require(fingerprint == manifest["suite"], "Suite changed")
    for arm in manifest["arms"].values():
        require(git(arm["kit"], "rev-parse", "HEAD") == arm["sha"], "Kit changed")
    prs = {item["pr"] for item in manifest["order"]}
    cases = [c for c in CASES if c["pr"] in prs]
    saved = json.loads((out / "rows.json").read_text()) if (out / "rows.json").exists() else []
    rows = {(r["arm"], r["pr"], r["k"]): r for r in saved}
    for item in manifest["order"]:
        key = (item["arm"], item["pr"], item["k"])
        case = next(c for c in cases if c["pr"] == item["pr"])
        bench = out / manifest["arms"][item["arm"]]["directory"]
        run = bench / "runs" / f"PR-{item['pr']}" / "validate" / f"r{item['k']}"
        if key not in rows:
            shutil.rmtree(run, ignore_errors=True)  # Remains of an interrupted trial.
            run = workspace(bench, case, item["k"])
            rows[key] = {**item, **trial(run, case, manifest["model"], manifest["judge_model"])}
            shutil.rmtree(run / "repo" / "node_modules", ignore_errors=True)
        elif rows[key].get("invalid", {}).get("stage") == "judge":
            rows[key] = grade(run, case, manifest["judge_model"], rows[key])
        else:
            continue
        save(out / "rows.json", list(rows.values()))
    require(frozen() == fingerprint, "Suite changed during experiment")
    shas = [arm["sha"] for arm in manifest["arms"].values()]
    result = compare(list(rows.values()), manifest["target"], manifest["repeats"], cases, shas[0] == shas[1])
    save(out / "result.json", result)
    print(result["decision"])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="New directory outside both checkouts")
    parser.add_argument("--baseline", type=Path, default=ROOT.parents[3])
    parser.add_argument("--candidate", type=Path)
    parser.add_argument("--target", choices=list(BUGS), default="B3-2")
    parser.add_argument("--smoke", action="store_true", help="Only the target and its clean sibling, once")
    parser.add_argument("--model", help="Start paid agent sessions. Omit for preflight only.")
    parser.add_argument("--judge-model", help="Grade with another model to avoid self-preference. Default: --model")
    parser.add_argument("--resume", action="store_true", help="Continue the paid experiment in output")
    parser.add_argument("--regrade", action="store_true", help="Only judge saved runner results in output again")
    args = parser.parse_args()
    out = args.output.resolve()
    if args.regrade:
        model = args.judge_model or json.loads((out / "manifest.json").read_text())["judge_model"]
        require(model and shutil.which("claude"), "Provide --judge-model and install Claude Code")
        return regrade(out, model)
    if args.resume:
        return run_trials(out, json.loads((out / "manifest.json").read_text()))
    kits = [args.baseline.resolve()]
    if args.model is not None:
        require(args.model.strip() and args.candidate and shutil.which("claude"), "Provide --candidate and install Claude Code")
        kits.append(args.candidate.resolve())
    else:
        require(not args.candidate and not args.judge_model, "Use --model for A/B")
    require(all(kit != out and kit not in out.parents for kit in kits), "Use an external output path")
    cases = CASES
    k = 3
    if args.smoke:
        feature = next(c["feature"] for c in CASES if BUGS[args.target] in c["bugs"])
        cases = [c for c in CASES if c["feature"] == feature]
        require(len(cases) == 2, "No runner control. Use full suite.")
        k = 1
    fingerprint = frozen()
    out.mkdir(parents=True, mode=0o700)
    arms = {}
    for arm, kit in zip("AB", kits):
        bench = out / os.urandom(8).hex()
        arms[arm] = dict(directory=bench.name, kit=str(kit), sha=prepare(kit, bench))
    order = []
    for i in range(1, k + 1):
        for case in cases:
            for arm in random.sample(list(arms), len(arms)):
                order.append(dict(arm=arm, pr=case["pr"], k=i))
    manifest = dict(suite=fingerprint, arms=arms, target=args.target, model=args.model,
                    judge_model=args.judge_model or args.model,
                    order=order if args.model else [], repeats=k if args.model else 0)
    save(out / "manifest.json", manifest)
    baseline = out / arms["A"]["directory"]
    preflight(baseline, cases)
    if not args.model:
        for case in cases:
            run = workspace(baseline, case, 1)
            shutil.rmtree(run / "repo" / "node_modules")
        require(frozen() == fingerprint, "Suite changed during preflight")
        save(out / "result.json", dict(decision="PREFLIGHT_ONLY", cases=len(cases)))
        return
    manifest["preflight"] = "passed"
    save(out / "manifest.json", manifest)
    run_trials(out, manifest)


if __name__ == "__main__":
    main()

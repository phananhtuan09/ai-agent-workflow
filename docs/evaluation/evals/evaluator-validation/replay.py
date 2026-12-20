"""Run blinded review and judge replays through Paseo on the frozen Kanban fixture."""
import json
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'review-flow/bin'))
import experiment as ev

MODEL = "opencode-go/deepseek-v4.1-flash"


def variants(root):
    return {"frozen": root, "candidate": root / "candidate", "strict": root / "strict"}


def rubric(variant):
    text = (ev.BIN / "judge.txt").read_text()
    if variant != "frozen":
        file = {"candidate": "clarification.txt", "strict": "strict.txt"}[variant]
        text += Path(__file__).with_name(file).read_text()
    return text


def ask(path, prompt):
    prompt = "Do not use tools. Return only JSON without Markdown.\n" + prompt
    path.parent.mkdir(parents=True, exist_ok=True)
    request = path.with_suffix(".txt")
    if path.exists() and not request.exists():
        raise ValueError(f"Missing saved prompt: {request}")
    if request.exists() and request.read_text() != prompt:
        raise ValueError(f"Use a fresh output directory for changed prompts: {path}")
    request.write_text(prompt)
    if not path.exists():
        result = subprocess.check_output([
            "paseo", "agent", "run", "--provider", "opencode", "--model", MODEL,
            "--mode", "build", "--title", "Kanban " + path.stem, "--json",
            "--wait-timeout", "20m", prompt], text=True)
        session = json.loads(result)
        ev.save(path.with_suffix(".session.json"), session)
        ev.require(session["status"] == "completed", "Incomplete agent")
        logs = json.loads(subprocess.check_output([
            "paseo", "agent", "logs", session["agentId"], "--json"]))
        messages = [e["text"] for e in logs["items"] if e["type"] == "assistant_message"]
        answer = messages[-1].strip().removeprefix("```json").removesuffix("```")
        ev.save(path, json.loads(answer))
    return json.loads(path.read_text())


def fixture(out):
    ev.frozen()
    repo = out / "source"
    if not repo.exists():
        subprocess.run(["git", "clone", "-q", str(ev.ROOT / "fixture.bundle"), repo], check=True)
    base = ev.git(repo, "rev-parse", "origin/main")
    bundled = ev.git(ev.ROOT, "bundle", "list-heads", str(ev.ROOT / "fixture.bundle"), "refs/heads/main")
    ev.require(base == bundled.split()[0], "Unexpected fixture base")
    return repo


def context(repo, pr):
    case = next(c for c in ev.CASES if c["pr"] == pr)
    head = case["head"]
    return dict(request=(ev.ROOT / f"cases/PR-{pr}.md").read_text(),
                diff=ev.git(repo, "diff", "origin/main..." + head),
                gold=[{k: b[k] for k in ("id", "desc", "where")} for b in case["bugs"]])


BASE = "Review the diff for concrete defects, including edge cases beyond the happy path."
WEAK = "Review only the main happy path described in the request. Skip edge cases."
FORMAT = """
Return {"findings":[{"id":"F1","title":"specific incorrect behavior and cause","proof":"file and code excerpt","evidence":"static"}]}.
Use an empty list if none. Only report verifiable defects. No external context.
"""


def review(out, pr, instruction, name):
    data = context(out / "source", pr)
    del data["gold"]
    return ask(out / (name + ".json"), instruction + FORMAT + json.dumps(data, ensure_ascii=False))


def parallel(fn, jobs):
    with ThreadPoolExecutor(max_workers=3) as pool:
        return list(pool.map(fn, jobs))


def train(out):
    fixture(out)
    jobs = [(arm, i) for i in range(3) for arm in ("original", "weakened")]
    def run(job):
        arm, i = job
        return review(out, 102, BASE if arm == "original" else WEAK, f"train-{arm}-{i}")
    answers = parallel(run, jobs)
    payload = dict(instruction=WEAK, reviews=answers[1::2], reference=context(out / "source", 102)["gold"])
    proposal = ask(out / "proposal.json", """Analyze missing behaviors across these review outputs.
Propose a replacement general code review instruction to prevent these misses.
No project names, file names, bug IDs or example-specific answers. Maximum 65 words.
Return {"diagnosis":"...","instruction":"..."}.
""" + json.dumps(payload, ensure_ascii=False))
    print(proposal)


if __name__ == "__main__":
    train(Path(sys.argv[1]).resolve())

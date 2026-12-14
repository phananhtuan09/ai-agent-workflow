#!/usr/bin/env python3
"""Prepare the nightly Paseo friction sweep: discover, triage, select, extract.

Runs steps 1-3 of references/nightly-sweep.md and prints one JSON manifest, so the sweep
agent only reads the selected traces and writes observations. Needs `workflow-evaluation`
installed next to this skill for extract_session_trace.py.
"""
import argparse
import json
import os
import re
import subprocess
import sys
from datetime import date
from pathlib import Path

SKILL_ROOT = Path(__file__).resolve().parents[1]
EXTRACTOR = SKILL_ROOT.parent / "workflow-evaluation" / "extract_session_trace.py"


def norm(path):
    return os.path.normpath(os.path.expanduser(path))


def paseo_home():
    return Path(os.environ.get("PASEO_HOME") or "~/.paseo").expanduser()


def paseo_agents():
    out = subprocess.run(["paseo", "ls", "-a", "-g", "--json"], capture_output=True, text=True, check=True).stdout
    data = json.loads(out)
    return data if isinstance(data, list) else data.get("agents", [])


def read_projects_file(path):
    lines = Path(path).read_text(encoding="utf-8").splitlines()
    return {norm(line.strip()) for line in lines if line.strip() and not line.lstrip().startswith("#")}


def project_workspaces(roots):
    """Paseo workspace ids of the listed roots, including Paseo-created and manual git worktrees."""
    base = paseo_home() / "projects"
    projects = json.loads((base / "projects.json").read_text(encoding="utf-8"))
    workspaces = json.loads((base / "workspaces.json").read_text(encoding="utf-8"))
    project_ids = {p["projectId"] for p in projects if norm(p["rootPath"]) in roots}
    unknown = sorted(roots - {norm(p["rootPath"]) for p in projects})
    ids = {w["workspaceId"] for w in workspaces
           if w.get("projectId") in project_ids or norm(w.get("mainRepoRoot") or "/") in roots}
    return ids, unknown


def discover(agents, workspace, projects_file):
    """Return (project cwds, warnings). Raises SystemExit when the workspace is audited."""
    warnings = []
    if projects_file:
        roots = read_projects_file(projects_file)
        if workspace in roots:
            sys.exit(f"sweep workspace {workspace} is listed in {projects_file}; it must not be an audited project")
        ids, unknown = project_workspaces(roots)
        warnings += [f"not a Paseo project: {root}" for root in unknown]
        cwds = set(roots) | {norm(a["cwd"]) for a in agents if a.get("cwd") and a.get("workspaceId") in ids}
    else:
        cwds = {norm(a["cwd"]) for a in agents if a.get("cwd")}
    # Agents in the sweep workspace are earlier sweep runs, never an audited project.
    cwds.discard(workspace)
    return sorted(cwds), warnings


def run_extractor(args):
    result = subprocess.run([sys.executable, str(EXTRACTOR), *args], capture_output=True, text=True)
    if result.returncode != 0:
        raise RuntimeError(result.stderr.strip() or f"extractor exited {result.returncode}")
    return result.stdout


def select(triage, top):
    """Top `top` Paseo-backed sessions, plus any remaining one with a #friction note."""
    paseo = [entry for entry in triage if entry.get("paseo_agent_ids")]
    return paseo, [entry for i, entry in enumerate(paseo) if i < top or entry.get("friction")]


def frontmatter(path):
    text = path.read_text(encoding="utf-8", errors="replace")
    match = re.match(r"---\n(.*?)\n---", text, re.S)
    fields = {}
    for line in (match.group(1).splitlines() if match else []):
        key, sep, value = line.partition(":")
        if sep:
            fields[key.strip()] = value.strip()
    return fields


def existing_observations(folder):
    found = []
    for path in sorted(Path(folder).glob("*.md")):
        if path.name == "README.md":
            continue
        fields = frontmatter(path)
        found.append({"file": str(path), "session_reference": fields.get("session_reference", ""),
                      "category": fields.get("category", "")})
    return found


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--projects-file", help="Project roots to audit, one per line; default: every Paseo project.")
    parser.add_argument("--date", default=date.today().isoformat(), help="Run day (local), default today.")
    parser.add_argument("--top", type=int, default=5, help="Sessions to deep-dive besides #friction ones.")
    parser.add_argument("--workspace", default=".", help="Sweep workspace, default the current directory.")
    args = parser.parse_args()

    if not EXTRACTOR.is_file():
        sys.exit(f"workflow-evaluation is not installed next to this skill: {EXTRACTOR} is missing")
    workspace = norm(os.path.abspath(args.workspace))
    projects, warnings = discover(paseo_agents(), workspace, args.projects_file)
    if not projects:
        sys.exit("no project to audit")

    project_args = [arg for path in projects for arg in ("--project", path)]
    triage = json.loads(run_extractor(["--triage", "--since", args.date, "--top", str(args.top), *project_args]))
    in_window, selected = select(triage["triage"], args.top)

    observations = existing_observations(Path(workspace) / "docs/evaluation/observations")
    traces_root = Path(workspace) / "docs/evaluation/session-traces"
    deep_dive = []
    for entry in selected:
        out_dir = traces_root / entry["runtime"] / entry["session_id"]
        item = {key: entry[key] for key in ("rank", "project", "runtime", "session_id", "paseo_agent_ids",
                                            "friction", "score", "transcript_path")}
        try:
            run_extractor(["--runtime", entry["runtime"], "--input", entry["transcript_path"],
                           "--output-dir", str(out_dir)])
            item["trace_path"] = str(out_dir / "session-trace.json")
        except RuntimeError as exc:
            item["extract_error"] = str(exc)
        ids = [entry["session_id"], *entry["paseo_agent_ids"]]
        item["existing_observations"] = [o for o in observations if any(i in o["session_reference"] for i in ids)]
        deep_dive.append(item)

    reports = triage["projects"]
    manifest = {
        "window": triage["window"],
        "workspace": workspace,
        "projects_scanned": len(projects),
        "projects_with_sessions": [r["project"] for r in reports if r["counts"]["sessions"]],
        "paseo_sessions_in_window": len(in_window),
        "deep_dive": deep_dive,
        "evidence_gaps": sum(r["counts"]["evidence_gaps"] for r in reports),
        "unknown_activity": sum(r["counts"]["unknown_activity"] for r in reports),
        "issues": [issue for r in reports for issue in r["issues"]],
        "warnings": warnings,
    }
    json.dump(manifest, sys.stdout, indent=2, ensure_ascii=False)
    print()


if __name__ == "__main__":
    main()

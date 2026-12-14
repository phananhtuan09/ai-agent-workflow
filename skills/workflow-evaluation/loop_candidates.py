#!/usr/bin/env python3
"""Precheck for the improvement loop: is there anything new to pick?

Prints JSON with `proceed`, the observations recorded since --since that the findings ledger
does not cite by file name yet, and ledger entries the human confirmed that have no experiment.
Reads only; never edits the ledger or the observations.
"""
import argparse
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path


def parse_time(value):
    if not value:
        return None
    try:
        moment = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    # A naive time is local time, as in extract_session_trace.py.
    return moment if moment.tzinfo else moment.astimezone()


def frontmatter(text):
    match = re.match(r"---\n(.*?)\n---", text, re.S)
    fields = {}
    for line in (match.group(1).splitlines() if match else []):
        key, sep, value = line.partition(":")
        if sep:
            fields[key.strip()] = value.strip()
    return fields


def observations(folders, ledger_text, since):
    found = []
    for folder in folders:
        for path in sorted(Path(folder).glob("*.md")):
            if path.name == "README.md" or path.name in ledger_text:
                continue
            fields = frontmatter(path.read_text(encoding="utf-8", errors="replace"))
            recorded = parse_time(fields.get("recorded_at"))
            if since and recorded and recorded < since:
                continue
            found.append({"path": str(path), "recorded_at": fields.get("recorded_at", ""),
                          "category": fields.get("category", ""), "subject": fields.get("subject", ""),
                          "session_reference": fields.get("session_reference", "")})
    return found


def confirmed_without_experiment(ledger_text):
    entries = []
    for block in re.split(r"(?m)^(?=## )", ledger_text):
        heading = re.match(r"## (\S+?):\s*(.*)", block)
        status = re.search(r"(?m)^- Status:\s*(\S+)", block)
        experiment = re.search(r"(?m)^- Experiment:\s*(.*)$", block)
        if heading and status and status.group(1) == "confirmed" and (
                not experiment or experiment.group(1).strip() == "none"):
            entries.append({"id": heading.group(1), "title": heading.group(2).strip()})
    return entries


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--observations", action="append",
                        help="Observation folder (repeatable); default docs/evaluation/observations.")
    parser.add_argument("--ledger", default="docs/evaluation/reports/findings-ledger.md")
    parser.add_argument("--since", help="Only observations recorded at or after this ISO time (naive = local).")
    args = parser.parse_args()

    since = parse_time(args.since) if args.since else None
    if args.since and since is None:
        sys.exit(f"invalid --since: {args.since}")
    ledger = Path(args.ledger)
    ledger_text = ledger.read_text(encoding="utf-8") if ledger.is_file() else ""
    new = observations(args.observations or ["docs/evaluation/observations"], ledger_text, since)
    confirmed = confirmed_without_experiment(ledger_text)
    proceed = bool(new or confirmed)
    result = {
        "proceed": proceed,
        "reason": "new observations or confirmed entries to pick from" if proceed
        else "no new unlinked observation and no confirmed entry without an experiment",
        "since": since.astimezone(timezone.utc).isoformat() if since else None,
        "new_observations": new,
        "confirmed_without_experiment": confirmed,
    }
    json.dump(result, sys.stdout, indent=2, ensure_ascii=False)
    print()


if __name__ == "__main__":
    main()

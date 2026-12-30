#!/usr/bin/env python3
"""List the units of a diff, or render a human review plan and that diff as one HTML page."""

import argparse
import base64
import hashlib
import html
import json
import re
import subprocess
import sys
from pathlib import Path

HUNK = re.compile(r"@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@(.*)")
FILE_STATUS = {"A": "mới", "D": "xóa", "R": "đổi tên", "M": "sửa", "T": "đổi loại"}
IMAGE_TYPES = {".png": "png", ".jpg": "jpeg", ".jpeg": "jpeg", ".webp": "webp"}
MAX_CHANGES = 6
MAX_DECISIONS = 5
# Characters. The page only works when each screen can be read at a glance.
LIMITS = {"title": 70, "question": 70, "what": 40, "value": 30, "option": 45, "fact": 80}
REQUIRED = {
    "plan": ("label", "title", "changes", "decisions", "fix", "unchecked", "added", "groups"),
    "changes": ("what", "before", "after", "basis"),
    "decisions": ("question", "context", "options"),
    "groups": ("title", "why", "files"),
    "cases": ("title", "rows"),
    "review": ("source", "head"),
}
CHEVRON = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5"/></svg>'
ARROW = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 6h8M6.5 2.5 10 6l-3.5 3.5"/></svg>'
NOT_RUN = '<small class="not-run">Đọc code, chưa chạy thử</small>'


def git(repo, *args):
    result = subprocess.run(
        ["git", "-C", repo, "--literal-pathspecs", *args], stdout=subprocess.PIPE, stderr=subprocess.PIPE
    )
    if result.returncode != 0:
        sys.exit("git failed: " + result.stderr.decode("utf-8", "replace").strip())
    return result.stdout.decode("utf-8", "replace")


def commit(repo, ref):
    return git(repo, "rev-parse", "--verify", "--end-of-options", ref + "^{commit}").strip()


def changed_files(repo, base, head):
    """Map each changed path (new path for a rename) to its status letter and old path."""
    fields = git(repo, "diff", "--name-status", "-z", "-M", base, head).split("\0")
    files, i = {}, 0
    while i < len(fields) - 1:
        status = fields[i][0]
        renamed = status in "RC"
        old, new = fields[i + 1], fields[i + 2] if renamed else fields[i + 1]
        files[new] = (status, old)
        i += 3 if renamed else 2
    return files


def file_rows(repo, base, head, path, old_path):
    """Return (kind, old line, new line, text) rows; kind is hunk, add, del, ctx, or note."""
    paths = [path] if path == old_path else [old_path, path]
    patch = git(repo, "diff", "-M", "--no-ext-diff", "--no-textconv", "--no-color", base, head, "--", *paths)
    rows, old, new, in_hunk = [], 0, 0, False
    for line in patch.split("\n")[:-1]:
        # A type change (file to symlink) yields a second patch for the same path.
        if line.startswith("diff --git "):
            in_hunk = False
        match = HUNK.match(line)
        if match:
            old, new, in_hunk = int(match[1]), int(match[2]), True
            rows.append(("hunk", None, None, match[3].strip()))
        elif not in_hunk:
            if line.startswith(("Binary files", "old mode", "new mode")):
                rows.append(("note", None, None, line))
        elif line.startswith("+"):
            rows.append(("add", None, new, line[1:]))
            new += 1
        elif line.startswith("-"):
            rows.append(("del", old, None, line[1:]))
            old += 1
        elif line.startswith("\\"):
            rows.append(("note", None, None, line[2:]))
        else:
            rows.append(("ctx", old, new, line[1:]))
            old, new = old + 1, new + 1
    return rows or [("note", None, None, "Không đổi nội dung")]


def split_rows(rows):
    """Cut rows at hunks, and cut long hunks near a blank line, so one unit fits on about one screen."""
    parts = []
    for row in rows:
        size = len(parts[-1]) if parts else 0
        full = size >= 80 or (size >= 40 and not row[3].strip())
        if not parts or (row[0] == "hunk" and size) or full:
            parts.append([])
        parts[-1].append(row)
    return parts


def read_units(repo, base, head, files):
    units = {}
    for path, (_, old_path) in files.items():
        for rows in split_rows(file_rows(repo, base, head, path, old_path)):
            lines = [row[2] or row[1] for row in rows if row[2] or row[1]]
            units[f"U{len(units) + 1}"] = {
                "path": path,
                "rows": rows,
                "span": f"{lines[0]}–{lines[-1]}" if lines else "",
                "added": sum(row[0] == "add" for row in rows),
                "removed": sum(row[0] == "del" for row in rows),
            }
    return units


def size(units, ids):
    return sum(units[i]["added"] + units[i]["removed"] for i in ids)


def used_units(plan):
    return list(dict.fromkeys(i for item in plan["changes"] + plan["decisions"] for i in item.get("units", [])))


def missing_fields(plan):
    problems = []

    def need(name, item, fields):
        missing = [field for field in fields if field not in item]
        if missing:
            problems.append(f"{name} is missing: {', '.join(missing)}")

    need("plan", plan, REQUIRED["plan"])
    for name in ("changes", "decisions", "groups", "cases"):
        for n, item in enumerate(plan.get(name, []), 1):
            # A decision shows a result only when it has one, and then needs all of it.
            pair = ("before", "after", "basis") if name == "decisions" and {"before", "after"} & item.keys() else ()
            need(f"{name} item {n}", item, REQUIRED[name] + pair)
    if plan.get("review"):
        need("review", plan["review"], REQUIRED["review"])
    return problems


def check_plan(plan, units, files):
    problems = []

    def short(kind, value):
        if not value.strip():
            problems.append(f"empty {kind}")
        elif len(value) > LIMITS[kind]:
            problems.append(f"{kind} is {len(value)} characters, over {LIMITS[kind]}: {value}")

    short("title", plan["title"])
    for name, most in (("changes", MAX_CHANGES), ("decisions", MAX_DECISIONS)):
        if len(plan[name]) > most:
            problems.append(f"more than {most} {name}")
    if not plan["changes"]:
        problems.append("no changes listed")

    def check_result(name, item):
        short("value", item["before"])
        short("value", item["after"])
        if item["basis"] not in ("ran", "read"):
            problems.append(f'basis must be "ran" or "read": {name}')

    for change in plan["changes"]:
        short("what", change["what"])
        check_result(change["what"], change)
    for decision in plan["decisions"]:
        short("question", decision["question"])
        if "before" in decision:
            check_result(decision["question"], decision)
        if len(decision["options"]) < 2:
            problems.append(f"fewer than two options: {decision['question']}")
        for option in decision["options"]:
            short("option", option)
        if decision.get("open_code") and not decision.get("units"):
            problems.append(f"open_code without units: {decision['question']}")
    for name in ("fix", "unchecked", "added"):
        for fact in plan[name]:
            short("fact", fact)

    used = used_units(plan)
    problems += [f"unknown unit: {i}" for i in used if i not in units]
    grouped = [path for group in plan["groups"] for path in group["files"]]
    needed = {unit["path"] for i, unit in units.items() if i not in used}
    problems += [f"changed code not on the page: {path}" for path in files if path in needed - set(grouped)]
    problems += [f"not in the diff: {path}" for path in dict.fromkeys(grouped) if path not in files]
    problems += [f"file in more than one group: {path}" for path in dict.fromkeys(grouped) if grouped.count(path) > 1]
    problems += [f"group without a reason: {group['title']}" for group in plan["groups"] if not group["why"].strip()]
    return problems


def text(value):
    return re.sub(r"`([^`]+)`", r"<code>\1</code>", html.escape(value))


def fold(title, body, is_open=False):
    return f'<details{" open" if is_open else ""}><summary>{CHEVRON}{title}</summary><div class="in">{body}</div></details>' if body else ""


def render_unit(i, unit, files):
    status, old_path = files[unit["path"]]
    name = unit["path"] if unit["path"] == old_path else f"{old_path} → {unit['path']}"
    rows = []
    for kind, old, new, content in unit["rows"]:
        sign = {"add": "+", "del": "-", "ctx": " "}.get(kind, "")
        rows.append(f'<tr class="{kind}"><td>{old or ""}</td><td>{new or ""}</td><td>{sign}{html.escape(content)}</td></tr>')
    return (
        f'<div class="unit" data-unit="{i}"><div class="name"><span>{html.escape(name)} {unit["span"]}</span>'
        f'<span>{FILE_STATUS.get(status, status)} <b class="yes">+{unit["added"]}</b> <b class="no">−{unit["removed"]}</b></span></div>'
        f'<div class="code"><table>{"".join(rows)}</table></div></div>'
    )


def render_code(ids, units, files):
    return "".join(render_unit(i, units[i], files) for i in ids)


def render_image(folder, name, alt):
    path = (folder / name).resolve()
    if folder.resolve() not in path.parents or path.suffix.lower() not in IMAGE_TYPES or not path.is_file():
        sys.exit(f"Image must be a PNG, JPEG, or WebP inside the plan folder: {name}")
    data = base64.b64encode(path.read_bytes()).decode()
    return f'<img alt="{html.escape(alt)}" src="data:image/{IMAGE_TYPES[path.suffix.lower()]};base64,{data}">'


def render_value(item, side):
    tone = item.get("tones", ["", ""])[side == "after"]
    return f'<b class="{html.escape(tone)}">{text(item[side])}</b>'


def render_step(short, title, body, options, more):
    choices = "".join(
        f'<button type="button" aria-pressed="false" data-value="{html.escape(option)}"><kbd>{n}</kbd><span>{text(option)}</span></button>'
        for n, option in enumerate(options, 1)
    )
    if options:
        choices = (
            f'<div class="choices">{choices}<label class="own"><kbd>{len(options) + 1}</kbd>'
            f'<input type="text" placeholder="Khác, nhập ý của bạn" aria-label="Ý khác cho: {html.escape(title)}"></label></div>'
        )
    return (
        f'<section class="step" data-short="{html.escape(short)}" hidden><h1 tabindex="-1">{text(title)}</h1>'
        f'{body}{choices}<div class="more">{more}</div></section>'
    )


def render_changes(plan, units, files):
    rows = "".join(
        f'<tr><th scope="row">{text(item["what"])}{NOT_RUN if item["basis"] == "read" else ""}</th>'
        f'<td>{render_value(item, "before")}</td><td>{ARROW}{render_value(item, "after")}</td></tr>'
        for item in plan["changes"]
    )
    cases = "".join(
        f'<h2>{text(table["title"])}</h2><table class="cases"><thead><tr><th>Tình huống</th><th>Trước</th><th>Sau</th><th>Ghi chú</th></tr></thead><tbody>'
        + "".join("<tr>" + "".join(f"<td>{text(cell)}</td>" for cell in row) + "</tr>" for row in table["rows"])
        + "</tbody></table>"
        for table in plan.get("cases", [])
    )
    ids = list(dict.fromkeys(i for item in plan["changes"] for i in item.get("units", [])))
    more = fold("Bảng đầy đủ", cases) + fold("Code", render_code(ids, units, files))
    return render_step("Thay đổi chính", plan["title"], f'<table class="list">{rows}</table>', ["Đúng ý tôi", "Có chỗ chưa đúng"], more)


def render_decision(item, units, files, folder):
    pair = ""
    if "before" in item:
        labels = item.get("labels", ["Trước", "Sau"])
        pair = (
            f'<div class="pair"><div><small>{text(labels[0])}</small>{render_value(item, "before")}</div>'
            f'<div><span class="arrow">{ARROW}</span><small>{text(labels[1])}</small>{render_value(item, "after")}</div></div>'
            + (NOT_RUN if item["basis"] == "read" else "")
        )
    code = render_code(item.get("units", []), units, files)
    image = render_image(folder, item["image"], item["question"]) if item.get("image") else ""
    more = fold("Vì sao hỏi", f'<p>{text(item["context"])}</p>')
    # Risky code nobody ran is read here, so it must not hide behind a click.
    more += fold("Ảnh", image) + fold("Code", code, True) if item.get("open_code") else fold("Ảnh và code" if image else "Code", image + code)
    return render_step(item["question"], item["question"], pair, item["options"], more)


def render_result(plan, repo, head, units, files):
    review, unchecked = plan.get("review"), list(plan["unchecked"])
    if not review:
        unchecked.insert(0, "Chưa có agent nào review thay đổi này")
    elif commit(repo, review["head"]) != head:
        unchecked.insert(0, f"Kết quả {review['source']} là của commit cũ")
    facts = "".join(
        f'<div class="{kind}"><dt>{label}</dt>{"".join(f"<dd>{text(fact)}</dd>" for fact in items)}</div>'
        for kind, label, items in (("fix", "Cần sửa", plan["fix"]), ("", "Chưa kiểm tra", unchecked), ("", "Agent tự thêm", plan["added"]))
        if items
    )
    used, groups = used_units(plan), ""
    for group in plan["groups"]:
        ids = [i for i, unit in units.items() if i not in used and unit["path"] in group["files"]]
        title = f'<span><b>{text(group["title"])}</b> {len(group["files"])} file · {size(units, ids)} dòng<br>{text(group["why"])}</span>'
        groups += fold(title, render_code(ids, units, files))
    body = (
        f'<dl class="facts">{facts}</dl><label class="own"><input type="text" placeholder="Dặn thêm cho agent (không bắt buộc)" aria-label="Dặn thêm cho agent"></label>'
        '<p id="left" role="status"></p><button type="button" id="copy">Copy kết quả</button><span id="copied" role="status"></span>'
    )
    more = fold("Nội dung sẽ copy", '<textarea id="answer" readonly aria-label="Kết quả của bạn"></textarea>')
    return render_step("Kết quả", "Trước khi merge", body, [], more + fold("Code còn lại", groups))


def build(args, repo, head, files, units):
    plan_path = Path(args.plan)
    plan_bytes = plan_path.read_bytes()
    plan = json.loads(plan_bytes)
    problems = missing_fields(plan) or check_plan(plan, units, files)
    if problems:
        sys.exit("The plan cannot be used:\n" + "\n".join(problems))
    steps = [render_changes(plan, units, files)]
    steps += [render_decision(item, units, files, plan_path.parent) for item in plan["decisions"]]
    steps.append(render_result(plan, repo, head, units, files))
    values = {
        "TITLE": html.escape(plan["title"]),
        "LABEL": html.escape(plan["label"]),
        "STEPS": "".join(steps),
        # Answers are stored per plan, so a rebuilt page never shows answers to old questions.
        "KEY": hashlib.sha256(plan_bytes + head.encode()).hexdigest()[:16],
        "HEAD": head[:10],
    }
    template = (Path(__file__).parent / "template.html").read_text(encoding="utf-8")
    # One pass, so placeholder-like text inside the diff is never replaced.
    page = re.sub(r"\{\{([A-Z]+)\}\}", lambda match: values[match[1]], template)
    Path(args.output).write_text(page, encoding="utf-8")
    print(f"Wrote {args.output}: {len(steps)} screens, {len(files)} files, {size(units, units)} changed lines")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["list", "build"])
    parser.add_argument("--repo", default=".")
    parser.add_argument("--base", required=True)
    parser.add_argument("--head", required=True)
    parser.add_argument("--plan")
    parser.add_argument("--output")
    args = parser.parse_args()
    if args.command == "build" and not (args.plan and args.output):
        parser.error("build needs --plan and --output")

    # Work from the top level so plan paths are repository-relative.
    repo = git(args.repo, "rev-parse", "--show-toplevel").rstrip("\n")
    head = commit(repo, args.head)
    base = git(repo, "merge-base", commit(repo, args.base), head).strip()
    files = changed_files(repo, base, head)
    if not files:
        sys.exit("The diff is empty.")
    units = read_units(repo, base, head, files)
    if args.command == "build":
        build(args, repo, head, files, units)
        return
    for i, unit in units.items():
        print(f"{i} {unit['path']} {unit['span']} +{unit['added']} -{unit['removed']}")
    print(f"{len(files)} files, {len(units)} units, {size(units, units)} changed lines")


if __name__ == "__main__":
    main()

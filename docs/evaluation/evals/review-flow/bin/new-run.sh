#!/usr/bin/env bash
# new-run.sh <pr> <mode> <k> : tạo repo riêng cho một lượt chạy, in đường dẫn.
set -eu
S=$(cd "$(dirname "$0")/.." && pwd); B=${BENCH:-$HOME/bench}; D=$B/runs/PR-$1/$2/r$3
mkdir -p "$D" && git clone -q -b main "$B/origin.git" "$D/repo"
(cd "$B/template" && tar cf - --exclude=./.git --exclude=./node_modules .) | tar xf - -C "$D/repo"
rm -f "$D/repo/.claude/settings.local.json"
ln -s "$B/template/node_modules" "$D/repo/node_modules"
cp "$B/template/.git/info/exclude" "$D/repo/.git/info/exclude"
cp "$S/cases/PR-$1.md" "$D/case.md"
echo "$D"

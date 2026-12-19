#!/usr/bin/env bash
# new-run.sh <pr> <mode> <k>
set -euo pipefail
S=$(cd "$(dirname "$0")/.." && pwd)
B=${BENCH:-$HOME/bench}
B=$(cd "$B" && pwd -P)
[[ $1 =~ ^[0-9]+$ && $2 =~ ^(validate|review)$ && $3 =~ ^[0-9]+$ ]] || exit 2
D=$B/runs/PR-$1/$2/r$3
mkdir -p "$(dirname "$D")"
mkdir "$D"
git init -q -b main "$D/repo"
cd "$D/repo"
git fetch -q --no-tags --no-write-fetch-head "$B/origin.git" \
  refs/heads/main:refs/remotes/origin/main "refs/heads/pr-$1:refs/remotes/origin/pr-$1"
git checkout -q -B main origin/main
git remote add origin .
git remote set-url --push origin disabled://local
(cd "$B/template" && tar cf - --exclude=./.git --exclude=./node_modules .) | tar xf -
rm -f .claude/settings.local.json
cp -R "$B/template/node_modules" .
cp "$B/template/.git/info/exclude" .git/info/exclude
P=.claude/skills/runtime-e2e-test/references/project-runtime.md
python3 - "$P" "$S/project/$P" "$PWD" <<'PY'
from pathlib import Path
import sys
p = Path(sys.argv[1])
p.write_text(Path(sys.argv[2]).read_text().replace("__BENCH__/template", sys.argv[3]))
PY
cp "$S/cases/PR-$1.md" "$D/case.md"
echo "$D"

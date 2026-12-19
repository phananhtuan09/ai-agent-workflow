#!/usr/bin/env bash
# Prepare a fresh local bench. Never replace an earlier experiment.
set -euo pipefail
S=$(cd "$(dirname "$0")/.." && pwd)
K=$(cd "$1" && pwd)
B=${BENCH:-$HOME/bench}
mkdir -p "$B"
cd "$B"
B=$(pwd -P)
case "$B" in *"|"*|*"&"*|*'"'*|*'\'*) echo "Unsupported BENCH path" >&2; exit 2;; esac
git clone -q --bare "$S/fixture.bundle" origin.git
git clone -q -b main origin.git template
cd template
node "$K/cli.js" --kit coding-standard --tool claude --bundle validate </dev/null >/dev/null
cp -r "$S/project/." .
P=.claude/skills/runtime-e2e-test/references/project-runtime.md
sed "s|__BENCH__|$B|g" "$P" > "$P.new"
mv "$P.new" "$P"
git status --porcelain -uall | sed -n 's#^?? #/#p' >> .git/info/exclude
echo /node_modules >> .git/info/exclude
npm ci --no-audit --no-fund
npm i --no-save --no-audit --no-fund @playwright/test@1.63.0
./node_modules/.bin/playwright install chromium --only-shell
node -e 'require("playwright").chromium.launch().then(b => b.close())'
# PR-111 has no clean sibling in the bundle. Build a local control for gold only.
(
  export GIT_INDEX_FILE="$B/control.index"
  git read-tree origin/pr-111
  git apply --cached "$S/repro/f5-clean.patch"
  tree=$(git write-tree)
  sha=$(git -c user.name=Eval -c user.email=eval@example.invalid commit-tree "$tree" -p origin/pr-111 -m control)
  git update-ref refs/remotes/origin/f5-clean "$sha"
)
git -C "$K" rev-parse HEAD > "$B/kit-sha"
echo "$B ready, kit $(cat "$B/kit-sha")"

#!/usr/bin/env bash
# setup.sh <kit-checkout> : dựng $BENCH (mặc định ~/bench): repo case, template đã cài kit, Playwright cho repro.
set -eu
S=$(cd "$(dirname "$0")/.." && pwd); K=$(cd "$1" && pwd); B=${BENCH:-$HOME/bench}
mkdir -p "$B" && cd "$B"
[ -d origin.git ] || git clone -q --bare "$S/fixture.bundle" origin.git
rm -rf template && git clone -q -b main origin.git template && cd template
node "$K/cli.js" --kit coding-standard --tool claude --bundle validate </dev/null >/dev/null
cp -r "$S/project/." .
sed -i "s#__BENCH__#$B#g" .claude/skills/runtime-e2e-test/references/project-runtime.md
git status --porcelain -uall | sed -n 's#^?? #/#p' >> .git/info/exclude
echo /node_modules >> .git/info/exclude
npm ci --silent
git -C "$K" rev-parse --short HEAD > "$B/kit-sha"
cd "$B" && [ -d pw ] || (mkdir pw && cd pw && npm i -s "@playwright/test@$(node -p 'require("playwright/package.json").version')")
echo "$B ready, kit $(cat "$B/kit-sha")"

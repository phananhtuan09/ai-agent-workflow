#!/usr/bin/env bash
# setup.sh <kit-checkout> : dựng $BENCH (mặc định ~/bench): repo case, template đã cài kit và @playwright/test.
set -eu
S=$(cd "$(dirname "$0")/.." && pwd); K=$(cd "$1" && pwd); B=${BENCH:-$HOME/bench}
mkdir -p "$B" && cd "$B"
[ -d origin.git ] || git clone -q --bare "$S/fixture.bundle" origin.git
rm -rf template && git clone -q -b main origin.git template && cd template
node "$K/cli.js" --kit coding-standard --tool claude --bundle validate </dev/null >/dev/null
cp -r "$S/project/." .
case "$B" in *"|"*|*"&"*) echo "BENCH must not contain | or &" >&2; exit 2;; esac
P=.claude/skills/runtime-e2e-test/references/project-runtime.md; sed "s|__BENCH__|$B|g" $P > $P.new && mv $P.new $P
git status --porcelain -uall | sed -n 's#^?? #/#p' >> .git/info/exclude
echo /node_modules >> .git/info/exclude
npm ci --silent
npm i --no-save --silent "@playwright/test@$(node -p 'require("playwright/package.json").version')"
git -C "$K" rev-parse --short HEAD > "$B/kit-sha"
echo "$B ready, kit $(cat "$B/kit-sha")"

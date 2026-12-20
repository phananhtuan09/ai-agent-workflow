#!/usr/bin/env bash
# 0 clean, 1 confirmed gold failures, 2 invalid evidence or infrastructure.
set -uo pipefail
S=$(cd "$(dirname "$0")/.." && pwd)
B=${BENCH:-$HOME/bench}
T=$B/template
[[ $1 =~ ^(pr-[0-9]+|f5-clean)$ && $2 =~ ^f[1-5]$ ]] || exit 2
RUN=$B/serve/$1-$2
R=$T/.claude/skills/runtime-e2e-test/references/project-runtime.md
serve() { (cd "$T" && python3 .claude/skills/runtime-e2e-test/scripts/serve.py "$1" --recipe "$R" --out "$RUN" "${@:2}"); }
SHA=$(git -C "$T" rev-parse "origin/$1") || exit 2
mkdir -p "$B/gold-results" "$B/serve" && mkdir "$RUN" || exit 2
trap 'serve stop >/dev/null || exit 2' EXIT
serve start --ref "$SHA" >/dev/null || exit 2
PORT=$(python3 -c "import json,sys;print(json.load(open(sys.argv[1]))['ports']['PORT'])" "$RUN/instance.json") || exit 2
cd "$S/repro" || exit 2
export OUT=$B/gold-results/$1-$2.json
BASE_URL=http://localhost:$PORT OUT_DIR=$RUN/test-results NODE_PATH=$T/node_modules \
  "$T/node_modules/.bin/playwright" test "$2.spec.ts" > "$RUN/playwright.log" 2>&1
CODE=$?
tail -5 "$RUN/playwright.log"
python3 "$S/bin/gold.py" "$1" "$2" "$OUT" "$CODE" || exit 2
exit "$CODE"

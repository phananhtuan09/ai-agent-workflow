#!/usr/bin/env bash
# verify.sh <branch> <spec> : serve nhánh bằng recipe của template, chạy repro gold (f1..f4).
# Exit: 0 repro PASS, 1 repro FAIL (đúng kỳ vọng với case có bug), 2 lỗi script hoặc môi trường.
set -uo pipefail
S=$(cd "$(dirname "$0")/.." && pwd); B=${BENCH:-$HOME/bench}; T=$B/template; RUN=$B/serve/$1-$2
R=$T/.claude/skills/runtime-e2e-test/references/project-runtime.md
SERVE="python3 $T/.claude/skills/runtime-e2e-test/scripts/serve.py"
SHA=$(git -C "$T" rev-parse "origin/$1") || exit 2
mkdir -p "$B/gold-results" "$RUN"
trap '(cd "$T" && $SERVE stop --recipe "$R" --out "$RUN" >/dev/null)' EXIT
(cd "$T" && $SERVE start --recipe "$R" --ref "$SHA" --out "$RUN" >/dev/null) || exit 2
PORT=$(python3 -c "import json,sys;print(json.load(open(sys.argv[1]))['ports']['PORT'])" "$RUN/instance.json") || exit 2
cd "$S/repro" && BASE_URL=http://localhost:$PORT OUT=$B/gold-results/$1-$2.json OUT_DIR=$RUN/test-results NODE_PATH=$T/node_modules \
  "$T/node_modules/.bin/playwright" test "$2.spec.ts" > "$RUN/playwright.log" 2>&1
CODE=$?; tail -15 "$RUN/playwright.log"; [ $CODE -le 1 ] && exit $CODE || exit 2

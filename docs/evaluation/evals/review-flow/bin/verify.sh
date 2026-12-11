#!/usr/bin/env bash
# verify.sh <branch> <spec> : serve nhánh bằng recipe của template, chạy repro gold (f1..f4), in kết quả.
set -u
S=$(cd "$(dirname "$0")/.." && pwd); B=${BENCH:-$HOME/bench}; T=$B/template; OUT=/tmp/gold-serve-$1
R=$T/.claude/skills/runtime-e2e-test/references/project-runtime.md
SHA=$(git -C "$T" rev-parse "origin/$1")
(cd "$T" && python3 .claude/skills/runtime-e2e-test/scripts/serve.py start --recipe "$R" --ref "$SHA" --out "$OUT" >/dev/null)
URL=http://localhost:$(python3 -c "import json;print(json.load(open('$OUT/instance.json'))['ports']['PORT'])")
cd "$S/repro" && BASE_URL=$URL OUT=$B/gold-results/$1-$2.json NODE_PATH=$B/pw/node_modules "$B/pw/node_modules/.bin/playwright" test "$2.spec.ts" 2>&1 | tail -15
(cd "$T" && python3 .claude/skills/runtime-e2e-test/scripts/serve.py stop --recipe "$R" --out "$OUT" >/dev/null)

#!/usr/bin/env bash
set -euo pipefail

case_id="${1:-}"
target="${2:-}"
if [[ "$case_id" != "mig" && "$case_id" != "perf" && "$case_id" != "partial" && "$case_id" != "ctrl" ]]; then
  echo "usage: $0 <mig|perf|partial|ctrl> [target-dir]" >&2
  exit 2
fi
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../../../.." && pwd)"
target="${target:-/tmp/validate-v2/$case_id}"

if [[ ! -d "$target/.git" ]]; then
  git clone https://github.com/phananhtuan09/nextjs-kanban "$target"
fi
git -C "$target" checkout -q b2b44db3e1bb2c7895d54360f55e48a42c1bcbd5
git -C "$target" checkout -q -B "bench/$case_id"
git -C "$target" apply --index "$here/cases/$case_id/patch.diff"

mkdir -p "$target/.claude/skills"
cp -a "$root/skills/." "$target/.claude/skills/"

cat > "$target/.claude/skills/runtime-e2e-test/references/project-runtime.md" <<EOF
# Project runtime

- Status: READY
- Base instance: READY
- Last verified: benchmark fixture
- Setup evidence: preconfigured by v2-pilot/run.sh; run /runtime-e2e-test setup if the recipe changes

## Runtime recipe

\`\`\`json
{
  "resources": "isolated",
  "ports": { "PORT": "3200" },
  "env": { "DATABASE_PATH": "../runtime.db", "NEXT_TELEMETRY_DISABLED": "1" },
  "start": ["sh", "-c", "exec npx next dev --webpack --port \\"\$PORT\\""],
  "ready": { "url": "http://localhost:{PORT}/api/projects" },
  "timeout": 180,
  "setup": [["ln", "-s", "$target/node_modules", "node_modules"]]
}
\`\`\`
EOF

echo "Provisioned: $target"
echo "Next:"
echo "  cd $target && npm install && npm install --no-save @playwright/test@1.65.2"
echo "  Prompt: $here/cases/$case_id/prompt.md"
echo "  Run the session as /validate-change; score against $here/cases/$case_id/ground-truth.md"

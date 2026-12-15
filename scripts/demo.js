#!/usr/bin/env node
// `npm run demo`: install the Claude coding-standard kit into a throwaway workspace from this
// checkout and print the installed files as evidence that the installer works end to end.

const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const root = path.resolve(__dirname, "..");
const workspace = fs.mkdtempSync(path.join(os.tmpdir(), "ai-workflow-demo-"));
const home = fs.mkdtempSync(path.join(os.tmpdir(), "ai-workflow-demo-home-"));

function listFiles(dir, base = dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? listFiles(full, base) : [path.relative(base, full)];
  });
}

try {
  const result = spawnSync(process.execPath, [path.join(root, "cli.js"), "--kit", "coding-standard", "--tool", "claude"], {
    cwd: workspace,
    encoding: "utf8",
    env: { ...process.env, HOME: home, USERPROFILE: home, AI_WORKFLOW_SOURCE_ROOT: root },
  });
  if (result.status !== 0) {
    process.stderr.write(result.stdout + result.stderr);
    process.exit(result.status || 1);
  }

  console.log(`Installed into a temporary workspace (${workspace}):`);
  listFiles(workspace).sort().forEach((file) => console.log(`  ${file}`));

  const settings = JSON.parse(fs.readFileSync(path.join(workspace, ".claude/settings.json"), "utf8"));
  const stopHook = settings.hooks && settings.hooks.Stop;
  const hookScript = path.join(workspace, ".claude/scripts/verify-on-stop.js");
  if (!stopHook || !fs.existsSync(hookScript)) {
    console.error("Missing Stop hook or .claude/scripts/verify-on-stop.js in the installed workspace");
    process.exit(1);
  }
  console.log("Stop hook installed: .claude/settings.json -> .claude/scripts/verify-on-stop.js");
} finally {
  fs.rmSync(workspace, { recursive: true, force: true });
  fs.rmSync(home, { recursive: true, force: true });
}

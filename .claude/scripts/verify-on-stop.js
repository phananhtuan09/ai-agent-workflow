#!/usr/bin/env node
// Claude Code Stop hook: keep the agent working until the project's `verify` script passes,
// with at most 2 self-fix attempts before it must stop and report to the human.
//
// - Skips when the project has no package.json `verify` script, or when
//   CLAUDE_VERIFY_ON_STOP=0.
// - Skips when the git working state is the same as the last state that passed.
// - A stop that is not a continuation of this hook (stop_hook_active false) starts a new
//   count, so every new human request gets 2 fresh attempts.

const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const MAX_FIXES = 2;
const LOG_TAIL_LINES = 60;

function readInput() {
  try {
    return JSON.parse(fs.readFileSync(0, "utf8") || "{}");
  } catch {
    return {};
  }
}

function packageRunner(projectDir) {
  const has = (file) => fs.existsSync(path.join(projectDir, file));
  if (has("pnpm-lock.yaml")) return "pnpm";
  if (has("yarn.lock")) return "yarn";
  if (has("bun.lock") || has("bun.lockb")) return "bun";
  return "npm";
}

function hasVerifyScript(projectDir) {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(projectDir, "package.json"), "utf8"));
    return Boolean(pkg.scripts && pkg.scripts.verify);
  } catch {
    return false;
  }
}

function gitFingerprint(projectDir) {
  const git = (args) => spawnSync("git", args, { cwd: projectDir, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const head = git(["rev-parse", "HEAD"]);
  if (head.status !== 0) return null;
  const status = git(["status", "--porcelain", "--untracked-files=all"]);
  const diff = git(["diff", "HEAD"]);
  return crypto.createHash("sha256").update(head.stdout).update(status.stdout).update(diff.stdout).digest("hex");
}

function stateFile(projectDir) {
  const key = crypto.createHash("sha256").update(path.resolve(projectDir)).digest("hex").slice(0, 16);
  return path.join(os.tmpdir(), `claude-verify-on-stop-${key}.json`);
}

function loadState(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return {};
  }
}

function saveState(file, state) {
  try {
    fs.writeFileSync(file, JSON.stringify(state));
  } catch {
    // State is an optimization; never fail the hook because of it.
  }
}

function tail(text, lines) {
  return text.trimEnd().split("\n").slice(-lines).join("\n");
}

function block(reason) {
  process.stdout.write(JSON.stringify({ decision: "block", reason }));
  process.exit(0);
}

function main() {
  const input = readInput();
  const projectDir = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
  if (process.env.CLAUDE_VERIFY_ON_STOP === "0" || !hasVerifyScript(projectDir)) return;

  const file = stateFile(projectDir);
  const state = loadState(file);
  const session = input.session_id || "unknown";
  if (!input.stop_hook_active || state.session !== session) {
    state.session = session;
    state.failures = 0;
  }

  const fingerprint = gitFingerprint(projectDir);
  if (fingerprint && fingerprint === state.passed) return;

  const runner = packageRunner(projectDir);
  const result = spawnSync(runner, ["run", "verify"], {
    cwd: projectDir,
    encoding: "utf8",
    shell: process.platform === "win32",
    maxBuffer: 64 * 1024 * 1024,
  });

  if (result.status === 0) {
    state.passed = gitFingerprint(projectDir);
    state.failures = 0;
    saveState(file, state);
    return;
  }

  state.failures = (state.failures || 0) + 1;
  saveState(file, state);
  const log = tail(`${result.stdout || ""}${result.stderr || ""}${result.error ? String(result.error) : ""}`, LOG_TAIL_LINES);
  const command = `${runner} run verify`;

  if (state.failures <= MAX_FIXES) {
    block(
      `\`${command}\` failed (self-fix attempt ${state.failures} of ${MAX_FIXES}). ` +
        "Fix the cause shown below, only within the requested scope, then finish again.\n\n" +
        log
    );
  }

  if (state.failures === MAX_FIXES + 1) {
    block(
      `\`${command}\` still fails after ${MAX_FIXES} self-fix attempts. Do not change code again. ` +
        "Stop and report to the human: what fails, the log excerpt below, what you tried, and your best guess at the cause.\n\n" +
        log
    );
  }

  process.stdout.write(
    JSON.stringify({ systemMessage: `${command} is still failing; the agent stopped after ${MAX_FIXES} self-fix attempts.` })
  );
}

main();

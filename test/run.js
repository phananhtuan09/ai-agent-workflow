const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn, spawnSync } = require("child_process");

const { SOURCE_ROOT } = require("../lib/config");
const { resolveSkills } = require("../lib/skills");
const { getCliSelectedSkills } = require("../lib/selection");
const { getCliSelectedBundles } = require("../lib/selection");
const { protocolSourcePath } = require("../lib/managed-files");

const PROTOCOL_FILES = [
  "AGENTS.md",
  "docs/WORKFLOW.md",
  "docs/DECISIONS.md",
];

function runCli(args, setup) {
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), "ai-workflow-test-"));
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "ai-workflow-home-"));
  if (setup) {
    setup({ workspace, home });
  }
  const result = spawnSync(process.execPath, [path.join(SOURCE_ROOT, "cli.js"), ...args], {
    cwd: workspace,
    env: { ...process.env, HOME: home },
    encoding: "utf8",
  });
  return {
    ...result,
    workspace,
    home,
    cleanup() {
      fs.rmSync(workspace, { recursive: true, force: true });
      fs.rmSync(home, { recursive: true, force: true });
    },
  };
}
function copyFixturePath(sourcePath, destinationPath) {
  const stat = fs.statSync(sourcePath);
  if (stat.isDirectory()) {
    fs.mkdirSync(destinationPath, { recursive: true });
    fs.readdirSync(sourcePath).forEach((name) => {
      copyFixturePath(path.join(sourcePath, name), path.join(destinationPath, name));
    });
    return;
  }
  fs.mkdirSync(path.dirname(destinationPath), { recursive: true });
  fs.copyFileSync(sourcePath, destinationPath);
  fs.chmodSync(destinationPath, stat.mode);
}

function createUpdateFixture(tool = "opencode") {
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), "ai-workflow-update-"));
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "ai-workflow-update-home-"));
  const sourceRoot = fs.mkdtempSync(path.join(os.tmpdir(), "ai-workflow-update-source-"));
  [
    "package.json",
    ...PROTOCOL_FILES,
    "templates",
    "skills",
    "docs/evaluation",
    "docs/learning",
    "docs/testing",
    ".agents",
    ".claude",
    ".codex",
    ".opencode",
  ].forEach((relativePath) => {
    const sourcePath = path.join(SOURCE_ROOT, relativePath);
    if (fs.existsSync(sourcePath)) {
      copyFixturePath(sourcePath, path.join(sourceRoot, relativePath));
    }
  });
  const env = { ...process.env, HOME: home, AI_WORKFLOW_SOURCE_ROOT: sourceRoot };
  const run = (args) => spawnSync(
    process.execPath,
    [path.join(SOURCE_ROOT, "cli.js"), ...args],
    { cwd: workspace, env, encoding: "utf8" }
  );
  const install = run(["--kit", "coding-standard", "--tool", tool]);
  assert.strictEqual(install.status, 0, install.stderr || install.stdout);
  return {
    workspace,
    home,
    sourceRoot,
    run,
    statePath: path.join(workspace, ".ai-workflow/installed.json"),
    cleanup() {
      fs.rmSync(workspace, { recursive: true, force: true });
      fs.rmSync(home, { recursive: true, force: true });
      fs.rmSync(sourceRoot, { recursive: true, force: true });
    },
  };
}

function createCliFixture(setup) {
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), "ai-workflow-cli-"));
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "ai-workflow-cli-home-"));
  const sourceRoot = fs.mkdtempSync(path.join(os.tmpdir(), "ai-workflow-cli-source-"));
  [
    "package.json",
    ...PROTOCOL_FILES,
    "templates",
    "skills",
    "docs/evaluation",
    "docs/learning",
    "docs/testing",
    ".agents",
    ".claude",
    ".codex",
    ".opencode",
  ].forEach((relativePath) => {
    const sourcePath = path.join(SOURCE_ROOT, relativePath);
    if (fs.existsSync(sourcePath)) {
      copyFixturePath(sourcePath, path.join(sourceRoot, relativePath));
    }
  });
  const env = { ...process.env, HOME: home, AI_WORKFLOW_SOURCE_ROOT: sourceRoot };
  if (setup) setup({ workspace, home, sourceRoot });
  return {
    workspace,
    home,
    sourceRoot,
    run(args) {
      return spawnSync(
        process.execPath,
        [path.join(SOURCE_ROOT, "cli.js"), ...args],
        { cwd: workspace, env, encoding: "utf8" }
      );
    },
    statePath: path.join(workspace, ".ai-workflow/installed.json"),
    cleanup() {
      fs.rmSync(workspace, { recursive: true, force: true });
      fs.rmSync(home, { recursive: true, force: true });
      fs.rmSync(sourceRoot, { recursive: true, force: true });
    },
  };
}

function snapshotFiles(root) {
  const snapshot = {};
  const visit = (directory, prefix = "") => {
    fs.readdirSync(directory, { withFileTypes: true }).forEach((entry) => {
      const relativePath = prefix ? `${prefix}/${entry.name}` : entry.name;
      const target = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        visit(target, relativePath);
      } else {
        snapshot[relativePath] = fs.readFileSync(target).toString("base64");
      }
    });
  };
  visit(root);
  return snapshot;
}

function test(name, fn) {
  try {
    fn();
    console.log(`ok - ${name}`);
  } catch (error) {
    console.error(`not ok - ${name}`);
    throw error;
  }
}

test("coding-standard defaults to direct execution without skills", () => {
  const { skillIds } = resolveSkills({
    sourceRoot: SOURCE_ROOT,
    kitId: "coding-standard",
  });
  assert.deepStrictEqual(skillIds, []);
});


test("extra skills are deduplicated and appended", () => {
  const { skillIds } = resolveSkills({
    sourceRoot: SOURCE_ROOT,
    kitId: "coding-standard",
    extraSkills: ["quality-code-check", "quality-code-check", "propose"],
  });
  assert.strictEqual(skillIds.filter((id) => id === "quality-code-check").length, 1);
  assert.strictEqual(skillIds[skillIds.length - 1], "propose");
});

test("workflow-eval resolves both evaluation skills", () => {
  const { skillIds } = resolveSkills({
    sourceRoot: SOURCE_ROOT,
    kitId: "workflow-eval",
  });
  assert.deepStrictEqual(skillIds, [
    "workflow-evaluation",
    "record-workflow-friction",
  ]);
});

test("learning-workflow resolves the coordinator and focused helpers", () => {
  const { skillIds } = resolveSkills({
    sourceRoot: SOURCE_ROOT,
    kitId: "learning-workflow",
  });
  assert.deepStrictEqual(skillIds, [
    "learning-workflow",
    "learning-case",
    "learning-evidence",
    "learning-review",
  ]);
});

test("repeatable --skill flags are parsed", () => {
  assert.deepStrictEqual(
    getCliSelectedSkills(["--skill", "quality-code-check", "--skill", "propose"]),
    ["quality-code-check", "propose"]
  );
});

test("repeatable --bundle flags are parsed", () => {
  assert.deepStrictEqual(
    getCliSelectedBundles(["--bundle", "core", "--bundle", "testing", "--bundle", "core"]),
    ["core", "testing"]
  );
});

test("CLI help describes direct protocol and optional kits", () => {
  const result = runCli(["--help"]);
  try {
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    assert.ok(result.stdout.includes("no skills"));
    assert.ok(result.stdout.includes("docs/evaluation/"));
    assert.ok(result.stdout.includes("docs/learning/"));
    assert.ok(!result.stdout.includes("strict-workflows"));
    assert.ok(!result.stdout.includes("orchestrator"));
  } finally {
    result.cleanup();
  }
});

test("testing bundle registers the runtime E2E skill", () => {
  const { skillIds } = resolveSkills({
    sourceRoot: SOURCE_ROOT,
    kitId: "coding-standard",
    extraBundles: ["testing"],
  });
  assert.deepStrictEqual(skillIds, ["runtime-e2e-test"]);
});

test("canonical skills have required entrypoints", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(SOURCE_ROOT, "skills/manifest.json"), "utf8"));
  const ids = Object.values(manifest.bundles).flat();
  ids.filter((id) => !manifest.bundles[id]).forEach((id) => {
    assert.ok(fs.existsSync(path.join(SOURCE_ROOT, "skills", id, "SKILL.md")), id);
  });
});

test("llms.txt lists every skill, bundle, kit, tool, and global skill", () => {
  const text = fs.readFileSync(path.join(SOURCE_ROOT, "llms.txt"), "utf8");
  const manifest = JSON.parse(fs.readFileSync(path.join(SOURCE_ROOT, "skills/manifest.json"), "utf8"));
  const skills = fs.readdirSync(path.join(SOURCE_ROOT, "skills"))
    .filter((name) => fs.existsSync(path.join(SOURCE_ROOT, "skills", name, "SKILL.md")));
  const globalSkills = fs.readdirSync(path.join(SOURCE_ROOT, "global-skills"))
    .filter((name) => fs.existsSync(path.join(SOURCE_ROOT, "global-skills", name, "SKILL.md")));
  const tools = require("../lib/config").AI_TOOLS.map((tool) => tool.id);
  [...skills, ...Object.keys(manifest.kits), ...globalSkills, ...tools].forEach((id) => {
    assert.ok(text.includes(`\`${id}\``), `llms.txt is missing ${id}`);
  });
  Object.entries(manifest.bundles).forEach(([id, members]) => {
    assert.ok(
      text.includes(`- \`${id}\`: ${members.map((member) => `\`${member}\``).join(", ")}\n`),
      `llms.txt bundle line for ${id} does not match skills/manifest.json`
    );
  });
});

test("global-skills README installs a selectable skill list from a selectable branch", () => {
  const text = fs.readFileSync(path.join(SOURCE_ROOT, "global-skills/README.md"), "utf8");
  const globalSkills = fs.readdirSync(path.join(SOURCE_ROOT, "global-skills"))
    .filter((name) => fs.existsSync(path.join(SOURCE_ROOT, "global-skills", name, "SKILL.md")))
    .sort();
  const blocks = [...text.matchAll(/```bash\n([\s\S]*?)```/g)].map((match) => match[1]);
  assert.strictEqual(blocks.length, 3, "expected install, stub, and verify blocks");
  blocks.forEach((block) => {
    const defaults = block.match(/^: "\$\{SKILLS:=([^}]*)\}"$/m);
    assert.ok(defaults, `block lacks a SKILLS default:\n${block}`);
    assert.deepStrictEqual(defaults[1].split(" ").sort(), globalSkills);
    assert.ok(block.includes("for skill in $SKILLS; do"), block);
  });
  assert.ok(!blocks[0].includes("/main/"), "install block must use $BRANCH, not a hard-coded main");
  assert.ok(blocks[0].includes("/$BRANCH/global-skills"), blocks[0]);
});

test("CLI exits non-zero when a prompt gets no answer on stdin", () => {
  const result = runCli([]);
  try {
    assert.strictEqual(result.status, 1, result.stdout + result.stderr);
    assert.ok((result.stdout + result.stderr).includes("No selection received on stdin"), result.stdout + result.stderr);
    assert.ok(!fs.existsSync(path.join(result.workspace, "AGENTS.md")));
  } finally {
    result.cleanup();
  }
});

test("install.sh installs when no controlling terminal exists", () => {
  const has = (cmd) => spawnSync("sh", ["-c", `command -v ${cmd}`]).status === 0;
  if (process.platform === "win32" || !has("setsid") || !has("curl") || !has("tar")) {
    assert.ok(!process.env.CI, "CI must provide setsid, curl, and tar for the install.sh regression test");
    console.log("skip - install.sh needs setsid, curl, and tar");
    return;
  }
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "ai-workflow-installsh-"));
  const workspace = path.join(temp, "workspace");
  const home = path.join(temp, "home");
  fs.mkdirSync(workspace);
  fs.mkdirSync(home);
  try {
    const archive = path.join(temp, "repo.tar.gz");
    const tar = spawnSync("tar", [
      "-czf", archive, "--exclude=.git", "--exclude=node_modules",
      "-C", path.dirname(SOURCE_ROOT), path.basename(SOURCE_ROOT),
    ]);
    assert.strictEqual(tar.status, 0, String(tar.stderr));
    const script = fs.readFileSync(path.join(SOURCE_ROOT, "install.sh"));
    const result = spawnSync("setsid", ["bash", "-s", "--", "--kit", "coding-standard", "--tool", "claude", "--skill", "review-pr"], {
      cwd: workspace,
      input: script,
      env: { ...process.env, HOME: home, AI_WORKFLOW_ARCHIVE_URL: `file://${archive}` },
      encoding: "utf8",
    });
    assert.strictEqual(result.status, 0, result.stderr);
    assert.ok(!result.stderr.includes("/dev/tty"), result.stderr);
    assert.ok(fs.existsSync(path.join(workspace, ".claude/skills/review-pr/SKILL.md")), result.stdout + result.stderr);
    assert.ok(fs.existsSync(path.join(workspace, ".ai-workflow/installed.json")));
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});

test("review-pr installs its canonical skill and runtime reviewer", () => {
  const cases = [
    {
      tool: "codex",
      skillPath: ".agents/skills/review-pr/SKILL.md",
      reviewerPath: ".codex/agents/review-pr.toml",
      reviewerSource: ".codex/agents/review-pr.toml",
      rolePath: ".agents/roles/review-pr.md",
      roleSource: ".agents/roles/review-pr.md",
    },
    {
      tool: "claude",
      skillPath: ".claude/skills/review-pr/SKILL.md",
      reviewerPath: ".claude/agents/review-pr.md",
      reviewerSource: ".claude/agents/review-pr.md",
    },
  ];

  cases.forEach(({ tool, skillPath, reviewerPath, reviewerSource, rolePath, roleSource }) => {
    const result = runCli([
      "--kit",
      "coding-standard",
      "--tool",
      tool,
      "--skill",
      "review-pr",
    ]);
    try {
      assert.strictEqual(result.status, 0, result.stderr || result.stdout);
      assert.ok(
        fs.readFileSync(path.join(result.workspace, skillPath)).equals(
          fs.readFileSync(path.join(SOURCE_ROOT, "skills/review-pr/SKILL.md"))
        )
      );
      assert.ok(
        fs.readFileSync(path.join(result.workspace, reviewerPath)).equals(
          fs.readFileSync(path.join(SOURCE_ROOT, reviewerSource))
        )
      );
      if (rolePath) {
        assert.ok(
          fs.readFileSync(path.join(result.workspace, rolePath)).equals(
            fs.readFileSync(path.join(SOURCE_ROOT, roleSource))
          )
        );
      }
    } finally {
      result.cleanup();
    }
  });
});

test("Claude project instructions use the root protocol as their source", () => {
  assert.ok(!fs.existsSync(path.join(SOURCE_ROOT, ".claude/CLAUDE.md")));
  assert.strictEqual(
    fs.readFileSync(path.join(SOURCE_ROOT, ".claude/CLAUDE.project.md"), "utf8"),
    "@../AGENTS.md\n"
  );
});

test("Claude install imports AGENTS.md instead of copying it", () => {
  const result = runCli(["--kit", "coding-standard", "--tool", "claude"]);
  try {
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    assert.strictEqual(
      fs.readFileSync(path.join(result.workspace, ".claude/CLAUDE.md"), "utf8"),
      "@../AGENTS.md\n"
    );
  } finally {
    result.cleanup();
  }
});

test("installing a skill that already exists in .claude/skills warns about the duplicate", () => {
  const result = runCli(
    ["--kit", "coding-standard", "--tool", "codex", "--bundle", "common-review"],
    ({ workspace }) => {
      fs.mkdirSync(path.join(workspace, ".claude/skills/quality-code-check"), { recursive: true });
      fs.mkdirSync(path.join(workspace, ".claude/skills/consumer-only"), { recursive: true });
    }
  );
  try {
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    const warning = result.stdout.split("\n").find((line) => line.includes("list each skill twice"));
    assert.ok(warning, result.stdout);
    assert.ok(warning.includes("quality-code-check"));
    assert.ok(!warning.includes("consumer-only"));
  } finally {
    result.cleanup();
  }
});

test("skill roots without a shared skill do not warn about duplicates", () => {
  const result = runCli(
    ["--kit", "coding-standard", "--tool", "codex", "--bundle", "common-review"],
    ({ workspace }) => fs.mkdirSync(path.join(workspace, ".claude/skills"), { recursive: true })
  );
  try {
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    assert.ok(!result.stdout.includes("list each skill twice"), result.stdout);
  } finally {
    result.cleanup();
  }
});

for (const kitArgs of [["--kit", "workflow-eval"], ["--kit", "design", "--skill", "review-pr"]]) {
  test(`${kitArgs[1]} warns when its skills exist for both Claude and shared runtimes`, () => {
    const result = runCli([...kitArgs, "--tool", "codex"]);
    try {
      assert.strictEqual(result.status, 0, result.stderr || result.stdout);
      assert.ok(!result.stdout.includes("list each skill twice"), result.stdout);
      const claude = spawnSync(
        process.execPath,
        [path.join(SOURCE_ROOT, "cli.js"), ...kitArgs, "--tool", "claude"],
        { cwd: result.workspace, env: { ...process.env, HOME: result.home }, encoding: "utf8" }
      );
      assert.strictEqual(claude.status, 0, claude.stderr || claude.stdout);
      assert.ok(claude.stdout.includes("list each skill twice"), claude.stdout);
    } finally {
      result.cleanup();
    }
  });
}

test("shared skills installed for several runtimes stay managed", () => {
  const fixture = createCliFixture();
  try {
    const install = fixture.run([
      "--kit", "coding-standard", "--all", "--skill", "record-workflow-friction",
    ]);
    assert.strictEqual(install.status, 0, install.stderr || install.stdout);
    const skillPath = ".agents/skills/record-workflow-friction/SKILL.md";
    // Codex comes first among the selected shared runtimes, so the shared copy is adapted for it.
    assert.ok(
      fs.readFileSync(path.join(fixture.workspace, skillPath), "utf8").includes("runtime: codex")
    );
    const state = JSON.parse(fs.readFileSync(fixture.statePath, "utf8"));
    assert.ok(state.files.some((file) => file.path === skillPath));

    const dryRun = fixture.run(["update"]);
    assert.strictEqual(dryRun.status, 0, dryRun.stderr || dryRun.stdout);
    assert.ok(dryRun.stdout.includes(`UNCHANGED repository:${skillPath}`), dryRun.stdout);
  } finally {
    fixture.cleanup();
  }
});

test("update without installed state recognizes a legacy Claude protocol copy and keeps it", () => {
  const fixture = createCliFixture(({ workspace, sourceRoot }) => {
    // Earlier installers copied AGENTS.md into .claude/CLAUDE.md; nothing else from Claude remains.
    const legacyProtocol = "# Protocol from an earlier installer\n";
    fs.writeFileSync(path.join(workspace, "AGENTS.md"), legacyProtocol);
    fs.mkdirSync(path.join(workspace, ".claude"), { recursive: true });
    fs.writeFileSync(path.join(workspace, ".claude/CLAUDE.md"), legacyProtocol);
    assert.ok(fs.existsSync(path.join(sourceRoot, ".claude/CLAUDE.project.md")));
  });
  try {
    const apply = fixture.run(["update", "--apply"]);
    assert.strictEqual(apply.status, 0, apply.stderr || apply.stdout);
    assert.ok(apply.stdout.includes("SKIP UNKNOWN repository:.claude/CLAUDE.md"), apply.stdout);
    assert.ok(apply.stdout.includes("is a copy of AGENTS.md from an earlier installer"), apply.stdout);
    assert.strictEqual(
      fs.readFileSync(path.join(fixture.workspace, ".claude/CLAUDE.md"), "utf8"),
      "# Protocol from an earlier installer\n"
    );
    const state = JSON.parse(fs.readFileSync(fixture.statePath, "utf8"));
    assert.ok(state.core.runtimes.includes("claude"));
  } finally {
    fixture.cleanup();
  }
});

test("update does not report an edited Claude project file as a legacy copy", () => {
  const fixture = createUpdateFixture("claude");
  try {
    fs.unlinkSync(fixture.statePath);
    fs.writeFileSync(path.join(fixture.workspace, ".claude/CLAUDE.md"), "# Project-owned Claude notes\n");
    const dryRun = fixture.run(["update"]);
    assert.strictEqual(dryRun.status, 0, dryRun.stderr || dryRun.stdout);
    assert.ok(dryRun.stdout.includes("SKIP UNKNOWN repository:.claude/CLAUDE.md"), dryRun.stdout);
    assert.ok(!dryRun.stdout.includes("earlier installer"), dryRun.stdout);
  } finally {
    fixture.cleanup();
  }
});

test("clean coding-standard install includes protocol without legacy artifacts", () => {
  const result = runCli(["--kit", "coding-standard", "--tool", "opencode"]);
  try {
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    PROTOCOL_FILES.forEach((relativePath) => {
      assert.ok(
        fs.readFileSync(path.join(result.workspace, relativePath)).equals(
          fs.readFileSync(path.join(SOURCE_ROOT, protocolSourcePath(relativePath)))
        ),
        relativePath
      );
    });
    assert.ok(!fs.existsSync(path.join(result.workspace, "docs/ai")));
    assert.ok(!fs.existsSync(path.join(result.workspace, ".pi")));
    assert.ok(!fs.existsSync(path.join(result.workspace, ".claude/commands")));
  } finally {
    result.cleanup();
  }
});

test("coding-standard preserves an existing project protocol file", () => {
  const existingContent = "# Project-owned protocol\n";
  const result = runCli(
    ["--kit", "coding-standard", "--tool", "opencode"],
    ({ workspace }) => {
      fs.writeFileSync(path.join(workspace, "AGENTS.md"), existingContent);
    }
  );
  try {
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    assert.strictEqual(
      fs.readFileSync(path.join(result.workspace, "AGENTS.md"), "utf8"),
      existingContent
    );
    assert.ok(result.stdout.includes("Preserving existing project file: AGENTS.md"));
  } finally {
    result.cleanup();
  }
});
test("installer preserves an existing selected skill directory", () => {
  const customSkill = "# Consumer-owned quality-code-check skill\n";
  const result = runCli(
    ["--kit", "coding-standard", "--tool", "codex", "--skill", "quality-code-check"],
    ({ workspace }) => {
      const skillPath = path.join(workspace, ".agents/skills/quality-code-check/SKILL.md");
      fs.mkdirSync(path.dirname(skillPath), { recursive: true });
      fs.writeFileSync(skillPath, customSkill);
    }
  );
  try {
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    assert.strictEqual(
      fs.readFileSync(path.join(result.workspace, ".agents/skills/quality-code-check/SKILL.md"), "utf8"),
      customSkill
    );
    assert.ok(result.stdout.includes("Preserving existing skill directory"));
  } finally {
    result.cleanup();
  }
});

test("installer refuses dangling destination symlinks without touching their targets", () => {
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), "ai-workflow-installer-outside-"));
  const result = runCli(
    ["--kit", "coding-standard", "--tool", "claude"],
    ({ workspace }) => {
      fs.mkdirSync(path.join(workspace, ".claude"), { recursive: true });
      fs.symlinkSync(
        path.join(outside, "missing-statusline.sh"),
        path.join(workspace, ".claude/statusline.sh")
      );
    }
    );
  try {
    assert.notStrictEqual(result.status, 0);
    assert.ok(result.stdout.includes("dangling symlink"));
    assert.ok(fs.lstatSync(path.join(result.workspace, ".claude/statusline.sh")).isSymbolicLink());
    assert.ok(!fs.existsSync(path.join(outside, "missing-statusline.sh")));
  } finally {
    result.cleanup();
    fs.rmSync(outside, { recursive: true, force: true });
  }
});

test("Claude install does not mutate global settings or statusline", () => {
  const settings = "{\"statusLine\":{\"type\":\"command\",\"command\":\"custom\"}}\\n";
  const statusline = "#!/usr/bin/env bash\\necho custom\\n";
  const result = runCli(
    ["--kit", "coding-standard", "--tool", "claude"],
    ({ home }) => {
      fs.mkdirSync(path.join(home, ".claude"), { recursive: true });
      fs.writeFileSync(path.join(home, ".claude/settings.json"), settings);
      fs.writeFileSync(path.join(home, ".claude/statusline.sh"), statusline);
    }
  );
  try {
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    assert.strictEqual(fs.readFileSync(path.join(result.home, ".claude/settings.json"), "utf8"), settings);
    assert.strictEqual(fs.readFileSync(path.join(result.home, ".claude/statusline.sh"), "utf8"), statusline);
  } finally {
    result.cleanup();
  }
});


test("Codex default installs direct instructions without optional skills", () => {
  const result = runCli(["--kit", "coding-standard", "--tool", "codex"]);
  try {
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    assert.ok(
      fs.readFileSync(path.join(result.home, ".codex/AGENTS.md")).equals(
        fs.readFileSync(path.join(SOURCE_ROOT, ".claude/CLAUDE.global.md"))
      )
    );
    assert.ok(!fs.existsSync(path.join(result.home, ".claude/CLAUDE.md")));
    assert.ok(!fs.existsSync(path.join(result.workspace, ".agents/skills")));
    assert.ok(!result.stdout.includes("✓ .agents/skills"));
    assert.ok(!fs.existsSync(path.join(result.workspace, ".agents/roles")));
    assert.ok(!fs.existsSync(path.join(result.workspace, ".codex/agents")));
  } finally {
    result.cleanup();
  }
});

test("Codex installs the testing bundle and runtime E2E namespace", () => {
  const result = runCli([
    "--kit",
    "coding-standard",
    "--tool",
    "codex",
    "--bundle",
    "testing",
  ]);
  try {
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    const runtimeRoot = path.join(
      result.workspace,
      ".agents/skills/runtime-e2e-test"
    );
    const installedRuntimeSkill = fs.readFileSync(
      path.join(runtimeRoot, "SKILL.md"),
      "utf8"
    );
    assert.ok(
      installedRuntimeSkill.includes(
        ".agents/skills/runtime-e2e-test/references/project-runtime.md"
      )
    );
    assert.ok(fs.existsSync(path.join(runtimeRoot, "validate_test_plan.py")));
    assert.ok(fs.existsSync(path.join(runtimeRoot, "scripts/evidence.py")));
    assert.ok(fs.existsSync(path.join(runtimeRoot, "references/playwright-contract.md")));
    assert.ok(fs.readFileSync(path.join(runtimeRoot, "references/blind-spots.md"), "utf8").includes("| `viewport-mobile` |"));
    const runtimeReference = path.join(runtimeRoot, "references/project-runtime.md");
    assert.ok(fs.existsSync(runtimeReference));
    assert.ok(fs.readFileSync(runtimeReference, "utf8").includes("- Status: UNCONFIGURED"));
    assert.ok(fs.existsSync(path.join(result.workspace, "docs/testing/README.md")));
  } finally {
    result.cleanup();
  }
});

test("runtime E2E validator rejects a wrong-path PASS and does not count non-proving PASS", () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "runtime-e2e-plan-"));
  const planPath = path.join(directory, "settled-order.md");
  const validator = path.join(
    SOURCE_ROOT,
    "skills/runtime-e2e-test/validate_test_plan.py"
  );
  const validPlan = `# Runtime E2E Test Plan: Settled order

- Status: COMPLETED
- Run ID: run-2026-01
- Environment: local browser and API
- Tested revisions: web@abc api@def
- Last updated: 2026-01-01T00:00:00Z

## Run summary

- Total: 1
- PASS: 1
- FAIL: 0
- BLOCKED: 0
- NOT_RUN: 0
- INVALIDATED: 0
- Release-blocking PASS: 1/1

## Human sign-off

- Decision: ACCEPTED
- Reviewer: owner
- Date: 2026-01-01
- Notes: Reviewed.

## Case D2 — Assign staff while editing a settled order

- Priority: RELEASE_BLOCKING
- Human judgment: NO

### Runtime path

Order List → Edit → select staff → Save adjustment; observe POST /settled-corrections.

### Expected

The allocation persists after reload without changing totals.

### Execution

- Result: PASS
- Actual path: Order List → Edit → Save adjustment; POST /settled-corrections returned 200.
- Path match: YES
- Observed: Allocation persisted after browser reload; totals were unchanged.
- Evidence: artifacts/d2-after-reload.png; request POST /settled-corrections 200.
- Cleanup: NOT_REQUIRED
- Can-fail: PROVEN
`;

  try {
    fs.writeFileSync(planPath, validPlan);
    const valid = spawnSync(
      "python3",
      [validator, planPath, "--mode", "completion"],
      { encoding: "utf8" }
    );
    assert.strictEqual(valid.status, 0, valid.stderr || valid.stdout);

    fs.writeFileSync(
      planPath,
      validPlan
        .replace(
          "Order List → Edit → Save adjustment; POST /settled-corrections returned 200.",
          "Direct PUT /lines/123/staff-allocations returned 200."
        )
        .replace("- Path match: YES", "- Path match: NO")
    );
    const invalid = spawnSync(
      "python3",
      [validator, planPath, "--mode", "completion"],
      { encoding: "utf8" }
    );
    assert.strictEqual(invalid.status, 1, invalid.stderr || invalid.stdout);
    assert.ok(invalid.stderr.includes("PASS requires Path match: YES"));

    const nonProving = validPlan
      .replace("- Can-fail: PROVEN", "- Can-fail: NON_PROVING")
      .replace("- PASS: 1", "- PASS: 0\n- Non-proving: 1")
      .replace("- Release-blocking PASS: 1/1", "- Release-blocking PASS: 0/1");
    fs.writeFileSync(planPath, nonProving);
    const counted = spawnSync("python3", [validator, planPath, "--mode", "plan"], {
      encoding: "utf8",
    });
    assert.strictEqual(counted.status, 0, counted.stderr || counted.stdout);
    const blocked = spawnSync("python3", [validator, planPath, "--mode", "completion"], {
      encoding: "utf8",
    });
    assert.strictEqual(blocked.status, 1, blocked.stderr || blocked.stdout);
    assert.ok(blocked.stderr.includes("Every release-blocking case must PASS"));
    fs.writeFileSync(planPath, nonProving.replace("- PASS: 0\n- Non-proving: 1", "- PASS: 1"));
    const miscounted = spawnSync("python3", [validator, planPath, "--mode", "plan"], {
      encoding: "utf8",
    });
    assert.strictEqual(miscounted.status, 1, miscounted.stderr || miscounted.stdout);
    assert.ok(miscounted.stderr.includes("Run summary PASS is 1"));
    fs.writeFileSync(planPath, validPlan.replace("- Can-fail: PROVEN\n", ""));
    const unlabeled = spawnSync("python3", [validator, planPath, "--mode", "completion"], {
      encoding: "utf8",
    });
    assert.strictEqual(unlabeled.status, 1, unlabeled.stderr || unlabeled.stdout);
    assert.ok(unlabeled.stderr.includes("PASS requires the generated Can-fail value"));
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

const FAKE_PLAYWRIGHT = `import base64, json, os, re, sys, time
from pathlib import Path
# Stand-in for Playwright Test: each declared test passes when the app text matches.
app = Path("app.txt").read_text().strip()
tests = json.loads(Path(sys.argv[1]).read_text())
grep = next((a[len("--grep="):] for a in sys.argv if a.startswith("--grep=")), None)
if grep:
    tests = [item for item in tests if re.search(grep, item["title"])]
specs = []
if any(item.get("configError") for item in tests) and not os.environ.get("WEB_PORT"):
    # A config that cannot load: Playwright reports one global error and runs nothing.
    Path(os.environ["PLAYWRIGHT_JSON_OUTPUT_NAME"]).write_text(json.dumps({"suites": [], "errors": [{"message": "Error: Cannot find module '@playwright/test'\\nRequire stack: playwright.config.ts"}]}))
    sys.exit(1)
if any(item.get("hang") for item in tests):
    # A run stuck before any report, e.g. a click waiting with no timeout.
    time.sleep(120)
for item in tests:
    passed = item["expect"] in ("*", app) and os.environ.get("WEB_PORT") != "dead"
    actual = item["expect"] if passed else app
    if "actual" in item:
        # Per-revision observed values, e.g. a generated ID that differs between the two instances.
        actual = item["actual"]["base" if os.environ.get("WEB_PORT") else "head"]
        passed = actual == item["expect"] and os.environ.get("WEB_PORT") != "dead"
    if item.get("unmeasured"):
        # A page function that never ran: JSON drops the undefined actual value.
        passed = False
    observed = {"actualPath": item.get("path", "GET /label"), "cleanup": "NOT_REQUIRED", "port": os.environ.get("WEB_PORT", ""),
                "now": os.environ.get("FIXED_NOW", ""), "spec": Path("e2e/label.spec.ts").read_text().strip(),
                "checks": [{"id": "label", "source": "fresh API read", "expected": item["expect"], **({} if item.get("unmeasured") else {"actual": actual})}]}
    attachments = [] if item.get("existing") else [{"name": "runtime-observations", "contentType": "application/json",
                    "body": base64.b64encode(json.dumps(observed).encode()).decode()}]
    if "sweep" in item:
        # A sweep test attaches its per-revision capture and one screenshot file per route, as given.
        side = "base" if os.environ.get("WEB_PORT") else "head"
        out = Path(next(a for a in sys.argv if a.startswith("--output="))[len("--output="):]) / item["title"][1:9]
        out.mkdir(parents=True, exist_ok=True)
        attachments = [{"name": "runtime-sweep", "contentType": "application/json",
                        "body": base64.b64encode(json.dumps(item["sweep"][side]).encode()).decode()}]
        for page in item["sweep"][side]["routes"]:
            shot = out / (page["screenshot"] + ".png")
            shot.write_bytes(base64.b64decode(item["png"][side]))
            attachments.append({"name": page["screenshot"], "contentType": "image/png", "path": str(shot)})
    message = f"expected {item['expect']}, got {app}"
    if item.get("timeout"):
        # A script defect: the locator never matched, so the click waited out its timeout.
        passed, message = False, "locator.click: Timeout 30000ms exceeded.\\nCall log:\\n  - waiting for getByRole('button', { name: 'Save' })"
    results = [{"status": "passed" if passed else "failed", "attachments": attachments,
                **({} if passed else {"error": {"message": message}})}]
    if item.get("flaky") and not passed:
        results.append({"status": "passed", "attachments": attachments})
    specs.append({"title": item["title"], "file": item.get("file", "case.spec.ts"),
                  "tests": [{"expectedStatus": "passed", "results": results}]})
Path(os.environ["PLAYWRIGHT_JSON_OUTPUT_NAME"]).write_text(json.dumps({"suites": [{"title": "", "specs": specs}], "errors": []}))
sys.exit(0 if all(r["status"] == "passed" for s in specs for t in s["tests"] for r in t["results"]) else 1)
`;

const FAKE_JUNIT = `import json, sys
from pathlib import Path
from xml.sax.saxutils import quoteattr
# Stand-in for a project's own unit suite: per-revision outcomes, written as a JUnit report.
revision = Path("app.txt").read_text().strip()
rerun = sys.argv[1].endswith("rerun.xml")
# Each revision must run its own committed spec, not a file copied from the head snapshot.
own = Path("e2e/label.spec.ts").read_text().strip() == {"old": "base spec", "new": "head spec"}[revision]
rows, failed = [f"<testcase classname='unit.test.ts' name='reads its own spec'>{'' if own else '<failure/>'}</testcase>"], not own
for item in json.loads(Path("unit-cases.json").read_text()):
    status = item.get("rerun") if rerun and "rerun" in item else item.get(revision)
    if status is None:
        continue
    failed = failed or status == "failed"
    body = {"failed": "<failure message='boom'/>", "skipped": "<skipped/>"}.get(status, "")
    rows.append(f"<testcase classname={quoteattr(item.get('file', 'unit.test.ts'))} name={quoteattr(item['name'])}>{body}</testcase>")
Path(sys.argv[1]).write_text("<testsuites><testsuite name='unit'>" + "".join(rows) + "</testsuite></testsuites>")
sys.exit(1 if failed else 0)
`;

function runtimePlan(ids) {
  const cases = ids
    .map(
      (id) => `## Case ${id} — Label behavior

- Priority: NORMAL
- Human judgment: NO

### Runtime path

GET /label through the running app.

### Expected

The label matches the requested behavior.

### Execution

- Result: NOT_RUN
- Actual path: NOT_RUN
- Path match: NOT_RUN
- Observed: NOT_RUN
- Evidence: NOT_RUN
- Cleanup: NOT_RUN
`
    )
    .join("\n");
  return `# Runtime E2E Test Plan: Label

- Status: READY
- Run ID: NOT_STARTED
- Environment: isolated-local
- Tested revisions: NOT_STARTED
- Last updated: 2026-01-01T00:00:00Z

## Run summary

- Total: ${ids.length}
- PASS: 0
- FAIL: 0
- BLOCKED: 0
- NOT_RUN: ${ids.length}
- INVALIDATED: 0
- Release-blocking PASS: 0/0

## Human sign-off

- Decision: PENDING
- Reviewer: —
- Date: —
- Notes: —

${cases}`;
}

// Item IDs of the source blind-spot catalog, read the way the evidence tool reads them.
function blindSpotItems() {
  const catalog = fs.readFileSync(path.join(SOURCE_ROOT, "skills/runtime-e2e-test/references/blind-spots.md"), "utf8");
  return [...catalog.matchAll(/^\|\s*`([A-Za-z0-9_.-]+)`\s*\|/gm)].map((match) => match[1]);
}

function createBaseHeadFixture({ unitCases = [] } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "runtime-e2e-base-head-"));
  const git = (...args) => {
    const result = spawnSync("git", args, { cwd: root, encoding: "utf8" });
    assert.strictEqual(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  git("init", "-q");
  git("config", "user.email", "test@example.com");
  git("config", "user.name", "Test");
  fs.writeFileSync(path.join(root, "app.txt"), "old\n");
  fs.mkdirSync(path.join(root, "e2e"));
  fs.writeFileSync(path.join(root, "e2e/label.spec.ts"), "base spec\n");
  fs.writeFileSync(path.join(root, "unit.py"), FAKE_JUNIT);
  fs.writeFileSync(path.join(root, "unit-cases.json"), JSON.stringify(unitCases));
  git("add", ".");
  git("commit", "-qm", "base");
  const base = git("rev-parse", "HEAD");
  fs.writeFileSync(path.join(root, "app.txt"), "new\n");
  fs.writeFileSync(path.join(root, "e2e/label.spec.ts"), "head spec\n");
  git("commit", "-qam", "head");
  fs.mkdirSync(path.join(root, "tests"));
  fs.writeFileSync(path.join(root, "tests/runner.py"), FAKE_PLAYWRIGHT);
  fs.writeFileSync(
    path.join(root, "tests/cases.json"),
    JSON.stringify([
      { title: "[E2E-01] shows the new label", expect: "new" },
      { title: "[E2E-02] label endpoint responds", expect: "*" },
      { title: "renders a label", file: "e2e/label.spec.ts", expect: "*", existing: true },
    ])
  );
  fs.mkdirSync(path.join(root, "docs/testing/active"), { recursive: true });
  fs.writeFileSync(
    path.join(root, "docs/testing/active/label.md"),
    runtimePlan(["E2E-01", "E2E-02", "PR-01"])
  );
  const check = { id: "label", expected: "label", source: "fresh API read" };
  const suite = {
    plan: "docs/testing/active/label.md",
    files: ["tests/runner.py", "tests/cases.json", "e2e/label.spec.ts"],
    command: ["python3", "tests/runner.py", "tests/cases.json"],
    environment: "isolated-local",
    revision: "head",
    base: { revision: base, env: { WEB_PORT: "5301" } },
    existing: { suites: [], reason: "The fixture project has no test suite of its own" },
    blindSpots: blindSpotItems().map((item) => ({ item, skipped: "The fixture has no form, state, or layout" })),
    cases: [
      { id: "E2E-01", kind: "api", classification: "new-behavior", checks: [check] },
      { id: "E2E-02", kind: "api", classification: "invariant", checks: [check] },
      { id: "PR-01", kind: "pr-test", test: { file: "e2e/label.spec.ts", title: "renders a label" } },
    ],
  };
  const suitePath = path.join(root, "docs/testing/active/label.suite.json");
  const evidence = path.join(SOURCE_ROOT, "skills/runtime-e2e-test/scripts/evidence.py");
  const run = (args) => spawnSync("python3", [evidence, ...args, "--root", root], { cwd: root, encoding: "utf8" });
  return {
    root,
    base,
    validate(mutate) {
      const data = JSON.parse(JSON.stringify(suite));
      mutate(data);
      fs.writeFileSync(suitePath, JSON.stringify(data, null, 2));
      return run(["validate", suitePath]);
    },
    // Writes the suite without approving it and runs one evidence-tool command on it.
    tool(mutate, args) {
      const data = JSON.parse(JSON.stringify(suite));
      if (mutate) mutate(data);
      fs.mkdirSync(path.dirname(path.join(root, data.suitePath || "docs/testing/active/label.suite.json")), { recursive: true });
      const target = path.join(root, data.suitePath || "docs/testing/active/label.suite.json");
      delete data.suitePath;
      fs.writeFileSync(target, JSON.stringify(data, null, 2));
      return run([args[0], target, ...args.slice(1)]);
    },
    writeCases(cases) {
      fs.writeFileSync(path.join(root, "tests/cases.json"), JSON.stringify(cases));
    },
    run(mutate, name, extra = []) {
      const data = JSON.parse(JSON.stringify(suite));
      if (mutate) mutate(data);
      fs.writeFileSync(suitePath, JSON.stringify(data, null, 2));
      const approved = run(["approve", suitePath, "--reviewer", "owner"]);
      assert.strictEqual(approved.status, 0, approved.stderr);
      const out = path.join(root, ".runtime-e2e", name);
      const result = run(["run", suitePath, "--out", out, ...extra]);
      const results = fs.existsSync(path.join(out, "results.json"))
        ? JSON.parse(fs.readFileSync(path.join(out, "results.json"), "utf8"))
        : null;
      return { ...result, out, results };
    },
    audit(out) {
      return spawnSync("python3", [evidence, "audit", out], { encoding: "utf8" });
    },
    cleanup() {
      fs.rmSync(root, { recursive: true, force: true });
    },
  };
}

function proofs(results) {
  return Object.fromEntries(results.cases.map((row) => [row.caseId, row.proof]));
}

test("runtime E2E base run proves new-behavior cases can fail", () => {
  const fixture = createBaseHeadFixture();
  try {
    const run = fixture.run(null, "with-base");
    assert.strictEqual(run.status, 1, run.stderr || run.stdout);
    // Exit 1 is consistent evidence with an unresolved case, not a failed audit.
    assert.ok(run.stdout.includes("Audit: evidence consistent; unresolved: PR-01"), run.stdout);
    assert.deepStrictEqual(proofs(run.results), {
      "E2E-01": "PROVEN",
      "E2E-02": "NOT_REQUIRED",
      "PR-01": "NON_PROVING",
    });
    assert.deepStrictEqual(
      run.results.cases.map((row) => [row.result, row.baseResult]),
      [["PASS", "FAIL"], ["PASS", "PASS"], ["PASS", "PASS"]]
    );
    assert.strictEqual(run.results.base.gitHead, fixture.base);
    assert.strictEqual(run.results.base.degraded, null);
    assert.ok(run.stdout.includes("Non-proving PASS: PR-01"));

    const observed = (out, file) => {
      const native = JSON.parse(fs.readFileSync(path.join(out, file), "utf8"));
      const body = native.suites[0].specs[0].tests[0].results[0].attachments[0].body;
      return JSON.parse(Buffer.from(body, "base64").toString("utf8"));
    };
    assert.strictEqual(observed(run.out, "base/native.json").port, "5301");
    assert.strictEqual(observed(run.out, "native.json").port, "");
    assert.strictEqual(observed(run.out, "base/native.json").spec, "head spec");
    const baseManifest = JSON.parse(fs.readFileSync(path.join(run.out, "base/run-manifest.json"), "utf8"));
    assert.notStrictEqual(baseManifest.projectRoot, fixture.root);
    assert.ok(!fs.existsSync(baseManifest.projectRoot), "base worktree is removed after the run");
    assert.strictEqual(baseManifest.worktreeCleanup, "COMPLETE");
    assert.ok(run.results.cases[0].proofReason.includes("expected new, got old"));

    const kept = fixture.run((suite) => {
      suite.base.keep = ["e2e/label.spec.ts"];
    }, "base-keeps-file");
    assert.strictEqual(kept.status, 1, kept.stderr || kept.stdout);
    assert.strictEqual(observed(kept.out, "base/native.json").spec, "base spec");

    const resultsPath = path.join(run.out, "results.json");
    const tampered = JSON.parse(fs.readFileSync(resultsPath, "utf8"));
    tampered.cases[2].proof = "PROVEN";
    fs.writeFileSync(resultsPath, JSON.stringify(tampered, null, 2) + "\n");
    const integrityPath = path.join(run.out, "integrity.json");
    const integrity = JSON.parse(fs.readFileSync(integrityPath, "utf8"));
    integrity["results.json"] = require("crypto")
      .createHash("sha256")
      .update(fs.readFileSync(resultsPath))
      .digest("hex");
    fs.writeFileSync(integrityPath, JSON.stringify(integrity, null, 2) + "\n");
    const audit = fixture.audit(run.out);
    assert.strictEqual(audit.status, 2, audit.stderr || audit.stdout);
    assert.ok(audit.stderr.includes("Generated report disagrees"));
  } finally {
    fixture.cleanup();
  }
});

test("runtime E2E bounds each run by its time budget and stops after head cases that waited out a timeout", () => {
  const fixture = createBaseHeadFixture();
  try {
    const manifestOf = (out, file = "run-manifest.json") => JSON.parse(fs.readFileSync(path.join(out, file), "utf8"));
    const clean = fixture.run(null, "budget-flags");
    assert.ok(clean.results, clean.stderr || clean.stdout);
    // Playwright's own limits come from the default budget unless the suite declares one.
    assert.deepStrictEqual(manifestOf(clean.out).command.slice(3, 5), ["--timeout=60000", "--global-timeout=1800000"]);
    assert.deepStrictEqual(manifestOf(clean.out, "base/run-manifest.json").command.slice(3, 5), ["--timeout=60000", "--global-timeout=1800000"]);
    const declared = fixture.run((suite) => { suite.budget = { test: 90 }; suite.command.push("--global-timeout=600000"); }, "budget-declared");
    assert.ok(declared.results, declared.stderr || declared.stdout);
    assert.deepStrictEqual(manifestOf(declared.out).command.slice(3, 6), ["--global-timeout=600000", "--timeout=90000", "--reporter=json"]);
    assert.strictEqual(fixture.audit(declared.out).status, 1);

    for (const [budget, message] of [[{ idle: 30, test: 60 }, "idle must exceed"], [{ test: 0 }, "positive whole seconds"], [{ wait: 5 }, "only test, idle, and run"]]) {
      const refused = fixture.validate((suite) => { suite.budget = budget; });
      assert.strictEqual(refused.status, 2, JSON.stringify(budget));
      assert.ok(refused.stderr.includes(message), refused.stderr);
    }

    // A case whose locator never matched would wait out the same timeout on base: base and existing suites are skipped.
    fixture.writeCases([
      { title: "[E2E-01] shows the new label", expect: "new", timeout: true },
      { title: "[E2E-02] label endpoint responds", expect: "*" },
      { title: "renders a label", file: "e2e/label.spec.ts", expect: "*", existing: true },
    ]);
    const unit = (suite) => { suite.existing = { suites: [{ id: "unit", command: ["python3", "unit.py", "{report}"] }] }; };
    const stopped = fixture.run(unit, "stopped-early");
    assert.strictEqual(stopped.status, 1, stopped.stderr || stopped.stdout);
    assert.ok(stopped.stderr.includes("Stopped after the head run: case(s) E2E-01 waited out a timeout"), stopped.stderr);
    assert.ok(stopped.results.base.degraded.startsWith("Not run: Stopped after the head run"), stopped.results.base.degraded);
    assert.strictEqual(stopped.results.base.gitHead, fixture.base);
    assert.ok(!fs.existsSync(path.join(stopped.out, "base/native.json")));
    assert.deepStrictEqual(stopped.results.existing.suites.map((row) => [row.status, row.reason]),
      [["NOT_COMPARABLE", "Not run: the run stopped after the head cases"]]);
    assert.ok(stopped.stdout.includes("stopped after the head run: base and existing suites not run"), stopped.stdout);
    assert.strictEqual(fixture.audit(stopped.out).status, 1);
    assert.ok(fs.readFileSync(path.join(stopped.out, "report.html"), "utf8").includes("Stopped after the head run"));

    // After reading the failure and finding it a real product failure, the run can go on to base.
    const full = fixture.run(unit, "continued", ["--continue-after-timeouts"]);
    assert.ok(full.results, full.stderr || full.stdout);
    assert.strictEqual(full.results.stoppedEarly, undefined);
    assert.strictEqual(full.results.base.degraded, null);
    assert.ok(fs.existsSync(path.join(full.out, "base/native.json")));
  } finally {
    fixture.cleanup();
  }
});

test("runtime E2E debug runs only the named cases and stops after a head run where no case ran", () => {
  const fixture = createBaseHeadFixture();
  try {
    const manifestOf = (out, file = "run-manifest.json") => JSON.parse(fs.readFileSync(path.join(out, file), "utf8"));
    const debug = fixture.run(null, "debug", ["--case", "E2E-01"]);
    assert.strictEqual(debug.status, 1, debug.stderr || debug.stdout);
    assert.ok(manifestOf(debug.out).command.includes("--grep=\\[E2E-01\\]"), JSON.stringify(manifestOf(debug.out).command));
    const results = Object.fromEntries(debug.results.cases.map((row) => [row.caseId, row.result]));
    assert.deepStrictEqual(results, { "E2E-01": "PASS", "E2E-02": "NOT_RUN", "PR-01": "NOT_RUN" });
    assert.ok(debug.results.base.degraded.startsWith("Not run: Debug run of E2E-01 only"), debug.results.base.degraded);
    assert.ok(debug.stdout.includes("debug run of E2E-01 only: never evidence for completion"), debug.stdout);
    assert.strictEqual(fixture.audit(debug.out).status, 1);
    const pr = fixture.run(null, "debug-pr", ["--case", "PR-01"]);
    assert.ok(manifestOf(pr.out).command.includes("--grep=renders a label"), JSON.stringify(manifestOf(pr.out).command));
    const unknown = fixture.tool(null, ["run", "--out", path.join(fixture.root, ".runtime-e2e", "debug-unknown"), "--case", "E2E-99"]);
    assert.strictEqual(unknown.status, 2);
    assert.ok(unknown.stderr.includes("--case names no case of the suite: E2E-99"), unknown.stderr);
    // A failure only base shows is debugged by running the named case on base too; results say why base did not pass.
    const withBase = fixture.run(null, "debug-base", ["--case", "E2E-01", "--with-base"]);
    assert.strictEqual(withBase.status, 1, withBase.stderr || withBase.stdout);
    assert.ok(!String(withBase.results.base.degraded).startsWith("Not run"), withBase.results.base.degraded);
    assert.ok(manifestOf(withBase.out, "base/run-manifest.json").command.includes("--grep=\\[E2E-01\\]"));
    const baseRow = withBase.results.cases.find((row) => row.caseId === "E2E-01");
    assert.strictEqual(baseRow.baseResult, "FAIL", JSON.stringify(baseRow));
    assert.ok(baseRow.baseReasons.length > 0, JSON.stringify(baseRow));
    assert.ok(withBase.results.stoppedEarly.includes("only, on head and base"), withBase.results.stoppedEarly);
    assert.strictEqual(fixture.audit(withBase.out).status, 1);
    const alone = fixture.tool(null, ["run", "--out", path.join(fixture.root, ".runtime-e2e", "debug-alone"), "--with-base"]);
    assert.strictEqual(alone.status, 2);
    assert.ok(alone.stderr.includes("--with-base needs --case"), alone.stderr);

    // A config that cannot load runs no case on head; base would fail the same way, so the run stops there.
    fixture.writeCases([
      { title: "[E2E-01] shows the new label", expect: "new", configError: true },
      { title: "[E2E-02] label endpoint responds", expect: "*" },
      { title: "renders a label", file: "e2e/label.spec.ts", expect: "*", existing: true },
    ]);
    const broken = fixture.run(null, "config-error");
    assert.strictEqual(broken.status, 1, broken.stderr || broken.stdout);
    assert.ok(broken.stderr.includes("the head run reported a global error: Error: Cannot find module '@playwright/test'"), broken.stderr);
    assert.ok(broken.results.base.degraded.startsWith("Not run: Stopped after the head run"), broken.results.base.degraded);
    assert.strictEqual(fixture.audit(broken.out).status, 1);
  } finally {
    fixture.cleanup();
  }
});

test("runtime E2E watchdog stops a run that makes no progress and keeps the bundle auditable", () => {
  const fixture = createBaseHeadFixture();
  try {
    fixture.writeCases([
      { title: "[E2E-01] shows the new label", expect: "new", hang: true },
      { title: "[E2E-02] label endpoint responds", expect: "*" },
      { title: "renders a label", file: "e2e/label.spec.ts", expect: "*", existing: true },
    ]);
    const started = Date.now();
    const run = fixture.run((suite) => { suite.budget = { test: 1, idle: 3 }; }, "watchdog");
    assert.ok(Date.now() - started < 60000, "the watchdog stops the run long before the runner's own sleep ends");
    assert.strictEqual(run.status, 1, run.stderr || run.stdout);
    assert.ok(run.results.watchdog.reason.includes("no output and no new test artifact for 3s"), JSON.stringify(run.results.watchdog));
    assert.ok(run.results.nativeErrors[0].message.includes("the watchdog stopped the run"), JSON.stringify(run.results.nativeErrors));
    assert.ok(run.results.stoppedEarly.includes("the watchdog stopped the run"), run.results.stoppedEarly);
    assert.strictEqual(run.results.cases[0].result, "NOT_RUN");
    assert.ok(run.stdout.includes("Watchdog: stopped the head run after"), run.stdout);
    assert.strictEqual(fixture.audit(run.out).status, 1);
  } finally {
    fixture.cleanup();
  }
});

test("runtime E2E validator --fill copies the generated run fields into the ledger", () => {
  const fixture = createBaseHeadFixture();
  try {
    const run = fixture.run(null, "fill");
    assert.ok(run.results, run.stderr || run.stdout);
    const validator = path.join(SOURCE_ROOT, "skills/runtime-e2e-test/validate_test_plan.py");
    const planPath = path.join(fixture.root, "docs/testing/active/fill.md");
    // The agent's own fields are written; the generated ones still hold their pre-run values.
    const plan = runtimePlan(["E2E-01", "E2E-02", "PR-01"])
      .replace("- Priority: NORMAL", "- Priority: RELEASE_BLOCKING")
      .replaceAll("- Actual path: NOT_RUN", "- Actual path: e2e/label.spec.ts native test")
      .replaceAll("- Path match: NOT_RUN", "- Path match: YES")
      .replaceAll("- Observed: NOT_RUN", "- Observed: label read back")
      .replaceAll("- Evidence: NOT_RUN", "- Evidence: summary.md")
      .replaceAll("- Cleanup: NOT_RUN", "- Cleanup: NOT_REQUIRED");
    fs.writeFileSync(planPath, plan);
    const validate = (...extra) => spawnSync("python3", [validator, planPath, "--bundle", run.out, ...extra], { encoding: "utf8" });
    const before = validate();
    assert.strictEqual(before.status, 1);
    assert.ok(before.stderr.includes("Release-blocking PASS"), before.stderr);
    const filled = validate("--fill");
    assert.strictEqual(filled.status, 0, filled.stderr || filled.stdout);
    const text = fs.readFileSync(planPath, "utf8");
    const manifest = JSON.parse(fs.readFileSync(path.join(run.out, "run-manifest.json"), "utf8"));
    assert.ok(text.includes(`- Run ID: ${manifest.runId}`), text);
    assert.ok(text.includes(`- Tested revisions: head ${manifest.gitHead.slice(0, 7)}; base ${fixture.base.slice(0, 7)}`), text);
    assert.ok(text.includes("- Release-blocking PASS: 1/1") && text.includes("- Non-proving: 1"), text);
    assert.ok(text.includes("- Can-fail: PROVEN") && text.includes("- Actual path: GET /label"), text);
    // Agent-written fields are left alone.
    assert.ok(text.includes("- Observed: label read back"), text);
    assert.strictEqual(validate("--fill", "--mode", "plan").status, 0);
  } finally {
    fixture.cleanup();
  }
});

test("runtime E2E runs the approved command in cwd for a test project nested below the evidence root", () => {
  const fixture = createBaseHeadFixture();
  try {
    // The test project lives in sub/; the suite and plan stay under the root.
    fs.mkdirSync(path.join(fixture.root, "sub/e2e"), { recursive: true });
    fs.writeFileSync(path.join(fixture.root, "sub/app.txt"), "new\n");
    fs.writeFileSync(path.join(fixture.root, "sub/e2e/label.spec.ts"), "head spec\n");
    const nested = (suite) => {
      delete suite.base;
      suite.cwd = "sub";
      suite.command = ["python3", "../tests/runner.py", "../tests/cases.json"];
    };
    const run = fixture.run(nested, "nested");
    assert.ok(run.results, run.stderr || run.stdout);
    const results = Object.fromEntries(run.results.cases.map((row) => [row.caseId, row.result]));
    assert.deepStrictEqual([results["E2E-01"], results["E2E-02"]], ["PASS", "PASS"]);

    for (const [cwd, message] of [["/tmp", "relative to the root"], ["../outside", "outside root"], ["app.txt", "not a directory"]]) {
      const refused = fixture.validate((suite) => { nested(suite); suite.cwd = cwd; });
      assert.strictEqual(refused.status, 2, cwd);
      assert.ok(refused.stderr.includes(message), refused.stderr);
    }
  } finally {
    fixture.cleanup();
  }
});

test("runtime E2E compares the project's own suites between base and head", () => {
  const fixture = createBaseHeadFixture({
    unitCases: [
      { name: "keeps totals", old: "passed", new: "passed" },
      { name: "rounds half cents", old: "failed", new: "failed" },
      { name: "formats dates", old: "passed", new: "failed" },
      { name: "loads slowly", old: "passed", new: "failed", rerun: "passed" },
      { name: "old helper", old: "passed" },
      { name: "[E2E-01] a runtime case in the same project", file: "tests/cases.json", new: "failed" },
      // An earlier plan's committed spec reuses the ID; it is an existing test, not this plan's case.
      { name: "[E2E-02] an earlier plan's case", file: "runtime/earlier.spec.ts", old: "passed", new: "failed" },
    ],
  });
  const validator = path.join(SOURCE_ROOT, "skills/runtime-e2e-test/validate_test_plan.py");
  try {
    const declared = (suite) => {
      suite.existing = {
        suites: [
          { id: "unit", command: ["python3", "unit.py", "{report}"] },
          { id: "lint", command: ["python3", "-c", "import sys; sys.exit(1)"] },
        ],
      };
    };
    const run = fixture.run(declared, "existing-suites");
    assert.strictEqual(run.status, 1, run.stderr || run.stdout);
    const [unit, lint] = run.results.existing.suites;
    assert.strictEqual(unit.status, "NEW_FAILURE");
    assert.deepStrictEqual(unit.tests, {
      NEW_FAILURE: ["runtime/earlier.spec.ts > [E2E-02] an earlier plan's case", "unit.test.ts > formats dates"],
      PRE_EXISTING: ["unit.test.ts > rounds half cents"],
      UNSTABLE: ["unit.test.ts > loads slowly"],
      REMOVED: ["unit.test.ts > old helper"],
    });
    assert.deepStrictEqual(unit.exitCodes, { base: 1, head: 1, rerun: 1 });
    // Without a per-test report, two red runs cannot separate new failures from old ones.
    assert.strictEqual(lint.status, "NOT_COMPARABLE");
    assert.ok(run.stdout.includes("existing suites with new failures: unit; existing suites not comparable: lint"), run.stdout);
    assert.strictEqual(fixture.audit(run.out).status, 1);

    const planPath = path.join(fixture.root, "docs/testing/active/existing.md");
    const ledger = (section, mode = "plan") => {
      fs.writeFileSync(planPath, runtimePlan(["E2E-01"]).replace("## Human sign-off", `${section}## Human sign-off`));
      return spawnSync("python3", [validator, planPath, "--mode", mode, "--bundle", run.out], { encoding: "utf8" });
    };
    const reported = ledger("## Existing suites\n\n- `unit`: NEW_FAILURE — formats dates\n- lint: NOT_COMPARABLE — no report\n\n");
    assert.ok(!reported.stderr.includes("Existing suite"), reported.stderr);
    const wrong = ledger("## Existing suites\n\n- unit: PRE_EXISTING — only old failures\n- lint: NOT_COMPARABLE — no report\n\n");
    assert.ok(wrong.stderr.includes("Existing suite 'unit' is PRE_EXISTING, but the bundle recorded NEW_FAILURE"), wrong.stderr);
    const missing = ledger("");
    assert.ok(missing.stderr.includes("Missing '## Existing suites'"), missing.stderr);
    const completion = ledger("## Existing suites\n\n- unit: NEW_FAILURE — formats dates\n- lint: NOT_COMPARABLE — no report\n\n", "completion");
    assert.ok(completion.stderr.includes("Existing suites fail on head but pass on base: unit"), completion.stderr);
    const resultsPath = path.join(run.out, "results.json");
    const results = fs.readFileSync(resultsPath, "utf8");
    fs.writeFileSync(resultsPath, JSON.stringify({ ...run.results, existing: { suites: "unit" } }));
    const corrupt = ledger("## Existing suites\n\n- unit: NEW_FAILURE — formats dates\n\n");
    assert.ok(corrupt.stderr.includes("Cannot read existing suites"), corrupt.stderr);
    fs.writeFileSync(resultsPath, results);

    const unitOnly = (suite) => {
      suite.existing = { suites: [{ id: "unit", command: ["python3", "unit.py", "{report}"] }] };
    };
    fs.writeFileSync(
      path.join(fixture.root, "unit-cases.json"),
      JSON.stringify([{ name: "rounds half cents", old: "failed", new: "failed" }])
    );
    spawnSync("git", ["commit", "-qam", "only an old failure"], { cwd: fixture.root });
    const older = fixture.run((suite) => {
      unitOnly(suite);
      suite.base.revision = spawnSync("git", ["rev-parse", "HEAD"], { cwd: fixture.root, encoding: "utf8" }).stdout.trim();
    }, "pre-existing-only");
    assert.strictEqual(older.results.existing.suites[0].status, "PRE_EXISTING");
    assert.ok(!older.stdout.includes("existing suites"), older.stdout);

    const failedSetup = fixture.run((suite) => {
      unitOnly(suite);
      suite.base.setup = [["python3", "-c", "import sys; sys.exit(3)"]];
    }, "existing-base-setup-fails");
    assert.strictEqual(failedSetup.results.existing.suites[0].status, "NOT_COMPARABLE");

    const noBase = fixture.run((suite) => {
      unitOnly(suite);
      delete suite.base;
    }, "existing-without-base");
    assert.strictEqual(noBase.results.existing.suites[0].status, "NOT_COMPARABLE");
    assert.ok(noBase.results.existing.suites[0].reason.includes("No usable base run"));

    // Only the plan's own case fails on head: the red exit is explained by it, not a new failure.
    fs.writeFileSync(
      path.join(fixture.root, "unit-cases.json"),
      JSON.stringify([
        { name: "keeps totals", old: "passed", new: "passed" },
        { name: "[E2E-01] a runtime case in the same project", file: "tests/cases.json", new: "failed" },
      ])
    );
    spawnSync("git", ["commit", "-qam", "only the plan's own case fails"], { cwd: fixture.root });
    // The base revision has no failing test, as when the plan's spec does not exist before the change.
    const ownOnly = fixture.run(unitOnly, "own-case-only");
    // The base commit's other tests are gone on head (REMOVED); what matters is no new failure.
    assert.deepStrictEqual(Object.keys(ownOnly.results.existing.suites[0].tests), ["REMOVED"]);

    const undeclared = fixture.validate((suite) => delete suite.existing);
    assert.strictEqual(undeclared.status, 2);
    assert.ok(undeclared.stderr.includes("must declare existing"));
    const noReason = fixture.validate((suite) => {
      suite.existing = { suites: [] };
    });
    assert.strictEqual(noReason.status, 2);
    assert.ok(noReason.stderr.includes("or a reason why the project has none"));
  } finally {
    fixture.cleanup();
  }
});

test("runtime E2E impact map and screenshot comparison unit tests pass", () => {
  const units = spawnSync("python3", [path.join(SOURCE_ROOT, "test/runtime_e2e_units.py")], { encoding: "utf8" });
  assert.strictEqual(units.status, 0, units.stderr);
});

test("security-performance-check check_findings unit tests pass", () => {
  const units = spawnSync("python3", ["-B", path.join(SOURCE_ROOT, "test/spc_check_findings_test.py")], { encoding: "utf8" });
  assert.strictEqual(units.status, 0, units.stderr || units.stdout);
});

function png(width, height, marked = []) {
  // Unfiltered RGBA rows; marked pixels are red on white.
  const rows = [];
  for (let y = 0; y < height; y += 1) {
    const row = [0];
    for (let x = 0; x < width; x += 1) {
      row.push(...(marked.some(([mx, my]) => mx === x && my === y) ? [255, 0, 0, 255] : [255, 255, 255, 255]));
    }
    rows.push(...row);
  }
  const zlib = require("zlib");
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buffer) => {
    let c = 0xffffffff;
    for (const byte of buffer) c = crcTable[(c ^ byte) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (kind, body) => {
    const head = Buffer.alloc(4);
    head.writeUInt32BE(body.length);
    const tail = Buffer.alloc(4);
    tail.writeUInt32BE(crc(Buffer.concat([Buffer.from(kind), body])));
    return Buffer.concat([head, Buffer.from(kind), body, tail]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", zlib.deflateSync(Buffer.from(rows))),
    chunk("IEND", Buffer.alloc(0)),
  ]).toString("base64");
}

test("runtime E2E records the impact map and compares swept routes between base and head", () => {
  const fixture = createBaseHeadFixture();
  const git = (...args) => spawnSync("git", args, { cwd: fixture.root, encoding: "utf8" });
  try {
    // The change touches a helper two pages use; one reaches it only through a widget.
    const write = (name, text) => {
      fs.mkdirSync(path.dirname(path.join(fixture.root, name)), { recursive: true });
      fs.writeFileSync(path.join(fixture.root, name), text);
    };
    write("src/lib/label.ts", "export const label = 'old';\n");
    write("src/widgets/Badge.tsx", "import { label } from '../lib/label';\n");
    write("src/pages/Label.tsx", "import { label } from '../lib/label';\n");
    write("src/pages/Report.tsx", "import Badge from '../widgets/Badge';\n");
    write("src/pages/Help.tsx", "export default 'help';\n");
    git("add", ".");
    git("commit", "-qm", "pages");
    const base = git("rev-parse", "HEAD").stdout.trim();
    write("src/lib/label.ts", "export const label = 'new';\n");
    git("commit", "-qam", "change the label helper");
    const capture = (text, errors) => ({
      routes: [{ route: "/label", text, requests: ["GET /api/label 200"], consoleErrors: errors, screenshot: "label-shot" }],
    });
    fixture.writeCases([
      { title: "[E2E-01] shows the new label", expect: "new" },
      { title: "[E2E-02] label endpoint responds", expect: "*" },
      { title: "renders a label", file: "e2e/label.spec.ts", expect: "*", existing: true },
      {
        title: "[SWEEP-1] key routes",
        expect: "*",
        sweep: { base: capture("Label\nold", []), head: capture("Label\nnew", ["TypeError: x"]) },
        png: { base: png(4, 3), head: png(4, 3, [[1, 2]]) },
      },
    ]);
    const regression = {
      sources: ["src"],
      routes: [
        { route: "/label", file: "src/pages/Label.tsx" },
        { route: "/report", file: "src/pages/Report.tsx" },
        { route: "/help", file: "src/pages/Help.tsx" },
      ],
      shared: [],
      fanIn: 3,
      budget: 2,
    };
    const planned = (routes) => (suite) => {
      suite.base.revision = base;
      suite.regression = regression;
      suite.cases[0].routes = ["/label"];
      suite.cases[1].routes = routes;
      suite.cases.push({ id: "SWEEP-1", kind: "sweep", classification: "invariant", routes: ["/label"] });
      fs.writeFileSync(
        path.join(fixture.root, suite.plan),
        runtimePlan(["E2E-01", "E2E-02", "PR-01", "SWEEP-1"])
      );
    };
    const run = fixture.run(planned(["/label"]), "impact");
    assert.strictEqual(run.status, 1, run.stderr || run.stdout);
    const found = run.results.regression;
    assert.deepStrictEqual(found.selected.map((r) => r.route), ["/label", "/report"]);
    assert.ok(found.selected[1].reason.includes("src/widgets/Badge.tsx"));
    assert.deepStrictEqual(found.missing, ["/report"]);
    const sweep = run.results.sweep;
    assert.deepStrictEqual(sweep.notCompared, []);
    assert.deepStrictEqual(sweep.routes[0].differs, ["text", "consoleErrors", "screenshot"]);
    assert.strictEqual(sweep.routes[0].changedPixels, 1);
    assert.strictEqual(sweep.routes[0].mayBelongToIntent, true);
    assert.deepStrictEqual(sweep.routes[0].text, { removed: ["old"], added: ["new"] });
    const sweepRow = run.results.cases.find((r) => r.caseId === "SWEEP-1");
    assert.deepStrictEqual([sweepRow.result, sweepRow.proof], ["PASS", "NOT_REQUIRED"]);
    assert.ok(fs.existsSync(path.join(run.out, sweep.routes[0].screenshots.base)));
    assert.ok(fs.existsSync(path.join(run.out, sweep.routes[0].screenshots.head)));
    // The audit recomputes the same report from the stored map and captures.
    assert.strictEqual(fixture.audit(run.out).status, 1);

    // The HTML report is a view of the bundle: one offline file, outside the integrity inventory.
    const reportPath = path.join(run.out, "report.html");
    const page = fs.readFileSync(reportPath, "utf8");
    assert.ok(!/(src|href)=["']https?:/.test(page), "report must not load remote resources");
    assert.strictEqual((page.match(/src="data:image\/png;base64,/g) || []).length, 2);
    assert.ok(page.includes("SWEEP-1") && page.includes("/report"));
    const evidenceTool = path.join(SOURCE_ROOT, "skills/runtime-e2e-test/scripts/evidence.py");
    const notesPath = path.join(fixture.root, "notes.json");
    fs.writeFileSync(notesPath, JSON.stringify({ "E2E-02": "Probably a stale label cache" }));
    const rendered = spawnSync("python3", [evidenceTool, "report", run.out, "--notes", notesPath], { encoding: "utf8" });
    assert.strictEqual(rendered.status, 0, rendered.stderr);
    const noted = fs.readFileSync(reportPath, "utf8");
    assert.ok(/Agent inference, not evidence:<\/b> Probably a stale label cache/.test(noted));
    fs.appendFileSync(path.join(run.out, "summary.md"), "edited\n");
    const refused = spawnSync("python3", [evidenceTool, "report", run.out], { encoding: "utf8" });
    assert.strictEqual(refused.status, 2);

    const covered = fixture.run(planned(["/report"]), "impact-covered");
    assert.deepStrictEqual(covered.results.regression.missing, []);

    const unknown = fixture.validate((suite) => {
      planned(["/nowhere"])(suite);
    });
    assert.strictEqual(unknown.status, 2);
  } finally {
    fixture.cleanup();
  }
});

test("runtime E2E light mode runs without an approval gate, stops on production signals, and promotes to a durable plan", () => {
  const fixture = createBaseHeadFixture();
  try {
    const lightPlan = path.join(fixture.root, ".runtime-e2e/light/label.md");
    fs.mkdirSync(path.dirname(lightPlan), { recursive: true });
    fs.copyFileSync(path.join(fixture.root, "docs/testing/active/label.md"), lightPlan);
    const light = (suite) => {
      suite.mode = "light";
      suite.modeReason = "a change set to prove now and no request to keep the tests";
      suite.plan = ".runtime-e2e/light/label.md";
      suite.suitePath = ".runtime-e2e/light/label.suite.json";
    };
    const inDocs = fixture.tool((suite) => {
      light(suite);
      suite.plan = "docs/testing/active/label.md";
      suite.suitePath = "docs/testing/active/light.suite.json";
    }, ["validate"]);
    assert.strictEqual(inDocs.status, 2);
    assert.ok(inDocs.stderr.includes("outside docs/testing"), inDocs.stderr);
    const dotted = fixture.tool((suite) => {
      light(suite);
      suite.plan = ".runtime-e2e/../docs/testing/active/label.md";
    }, ["validate"]);
    assert.strictEqual(dotted.status, 2);
    assert.ok(dotted.stderr.includes("outside docs/testing"), dotted.stderr);
    const noReason = fixture.tool((suite) => { light(suite); delete suite.modeReason; }, ["validate"]);
    assert.ok(noReason.stderr.includes("modeReason"), noReason.stderr);
    const approve = fixture.tool(light, ["approve", "--reviewer", "owner"]);
    assert.strictEqual(approve.status, 2);
    assert.ok(approve.stderr.includes("without an approval gate"), approve.stderr);

    const out = path.join(fixture.root, ".runtime-e2e/light-run");
    const ran = fixture.tool(light, ["run", "--out", out]);
    assert.ok([0, 1].includes(ran.status), ran.stderr || ran.stdout);
    const results = JSON.parse(fs.readFileSync(path.join(out, "results.json"), "utf8"));
    assert.deepStrictEqual(results.mode, { name: "light", reason: "a change set to prove now and no request to keep the tests", approved: false });
    assert.strictEqual(proofs(results)["E2E-01"], "PROVEN");
    assert.deepStrictEqual(results.environment, { strong: [], weak: [], confirmed: false });
    assert.ok(fs.readFileSync(path.join(out, "summary.md"), "utf8").includes("Mode: light (no approval gate"));
    assert.ok(fs.readFileSync(path.join(out, "report.html"), "utf8").includes("<b>Mode: light</b>"));
    assert.ok([0, 1].includes(fixture.audit(out).status));
    assert.ok(!fs.existsSync(path.join(fixture.root, ".runtime-e2e/light/label.suite.json.approval.json")));

    const production = (suite) => {
      light(suite);
      suite.determinism = { env: { BASE_URL: "https://shop.example.com" } };
    };
    const stopped = fixture.tool(production, ["run", "--out", path.join(fixture.root, ".runtime-e2e/stopped")]);
    assert.strictEqual(stopped.status, 2);
    assert.ok(stopped.stderr.includes("production-like host shop.example.com"), stopped.stderr);
    assert.ok(!fs.existsSync(path.join(fixture.root, ".runtime-e2e/stopped")));
    const confirmedOut = path.join(fixture.root, ".runtime-e2e/confirmed");
    const confirmed = fixture.tool(production, ["run", "--out", confirmedOut, "--confirm-environment"]);
    assert.ok([0, 1].includes(confirmed.status), confirmed.stderr);
    const confirmedResults = JSON.parse(fs.readFileSync(path.join(confirmedOut, "results.json"), "utf8"));
    assert.strictEqual(confirmedResults.environment.confirmed, true);
    assert.ok(fs.readFileSync(path.join(confirmedOut, "report.html"), "utf8").includes("run confirmed by the human"));

    // A durable bundle whose approval is rewritten as light, with integrity recomputed, still fails the audit.
    const durableRun = fixture.run(null, "durable");
    const approvalPath = path.join(durableRun.out, "approval.json");
    const forged = JSON.parse(fs.readFileSync(approvalPath, "utf8"));
    for (const approval of [{ ...forged, mode: "light", reviewer: null }, { ...forged, reviewer: null }]) {
      fs.writeFileSync(approvalPath, JSON.stringify(approval));
      const integrity = JSON.parse(fs.readFileSync(path.join(durableRun.out, "integrity.json"), "utf8"));
      integrity["approval.json"] = require("crypto").createHash("sha256").update(fs.readFileSync(approvalPath)).digest("hex");
      fs.writeFileSync(path.join(durableRun.out, "integrity.json"), JSON.stringify(integrity));
      const forgedAudit = fixture.audit(durableRun.out);
      assert.strictEqual(forgedAudit.status, 2);
      assert.ok(forgedAudit.stderr.includes("Approval does not cover"), forgedAudit.stderr);
    }

    const elsewhere = spawnSync("python3", [path.join(SOURCE_ROOT, "skills/runtime-e2e-test/scripts/evidence.py"), "promote", out,
      "--root", fixture.root, "--to", "tests/kept"], { encoding: "utf8" });
    assert.ok(elsewhere.stderr.includes("lives under docs/testing"), elsewhere.stderr);

    // Light tests are discarded after the run; promotion restores them from the snapshot without rediscovery.
    const spec = path.join(fixture.root, "e2e/label.spec.ts");
    const original = fs.readFileSync(spec);
    fs.writeFileSync(spec, "edited after the run\n");
    const refused = spawnSync("python3", [path.join(SOURCE_ROOT, "skills/runtime-e2e-test/scripts/evidence.py"), "promote", out,
      "--root", fixture.root, "--to", "docs/testing/promoted"], { encoding: "utf8" });
    assert.ok(refused.stderr.includes("e2e/label.spec.ts changed since the light run"), refused.stderr);
    assert.ok(!fs.existsSync(path.join(fixture.root, "docs/testing/promoted")));
    fs.writeFileSync(spec, original);
    fs.rmSync(path.join(fixture.root, "tests/cases.json"));
    const promoted = spawnSync("python3", [path.join(SOURCE_ROOT, "skills/runtime-e2e-test/scripts/evidence.py"), "promote", out,
      "--root", fixture.root, "--to", "docs/testing/promoted"], { encoding: "utf8" });
    assert.strictEqual(promoted.status, 0, promoted.stderr);
    assert.ok(fs.existsSync(path.join(fixture.root, "tests/cases.json")));
    const durable = JSON.parse(fs.readFileSync(path.join(fixture.root, "docs/testing/promoted/label.suite.json"), "utf8"));
    assert.strictEqual(durable.mode, "durable");
    assert.strictEqual(durable.plan, "docs/testing/promoted/label.md");
    const evidenceTool = path.join(SOURCE_ROOT, "skills/runtime-e2e-test/scripts/evidence.py");
    const promotedSuite = path.join(fixture.root, "docs/testing/promoted/label.suite.json");
    const tool = (...args) => spawnSync("python3", [evidenceTool, ...args, "--root", fixture.root], { encoding: "utf8" });
    assert.strictEqual(tool("validate", promotedSuite).status, 0);
    assert.strictEqual(tool("approve", promotedSuite, "--reviewer", "owner").status, 0);
    const again = spawnSync("python3", [evidenceTool, "promote", out, "--root", fixture.root, "--to", "docs/testing/promoted"], { encoding: "utf8" });
    assert.ok(again.stderr.includes("already exists"), again.stderr);
  } finally {
    fixture.cleanup();
  }
});

test("runtime E2E reports applied, skipped, and asked blind spots and names unmeasured checks", () => {
  const fixture = createBaseHeadFixture();
  try {
    const asked = fixture.run((suite) => {
      for (const entry of suite.blindSpots) {
        if (entry.item === "input-empty") {
          delete entry.skipped;
          entry.cases = ["E2E-01"];
        }
        if (entry.item === "viewport-mobile") {
          delete entry.skipped;
          entry.question = "Should a long label truncate or wrap on a phone?";
        }
      }
    }, "blind-spots");
    assert.strictEqual(asked.status, 1, asked.stderr || asked.stdout);
    const spots = asked.results.blindSpots;
    assert.deepStrictEqual(spots.applied, [{ item: "input-empty", cases: [{ caseId: "E2E-01", result: "PASS" }] }]);
    assert.deepStrictEqual(spots.questions.map((q) => q.item), ["viewport-mobile"]);
    assert.strictEqual(spots.skipped.length, blindSpotItems().length - 2);
    assert.ok(asked.stdout.includes("blind-spot questions for the human: viewport-mobile"), asked.stdout);
    const page = fs.readFileSync(path.join(asked.out, "report.html"), "utf8");
    assert.ok(page.includes("<h2>Blind spots</h2>") && page.includes("Should a long label truncate or wrap on a phone?"));
    const missing = fixture.validate((suite) => { suite.blindSpots.pop(); });
    assert.strictEqual(missing.status, 2);
    assert.ok(missing.stderr.includes("missing: "), missing.stderr);

    fixture.writeCases([
      { title: "[E2E-01] shows the new label", expect: "new", unmeasured: true },
      { title: "[E2E-02] label endpoint responds", expect: "*" },
      { title: "renders a label", file: "e2e/label.spec.ts", expect: "*", existing: true },
    ]);
    const unmeasured = fixture.run(null, "unmeasured");
    const row = unmeasured.results.cases.find((c) => c.caseId === "E2E-01");
    assert.strictEqual(row.result, "FAIL");
    assert.ok(row.reasons.some((r) => r.startsWith("No actual value recorded for label")), JSON.stringify(row.reasons));
  } finally {
    fixture.cleanup();
  }
});

test("runtime E2E validator checks the ledger's run identity and time against the bundle", () => {
  const fixture = createBaseHeadFixture();
  const validator = path.join(SOURCE_ROOT, "skills/runtime-e2e-test/validate_test_plan.py");
  const planPath = path.join(fixture.root, "docs/testing/active/ledger.md");
  try {
    const run = fixture.run(null, "ledger-identity");
    const manifest = JSON.parse(fs.readFileSync(path.join(run.out, "run-manifest.json"), "utf8"));
    const ledger = (fields) => {
      const values = {
        runId: manifest.runId,
        revisions: `head ${manifest.gitHead.slice(0, 7)}; base ${fixture.base.slice(0, 7)}`,
        updated: new Date().toISOString(),
        result: "PASS",
        actualPath: "GET /label",
        canFail: "PROVEN",
        supporting: "",
        id: "E2E-01",
        ...fields,
      };
      fs.writeFileSync(
        planPath,
        runtimePlan([values.id])
          .replace("- Run ID: NOT_STARTED", `- Run ID: ${values.runId}`)
          .replace("- Tested revisions: NOT_STARTED", `- Tested revisions: ${values.revisions}`)
          .replace("- Last updated: 2026-01-01T00:00:00Z", `- Last updated: ${values.updated}`)
          .replace(`- PASS: 0\n`, `- ${values.result}: 1\n`)
          .replace(`- NOT_RUN: 1\n`, `- NOT_RUN: 0\n`)
          .replace("## Human sign-off", `${values.supporting}## Human sign-off`)
          .replace("- Result: NOT_RUN", `- Result: ${values.result}`)
          .replace("- Actual path: NOT_RUN", `- Actual path: ${values.actualPath}`)
          .replace("- Path match: NOT_RUN", "- Path match: YES")
          .replace("- Observed: NOT_RUN", "- Observed: label=new")
          .replace("- Evidence: NOT_RUN", "- Evidence: results.json")
          .replace("- Cleanup: NOT_RUN", `- Cleanup: NOT_REQUIRED\n- Can-fail: ${values.canFail}`)
      );
      return spawnSync("python3", [validator, planPath, "--bundle", run.out], { encoding: "utf8" });
    };

    const valid = ledger({});
    assert.strictEqual(valid.status, 0, valid.stderr || valid.stdout);

    const wrongId = ledger({ runId: "03ab87b8" });
    assert.strictEqual(wrongId.status, 1);
    assert.ok(wrongId.stderr.includes(`the bundle recorded '${manifest.runId}'`));

    const noBase = ledger({ revisions: `head ${manifest.gitHead.slice(0, 7)}` });
    assert.strictEqual(noBase.status, 1);
    assert.ok(noBase.stderr.includes(`recorded base commit ${fixture.base.slice(0, 7)}`));

    const beforeRun = ledger({ updated: manifest.startedAt.replace(/^\d{4}/, "2020") });
    assert.strictEqual(beforeRun.status, 1);
    assert.ok(beforeRun.stderr.includes("is before the run finished"));

    const unzoned = ledger({ updated: "2026-10-28 02:00" });
    assert.strictEqual(unzoned.status, 1);
    assert.ok(unzoned.stderr.includes("must be an ISO 8601 time with a zone"));

    const manifestPath = path.join(run.out, "run-manifest.json");
    fs.writeFileSync(manifestPath, JSON.stringify({ ...manifest, finishedAt: undefined }));
    const unfinished = ledger({});
    assert.strictEqual(unfinished.status, 1);
    assert.ok(unfinished.stderr.includes("the run did not complete"));
    fs.writeFileSync(manifestPath, JSON.stringify(manifest));

    const partialSha = ledger({ revisions: `head x${manifest.gitHead.slice(0, 7)}; base ${fixture.base.slice(0, 7)}` });
    assert.strictEqual(partialSha.status, 1);
    assert.ok(partialSha.stderr.includes("recorded head commit"));

    const wrongResult = ledger({ result: "FAIL" });
    assert.strictEqual(wrongResult.status, 1);
    assert.ok(wrongResult.stderr.includes("Result is FAIL, but the bundle recorded PASS"));

    const wrongProof = ledger({ canFail: "NOT_PROVEN" });
    assert.strictEqual(wrongProof.status, 1);
    assert.ok(wrongProof.stderr.includes("Can-fail is NOT_PROVEN, but the bundle recorded PROVEN"));

    const templatedPath = ledger({ actualPath: "GET /label through the running app" });
    assert.strictEqual(templatedPath.status, 1);
    assert.ok(templatedPath.stderr.includes("must be the recorded path 'GET /label'"));

    const supported = ledger({ supporting: "## Supporting checks\n\n- `npm test`: PASS — 12 passed\n- `npm run lint`: NOT_RUN — no lint config\n\n" });
    assert.strictEqual(supported.status, 0, supported.stderr || supported.stdout);

    const unrun = ledger({ supporting: "## Supporting checks\n\n- `npm test`: NOT_RUN\n\n" });
    assert.strictEqual(unrun.status, 1);
    assert.ok(unrun.stderr.includes("'`npm test`' was not run; state why"));

    const prose = ledger({ supporting: "## Supporting checks\n\n- `npm test` supports the PR's unit tests\n\n" });
    assert.strictEqual(prose.status, 1);
    assert.ok(prose.stderr.includes("must read '- <check>: PASS|FAIL|NOT_RUN"));

    const placeholder = ledger({
      supporting: "## Supporting checks\n\n- `<command>`: NOT_RUN — <evidence after the run, or why it was not run>\n\n",
    });
    assert.strictEqual(placeholder.status, 1);
    assert.ok(placeholder.stderr.includes("is still the template placeholder"));

    // An invalidated case and a PR test without observations keep their own wording.
    for (const fields of [
      { result: "INVALIDATED", actualPath: "superseded by the new label rule" },
      { id: "PR-01", canFail: "NON_PROVING", actualPath: "e2e/label.spec.ts › renders a label" },
    ]) {
      const free = ledger(fields);
      assert.ok(!free.stderr.includes("bundle recorded") && !free.stderr.includes("recorded path"), free.stderr);
    }

    // Before a run, a listed check may still be unrun without a reason.
    fs.writeFileSync(
      planPath,
      runtimePlan(["E2E-01"]).replace("## Human sign-off", "## Supporting checks\n\n- `npm test`: NOT_RUN\n\n## Human sign-off")
    );
    const planned = spawnSync("python3", [validator, planPath], { encoding: "utf8" });
    assert.strictEqual(planned.status, 0, planned.stderr || planned.stdout);

    // The future check needs no bundle: an estimated, rounded-up time is rejected on its own.
    const future = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    fs.writeFileSync(planPath, runtimePlan(["E2E-01"]).replace("2026-01-01T00:00:00Z", future));
    const ahead = spawnSync("python3", [validator, planPath], { encoding: "utf8" });
    assert.strictEqual(ahead.status, 1);
    assert.ok(ahead.stderr.includes("is in the future"));
  } finally {
    fixture.cleanup();
  }
});

test("runtime E2E labels cases without a usable base as not proven", () => {
  const fixture = createBaseHeadFixture();
  try {
    const none = fixture.run((suite) => delete suite.base, "no-base");
    assert.strictEqual(none.status, 0, none.stderr || none.stdout);
    assert.strictEqual(none.results.base, null);
    assert.strictEqual(proofs(none.results)["E2E-01"], "NOT_PROVEN");
    assert.strictEqual(proofs(none.results)["PR-01"], "NOT_PROVEN");

    const failedSetup = fixture.run((suite) => {
      suite.base.setup = [["python3", "-c", "import sys; sys.exit(3)"]];
    }, "base-setup-fails");
    assert.strictEqual(failedSetup.status, 0, failedSetup.stderr || failedSetup.stdout);
    assert.ok(failedSetup.results.base.degraded.includes("exited 3"));
    assert.strictEqual(proofs(failedSetup.results)["E2E-01"], "NOT_PROVEN");
    assert.ok(failedSetup.stdout.includes("Base run: DEGRADED"));

    const noEnv = fixture.validate((suite) => delete suite.base.env);
    assert.strictEqual(noEnv.status, 2);
    assert.ok(noEnv.stderr.includes("base env must give the base instance its own ports and data"));
    const onlyPrTests = fixture.validate((suite) => {
      suite.cases = suite.cases.filter((item) => item.kind === "pr-test");
    });
    assert.strictEqual(onlyPrTests.status, 2);
    assert.ok(onlyPrTests.stderr.includes("at least one runtime case"));
    const unlistedPrTest = fixture.validate((suite) => {
      suite.files = suite.files.filter((name) => name !== "e2e/label.spec.ts");
    });
    assert.strictEqual(unlistedPrTest.status, 2);
    assert.ok(unlistedPrTest.stderr.includes("pr-test files must be listed in files"));

    fixture.writeCases([
      { title: "[E2E-01] shows the new label", expect: "new", flaky: true },
      { title: "[E2E-02] label endpoint responds", expect: "*" },
      { title: "renders a label", file: "e2e/label.spec.ts", expect: "*", existing: true },
    ]);
    const flaky = fixture.run((suite) => {
      suite.cases[2].classification = "invariant";
    }, "flaky-base");
    assert.strictEqual(flaky.status, 0, flaky.stderr || flaky.stdout);
    assert.strictEqual(proofs(flaky.results)["E2E-01"], "NOT_PROVEN");
    assert.ok(flaky.results.cases[0].proofReason.includes("flaky on base"));

    const deadBase = fixture.run((suite) => {
      suite.base.env.WEB_PORT = "dead";
      suite.base.setup = [["python3", "-c", "import os, sys; sys.exit(os.environ['WEB_PORT'] != 'dead')"]];
    }, "base-not-running");
    assert.strictEqual(deadBase.status, 0, deadBase.stderr || deadBase.stdout);
    assert.deepStrictEqual(deadBase.results.base.degraded, "No invariant case passed on base; the base runtime may not have run");
    assert.strictEqual(proofs(deadBase.results)["E2E-01"], "NOT_PROVEN");

    const invariantOnly = fixture.run((suite) => {
      suite.cases.forEach((item) => (item.classification = "invariant"));
    }, "invariant-only");
    assert.strictEqual(invariantOnly.status, 0, invariantOnly.stderr || invariantOnly.stdout);

    const missing = fixture.run((suite) => {
      suite.base.revision = "does-not-exist";
    }, "base-missing");
    assert.strictEqual(missing.status, 0, missing.stderr || missing.stdout);
    assert.ok(missing.results.base.degraded.includes("cannot be resolved"));
    assert.strictEqual(fixture.audit(missing.out).status, 0);
  } finally {
    fixture.cleanup();
  }
});

const SAMPLE_APP = `import http.server, os, pathlib, sys
# Sample project: loads .env like a dotenv app, needs APP_KEY, serves app.txt on WEB_PORT.
env = pathlib.Path(".env")
if env.exists():
    for line in env.read_text().splitlines():
        key, _, value = line.partition("=")
        os.environ.setdefault(key.strip(), value.strip())
if not os.environ.get("APP_KEY"):
    print("APP_KEY missing", flush=True)
    sys.exit(4)
print("booting with APP_KEY=" + os.environ["APP_KEY"], flush=True)
print("label suffix " + os.environ.get("LABEL_SUFFIX", "none"), flush=True)
label = pathlib.Path("app.txt").read_text().strip()
class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.end_headers()
        self.wfile.write(label.encode() if self.path == "/label" else b"ok")
    def log_message(self, *args):
        pass
server = http.server.HTTPServer(("127.0.0.1", int(os.environ["WEB_PORT"])), Handler)
print("listening", flush=True)
server.serve_forever()
`;

const HTTP_RUNNER = `import base64, json, os, sys, urllib.request
from pathlib import Path
# Stand-in for Playwright Test that reads the label over HTTP from the instance on WEB_PORT.
try:
    app = urllib.request.urlopen(f"http://127.0.0.1:{os.environ['WEB_PORT']}/label", timeout=5).read().decode()
except Exception as error:
    app = f"unreachable: {error}"
specs = []
for item in json.loads(Path(sys.argv[1]).read_text()):
    passed = item["expect"] == app or (item["expect"] == "*" and not app.startswith("unreachable"))
    observed = {"actualPath": "GET /label", "cleanup": "NOT_REQUIRED",
                "checks": [{"id": "label", "source": "fresh API read", "expected": item["expect"], "actual": item["expect"] if passed else app}]}
    attachments = [{"name": "runtime-observations", "contentType": "application/json", "body": base64.b64encode(json.dumps(observed).encode()).decode()}]
    specs.append({"title": item["title"], "file": "case.spec.ts", "tests": [{"expectedStatus": "passed", "results": [
        {"status": "passed" if passed else "failed", "attachments": attachments, **({} if passed else {"error": {"message": app}})}]}]})
Path(os.environ["PLAYWRIGHT_JSON_OUTPUT_NAME"]).write_text(json.dumps({"suites": [{"title": "", "specs": specs}], "errors": []}))
sys.exit(0 if all(s["tests"][0]["results"][0]["status"] == "passed" for s in specs) else 1)
`;

const SECRET = "supersecretvalue123";

function createSetupFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "runtime-e2e-setup-"));
  const git = (...args) => {
    const result = spawnSync("git", args, { cwd: root, encoding: "utf8" });
    assert.strictEqual(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  git("init", "-q");
  git("config", "user.email", "test@example.com");
  git("config", "user.name", "Test");
  fs.writeFileSync(path.join(root, ".gitignore"), ".env\n.runtime-e2e/\n");
  fs.writeFileSync(path.join(root, "app.py"), SAMPLE_APP);
  fs.writeFileSync(path.join(root, "app.txt"), "old\n");
  fs.writeFileSync(path.join(root, "package.json"), JSON.stringify({ scripts: { dev: "python3 app.py", test: "python3 -m unittest" } }, null, 2));
  git("add", ".");
  git("commit", "-qm", "base");
  const base = git("rev-parse", "HEAD");
  fs.writeFileSync(path.join(root, "app.txt"), "new\n");
  git("commit", "-qam", "head");
  // The human's local env file: never committed, so a worktree of another ref does not have it.
  fs.writeFileSync(path.join(root, ".env"), `APP_KEY=${SECRET}\n`);
  const port = spawnSync("python3", ["-c", "import socket; s = socket.socket(); s.bind(('127.0.0.1', 0)); print(s.getsockname()[1])"], { encoding: "utf8" }).stdout.trim();
  const recipe = {
    name: "web",
    start: ["python3", "app.py"],
    ready: { url: "http://127.0.0.1:{WEB_PORT}/health" },
    resources: "isolated",
    ports: { WEB_PORT: port },
    timeout: 20,
    shares: [],
    sample: ["python3", "-c", "import os, sys, urllib.request; sys.exit(urllib.request.urlopen('http://127.0.0.1:%s/label' % os.environ['WEB_PORT']).status != 200)"],
    requires: { env: ["APP_KEY"] },
    sources: { start: "package.json:3" },
  };
  const recipePath = path.join(root, ".runtime-e2e/recipe.json");
  fs.mkdirSync(path.dirname(recipePath), { recursive: true });
  fs.writeFileSync(recipePath, JSON.stringify(recipe, null, 2));
  const reference = path.join(root, ".runtime-e2e/project-runtime.md");
  fs.copyFileSync(path.join(SOURCE_ROOT, "skills/runtime-e2e-test/references/project-runtime.md"), reference);
  const setupTool = path.join(SOURCE_ROOT, "skills/runtime-e2e-test/scripts/setup.py");
  const env = { ...process.env };
  delete env.APP_KEY;
  let stack = null;
  return {
    root,
    base,
    port,
    recipe,
    recipePath,
    reference,
    setup(args, extraEnv = {}) {
      return spawnSync("python3", [setupTool, ...args], { cwd: root, env: { ...env, ...extraEnv }, encoding: "utf8" });
    },
    prove(name, extra = [], extraEnv = {}) {
      const out = path.join(root, ".runtime-e2e/setup", name);
      const result = this.setup(["prove", recipePath, "--out", out, "--root", root, ...extra], extraEnv);
      const evidence = JSON.parse(fs.readFileSync(path.join(out, "setup-evidence.json"), "utf8"));
      return { ...result, out, evidence };
    },
    stopStack() {
      if (stack) process.kill(-stack.pid, "SIGTERM");
      stack = null;
      const down = spawnSync("python3", ["-c", `import socket, time
for _ in range(100):
    if socket.socket().connect_ex(('127.0.0.1', ${port})):
        break
    time.sleep(0.1)`]);
      assert.strictEqual(down.status, 0);
    },
    startStack() {
      stack = spawn("python3", ["app.py"], { cwd: root, env: { ...env, WEB_PORT: port }, detached: true, stdio: "ignore" });
      const ready = spawnSync("python3", ["-c", `import time, urllib.request
for _ in range(100):
    try:
        urllib.request.urlopen('http://127.0.0.1:${port}/health'); break
    except Exception:
        time.sleep(0.1)
else:
    raise SystemExit(1)`]);
      assert.strictEqual(ready.status, 0, "the main stack did not start");
    },
    stackUp() {
      return spawnSync("python3", ["-c", `import socket; s = socket.socket(); raise SystemExit(s.connect_ex(('127.0.0.1', ${port})))`]).status === 0;
    },
    cleanup() {
      if (stack) process.kill(-stack.pid, "SIGTERM");
      fs.rmSync(root, { recursive: true, force: true });
    },
  };
}

// Another run holding the repository's shared-resources lock through the tool; it writes `cleaned` when its cleanup runs.
function holdSharedLock(root) {
  const ready = path.join(root, ".git", "lock-held");
  const cleaned = path.join(root, ".git", "lock-cleaned");
  const holder = spawn("python3", ["-c", `import pathlib, sys, time
sys.path.insert(0, ${JSON.stringify(path.join(SOURCE_ROOT, "skills/runtime-e2e-test/scripts"))})
import instance
handle, _ = instance.lock_shared(${JSON.stringify(root)}, "other agent run")
try:
    pathlib.Path(${JSON.stringify(ready)}).touch()
    time.sleep(120)
finally:
    pathlib.Path(${JSON.stringify(cleaned)}).touch()`], { detached: true, stdio: "ignore" });
  const wait = spawnSync("python3", ["-c", `import os, time
for _ in range(100):
    if os.path.exists(${JSON.stringify(ready)}):
        break
    time.sleep(0.1)
else:
    raise SystemExit(1)`]);
  assert.strictEqual(wait.status, 0, "the lock holder did not start");
  return {
    pid: holder.pid,
    cleaned,
    release() {
      try {
        process.kill(-holder.pid, "SIGKILL");
      } catch {
        // Already stopped by release-lock.
      }
      fs.rmSync(ready, { force: true });
      fs.rmSync(cleaned, { force: true });
    },
  };
}

// Every file under dir, as text, to check that a secret value never reached evidence or the reference.
function allText(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).map((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? allText(full) : fs.readFileSync(full, "utf8");
  }).join("\n");
}

test("runtime E2E setup detects candidates with sources and reads env files for names only", () => {
  const fixture = createSetupFixture();
  try {
    const detected = fixture.setup(["detect", "--root", fixture.root]);
    assert.strictEqual(detected.status, 0, detected.stderr);
    const candidates = JSON.parse(detected.stdout).candidates;
    assert.ok(candidates.some((c) => c.field === "start" && c.value.startsWith("npm run dev") && c.source === "package.json:3"), detected.stdout);
    assert.ok(candidates.some((c) => c.field === "test" && c.source === "package.json:4"), detected.stdout);
    assert.ok(candidates.some((c) => c.field === "env" && c.value === "APP_KEY" && c.source === ".env:1"), detected.stdout);
    assert.ok(!detected.stdout.includes(SECRET));
  } finally {
    fixture.cleanup();
  }
});

test("runtime E2E setup proves the main stack and a parallel instance, then fills the reference", () => {
  const fixture = createSetupFixture();
  try {
    // Nothing running: setup starts the app, waits for ready, runs the sample, stops it, and the port is released.
    const cold = fixture.prove("main-cold");
    assert.strictEqual(cold.status, 0, cold.stdout + cold.stderr);
    assert.strictEqual(cold.evidence.status, "READY");
    assert.deepStrictEqual(cold.evidence.steps.map((s) => [s.step, s.exitCode ?? null]), [["start", null], ["sample", 0], ["stop", null]]);
    assert.strictEqual(cold.evidence.steps[2].portsReleased, true);
    assert.ok(!fixture.stackUp());

    // The human's stack is up: setup proves against it and never stops it.
    fixture.startStack();
    const warm = fixture.prove("main-warm");
    assert.strictEqual(warm.evidence.status, "READY", warm.stdout);
    assert.ok(warm.evidence.steps[0].skipped.includes("already running"));
    assert.ok(fixture.stackUp());

    // A worktree of the base ref lacks the untracked .env: BLOCKED on the missing key, by name.
    const blocked = fixture.prove("base-no-key", ["--ref", fixture.base]);
    assert.strictEqual(blocked.status, 1);
    assert.strictEqual(blocked.evidence.failedStep, "prerequisites");
    assert.ok(blocked.evidence.reason.includes("missing variables: APP_KEY"));
    assert.strictEqual(blocked.evidence.worktreeCleanup, "COMPLETE");

    // With the key provided, the base ref serves beside the running stack on its own port.
    const parallel = fixture.prove("base", ["--ref", fixture.base], { APP_KEY: SECRET });
    assert.strictEqual(parallel.evidence.status, "READY", parallel.stdout + JSON.stringify(parallel.evidence));
    assert.notStrictEqual(parallel.evidence.ports.WEB_PORT, fixture.port);
    assert.strictEqual(parallel.evidence.mainStackUntouched, true);
    assert.strictEqual(parallel.evidence.steps.find((s) => s.step === "stop").portsReleased, true);
    assert.ok(fixture.stackUp());

    const fill = (...dirs) => fixture.setup(["fill", fixture.reference, "--main", warm.out, ...dirs.flatMap((d) => ["--parallel", d])]);
    let filled = fill(blocked.out);
    assert.strictEqual(filled.status, 0, filled.stderr);
    let text = fs.readFileSync(fixture.reference, "utf8");
    assert.ok(text.includes("- Status: READY"));
    assert.ok(text.includes("- Base instance: BLOCKED — " + fixture.base + ": prerequisites: missing variables: APP_KEY"), text);

    filled = fill(parallel.out);
    text = fs.readFileSync(fixture.reference, "utf8");
    assert.ok(text.includes("- Base instance: READY"), text);
    assert.ok(text.includes("- Resources: isolated, chosen by the human"), text);
    assert.ok(text.includes("| `web` | `.` | `python3 app.py` |"));
    assert.ok(text.includes("- Required variable names: `APP_KEY`"));
    const recipe = JSON.parse(text.match(/## Base instance[\s\S]*?```json\n([\s\S]*?)\n```/)[1]);
    assert.deepStrictEqual(recipe.start, fixture.recipe.start);
    assert.ok(!("sample" in recipe));
    assert.ok(/- Last verified: \d{4}-\d{2}-\d{2}/.test(text));

    // Re-running setup on an unchanged project changes nothing, even with a new evidence directory.
    const again = fixture.prove("main-again");
    const before = fs.readFileSync(fixture.reference, "utf8");
    filled = fixture.setup(["fill", fixture.reference, "--main", again.out, "--parallel", parallel.out]);
    assert.ok(filled.stdout.includes("unchanged"), filled.stdout);
    assert.strictEqual(fs.readFileSync(fixture.reference, "utf8"), before);

    // A later failed main stack also withdraws the base instance, so no suite runs on a recipe that no longer starts.
    fixture.stopStack();
    fs.writeFileSync(fixture.recipePath, JSON.stringify({ ...fixture.recipe, start: ["python3", "-c", "import sys; sys.exit(3)"] }));
    const broken = fixture.prove("main-broken");
    fixture.setup(["fill", fixture.reference, "--main", broken.out]);
    text = fs.readFileSync(fixture.reference, "utf8");
    assert.ok(text.includes("- Base instance: BLOCKED — main stack: start: start exited 3 before the ready signal"), text);

    // No secret value anywhere: logs, evidence, or the reference.
    const leaked = allText(path.join(fixture.root, ".runtime-e2e"));
    assert.ok(!leaked.includes(SECRET), leaked.split("\n").filter((line) => line.includes(SECRET)).join("\n"));
    assert.ok(fs.readFileSync(path.join(cold.out, "start.log"), "utf8").includes("APP_KEY=[REDACTED]"));
  } finally {
    fixture.cleanup();
  }
});

test("runtime E2E setup marks a failed main stack BLOCKED and leaves unproven fields as placeholders", () => {
  const fixture = createSetupFixture();
  try {
    fs.writeFileSync(fixture.recipePath, JSON.stringify({ ...fixture.recipe, start: ["python3", "-c", "import sys; sys.exit(3)"] }));
    const failed = fixture.prove("main-fails");
    assert.strictEqual(failed.status, 1);
    assert.strictEqual(failed.evidence.failedStep, "start");
    const filled = fixture.setup(["fill", fixture.reference, "--main", failed.out]);
    assert.strictEqual(filled.status, 0, filled.stderr);
    const text = fs.readFileSync(fixture.reference, "utf8");
    assert.ok(text.includes("- Status: BLOCKED — start: start exited 3 before the ready signal"), text);
    assert.ok(text.includes("| `<web>` | `<path>` | `<command>` |"));
    assert.ok(!text.includes("python3 -c"));

    fs.writeFileSync(fixture.recipePath, JSON.stringify({ ...fixture.recipe, stop: ["npm", "run", "db:reset"] }));
    const refused = fixture.setup(["prove", fixture.recipePath, "--out", path.join(fixture.root, ".runtime-e2e/x")]);
    assert.strictEqual(refused.status, 2);
    assert.ok(refused.stderr.includes("destructive-looking"));
  } finally {
    fixture.cleanup();
  }
});

test("runtime E2E setup recognizes a running stack whose ready signal is a log line", () => {
  const fixture = createSetupFixture();
  try {
    fs.writeFileSync(fixture.recipePath, JSON.stringify({ ...fixture.recipe, ready: { log: "listening" } }));
    fixture.startStack();
    const warm = fixture.prove("main-warm-log");
    assert.strictEqual(warm.evidence.status, "READY", warm.stdout + JSON.stringify(warm.evidence));
    assert.ok(warm.evidence.steps[0].skipped.includes("already running"));
    assert.ok(fixture.stackUp());
    const parallel = fixture.prove("base-log", ["--ref", fixture.base], { APP_KEY: SECRET });
    assert.strictEqual(parallel.evidence.status, "READY", JSON.stringify(parallel.evidence));
    assert.strictEqual(parallel.evidence.mainStackUntouched, true);
  } finally {
    fixture.cleanup();
  }
});

test("runtime E2E setup with shared resources reports a busy local port before any step and copies local files", () => {
  const fixture = createSetupFixture();
  try {
    fs.writeFileSync(fixture.recipePath, JSON.stringify({ ...fixture.recipe, resources: "shared", copy: [".env"] }));
    fixture.startStack();
    const busy = fixture.prove("shared-busy", ["--ref", fixture.base]);
    assert.strictEqual(busy.evidence.failedStep, "ports", JSON.stringify(busy.evidence));
    assert.ok(busy.evidence.reason.includes(`WEB_PORT=${fixture.port} is in use`));
    assert.deepStrictEqual(busy.evidence.steps, []);
    fixture.stopStack();
    // Same port as the local stack, and the copied .env supplies APP_KEY without it being in the environment.
    const shared = fixture.prove("shared", ["--ref", fixture.base]);
    assert.strictEqual(shared.evidence.status, "READY", JSON.stringify(shared.evidence));
    assert.strictEqual(shared.evidence.ports.WEB_PORT, fixture.port);
    assert.deepStrictEqual(shared.evidence.copied, { copied: [".env"], missing: [] });
    assert.ok(!allText(shared.out).includes(SECRET));
    // Another run on the local ports: blocked at once, before any step.
    // The human hears who holds it, and only the named holder is stopped, through its own cleanup.
    const holder = holdSharedLock(fixture.root);
    try {
      const locked = fixture.prove("shared-locked", ["--ref", fixture.base]);
      assert.strictEqual(locked.evidence.failedStep, "lock", JSON.stringify(locked.evidence));
      assert.ok(locked.evidence.reason.includes(`pid ${holder.pid} (other agent run`), locked.evidence.reason);
      assert.ok(locked.evidence.reason.includes(`release-lock --pid ${holder.pid}`));
      assert.deepStrictEqual(locked.evidence.steps, []);
      const evidenceTool = path.join(SOURCE_ROOT, "skills/runtime-e2e-test/scripts/evidence.py");
      const wrong = spawnSync("python3", [evidenceTool, "release-lock", "--pid", String(holder.pid + 1), "--root", fixture.root], { encoding: "utf8" });
      assert.strictEqual(wrong.status, 2);
      assert.ok(wrong.stderr.includes("nothing was stopped"), wrong.stderr);
      const released = spawnSync("python3", [evidenceTool, "release-lock", "--pid", String(holder.pid), "--root", fixture.root], { encoding: "utf8" });
      assert.strictEqual(released.status, 0, released.stderr);
      assert.ok(fs.existsSync(holder.cleaned), "the released run did not clean up");
      const after = fixture.prove("shared-after-release", ["--ref", fixture.base]);
      assert.strictEqual(after.evidence.status, "READY", JSON.stringify(after.evidence));
    } finally {
      holder.release();
    }
  } finally {
    fixture.cleanup();
  }
});

test("runtime E2E browser cases need an exploration of the head that shows every literal locator", () => {
  const fixture = createBaseHeadFixture();
  try {
    const head = spawnSync("git", ["rev-parse", "HEAD"], { cwd: fixture.root, encoding: "utf8" }).stdout.trim();
    fs.writeFileSync(path.join(fixture.root, "e2e/order.spec.ts"), [
      "await page.getByRole('button', { name: 'Save' }).click();",
      "await page.getByLabel(\"Status\").selectOption('done');",
      "await expect(page.getByTestId('label')).toHaveText('new');",
      "await expect(page.getByText(`Saved ${id}`)).toBeVisible();",
      "await page.getByRole('button', { name: 'Resend' }).click();",
      "await page.getByRole('row', { name: `Order ${id}` }).click();",
    ].join("\n"));
    // The change's own test was not written from the exploration, so its locators are not checked.
    fs.writeFileSync(path.join(fixture.root, "e2e/label.spec.ts"), "page.getByRole('button', { name: 'Never shown' });\n");
    const step = (aria, testIds = []) => ({ index: 0, step: { goto: "/" }, url: "http://127.0.0.1/", aria, testIds, placeholders: [], titles: [], alts: [], selects: [], requests: [], console: [], blockedWrites: [] });
    const record = (sha) => ({
      schema: "runtime-e2e/explore-record@1", headSha: sha, uncommitted: false, writes: true,
      flows: [{ id: "save", status: "OK", steps: [step("- combobox \"Status\":\n  - option \"Done\"\n- button \"Save\"", ["label"])] }],
    });
    fs.mkdirSync(path.join(fixture.root, ".runtime-e2e/explore"), { recursive: true });
    const recordPath = path.join(fixture.root, ".runtime-e2e/explore/record.json");
    fs.writeFileSync(recordPath, JSON.stringify(record(head)));
    const browserSuite = (extra) => (data) => {
      data.files.push("e2e/order.spec.ts");
      data.head = { revision: head };
      data.instance = { start: ["python3", "-c", "import http.server, os; http.server.HTTPServer(('127.0.0.1', int(os.environ['WEB_PORT'])), http.server.SimpleHTTPRequestHandler).serve_forever()"], ready: { url: "http://127.0.0.1:{WEB_PORT}/" }, resources: "isolated", ports: { WEB_PORT: "5300" }, shares: [] };
      data.base = { revision: fixture.base };
      data.cases[0].kind = "browser";
      Object.assign(data, extra);
    };

    const unexplored = fixture.validate(browserSuite({}));
    assert.strictEqual(unexplored.status, 2);
    assert.ok(unexplored.stderr.includes("browser cases need an exploration of the head before the first run"), unexplored.stderr);
    const missing = fixture.validate(browserSuite({ explore: ".runtime-e2e/explore/record.json" }));
    assert.strictEqual(missing.status, 2);
    assert.ok(missing.stderr.includes('Locators not shown by the exploration: role=button name="Resend" (e2e/order.spec.ts)'), missing.stderr);
    assert.ok(!missing.stderr.includes("Never shown"), missing.stderr);
    const waived = fixture.validate(browserSuite({ explore: [".runtime-e2e/explore/record.json"], unexplored: [{ locator: 'role=button name="Resend"', reason: "shown only after a failed delivery the exploration cannot cause" }] }));
    assert.strictEqual(waived.status, 0, waived.stderr);
    assert.ok(waived.stdout.includes("Locators built at runtime, not checked against the exploration: 2"), waived.stdout);
    // A record explored with another Playwright project than the suite's is refused.
    fs.writeFileSync(recordPath, JSON.stringify({ ...record(head), cwd: "e2e" }));
    const otherCwd = fixture.validate(browserSuite({ explore: [".runtime-e2e/explore/record.json"], unexplored: [{ locator: 'role=button name="Resend"', reason: "shown only after a failed delivery the exploration cannot cause" }] }));
    assert.strictEqual(otherCwd.status, 2);
    assert.ok(otherCwd.stderr.includes("explored with cwd 'e2e', not the suite's '.'"), otherCwd.stderr);
    fs.writeFileSync(recordPath, JSON.stringify(record(head)));
    // The approved record is an input the run snapshots, so the bundle audits with it.
    const explored = fixture.run(browserSuite({ explore: [".runtime-e2e/explore/record.json"], unexplored: [{ locator: 'role=button name="Resend"', reason: "shown only after a failed delivery the exploration cannot cause" }] }), "explored");
    assert.ok(fs.existsSync(path.join(explored.out, "inputs/.runtime-e2e/explore/record.json")), explored.stderr || explored.stdout);
    assert.ok(fs.existsSync(path.join(explored.out, "integrity.json")), explored.stderr + explored.stdout);
    const exploredAudit = fixture.audit(explored.out);
    assert.ok(!exploredAudit.stderr.includes("Approval does not cover declared inputs"), exploredAudit.stderr);
    assert.ok([0, 1].includes(exploredAudit.status), exploredAudit.stderr);
    fs.writeFileSync(recordPath, JSON.stringify(record(fixture.base)));
    const stale = fixture.validate(browserSuite({ explore: ".runtime-e2e/explore/record.json" }));
    assert.strictEqual(stale.status, 2);
    assert.ok(stale.stderr.includes("not the suite's head; explore the head again"), stale.stderr);
  } finally {
    fixture.cleanup();
  }
});

function playwrightAvailable() {
  return spawnSync("node", ["-e", "require('playwright').chromium.executablePath()"], { encoding: "utf8" }).status === 0;
}

const EXPLORE_APP = `import http.server, os, pathlib
label = pathlib.Path("app.txt").read_text().strip()
PAGE = """<!doctype html><html><body><h1>Orders</h1>
<label for=s>Status</label><select id=s><option value=open>Open</option><option value=done>Done</option><option value=kept>Saved earlier</option></select>
<label>Password <input type=password name=p></label>
<p data-testid=label>%s</p>
<button onclick="fetch('/save',{method:'POST'}).then(r=>r.text()).then(t=>{document.querySelector('#out').textContent=t})">Save</button>
<button>Cancel</button>
<div id=out></div></body></html>"""
class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.send_header("Content-Type", "text/html")
        self.end_headers()
        self.wfile.write((PAGE % label).encode() if self.path == "/" else b"ok")
    def do_POST(self):
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b"Saved " + label.encode())
    def log_message(self, *args):
        pass
http.server.HTTPServer(("127.0.0.1", int(os.environ["WEB_PORT"])), Handler).serve_forever()
`;

test("runtime E2E explore records what each step of a flow shows on the served head", () => {
  if (!playwrightAvailable()) {
    console.log("# skipped: Playwright with Chromium is not installed here");
    return;
  }
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "runtime-e2e-explore-"));
  const git = (...args) => spawnSync("git", args, { cwd: root, encoding: "utf8" }).stdout.trim();
  try {
    git("init", "-q");
    git("config", "user.email", "test@example.com");
    git("config", "user.name", "Test");
    fs.writeFileSync(path.join(root, ".gitignore"), ".runtime-e2e/\n");
    fs.writeFileSync(path.join(root, "app.py"), EXPLORE_APP);
    fs.writeFileSync(path.join(root, "app.txt"), "old\n");
    git("add", ".");
    git("commit", "-qm", "base");
    fs.writeFileSync(path.join(root, "app.txt"), "new\n");
    git("commit", "-qam", "head");
    const head = git("rev-parse", "HEAD");
    // The checkout moved on; exploration still serves the declared head.
    fs.writeFileSync(path.join(root, "app.txt"), "dirty\n");
    // A project secret set in a flow's env must not be kept in the bundle's copy of the flows.
    fs.writeFileSync(path.join(root, ".env"), "PARTNER_KEY=pk-live-7731\n");
    const port = spawnSync("python3", ["-c", "import socket; s = socket.socket(); s.bind(('127.0.0.1', 0)); print(s.getsockname()[1])"], { encoding: "utf8" }).stdout.trim();
    const spec = (writes) => ({
      head: { revision: head },
      instance: { start: ["python3", "app.py"], ready: { url: "http://127.0.0.1:{WEB_PORT}/health" }, resources: "isolated", ports: { WEB_PORT: port }, shares: [] },
      baseURL: "http://127.0.0.1:{WEB_PORT}",
      writes,
      env: { PARTNER_KEY: "pk-live-7731" },
      flows: [
        { id: "save", steps: [{ goto: "/" }, { select: { label: "Status" }, value: "done" }, { fill: { label: "Password" }, value: "hunter22" }, { click: { role: "button", name: "Save" } }, { waitFor: { text: "Saved new" } }] },
        { id: "resend", steps: [{ goto: "/" }, { click: { role: "button", name: "Resend" } }] },
        { id: "hidden", steps: [{ goto: "/" }, { waitFor: { text: "earlier" } }] },
        { id: "twice", steps: [{ goto: "/" }, { click: { role: "button", name: "Save" } }, { waitFor: { text: "saved" } }] },
        // A flow after one that changed data starts with the project's reset request, sent with the flow's cookies.
        { id: "reset", steps: [{ request: { method: "POST", path: "/save" } }, { goto: "/" }] },
        // Two elements match "saved"; nth picks the second, scoped within the body, as the test's .nth(1) would.
        { id: "picked", steps: [{ goto: "/" }, { click: { role: "button", name: "Save" } }, { waitFor: { text: "saved", nth: 1, within: { role: "document" } } }] },
      ],
    });
    const evidence = path.join(SOURCE_ROOT, "skills/runtime-e2e-test/scripts/evidence.py");
    const explore = (name, data) => {
      fs.mkdirSync(path.join(root, ".runtime-e2e"), { recursive: true });
      fs.writeFileSync(path.join(root, `.runtime-e2e/${name}.json`), JSON.stringify(data));
      const out = path.join(root, ".runtime-e2e", name);
      const result = spawnSync("python3", [evidence, "explore", `.runtime-e2e/${name}.json`, "--out", out, "--root", root], { cwd: root, encoding: "utf8" });
      return { ...result, out, record: fs.existsSync(path.join(out, "record.json")) ? JSON.parse(fs.readFileSync(path.join(out, "record.json"), "utf8")) : null };
    };

    const run = explore("writes", spec(true));
    assert.strictEqual(run.status, 1, run.stdout + run.stderr);
    assert.ok(run.stdout.includes("save: OK, 5 steps"), run.stdout);
    // A locator the page does not have fails at once and names what the page shows instead.
    assert.ok(run.stdout.includes('resend: FAILED at step 1') && run.stdout.includes('no element matches role=button name="Resend"'), run.stdout);
    assert.ok(run.stdout.includes('shown: - button "Save"') && run.stdout.includes('shown: - button "Cancel"'), run.stdout);
    // Hidden matches count, as in a strict Playwright locator: an option inside a closed select is not a visible target.
    assert.ok(run.stdout.includes('hidden: FAILED at step 1') && run.stdout.includes('text="earlier" matches 1 element, none visible'), run.stdout);
    assert.ok(run.stdout.includes('twice: FAILED at step 2') && run.stdout.includes('text="saved" matches 2 elements (1 visible); a test locator must match one'), run.stdout);
    assert.ok(run.stdout.includes("reset: OK, 2 steps"), run.stdout);
    assert.ok(run.stdout.includes("picked: OK, 3 steps"), run.stdout);
    assert.deepStrictEqual(run.record.flows[4].steps[0].requests.map((r) => [r.method, r.status]), [["POST", 200]]);
    assert.strictEqual(run.record.headSha, head);
    const last = run.record.flows[0].steps[4];
    assert.ok(last.aria.includes("- paragraph: new") && last.aria.includes("Saved new"), last.aria);
    assert.deepStrictEqual(last.testIds, ["label"]);
    assert.deepStrictEqual(run.record.flows[0].steps[1].selects[0].options.map((o) => o.value), ["open", "done", "kept"]);
    assert.ok(run.record.flows[0].steps[3].requests.some((r) => r.method === "POST" && r.url.endsWith("/save") && r.status === 200));
    assert.ok(!allText(run.out).includes("hunter22"));
    assert.ok(!allText(run.out).includes("pk-live-7731"));
    assert.strictEqual(run.record.worktreeCleanup, "COMPLETE");
    assert.strictEqual(run.record.instance.portsReleased, true);

    // Read-only exploration: the write never reaches the app, and the record says which one was blocked.
    const readOnly = explore("read-only", { ...spec(false), flows: [spec(false).flows[0], spec(false).flows[4]] });
    assert.strictEqual(readOnly.status, 1);
    assert.ok(readOnly.stdout.includes("write blocked (writes is false): POST"), readOnly.stdout);
    assert.ok(readOnly.stdout.includes('no element matches text="Saved new"'), readOnly.stdout);
    assert.ok(readOnly.stdout.includes("reset step 0: write blocked (writes is false): POST http://127.0.0.1:"), readOnly.stdout);

    const bad = explore("bad", { ...spec(true), flows: [{ id: "x", steps: [{ click: { role: "button" } }] }] });
    assert.strictEqual(bad.status, 2);
    assert.ok(bad.stderr.includes("steps must start with goto, after any request steps"), bad.stderr);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("runtime E2E explore uses the Playwright installed in the suite's cwd of the project checkout", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "runtime-e2e-explore-cwd-"));
  const git = (...args) => spawnSync("git", args, { cwd: root, encoding: "utf8" }).stdout.trim();
  try {
    git("init", "-q");
    git("config", "user.email", "test@example.com");
    git("config", "user.name", "Test");
    fs.writeFileSync(path.join(root, ".gitignore"), ".runtime-e2e/\nnode_modules/\n");
    fs.writeFileSync(path.join(root, "app.py"), EXPLORE_APP);
    fs.writeFileSync(path.join(root, "app.txt"), "head\n");
    fs.mkdirSync(path.join(root, "e2e"));
    fs.writeFileSync(path.join(root, "e2e/package.json"), "{}\n");
    git("add", ".");
    git("commit", "-qm", "head");
    // Playwright is installed only in the e2e project of the checkout, which the head worktree does not carry.
    const fake = path.join(root, "e2e/node_modules/playwright");
    fs.mkdirSync(fake, { recursive: true });
    fs.writeFileSync(path.join(fake, "package.json"), JSON.stringify({ name: "playwright", main: "index.js" }));
    fs.writeFileSync(path.join(fake, "index.js"), 'module.exports = { chromium: { launch: async () => { throw new Error("e2e project playwright used"); } } };\n');
    const port = spawnSync("python3", ["-c", "import socket; s = socket.socket(); s.bind(('127.0.0.1', 0)); print(s.getsockname()[1])"], { encoding: "utf8" }).stdout.trim();
    fs.mkdirSync(path.join(root, ".runtime-e2e"));
    const evidence = path.join(SOURCE_ROOT, "skills/runtime-e2e-test/scripts/evidence.py");
    const explore = (name, extra) => {
      fs.writeFileSync(path.join(root, `.runtime-e2e/${name}.json`), JSON.stringify({
        head: { revision: git("rev-parse", "HEAD") },
        instance: { start: ["python3", "app.py"], ready: { url: "http://127.0.0.1:{WEB_PORT}/health" }, resources: "isolated", ports: { WEB_PORT: port }, shares: [] },
        baseURL: "http://127.0.0.1:{WEB_PORT}",
        writes: true,
        flows: [{ id: "home", steps: [{ goto: "/" }] }],
        ...extra,
      }));
      const out = path.join(root, ".runtime-e2e", name);
      const result = spawnSync("python3", [evidence, "explore", `.runtime-e2e/${name}.json`, "--out", out, "--root", root], { cwd: root, encoding: "utf8" });
      return { ...result, record: fs.existsSync(path.join(out, "record.json")) ? JSON.parse(fs.readFileSync(path.join(out, "record.json"), "utf8")) : null };
    };

    // A cwd that is not a directory below the root is refused before anything is served.
    for (const cwd of ["/tmp", "../e2e", "", 3]) {
      const bad = explore("bad", { cwd });
      assert.strictEqual(bad.status, 2, JSON.stringify(cwd));
      assert.ok(/cwd must be a directory path relative to the root|without \.\./.test(bad.stderr), bad.stderr);
    }

    const checkout = explore("checkout", { cwd: "e2e" });
    assert.strictEqual(checkout.status, 2, checkout.stdout + checkout.stderr);
    assert.ok(checkout.stdout.includes("e2e project playwright used"), checkout.stdout + checkout.stderr);
    assert.strictEqual(checkout.record.cwd, "e2e");

    // When the head carries its own copy, that one wins over the checkout's.
    fs.writeFileSync(path.join(fake, "index.js"), 'module.exports = { chromium: { launch: async () => { throw new Error("head playwright used"); } } };\n');
    git("add", "-f", "e2e/node_modules");
    git("commit", "-qm", "vendor playwright");
    fs.writeFileSync(path.join(fake, "index.js"), 'module.exports = { chromium: { launch: async () => { throw new Error("checkout playwright used"); } } };\n');
    const vendored = explore("vendored", { cwd: "e2e" });
    assert.ok(vendored.stdout.includes("head playwright used"), vendored.stdout + vendored.stderr);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("runtime E2E setup proves a worktree instance serves the worktree's own code", () => {
  const fixture = createSetupFixture();
  try {
    const write = (recipe) => fs.writeFileSync(fixture.recipePath, JSON.stringify({ ...fixture.recipe, ...recipe }));
    // A container start without an identity check is refused before anything runs.
    write({ start: ["docker", "compose", "up", "-d"], stop: ["docker", "compose", "stop"] });
    const container = fixture.setup(["prove", fixture.recipePath, "--out", path.join(fixture.root, ".runtime-e2e/setup/container"), "--root", fixture.root, "--ref", fixture.base]);
    assert.strictEqual(container.status, 2);
    assert.ok(container.stderr.includes("a container start needs identity"), container.stderr);
    // The identity command reads the worktree's own file: the instance serves this worktree.
    write({ identity: ["cat", ".runtime-e2e-identity"] });
    const own = fixture.prove("identity-own", ["--ref", fixture.base], { APP_KEY: SECRET });
    assert.strictEqual(own.evidence.status, "READY", JSON.stringify(own.evidence));
    assert.strictEqual(own.evidence.identity, "MATCH");
    // An identity command that sees the main checkout, as a container mounting it would: BLOCKED, never READY.
    fs.writeFileSync(path.join(fixture.root, ".runtime-e2e-identity"), "main checkout\n");
    write({ identity: ["cat", path.join(fixture.root, ".runtime-e2e-identity")] });
    const other = fixture.prove("identity-other", ["--ref", fixture.base], { APP_KEY: SECRET });
    assert.strictEqual(other.evidence.status, "BLOCKED");
    assert.strictEqual(other.evidence.failedStep, "identity");
    assert.strictEqual(other.evidence.identity, "MISMATCH");
    assert.ok(!fixture.stackUp(), "the worktree instance was not stopped");
  } finally {
    fixture.cleanup();
  }
});

test("runtime E2E resolves refs from the remote and serves head and base from their own worktrees", () => {
  const fixture = createSetupFixture();
  const skills = copySkillTree(["runtime-e2e-test"]);
  const tools = path.join(skills, "runtime-e2e-test/scripts");
  const remote = fs.mkdtempSync(path.join(os.tmpdir(), "runtime-e2e-remote-"));
  const other = fs.mkdtempSync(path.join(os.tmpdir(), "runtime-e2e-other-"));
  const git = (cwd, ...args) => {
    const result = spawnSync("git", args, { cwd, encoding: "utf8" });
    assert.strictEqual(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  try {
    const root = fixture.root;
    // origin: main at the base commit, feature at the change; the local feature branch then falls behind origin.
    const head = git(root, "rev-parse", "HEAD");
    git(root, "checkout", "-qb", "feature");
    git(root, "branch", "-f", "main", fixture.base);
    git(remote, "init", "-q", "--bare");
    git(root, "remote", "add", "origin", remote);
    git(root, "push", "-q", "origin", "main", "feature");
    git(other, "clone", "-q", "-b", "feature", remote, ".");
    git(other, "config", "user.email", "test@example.com");
    git(other, "config", "user.name", "Test");
    fs.writeFileSync(path.join(other, "app.txt"), "newest\n");
    git(other, "commit", "-qam", "newest");
    git(other, "push", "-q", "origin", "feature");
    const pushed = git(other, "rev-parse", "HEAD");
    // Someone is editing the human's checkout meanwhile.
    fs.writeFileSync(path.join(root, "app.txt"), "dirty\n");

    const evidence = path.join(tools, "evidence.py");
    const tool = (args, extraEnv = {}) => {
      const env = { ...process.env, ...extraEnv };
      if (!extraEnv.APP_KEY) delete env.APP_KEY;
      return spawnSync("python3", [evidence, ...args, "--root", root], { cwd: root, env, encoding: "utf8" });
    };
    const resolved = tool(["refs", "--source", "feature", "--into", "main"]);
    assert.strictEqual(resolved.status, 0, resolved.stderr);
    const refs = JSON.parse(resolved.stdout);
    assert.deepStrictEqual(refs, { head: { revision: pushed, source: "origin/feature" }, base: { revision: fixture.base, source: "merge base with origin/main" } });
    const option = tool(["refs", "--source=--upload-pack=touch", "--into", "main"]);
    assert.strictEqual(option.status, 2);
    assert.ok(option.stderr.includes("is not a ref or remote name"), option.stderr);
    const localRefs = JSON.parse(tool(["refs", "--local", "--into", "main"]).stdout);
    assert.deepStrictEqual(localRefs.head, { revision: head, source: "local HEAD (not on the remote)", uncommitted: true });

    // Setup writes the recipe into the copied skill's reference; suites read it from there.
    const setupTool = path.join(tools, "setup.py");
    const reference = path.join(skills, "runtime-e2e-test/references/project-runtime.md");
    const prove = (name, extra, extraEnv = {}) => {
      const out = path.join(root, ".runtime-e2e/setup", name);
      spawnSync("python3", [setupTool, "prove", fixture.recipePath, "--out", out, "--root", root, ...extra], { cwd: root, env: { ...process.env, ...extraEnv }, encoding: "utf8" });
      return out;
    };
    const mainOut = prove("main", [], { APP_KEY: SECRET });
    const parallelOut = prove("base", ["--ref", fixture.base], { APP_KEY: SECRET });
    const filled = spawnSync("python3", [setupTool, "fill", reference, "--main", mainOut, "--parallel", parallelOut], { encoding: "utf8" });
    assert.strictEqual(filled.status, 0, filled.stderr);

    fs.mkdirSync(path.join(root, "tests"));
    fs.writeFileSync(path.join(root, "tests/runner.py"), HTTP_RUNNER);
    const cases = (label) => fs.writeFileSync(path.join(root, "tests/cases.json"), JSON.stringify([
      { title: "[E2E-01] shows the new label", expect: label },
      { title: "[E2E-02] label endpoint responds", expect: "*" },
    ]));
    fs.mkdirSync(path.join(root, "docs/testing/active"), { recursive: true });
    fs.writeFileSync(path.join(root, "docs/testing/active/label.md"), runtimePlan(["E2E-01", "E2E-02"]));
    const check = { id: "label", expected: "label", source: "fresh API read" };
    const suite = {
      plan: "docs/testing/active/label.md",
      files: ["tests/runner.py", "tests/cases.json"],
      command: ["python3", "tests/runner.py", "tests/cases.json"],
      environment: "isolated-local",
      revision: "head",
      instance: "project-runtime",
      head: refs.head,
      base: { revision: refs.base.revision },
      existing: { suites: [], reason: "The fixture project has no test suite of its own" },
      blindSpots: blindSpotItems().map((item) => ({ item, skipped: "The fixture has no form, state, or layout" })),
      cases: [
        { id: "E2E-01", kind: "api", classification: "new-behavior", checks: [check] },
        { id: "E2E-02", kind: "api", classification: "invariant", checks: [check] },
      ],
    };
    const suitePath = path.join(root, "docs/testing/active/label.suite.json");
    const runSuite = (data, name, extraEnv) => {
      fs.writeFileSync(suitePath, JSON.stringify(data, null, 2));
      const approved = tool(["approve", suitePath, "--reviewer", "owner"]);
      assert.strictEqual(approved.status, 0, approved.stderr);
      const out = path.join(root, ".runtime-e2e", name);
      const result = tool(["run", suitePath, "--out", out], extraEnv);
      const results = fs.existsSync(path.join(out, "results.json")) ? JSON.parse(fs.readFileSync(path.join(out, "results.json"), "utf8")) : null;
      return { ...result, out, results };
    };

    // Head is the pushed commit, not the stale local branch or the dirty checkout.
    cases("newest");
    const pushedRun = runSuite(suite, "pushed", { APP_KEY: SECRET });
    assert.strictEqual(pushedRun.status, 0, pushedRun.stdout + pushedRun.stderr);
    assert.deepStrictEqual(proofs(pushedRun.results), { "E2E-01": "PROVEN", "E2E-02": "NOT_REQUIRED" });
    const manifest = JSON.parse(fs.readFileSync(path.join(pushedRun.out, "run-manifest.json"), "utf8"));
    assert.strictEqual(manifest.gitHead, pushed);
    assert.strictEqual(manifest.head.worktreeCleanup, "COMPLETE");
    assert.strictEqual(pushedRun.results.headInstance.portsReleased, true);
    assert.strictEqual(fs.readFileSync(path.join(root, "app.txt"), "utf8"), "dirty\n");
    assert.strictEqual(git(root, "worktree", "list").split("\n").length, 1);

    // Editing the reference's recipe after approval makes the approval stale.
    const proven = fs.readFileSync(reference, "utf8");
    fs.writeFileSync(reference, proven.replace('"timeout": 20', '"timeout": 21'));
    assert.ok(tool(["run", suitePath, "--out", path.join(root, ".runtime-e2e/stale")]).stderr.includes("Approval missing or stale"));
    fs.writeFileSync(reference, proven);

    // A change only the checkout has: HEAD plus its uncommitted edit, in a worktree.
    cases("dirty");
    const localRun = runSuite({ ...suite, head: localRefs.head, base: { revision: localRefs.base.revision } }, "local", { APP_KEY: SECRET });
    assert.strictEqual(localRun.status, 0, localRun.stdout + localRun.stderr);
    assert.strictEqual(proofs(localRun.results)["E2E-01"], "PROVEN");
    assert.ok(fs.readFileSync(path.join(localRun.out, "head.patch"), "utf8").includes("+dirty"));

    // Shared resources: the local stack's port. Busy, the run stops before anything runs; free, both run on it in turn.
    // Its setup step prints the copied .env; the kept setup logs mask the value.
    const sharedSuite = { ...suite, instance: { ...JSON.parse(proven.match(/```json\n([\s\S]*?)\n```/)[1]), resources: "shared", copy: [".env"], setup: [["python3", "-c", "print(open('.env').read())"]], identity: ["cat", ".runtime-e2e-identity"] } };
    cases("newest");
    fixture.startStack();
    fs.writeFileSync(suitePath, JSON.stringify(sharedSuite, null, 2));
    assert.strictEqual(tool(["approve", suitePath, "--reviewer", "owner"]).status, 0);
    const blocked = tool(["run", suitePath, "--out", path.join(root, ".runtime-e2e/shared-busy")]);
    assert.strictEqual(blocked.status, 2);
    assert.ok(blocked.stderr.includes(`WEB_PORT=${fixture.port} is in use`), blocked.stderr);
    assert.ok(!fs.existsSync(path.join(root, ".runtime-e2e/shared-busy")));
    fixture.stopStack();
    // Another run holds the local ports: stopped before anything runs.
    const holder = holdSharedLock(root);
    try {
      const locked = tool(["run", suitePath, "--out", path.join(root, ".runtime-e2e/shared-locked")]);
      assert.strictEqual(locked.status, 2);
      assert.ok(locked.stderr.includes(`another run with shared resources holds the local stack's ports: pid ${holder.pid}`), locked.stderr);
      assert.ok(!fs.existsSync(path.join(root, ".runtime-e2e/shared-locked")));
    } finally {
      holder.release();
    }
    // A variable the suite declares for base reaches the base app, not just its tests.
    const sharedRun = runSuite({ ...sharedSuite, base: { ...sharedSuite.base, env: { LABEL_SUFFIX: "-base" } } }, "shared");
    assert.strictEqual(sharedRun.status, 0, sharedRun.stdout + sharedRun.stderr);
    assert.strictEqual(proofs(sharedRun.results)["E2E-01"], "PROVEN");
    assert.strictEqual(sharedRun.results.headInstance.ports.WEB_PORT, fixture.port);
    assert.strictEqual(sharedRun.results.base.instance.ports.WEB_PORT, fixture.port);
    assert.strictEqual(sharedRun.results.headInstance.identity, "MATCH");
    assert.strictEqual(sharedRun.results.base.instance.identity, "MATCH");
    assert.ok(fs.readFileSync(path.join(sharedRun.out, "base/instance.log"), "utf8").includes("label suffix -base"));
    assert.ok(!allText(path.join(root, ".runtime-e2e")).includes(SECRET));

    fs.writeFileSync(suitePath, JSON.stringify({ ...sharedSuite, head: undefined }, null, 2));
    assert.ok(tool(["validate", suitePath]).stderr.includes("declare head"));
    fs.writeFileSync(suitePath, JSON.stringify({ ...suite, instance: undefined }, null, 2));
    assert.ok(tool(["validate", suitePath]).stderr.includes("head needs an instance"));
    fs.writeFileSync(suitePath, JSON.stringify({ ...suite, base: undefined, head: undefined, instance: undefined }, null, 2));
    assert.ok(tool(["validate", suitePath]).stdout.includes("No base instance: no case can prove it fails"));
  } finally {
    fixture.cleanup();
    [skills, remote, other].forEach((dir) => fs.rmSync(dir, { recursive: true, force: true }));
  }
});

test("validate-change risk takes the change from a remote head, whatever the checkout holds", () => {
  const repo = riskRepoWithApiChange();
  const script = path.join(SOURCE_ROOT, "skills/validate-change/scripts/validate_change.py");
  try {
    const head = spawnSync("git", ["rev-parse", "HEAD"], { cwd: repo.root, encoding: "utf8" }).stdout.trim();
    spawnSync("git", ["checkout", "-q", repo.base], { cwd: repo.root });
    const risk = spawnSync("python3", [script, "risk", repo.run, "--base", repo.base, "--head", head], { cwd: repo.root, encoding: "utf8" });
    assert.strictEqual(risk.status, 0, risk.stderr);
    const written = JSON.parse(fs.readFileSync(path.join(repo.run, "risk.json"), "utf8"));
    assert.strictEqual(written.headSha, head);
    assert.strictEqual(written.files, 1);
    assert.strictEqual(written.head, head);
    const both = spawnSync("python3", [script, "risk", repo.run, "--base", repo.base, "--head", head, "--worktree"], { cwd: repo.root, encoding: "utf8" });
    assert.strictEqual(both.status, 2);
  } finally {
    repo.cleanup();
  }
});

test("runtime E2E applies determinism settings and normalizes base comparisons", () => {
  const fixture = createBaseHeadFixture();
  const observed = (out, file, index = 0) => {
    const native = JSON.parse(fs.readFileSync(path.join(out, file), "utf8"));
    const body = native.suites[0].specs[index].tests[0].results[0].attachments[0].body;
    return JSON.parse(Buffer.from(body, "base64").toString("utf8"));
  };
  const determinism = {
    env: { FIXED_NOW: "2026-01-01T00:00:00Z" },
    normalize: [{ pattern: "order-[0-9]+", replacement: "order-<ID>" }],
    limits: ["Browser randomness is not stubbed"],
  };
  try {
    const undeclared = fixture.run(null, "no-determinism");
    assert.ok(undeclared.stdout.includes("Determinism: not declared"));
    assert.deepStrictEqual(undeclared.results.cases[0].baseDiff, [{ id: "label", base: "old", head: "new" }]);
    assert.ok(undeclared.stdout.includes('Base diff after normalization: label: base "old" vs head "new"'));
    assert.deepStrictEqual(undeclared.results.cases[1].baseDiff, []);
    assert.ok(!("baseDiff" in undeclared.results.cases[2]), "pr-test cases have no observations to diff");

    fixture.writeCases([
      { title: "[E2E-01] shows the new label", expect: "order-7", actual: { head: "order-7", base: "order-9" } },
      { title: "[E2E-02] label endpoint responds", expect: "*" },
      { title: "renders a label", file: "e2e/label.spec.ts", expect: "*", existing: true },
    ]);
    const noisy = fixture.run((suite) => {
      suite.cases[2].classification = "invariant";
    }, "id-noise-only");
    assert.strictEqual(proofs(noisy.results)["E2E-01"], "PROVEN", "without normalization the raw ID difference counts");

    const normalized = fixture.run((suite) => {
      suite.cases[2].classification = "invariant";
      suite.determinism = determinism;
    }, "id-noise-normalized");
    assert.strictEqual(normalized.status, 0, normalized.stderr || normalized.stdout);
    assert.strictEqual(proofs(normalized.results)["E2E-01"], "NOT_PROVEN");
    assert.ok(normalized.results.cases[0].proofReason.includes("base differs only in normalized values (label)"));
    assert.deepStrictEqual(normalized.results.cases[0].baseDiff, []);
    assert.strictEqual(observed(normalized.out, "native.json").now, "2026-01-01T00:00:00Z");
    assert.strictEqual(observed(normalized.out, "base/native.json").now, "2026-01-01T00:00:00Z");
    assert.ok(normalized.stdout.includes("Determinism env: FIXED_NOW; normalization rules: 1"));
    assert.ok(normalized.stdout.includes("Determinism limits: Browser randomness is not stubbed"));
    assert.strictEqual(fixture.audit(normalized.out).status, 0);

    const overridden = fixture.validate((suite) => {
      suite.determinism = { env: { WEB_PORT: "5301" } };
    });
    assert.strictEqual(overridden.status, 2);
    assert.ok(overridden.stderr.includes("base env must not override determinism env"));
    const badPattern = fixture.validate((suite) => {
      suite.determinism = { normalize: [{ pattern: "(", replacement: "" }] };
    });
    assert.strictEqual(badPattern.status, 2);
    assert.ok(badPattern.stderr.includes("Invalid normalize rule"));
    const badReplacement = fixture.validate((suite) => {
      suite.determinism = { normalize: [{ pattern: "order-[0-9]+", replacement: "\\9" }] };
    });
    assert.strictEqual(badReplacement.status, 2);
    assert.ok(badReplacement.stderr.includes("Invalid normalize rule"), badReplacement.stderr);
  } finally {
    fixture.cleanup();
  }
});

test("Claude selection installs only missing Claude global instructions", () => {
  const result = runCli(["--kit", "coding-standard", "--tool", "claude"]);
  try {
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    assert.ok(
      fs.readFileSync(path.join(result.home, ".claude/CLAUDE.md")).equals(
        fs.readFileSync(path.join(SOURCE_ROOT, ".claude/CLAUDE.global.md"))
      )
    );
    assert.ok(
      fs.readFileSync(path.join(result.workspace, ".claude/CLAUDE.md")).equals(
        fs.readFileSync(path.join(SOURCE_ROOT, ".claude/CLAUDE.project.md"))
      )
    );
    assert.ok(!fs.existsSync(path.join(result.home, ".codex/AGENTS.md")));
  } finally {
    result.cleanup();
  }
});

test("coding-standard preserves divergent global instructions", () => {
  const codexContent = "# Existing Codex instructions\n";
  const claudeContent = "# Existing Claude instructions\n";
  const result = runCli(
    ["--kit", "coding-standard", "--all"],
    ({ home }) => {
      fs.mkdirSync(path.join(home, ".codex"), { recursive: true });
      fs.mkdirSync(path.join(home, ".claude"), { recursive: true });
      fs.writeFileSync(path.join(home, ".codex/AGENTS.md"), codexContent);
      fs.writeFileSync(path.join(home, ".claude/CLAUDE.md"), claudeContent);
    }
  );
  try {
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    assert.strictEqual(
      fs.readFileSync(path.join(result.home, ".codex/AGENTS.md"), "utf8"),
      codexContent
    );
    assert.strictEqual(
      fs.readFileSync(path.join(result.home, ".claude/CLAUDE.md"), "utf8"),
      claudeContent
    );
    assert.ok(
      result.stdout.includes("Preserving existing global instructions: ~/.codex/AGENTS.md")
    );
    assert.ok(
      result.stdout.includes("Preserving existing global instructions: ~/.claude/CLAUDE.md")
    );
  } finally {
    result.cleanup();
  }
});

test("global instructions keep the legacy context while Claude project scope uses the current protocol", () => {
  const result = runCli(["--kit", "coding-standard", "--all"]);
  try {
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    const legacyGlobal = fs.readFileSync(path.join(SOURCE_ROOT, ".claude/CLAUDE.global.md"));
    const currentProject = fs.readFileSync(path.join(SOURCE_ROOT, ".claude/CLAUDE.project.md"));
    assert.ok(fs.readFileSync(path.join(result.home, ".codex/AGENTS.md")).equals(legacyGlobal));
    assert.ok(fs.readFileSync(path.join(result.home, ".claude/CLAUDE.md")).equals(legacyGlobal));
    assert.ok(fs.readFileSync(path.join(result.workspace, ".claude/CLAUDE.md")).equals(currentProject));
  } finally {
    result.cleanup();
  }
});

test("install records managed hashes and update dry-run writes nothing", () => {
  const fixture = createUpdateFixture();
  try {
    const state = JSON.parse(fs.readFileSync(fixture.statePath, "utf8"));
    assert.strictEqual(state.schemaVersion, 2);
    assert.strictEqual(state.packageVersion, require("../package.json").version);
    assert.strictEqual(state.core.id, "repository-driven-protocol");
    assert.deepStrictEqual(state.core.runtimes, ["opencode"]);
    assert.deepStrictEqual(state.core.skills, []);
    assert.deepStrictEqual(state.addons, []);
    assert.deepStrictEqual(state.kits, ["coding-standard"]);
    assert.deepStrictEqual(state.runtimes, ["opencode"]);
    assert.deepStrictEqual(state.skills, []);
    assert.ok(state.files.length > 0);
    state.files.forEach((file) => {
      assert.ok(["repository", "codex-global", "claude-global"].includes(file.scope));
      assert.match(file.hash, /^sha256:[a-f0-9]{64}$/);
    });

    const workspaceBefore = snapshotFiles(fixture.workspace);
    const homeBefore = snapshotFiles(fixture.home);
    const dryRun = fixture.run(["update"]);
    assert.strictEqual(dryRun.status, 0, dryRun.stderr || dryRun.stdout);
    assert.ok(dryRun.stdout.includes("Dry run:"));
    assert.deepStrictEqual(snapshotFiles(fixture.workspace), workspaceBefore);
    assert.deepStrictEqual(snapshotFiles(fixture.home), homeBefore);
  } finally {
    fixture.cleanup();
  }
});

test("update applies safe changes and preserves local collisions", () => {
  const fixture = createUpdateFixture();
  try {
    const upstreamAgents = "# Updated upstream protocol\n";
    const localWorkflow = "# Locally customized workflow\n";
    fs.writeFileSync(path.join(fixture.sourceRoot, "AGENTS.md"), upstreamAgents);
    fs.writeFileSync(path.join(fixture.sourceRoot, "docs/WORKFLOW.md"), "# New upstream workflow\n");
    fs.writeFileSync(path.join(fixture.workspace, "docs/WORKFLOW.md"), localWorkflow);

    const beforeDryRun = snapshotFiles(fixture.workspace);
    const dryRun = fixture.run(["update"]);
    assert.strictEqual(dryRun.status, 0, dryRun.stderr || dryRun.stdout);
    assert.ok(dryRun.stdout.includes("UPDATE repository:AGENTS.md"));
    assert.ok(dryRun.stdout.includes("SKIP LOCAL repository:docs/WORKFLOW.md"));
    assert.deepStrictEqual(snapshotFiles(fixture.workspace), beforeDryRun);

    const apply = fixture.run(["update", "--apply"]);
    assert.strictEqual(apply.status, 0, apply.stderr || apply.stdout);
    assert.strictEqual(fs.readFileSync(path.join(fixture.workspace, "AGENTS.md"), "utf8"), upstreamAgents);
    assert.strictEqual(
      fs.readFileSync(path.join(fixture.workspace, "docs/WORKFLOW.md"), "utf8"),
      localWorkflow
    );
  } finally {
    fixture.cleanup();
  }
});

test("update retires coder files and warns when locally merged coder hooks remain", () => {
  const fixture = createUpdateFixture("claude");
  try {
    const hash = require("../lib/update").hashBytes;
    const state = JSON.parse(fs.readFileSync(fixture.statePath, "utf8"));
    ["SKILL.md", "scripts/stop-gate.js"].forEach((name) => {
      const target = path.join(fixture.workspace, ".claude/skills/coder", name);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, `legacy ${name}\n`);
      state.files.push({
        scope: "repository",
        path: `.claude/skills/coder/${name}`,
        hash: hash(Buffer.from(`legacy ${name}\n`)),
      });
    });
    fs.writeFileSync(fixture.statePath, `${JSON.stringify(state, null, 2)}\n`);
    const settingsPath = path.join(fixture.workspace, ".claude/settings.json");
    const merged = `${fs.readFileSync(settingsPath, "utf8")}\n`;
    fs.writeFileSync(settingsPath, merged);

    const apply = fixture.run(["update", "--apply"]);
    assert.strictEqual(apply.status, 0, apply.stderr || apply.stdout);
    assert.ok(apply.stdout.includes("RETIRE repository:.claude/skills/coder/SKILL.md"));
    assert.ok(!fs.existsSync(path.join(fixture.workspace, ".claude/skills/coder/scripts/stop-gate.js")));
    assert.strictEqual(fs.readFileSync(settingsPath, "utf8"), merged);
    assert.ok(apply.stdout.includes("WARNING: the coder skill was retired"), apply.stdout);
  } finally {
    fixture.cleanup();
  }
});

test("update installs a renamed skill under its current id and retires the former copy", () => {
  const fixture = createUpdateFixture("claude");
  try {
    copyFixturePath(path.join(SOURCE_ROOT, "docs/proposals"), path.join(fixture.sourceRoot, "docs/proposals"));
    const hash = require("../lib/update").hashBytes;
    const state = JSON.parse(fs.readFileSync(fixture.statePath, "utf8"));
    const legacyPath = ".claude/skills/proposal-designer/SKILL.md";
    fs.mkdirSync(path.join(fixture.workspace, path.dirname(legacyPath)), { recursive: true });
    fs.writeFileSync(path.join(fixture.workspace, legacyPath), "legacy\n");
    state.core.skills.push("proposal-designer");
    state.skills.push("proposal-designer");
    state.files.push({ scope: "repository", path: legacyPath, hash: hash(Buffer.from("legacy\n")) });
    fs.writeFileSync(fixture.statePath, `${JSON.stringify(state, null, 2)}\n`);

    const apply = fixture.run(["update", "--apply"]);
    assert.strictEqual(apply.status, 0, apply.stderr || apply.stdout);
    assert.ok(apply.stdout.includes(`RETIRE repository:${legacyPath}`), apply.stdout);
    assert.ok(!fs.existsSync(path.join(fixture.workspace, legacyPath)));
    assert.ok(fs.existsSync(path.join(fixture.workspace, ".claude/skills/propose/SKILL.md")));
    const updated = JSON.parse(fs.readFileSync(fixture.statePath, "utf8"));
    assert.ok(updated.skills.includes("propose"));
    assert.ok(!updated.skills.includes("proposal-designer"));
  } finally {
    fixture.cleanup();
  }
});

test("update retires coder files and leaves unmodified Claude settings without coder hooks", () => {
  const fixture = createUpdateFixture("claude");
  try {
    const hash = require("../lib/update").hashBytes;
    const settingsPath = path.join(fixture.workspace, ".claude/settings.json");
    const settings = JSON.parse(fs.readFileSync(settingsPath, "utf8"));
    const coderHooks = {
      SessionStart: [{ hooks: [{ type: "command", command: 'node "$CLAUDE_PROJECT_DIR/.claude/skills/coder/scripts/session-start.js"' }] }],
    };
    const installedBytes = Buffer.from(`${JSON.stringify({ ...settings, hooks: coderHooks }, null, 2)}\n`);
    fs.writeFileSync(settingsPath, installedBytes);
    const state = JSON.parse(fs.readFileSync(fixture.statePath, "utf8"));
    state.files.find((file) => file.path === ".claude/settings.json").hash = hash(installedBytes);
    const scriptPath = path.join(fixture.workspace, ".claude/skills/coder/scripts/session-start.js");
    fs.mkdirSync(path.dirname(scriptPath), { recursive: true });
    fs.writeFileSync(scriptPath, "legacy\n");
    state.files.push({ scope: "repository", path: ".claude/skills/coder/scripts/session-start.js", hash: hash(Buffer.from("legacy\n")) });
    fs.writeFileSync(fixture.statePath, `${JSON.stringify(state, null, 2)}\n`);

    const apply = fixture.run(["update", "--apply"]);
    assert.strictEqual(apply.status, 0, apply.stderr || apply.stdout);
    assert.ok(apply.stdout.includes("UPDATE repository:.claude/settings.json"), apply.stdout);
    assert.ok(apply.stdout.includes("RETIRE repository:.claude/skills/coder/scripts/session-start.js"));
    assert.ok(!fs.existsSync(scriptPath));
    assert.ok(!fs.readFileSync(settingsPath, "utf8").includes("coder"));
    assert.ok(!apply.stdout.includes("WARNING: the coder skill was retired"));
  } finally {
    fixture.cleanup();
  }
});

test("update preserves pre-hard-cut legacy files", () => {
  const fixture = createUpdateFixture();
  try {
    const legacyPath = "docs/ai/workflows/feature-standard.json";
    const legacyTarget = path.join(fixture.workspace, legacyPath);
    const legacyBytes = "{\"legacy\":true}\n";
    fs.mkdirSync(path.dirname(legacyTarget), { recursive: true });
    fs.writeFileSync(legacyTarget, legacyBytes);
    const state = JSON.parse(fs.readFileSync(fixture.statePath, "utf8"));
    state.files.push({
      scope: "repository",
      path: legacyPath,
      hash: require("../lib/update").hashBytes(Buffer.from(legacyBytes)),
    });
    fs.writeFileSync(fixture.statePath, `${JSON.stringify(state, null, 2)}\n`);

    const apply = fixture.run(["update", "--apply"]);
    assert.strictEqual(apply.status, 0, apply.stderr || apply.stdout);
    assert.ok(apply.stdout.includes(`PRESERVE LEGACY repository:${legacyPath}`));
    assert.strictEqual(fs.readFileSync(legacyTarget, "utf8"), legacyBytes);
    const nextState = JSON.parse(fs.readFileSync(fixture.statePath, "utf8"));
    assert.ok(nextState.files.some((file) => file.path === legacyPath));
  } finally {
    fixture.cleanup();
  }
});

test("install seeds docs/DECISIONS.md from the template, not this repository's decisions", () => {
  const result = runCli(["--kit", "coding-standard", "--tool", "codex"]);
  try {
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    const installed = fs.readFileSync(path.join(result.workspace, "docs/DECISIONS.md"), "utf8");
    assert.strictEqual(installed, fs.readFileSync(path.join(SOURCE_ROOT, "templates/DECISIONS.md"), "utf8"));
    assert.ok(!installed.includes("## Canonical skill source"));
    assert.ok(!fs.existsSync(path.join(result.workspace, "docs/decisions")));
    assert.ok(!fs.existsSync(path.join(result.workspace, "docs/plans")));
  } finally {
    result.cleanup();
  }
});

test("update retires merged or removed protocol docs and keeps edited copies and project records", () => {
  const fixture = createUpdateFixture();
  try {
    const hash = require("../lib/update").hashBytes;
    const state = JSON.parse(fs.readFileSync(fixture.statePath, "utf8"));
    const legacy = [
      "docs/README.md",
      "docs/product/README.md",
      "docs/runbooks/README.md",
      "docs/observed/README.md",
      "docs/patterns/README.md",
      "docs/decisions/README.md",
      "docs/plans/README.md",
      "docs/plans/active/README.md",
      "docs/plans/completed/README.md",
      "docs/testing/active/README.md",
    ];
    legacy.forEach((relativePath) => {
      const target = path.join(fixture.workspace, relativePath);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, `legacy ${relativePath}\n`);
      state.files.push({
        scope: "repository",
        path: relativePath,
        hash: hash(Buffer.from(`legacy ${relativePath}\n`)),
      });
    });
    fs.writeFileSync(fixture.statePath, `${JSON.stringify(state, null, 2)}\n`);
    const edited = path.join(fixture.workspace, "docs/plans/completed/README.md");
    fs.writeFileSync(edited, "# Project-owned notes\n");
    // Records a project wrote itself are never in installed state, so update must leave them.
    const projectRecords = {
      "docs/decisions/2026-01-01-x.md": "# Project decision\n",
      "docs/product/checkout.md": "# Project product rule\n",
    };
    Object.entries(projectRecords).forEach(([relativePath, content]) => {
      fs.writeFileSync(path.join(fixture.workspace, relativePath), content);
    });

    const apply = fixture.run(["update", "--apply"]);
    assert.strictEqual(apply.status, 0, apply.stderr || apply.stdout);
    assert.ok(apply.stdout.includes("RETIRE repository:docs/README.md"), apply.stdout);
    assert.ok(apply.stdout.includes("RETIRE repository:docs/plans/active/README.md"), apply.stdout);
    assert.ok(!fs.existsSync(path.join(fixture.workspace, "docs/README.md")));
    assert.ok(!fs.existsSync(path.join(fixture.workspace, "docs/plans/active/README.md")));
    assert.ok(!fs.existsSync(path.join(fixture.workspace, "docs/testing/active/README.md")));
    ["product", "runbooks", "observed", "patterns", "decisions", "plans"].forEach((name) => {
      assert.ok(apply.stdout.includes(`RETIRE repository:docs/${name}/README.md`), apply.stdout);
      assert.ok(!fs.existsSync(path.join(fixture.workspace, `docs/${name}/README.md`)));
    });
    assert.ok(apply.stdout.includes("SKIP LOCAL repository:docs/plans/completed/README.md"), apply.stdout);
    assert.strictEqual(fs.readFileSync(edited, "utf8"), "# Project-owned notes\n");
    assert.ok(fs.existsSync(path.join(fixture.workspace, "docs/DECISIONS.md")));
    Object.entries(projectRecords).forEach(([relativePath, content]) => {
      assert.strictEqual(fs.readFileSync(path.join(fixture.workspace, relativePath), "utf8"), content);
      assert.ok(!apply.stdout.includes(relativePath), apply.stdout);
    });
  } finally {
    fixture.cleanup();
  }
});

test("update without installed state does not adopt pre-existing exact files", () => {
  const fixture = createUpdateFixture();
  try {
    const divergent = "# Consumer-owned workflow\n";
    fs.unlinkSync(fixture.statePath);
    fs.unlinkSync(path.join(fixture.workspace, "docs/DECISIONS.md"));
    fs.writeFileSync(path.join(fixture.workspace, "docs/WORKFLOW.md"), divergent);

    const apply = fixture.run(["update", "--apply"]);
    assert.strictEqual(apply.status, 0, apply.stderr || apply.stdout);
    assert.ok(apply.stdout.includes("SKIP UNKNOWN repository:AGENTS.md"));
    assert.ok(apply.stdout.includes("ADD repository:docs/DECISIONS.md"));
    assert.ok(apply.stdout.includes("SKIP UNKNOWN repository:docs/WORKFLOW.md"));
    assert.strictEqual(
      fs.readFileSync(path.join(fixture.workspace, "docs/WORKFLOW.md"), "utf8"),
      divergent
    );
    const state = JSON.parse(fs.readFileSync(fixture.statePath, "utf8"));
    assert.ok(state.files.some((file) => file.path === "docs/DECISIONS.md"));
    assert.ok(!state.files.some((file) => file.path === "AGENTS.md"));
    assert.ok(!state.files.some((file) => file.path === "docs/WORKFLOW.md"));
  } finally {
    fixture.cleanup();
  }
});

test("update rerun completes safely after file operations outpace installed state", () => {
  const fixture = createUpdateFixture();
  try {
    const upstreamAgents = "# Interrupted update agents\n";
    const upstreamDocsReadme = "# Interrupted update docs\n";
    fs.writeFileSync(path.join(fixture.sourceRoot, "AGENTS.md"), upstreamAgents);
    fs.writeFileSync(path.join(fixture.sourceRoot, "templates/DECISIONS.md"), upstreamDocsReadme);

    // This is the observable state left when a file rename succeeds before state is replaced.
    fs.writeFileSync(path.join(fixture.workspace, "AGENTS.md"), upstreamAgents);
    const apply = fixture.run(["update", "--apply"]);
    assert.strictEqual(apply.status, 0, apply.stderr || apply.stdout);
    assert.ok(apply.stdout.includes("UNCHANGED repository:AGENTS.md"));
    assert.ok(apply.stdout.includes("UPDATE repository:docs/DECISIONS.md"));
    assert.strictEqual(
      fs.readFileSync(path.join(fixture.workspace, "docs/DECISIONS.md"), "utf8"),
      upstreamDocsReadme
    );

    const rerun = fixture.run(["update", "--apply"]);
    assert.strictEqual(rerun.status, 0, rerun.stderr || rerun.stdout);
    assert.ok(!rerun.stdout.includes("UPDATE repository:"));
    assert.ok(!rerun.stdout.includes("ADD repository:"));
    assert.ok(!rerun.stdout.includes("RETIRE repository:"));
  } finally {
    fixture.cleanup();
  }
});
test("update rejects dangling managed-path symlinks", () => {
  const fixture = createUpdateFixture();
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), "ai-workflow-dangling-outside-"));
  try {
    const target = path.join(fixture.workspace, "docs/WORKFLOW.md");
    fs.unlinkSync(target);
    fs.symlinkSync(path.join(outside, "missing-workflow.md"), target);

    const result = fixture.run(["update", "--apply"]);
    assert.notStrictEqual(result.status, 0);
    assert.ok(result.stdout.includes("dangling symlink"));
    assert.ok(fs.lstatSync(target).isSymbolicLink());
  } finally {
    fixture.cleanup();
    fs.rmSync(outside, { recursive: true, force: true });
  }
});

test("update rejects invalid, absolute, traversal, and symlink-escape state paths", () => {
  const fixture = createUpdateFixture();
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), "ai-workflow-outside-"));
  try {
    const original = JSON.parse(fs.readFileSync(fixture.statePath, "utf8"));
    const writeState = (state) => {
      fs.writeFileSync(fixture.statePath, `${JSON.stringify(state, null, 2)}\n`);
    };
    const withFirstPath = (filePath) => ({
      ...original,
      files: [{ ...original.files[0], path: filePath }, ...original.files.slice(1)],
    });

    writeState(withFirstPath("/tmp/absolute"));
    let result = fixture.run(["update"]);
    assert.notStrictEqual(result.status, 0);
    assert.ok(result.stdout.includes("Unsafe managed path"));

    writeState(withFirstPath("../traversal"));
    result = fixture.run(["update"]);
    assert.notStrictEqual(result.status, 0);
    assert.ok(result.stdout.includes("Unsafe managed path"));

    writeState({
      ...original,
      files: [{ ...original.files[0], hash: "not-a-hash" }, ...original.files.slice(1)],
    });
    result = fixture.run(["update"]);
    assert.notStrictEqual(result.status, 0);
    assert.ok(result.stdout.includes("Invalid installed hash"));

    fs.writeFileSync(path.join(outside, "owned.txt"), "outside\n");
    writeState(original);
    const docsReal = path.join(fixture.workspace, "docs");
    fs.renameSync(docsReal, `${docsReal}-real`);
    fs.symlinkSync(outside, docsReal);
    fs.writeFileSync(path.join(outside, "WORKFLOW.md"), "outside\n");
    result = fixture.run(["update"]);
    assert.notStrictEqual(result.status, 0);
    assert.ok(result.stdout.includes("through a symlink"));
    assert.strictEqual(fs.readFileSync(path.join(outside, "WORKFLOW.md"), "utf8"), "outside\n");
  } finally {
    fixture.cleanup();
    fs.rmSync(outside, { recursive: true, force: true });
  }
});

test("update touches global instructions only for selected tracked runtimes", () => {
  const fixture = createUpdateFixture("claude");
  try {
    const claudePath = path.join(fixture.home, ".claude/CLAUDE.md");
    const codexPath = path.join(fixture.home, ".codex/AGENTS.md");
    const unselectedBytes = "# Unselected Codex instructions\n";
    const statuslineSource = path.join(fixture.sourceRoot, ".claude/statusline.sh");
    const statuslineTarget = path.join(fixture.workspace, ".claude/statusline.sh");
    fs.mkdirSync(path.dirname(codexPath), { recursive: true });
    fs.writeFileSync(codexPath, unselectedBytes);
    fs.writeFileSync(
      path.join(fixture.sourceRoot, ".claude/CLAUDE.global.md"),
      "# Selected update\n"
    );
    fs.writeFileSync(statuslineSource, "#!/usr/bin/env bash\nexit 0\n");
    fs.chmodSync(statuslineSource, 0o755);

    let apply = fixture.run(["update", "--apply"]);
    assert.strictEqual(apply.status, 0, apply.stderr || apply.stdout);
    assert.strictEqual(fs.readFileSync(claudePath, "utf8"), "# Selected update\n");
    assert.strictEqual(fs.readFileSync(codexPath, "utf8"), unselectedBytes);
    assert.ok(!apply.stdout.includes("codex-global"));
    assert.strictEqual(
      fs.readFileSync(statuslineTarget, "utf8"),
      "#!/usr/bin/env bash\nexit 0\n"
    );
    assert.strictEqual(fs.statSync(statuslineTarget).mode & 0o111, 0o111);

    const localClaudeBytes = "# Locally changed Claude instructions\n";
    fs.writeFileSync(claudePath, localClaudeBytes);
    fs.writeFileSync(
      path.join(fixture.sourceRoot, ".claude/CLAUDE.global.md"),
      "# Another update\n"
    );
    apply = fixture.run(["update", "--apply"]);
    assert.strictEqual(apply.status, 0, apply.stderr || apply.stdout);
    assert.ok(apply.stdout.includes("SKIP LOCAL claude-global:CLAUDE.md"));
    assert.strictEqual(fs.readFileSync(claudePath, "utf8"), localClaudeBytes);
    assert.strictEqual(fs.readFileSync(codexPath, "utf8"), unselectedBytes);
  } finally {
    fixture.cleanup();
  }
});

test("workflow-eval composes with an existing protocol install", () => {
  const fixture = createUpdateFixture("opencode");
  try {
    const installEval = fixture.run(["--kit", "workflow-eval", "--tool", "codex"]);
    assert.strictEqual(installEval.status, 0, installEval.stderr || installEval.stdout);
    let state = JSON.parse(fs.readFileSync(fixture.statePath, "utf8"));
    assert.deepStrictEqual(state.kits, ["coding-standard", "workflow-eval"]);
    assert.deepStrictEqual(state.core.runtimes, ["codex", "opencode"]);
    assert.deepStrictEqual(state.addons.map((addon) => addon.id), ["evaluation"]);
    assert.deepStrictEqual(state.addons[0].runtimes, ["codex"]);
    assert.ok(state.files.some((file) => file.path === "docs/evaluation/STANDARD.md"));
    assert.ok(state.files.some((file) => file.path === ".codex/config.toml"));

    fs.writeFileSync(path.join(fixture.sourceRoot, "AGENTS.md"), "# Composed protocol update\n");
    fs.writeFileSync(
      path.join(fixture.sourceRoot, "docs/evaluation/STANDARD.md"),
      "# Composed evaluation update\n"
    );
    const update = fixture.run(["update", "--apply"]);
    assert.strictEqual(update.status, 0, update.stderr || update.stdout);
    assert.strictEqual(
      fs.readFileSync(path.join(fixture.workspace, "AGENTS.md"), "utf8"),
      "# Composed protocol update\n"
    );
    assert.strictEqual(
      fs.readFileSync(path.join(fixture.workspace, "docs/evaluation/STANDARD.md"), "utf8"),
      "# Composed evaluation update\n"
    );
    state = JSON.parse(fs.readFileSync(fixture.statePath, "utf8"));
    assert.deepStrictEqual(state.kits, ["coding-standard", "workflow-eval"]);
  } finally {
    fixture.cleanup();
  }
});

test("learning-workflow composes with an existing protocol install", () => {
  const fixture = createUpdateFixture("opencode");
  try {
    const installLearning = fixture.run(["--kit", "learning-workflow", "--tool", "codex"]);
    assert.strictEqual(installLearning.status, 0, installLearning.stderr || installLearning.stdout);
    let state = JSON.parse(fs.readFileSync(fixture.statePath, "utf8"));
    assert.deepStrictEqual(state.kits, ["coding-standard", "learning-workflow"]);
    assert.deepStrictEqual(state.core.runtimes, ["codex", "opencode"]);
    assert.deepStrictEqual(state.addons.map((addon) => addon.id), ["learning"]);
    assert.deepStrictEqual(state.addons[0].runtimes, ["codex"]);
    assert.ok(state.files.some((file) => file.path === "docs/learning/STANDARD.md"));

    fs.writeFileSync(path.join(fixture.sourceRoot, "AGENTS.md"), "# Learning composed protocol update\n");
    fs.writeFileSync(
      path.join(fixture.sourceRoot, "docs/learning/STANDARD.md"),
      "# Learning composed standard update\n"
    );
    const update = fixture.run(["update", "--apply"]);
    assert.strictEqual(update.status, 0, update.stderr || update.stdout);
    assert.strictEqual(
      fs.readFileSync(path.join(fixture.workspace, "AGENTS.md"), "utf8"),
      "# Learning composed protocol update\n"
    );
    assert.strictEqual(
      fs.readFileSync(path.join(fixture.workspace, "docs/learning/STANDARD.md"), "utf8"),
      "# Learning composed standard update\n"
    );
    state = JSON.parse(fs.readFileSync(fixture.statePath, "utf8"));
    assert.deepStrictEqual(state.kits, ["coding-standard", "learning-workflow"]);
  } finally {
    fixture.cleanup();
  }
});

test("workflow-eval on a clean repository installs the core protocol", () => {
  const result = runCli(["--kit", "workflow-eval", "--tool", "codex"]);
  try {
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    assert.ok(fs.existsSync(path.join(result.workspace, "AGENTS.md")));
    assert.ok(fs.existsSync(path.join(result.workspace, "docs/WORKFLOW.md")));
    assert.ok(fs.existsSync(path.join(result.workspace, "docs/evaluation/STANDARD.md")));
    const state = JSON.parse(fs.readFileSync(path.join(result.workspace, ".ai-workflow/installed.json"), "utf8"));
    assert.deepStrictEqual(state.kits, ["workflow-eval"]);
    assert.deepStrictEqual(state.core.runtimes, ["codex"]);
    assert.deepStrictEqual(state.addons.map((addon) => addon.id), ["evaluation"]);
  } finally {
    result.cleanup();
  }
});

test("pre-existing matching protocol files remain consumer-owned across update", () => {
  const fixture = createCliFixture(({ workspace, sourceRoot }) => {
    fs.mkdirSync(path.join(workspace, "docs"), { recursive: true });
    fs.writeFileSync(
      path.join(workspace, "AGENTS.md"),
      fs.readFileSync(path.join(sourceRoot, "AGENTS.md"))
    );
    fs.writeFileSync(
      path.join(workspace, "docs/WORKFLOW.md"),
      fs.readFileSync(path.join(sourceRoot, "docs/WORKFLOW.md"))
    );
  });
  try {
    const install = fixture.run(["--kit", "coding-standard", "--tool", "opencode"]);
    assert.strictEqual(install.status, 0, install.stderr || install.stdout);
    let state = JSON.parse(fs.readFileSync(fixture.statePath, "utf8"));
    assert.ok(!state.files.some((file) => file.scope === "repository" && file.path === "AGENTS.md"));
    assert.ok(!state.files.some((file) => file.scope === "repository" && file.path === "docs/WORKFLOW.md"));

    const originalAgents = fs.readFileSync(path.join(fixture.workspace, "AGENTS.md"), "utf8");
    const originalWorkflow = fs.readFileSync(path.join(fixture.workspace, "docs/WORKFLOW.md"), "utf8");
    fs.writeFileSync(path.join(fixture.sourceRoot, "AGENTS.md"), "# Upstream changed AGENTS\n");
    fs.writeFileSync(path.join(fixture.sourceRoot, "docs/WORKFLOW.md"), "# Upstream changed workflow\n");
    const update = fixture.run(["update", "--apply"]);
    assert.strictEqual(update.status, 0, update.stderr || update.stdout);
    assert.ok(update.stdout.includes("SKIP UNKNOWN repository:AGENTS.md"));
    assert.ok(update.stdout.includes("SKIP UNKNOWN repository:docs/WORKFLOW.md"));
    assert.strictEqual(fs.readFileSync(path.join(fixture.workspace, "AGENTS.md"), "utf8"), originalAgents);
    assert.strictEqual(fs.readFileSync(path.join(fixture.workspace, "docs/WORKFLOW.md"), "utf8"), originalWorkflow);
    state = JSON.parse(fs.readFileSync(fixture.statePath, "utf8"));
    assert.ok(!state.files.some((file) => file.scope === "repository" && file.path === "AGENTS.md"));
    assert.ok(!state.files.some((file) => file.scope === "repository" && file.path === "docs/WORKFLOW.md"));
  } finally {
    fixture.cleanup();
  }
});

test("pre-existing matching global instructions remain consumer-owned across update", () => {
  const fixture = createCliFixture(({ home, sourceRoot }) => {
    fs.mkdirSync(path.join(home, ".codex"), { recursive: true });
    fs.writeFileSync(
      path.join(home, ".codex/AGENTS.md"),
      fs.readFileSync(path.join(sourceRoot, ".claude/CLAUDE.global.md"))
    );
  });
  try {
    const install = fixture.run(["--kit", "coding-standard", "--tool", "codex"]);
    assert.strictEqual(install.status, 0, install.stderr || install.stdout);
    let state = JSON.parse(fs.readFileSync(fixture.statePath, "utf8"));
    assert.ok(!state.files.some((file) => file.scope === "codex-global" && file.path === "AGENTS.md"));

    const originalGlobal = fs.readFileSync(path.join(fixture.home, ".codex/AGENTS.md"), "utf8");
    fs.writeFileSync(
      path.join(fixture.sourceRoot, ".claude/CLAUDE.global.md"),
      "# Upstream changed global instructions\n"
    );
    const update = fixture.run(["update", "--apply"]);
    assert.strictEqual(update.status, 0, update.stderr || update.stdout);
    assert.ok(update.stdout.includes("SKIP UNKNOWN codex-global:AGENTS.md"));
    assert.strictEqual(fs.readFileSync(path.join(fixture.home, ".codex/AGENTS.md"), "utf8"), originalGlobal);
    state = JSON.parse(fs.readFileSync(fixture.statePath, "utf8"));
    assert.ok(!state.files.some((file) => file.scope === "codex-global" && file.path === "AGENTS.md"));
  } finally {
    fixture.cleanup();
  }
});

test("pre-existing divergent protocol files remain consumer-owned across update", () => {
  const fixture = createCliFixture(({ workspace }) => {
    fs.writeFileSync(path.join(workspace, "AGENTS.md"), "# Consumer-owned protocol\n");
  });
  try {
    const install = fixture.run(["--kit", "coding-standard", "--tool", "opencode"]);
    assert.strictEqual(install.status, 0, install.stderr || install.stdout);
    const state = JSON.parse(fs.readFileSync(fixture.statePath, "utf8"));
    assert.ok(!state.files.some((file) => file.scope === "repository" && file.path === "AGENTS.md"));

    fs.writeFileSync(path.join(fixture.sourceRoot, "AGENTS.md"), "# Upstream changed protocol\n");
    const update = fixture.run(["update", "--apply"]);
    assert.strictEqual(update.status, 0, update.stderr || update.stdout);
    assert.ok(update.stdout.includes("SKIP UNKNOWN repository:AGENTS.md"));
    assert.strictEqual(
      fs.readFileSync(path.join(fixture.workspace, "AGENTS.md"), "utf8"),
      "# Consumer-owned protocol\n"
    );
  } finally {
    fixture.cleanup();
  }
});

test("legacy installed state migrates to composable state on update", () => {
  const fixture = createUpdateFixture("opencode");
  try {
    const state = JSON.parse(fs.readFileSync(fixture.statePath, "utf8"));
    fs.writeFileSync(
      fixture.statePath,
      `${JSON.stringify({
        schemaVersion: 1,
        packageVersion: state.packageVersion,
        kit: "coding-standard",
        runtimes: ["opencode"],
        skills: [],
        files: state.files,
      }, null, 2)}\n`
    );
    const update = fixture.run(["update", "--apply"]);
    assert.strictEqual(update.status, 0, update.stderr || update.stdout);
    const migrated = JSON.parse(fs.readFileSync(fixture.statePath, "utf8"));
    assert.strictEqual(migrated.schemaVersion, 2);
    assert.strictEqual(migrated.core.id, "repository-driven-protocol");
    assert.deepStrictEqual(migrated.core.runtimes, ["opencode"]);
    assert.deepStrictEqual(migrated.addons, []);
    assert.deepStrictEqual(migrated.kits, ["coding-standard"]);
    assert.ok(migrated.files.length > 0);
  } finally {
    fixture.cleanup();
  }
});




test("coding-standard does not install optional OpenCode subagents by default", () => {
  const result = runCli(["--kit", "coding-standard", "--tool", "opencode"]);
  try {
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    assert.ok(!fs.existsSync(path.join(result.workspace, ".opencode/agents")));
    assert.ok(!fs.existsSync(path.join(result.workspace, ".opencode/node_modules")));
  } finally {
    result.cleanup();
  }
});

test("workflow session extraction preserves evidence and project boundaries", () => {
  const result = spawnSync("python3", ["-B", path.join(SOURCE_ROOT, "test/session_trace_test.py")], {
    cwd: SOURCE_ROOT,
    encoding: "utf8",
  });
  assert.strictEqual(result.status, 0, result.stderr || result.stdout);
});

test("workflow-eval installs canonical evaluation files", () => {
  const result = runCli(["--kit", "workflow-eval", "--tool", "codex"]);
  try {
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    assert.ok(
      fs.existsSync(path.join(result.workspace, "docs/evaluation/reports/README.md"))
    );
    assert.ok(
      fs.existsSync(path.join(result.workspace, "docs/evaluation/STANDARD.md"))
    );
    const skill = fs.readFileSync(
      path.join(result.workspace, ".agents/skills/workflow-evaluation/SKILL.md"),
      "utf8"
    );
    assert.ok(skill.includes(".agents/skills/workflow-evaluation/extract_session_trace.py"));
    assert.ok(
      fs.existsSync(
        path.join(result.workspace, ".agents/skills/workflow-evaluation/references/weekly-audit.md")
      )
    );
    assert.ok(fs.existsSync(path.join(result.workspace, ".codex/agents/review-pr.toml")));
  } finally {
    result.cleanup();
  }
});

test("workflow-eval installs Claude review agents", () => {
  const result = runCli(["--kit", "workflow-eval", "--tool", "claude"]);
  try {
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    assert.ok(fs.existsSync(path.join(result.workspace, ".claude/agents/review-pr.md")));
  } finally {
    result.cleanup();
  }
});

test("design kit installs unfilled context seeds under docs", () => {
  const result = runCli(["--kit", "design", "--tool", "claude"]);
  try {
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    const productPath = path.join(result.workspace, "docs/PRODUCT.md");
    const designPath = path.join(result.workspace, "docs/DESIGN.md");
    assert.ok(fs.existsSync(productPath));
    assert.ok(fs.existsSync(designPath));

    const product = fs.readFileSync(productPath, "utf8");
    const design = fs.readFileSync(designPath, "utf8");
    assert.ok(product.includes("Unfilled seed"));
    assert.ok(design.includes("Unfilled seed"));
    // The engine reads this marker to require colors and typography only.
    assert.ok(design.includes("<!-- SEED:"));
    // A parsed value here would be read as the platform itself.
    assert.ok(/## Platform\n\n## Users/.test(product));

    // The engine is a per-machine prerequisite the installer never installs.
    assert.ok(result.stdout.includes("npx impeccable install"));

    // Seeds must not land where they would outrank docs/.
    assert.ok(!fs.existsSync(path.join(result.workspace, "PRODUCT.md")));
    assert.ok(!fs.existsSync(path.join(result.workspace, ".agents/context/PRODUCT.md")));
  } finally {
    result.cleanup();
  }
});

test("design kit preserves a filled product record across reinstall", () => {
  const result = runCli(["--kit", "design", "--tool", "claude"]);
  try {
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    const productPath = path.join(result.workspace, "docs/PRODUCT.md");
    const filled = "# Product\n\n## Platform\n\nweb\n\n## Users\n\nLocally preserved product record.\n";
    fs.writeFileSync(productPath, filled);

    const reinstall = spawnSync(
      process.execPath,
      [path.join(SOURCE_ROOT, "cli.js"), "--kit", "design", "--tool", "claude"],
      { cwd: result.workspace, env: { ...process.env, HOME: result.home }, encoding: "utf8" }
    );
    assert.strictEqual(reinstall.status, 0, reinstall.stderr || reinstall.stdout);
    assert.strictEqual(fs.readFileSync(productPath, "utf8"), filled);
  } finally {
    result.cleanup();
  }
});

test("learning-workflow installs durable artifacts and executable state tooling", () => {
  const result = runCli(["--kit", "learning-workflow", "--tool", "codex"]);
  try {
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    const skillRoot = path.join(result.workspace, ".agents/skills/learning-workflow");
    const skillsRoot = path.join(result.workspace, ".agents/skills");
    const casePath = path.join(result.workspace, "docs/learning/cases/inventory-reservation.json");
    const miniProjectCaseNames = [
      "webhook-replay-inspector.json",
      "expiring-secret-link.json",
      "cron-doctor.json",
      "api-chaos-proxy.json",
      "background-job-retry-incident.json",
    ];
    const projectPath = path.join(result.workspace, "docs/learning/project.json");
    const schedulePath = path.join(result.workspace, "docs/learning/schedule.json");
    const standardPath = path.join(result.workspace, "docs/learning/STANDARD.md");
    const initPath = path.join(skillRoot, "scripts/init_learning_session.py");
    const contextPath = path.join(skillRoot, "scripts/update_learning_context.py");
    const updatePath = path.join(skillRoot, "scripts/update_learning_state.py");
    const validatePath = path.join(skillRoot, "scripts/validate_learning_state.py");
    const profilePath = path.join(result.workspace, "docs/learning/profile.json");
    const sessionPath = path.join(result.workspace, "docs/learning/sessions/inventory-reservation-001.json");

    assert.ok(fs.existsSync(casePath));
    miniProjectCaseNames.forEach((caseName) => {
      const installedPath = path.join(result.workspace, "docs/learning/cases", caseName);
      assert.ok(fs.existsSync(installedPath));
      assert.strictEqual(
        JSON.parse(fs.readFileSync(installedPath, "utf8")).mini_project.format,
        "mini-project"
      );
    });
    assert.ok(fs.existsSync(projectPath));
    assert.ok(fs.existsSync(schedulePath));
    assert.ok(fs.existsSync(standardPath));
    assert.ok(fs.existsSync(initPath));
    assert.ok(fs.existsSync(contextPath));
    assert.ok(fs.existsSync(updatePath));
    assert.ok(fs.existsSync(validatePath));
    assert.ok(fs.existsSync(path.join(skillsRoot, "learning-case/SKILL.md")));
    assert.ok(fs.existsSync(path.join(skillsRoot, "learning-evidence/SKILL.md")));
    assert.ok(fs.existsSync(path.join(skillsRoot, "learning-review/SKILL.md")));

    const coordinator = fs.readFileSync(path.join(skillRoot, "SKILL.md"), "utf8");
    assert.ok(coordinator.includes("Setup -> Spec -> Build -> Review -> Reflect"));
    assert.ok(coordinator.includes("STANDARD.md"));
    assert.ok(coordinator.includes("update_learning_state.py"));
    assert.ok(coordinator.includes("update_learning_context.py"));

    const blockedInitialization = spawnSync(
      "python3",
      [
        initPath,
        "--case",
        casePath,
        "--project",
        projectPath,
        "--schedule",
        schedulePath,
        "--profile",
        profilePath,
        "--session",
        sessionPath,
        "--goal",
        "Develop senior system-design judgment",
        "--baseline",
        "Can design ordinary CRUD systems but needs guidance with partial failures",
      ],
      { cwd: result.workspace, encoding: "utf8" }
    );
    assert.notStrictEqual(blockedInitialization.status, 0);
    assert.ok(blockedInitialization.stderr.includes("must be active"));
    assert.ok(!fs.existsSync(profilePath));
    assert.ok(!fs.existsSync(sessionPath));

    const acceptedContext = spawnSync(
      "python3",
      [contextPath, "accept", "--project", projectPath, "--schedule", schedulePath],
      { cwd: result.workspace, encoding: "utf8" }
    );
    assert.strictEqual(acceptedContext.status, 0, acceptedContext.stderr || acceptedContext.stdout);

    const recalibrationPath = path.join(result.workspace, "schedule-recalibration.json");
    fs.writeFileSync(
      recalibrationPath,
      JSON.stringify({
        reason: "Controlled evidence requires a sharper state-modeling focus.",
        effective_week: 2,
        updates: [
          {
            week: 2,
            theme: "Domain model and explicit state transitions",
            competency_focus: ["domain modeling", "state-machine reasoning"],
            project_focus: "Reservation, order, and payment transitions",
          },
        ],
      }, null, 2) + "\n"
    );
    const recalibrated = spawnSync(
      "python3",
      [
        contextPath,
        "recalibrate-schedule",
        "--project",
        projectPath,
        "--schedule",
        schedulePath,
        "--payload",
        recalibrationPath,
      ],
      { cwd: result.workspace, encoding: "utf8" }
    );
    assert.strictEqual(recalibrated.status, 0, recalibrated.stderr || recalibrated.stdout);

    const initialized = spawnSync(
      "python3",
      [
        initPath,
        "--case",
        casePath,
        "--project",
        projectPath,
        "--schedule",
        schedulePath,
        "--profile",
        profilePath,
        "--session",
        sessionPath,
        "--goal",
        "Develop senior system-design judgment",
        "--baseline",
        "Can design ordinary CRUD systems but needs guidance with partial failures",
      ],
      { cwd: result.workspace, encoding: "utf8" }
    );
    assert.strictEqual(initialized.status, 0, initialized.stderr || initialized.stdout);

    const initializedProfile = JSON.parse(fs.readFileSync(profilePath, "utf8"));
    assert.strictEqual(initializedProfile.cadence, "mini-project");
    assert.strictEqual(initializedProfile.project_id, "mini-product-lab");
    assert.strictEqual(initializedProfile.schedule_week, 1);
    assert.deepStrictEqual(initializedProfile.current_gaps, []);
    assert.deepStrictEqual(initializedProfile.progress_history, []);

    const validated = spawnSync(
      "python3",
      [
        validatePath,
        sessionPath,
        "--case",
        casePath,
        "--profile",
        profilePath,
        "--project",
        projectPath,
        "--schedule",
        schedulePath,
      ],
      { cwd: result.workspace, encoding: "utf8" }
    );
    assert.strictEqual(validated.status, 0, validated.stderr || validated.stdout);
  } finally {
    result.cleanup();
  }
});

function runLearningTransition(paths, operation, payload) {
  const args = [
    paths.updatePath,
    operation,
    "--session",
    paths.sessionPath,
    "--case",
    paths.casePath,
    "--profile",
    paths.profilePath,
    "--project",
    paths.projectPath,
    "--schedule",
    paths.schedulePath,
  ];
  if (payload !== undefined) {
    const payloadPath = path.join(paths.workspace, "transition-payload.json");
    fs.writeFileSync(payloadPath, JSON.stringify(payload, null, 2) + "\n");
    args.push("--payload", payloadPath);
  }
  return spawnSync("python3", args, { cwd: paths.workspace, encoding: "utf8" });
}

function attemptPayload(judgmentId, summary) {
  return {
    judgment_id: judgmentId,
    summary,
    reasoning: "Reasoning recorded for the controlled lifecycle exercise.",
    assumptions: ["The currently disclosed case facts remain true."],
    constraints: [],
    invariants: [],
    risks: [],
    predictions: [],
    tradeoffs: [],
  };
}

test("learning-workflow completes a controlled MVP lifecycle", () => {
  const result = runCli(["--kit", "learning-workflow", "--tool", "codex"]);
  try {
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    const skillRoot = path.join(result.workspace, ".agents/skills/learning-workflow");
    const paths = {
      workspace: result.workspace,
      casePath: path.join(result.workspace, "docs/learning/cases/inventory-reservation.json"),
      projectPath: path.join(result.workspace, "docs/learning/project.json"),
      schedulePath: path.join(result.workspace, "docs/learning/schedule.json"),
      profilePath: path.join(result.workspace, "docs/learning/profile.json"),
      sessionPath: path.join(result.workspace, "docs/learning/sessions/controlled-lifecycle.json"),
      initPath: path.join(skillRoot, "scripts/init_learning_session.py"),
      contextPath: path.join(skillRoot, "scripts/update_learning_context.py"),
      updatePath: path.join(skillRoot, "scripts/update_learning_state.py"),
      validatePath: path.join(skillRoot, "scripts/validate_learning_state.py"),
    };

    const draftSchedule = JSON.parse(fs.readFileSync(paths.schedulePath, "utf8"));
    draftSchedule.sessions_per_week = 1;
    fs.writeFileSync(paths.schedulePath, JSON.stringify(draftSchedule, null, 2) + "\n");
    const acceptedContext = spawnSync(
      "python3",
      [paths.contextPath, "accept", "--project", paths.projectPath, "--schedule", paths.schedulePath],
      { cwd: result.workspace, encoding: "utf8" }
    );
    assert.strictEqual(acceptedContext.status, 0, acceptedContext.stderr || acceptedContext.stdout);

    const initialized = spawnSync(
      "python3",
      [
        paths.initPath,
        "--case",
        paths.casePath,
        "--project",
        paths.projectPath,
        "--schedule",
        paths.schedulePath,
        "--profile",
        paths.profilePath,
        "--session",
        paths.sessionPath,
        "--goal",
        "Develop evidence-bound system-design judgment",
        "--baseline",
        "Can design CRUD systems independently",
      ],
      { cwd: result.workspace, encoding: "utf8" }
    );
    assert.strictEqual(initialized.status, 0, initialized.stderr || initialized.stdout);

    let transition = runLearningTransition(paths, "accept-boundary");
    assert.strictEqual(transition.status, 0, transition.stderr || transition.stdout);

    transition = runLearningTransition(paths, "disclose-facts", {
      question: "Are inventory and order stored in the same transactional datastore?",
      matched_discovery_path: "Hỏi liệu inventory và order có cùng datastore không.",
      fact_ids: ["F-003"],
    });
    assert.strictEqual(transition.status, 0, transition.stderr || transition.stdout);

    transition = runLearningTransition(paths, "record-attempt", attemptPayload("PJ-001", "Protect inventory, order, and payment invariants."));
    assert.strictEqual(transition.status, 0, transition.stderr || transition.stdout);
    transition = runLearningTransition(paths, "close-judgment", {
      judgment_id: "PJ-001",
      mode: "assessment-closed",
    });
    assert.strictEqual(transition.status, 0, transition.stderr || transition.stdout);

    transition = runLearningTransition(paths, "record-attempt", attemptPayload("PJ-002", "Use reservation state transitions and idempotent callbacks."));
    assert.strictEqual(transition.status, 0, transition.stderr || transition.stdout);
    transition = runLearningTransition(paths, "release-event", {
      event_id: "EV-001",
      trigger_evidence: ["AT-002"],
    });
    assert.strictEqual(transition.status, 0, transition.stderr || transition.stdout);
    transition = runLearningTransition(paths, "record-assistance", {
      judgment_id: "PJ-002",
      level: 4,
      kind: "scoped-hint",
      content: "Consider the delayed-success path after reservation expiry.",
      material: true,
      material_reason: "The hint exposed a missing failure branch.",
      impact: "Narrowed the failure model.",
    });
    assert.strictEqual(transition.status, 0, transition.stderr || transition.stdout);
    transition = runLearningTransition(paths, "record-revision", {
      judgment_id: "PJ-002",
      summary: "Added reconciliation for delayed success after expiry.",
      reason: "The predeclared consequence invalidated the original recovery assumption.",
      evidence_refs: ["ERL-001", "AS-001"],
    });
    assert.strictEqual(transition.status, 0, transition.stderr || transition.stdout);

    transition = runLearningTransition(paths, "record-attempt", attemptPayload("PJ-003", "Test duplicate callbacks and delayed payment recovery."));
    assert.strictEqual(transition.status, 0, transition.stderr || transition.stdout);
    transition = runLearningTransition(paths, "request-evidence", {
      judgment_id: "PJ-003",
      decision_or_assumption: "Idempotent callback handling preserves the inventory invariant.",
      question: "Does the bounded simulation preserve state under duplicate callbacks?",
      method: "deterministic state-machine simulation",
      scope: "single-process synthetic callback sequence",
      interpretation_protected: true,
    });
    assert.strictEqual(transition.status, 0, transition.stderr || transition.stdout);
    transition = runLearningTransition(paths, "record-evidence", {
      request_id: "ER-001",
      question: "Does the bounded simulation preserve state under duplicate callbacks?",
      method: "deterministic state-machine simulation",
      environment: { runtime: "controlled-test" },
      assumptions: ["The state machine model matches the declared transitions."],
      result: "Duplicate callbacks did not create a second confirmed order.",
      evidence_references: ["test://controlled-state-machine"],
      limitations: ["The exercise did not simulate worker crashes."],
      confidence: "medium",
      proves: ["The modeled duplicate sequence is idempotent."],
      suggests: [],
      does_not_prove: ["Production reliability or crash recovery."],
      interpretation_withheld: true,
    });
    assert.strictEqual(transition.status, 0, transition.stderr || transition.stdout);
    transition = runLearningTransition(paths, "interpret-evidence", {
      evidence_id: "SE-001",
      summary: "The result covers duplicates but leaves crash recovery unknown.",
      proves: ["The modeled duplicate path is idempotent."],
      does_not_prove: ["Worker crash recovery."],
      decision_change: "revised",
    });
    assert.strictEqual(transition.status, 0, transition.stderr || transition.stdout);
    transition = runLearningTransition(paths, "record-revision", {
      judgment_id: "PJ-003",
      summary: "Kept idempotency and added a separate crash-recovery evidence gap.",
      reason: "The evidence was bounded to duplicate delivery.",
      evidence_refs: ["SE-001", "EI-001"],
    });
    assert.strictEqual(transition.status, 0, transition.stderr || transition.stdout);
    transition = runLearningTransition(paths, "close-judgment", {
      judgment_id: "PJ-003",
      mode: "assessment-closed",
    });
    assert.strictEqual(transition.status, 0, transition.stderr || transition.stdout);

    transition = runLearningTransition(paths, "propose-assessment", {
      dimensions: [
        {
          id: "RUB-001",
          rating: "demonstrated",
          independence: "independent",
          evidence: ["AT-001"],
          limitation: "Observed in one simulated case.",
        },
        {
          id: "RUB-002",
          rating: "demonstrated",
          independence: "assisted",
          evidence: ["AT-002", "ERL-001", "AS-001", "RV-001"],
          limitation: "Delayed-success recovery required a scoped hint.",
        },
        {
          id: "RUB-003",
          rating: "demonstrated",
          independence: "independent",
          evidence: ["AT-003", "SE-001", "EI-001", "RV-002"],
          limitation: "The experiment did not cover crashes.",
        },
        {
          id: "RUB-004",
          rating: "demonstrated",
          independence: "assisted",
          evidence: ["RV-001", "RV-002"],
          limitation: "One revision followed material assistance.",
        },
      ],
      result_summary: {
        independent: ["Defined invariants and interpreted bounded evidence."],
        assisted: ["Expanded the delayed-payment failure model."],
        not_demonstrated: ["Transfer to another domain remains untested."],
      },
      gaps: ["Transfer the failure reasoning to another domain."],
      outcome: "assisted-success",
      limitations: ["One simulated case does not establish transfer."],
      next_action: {
        type: "transfer-context",
        reason: "Test the same principle in a scheduling domain.",
      },
    });
    assert.strictEqual(transition.status, 0, transition.stderr || transition.stdout);

    transition = runLearningTransition(paths, "raise-dispute", {
      category: "rubric-mapping",
      reason: "The learner disputes the assistance attribution.",
    });
    assert.strictEqual(transition.status, 0, transition.stderr || transition.stdout);

    const blockedCompletion = runLearningTransition(paths, "complete-session");
    assert.notStrictEqual(blockedCompletion.status, 0);
    assert.ok(blockedCompletion.stderr.includes("open dispute"));

    transition = runLearningTransition(paths, "resolve-dispute", {
      dispute_id: "DP-001",
      resolution: "The recorded scoped hint materially narrowed the missing failure branch.",
    });
    assert.strictEqual(transition.status, 0, transition.stderr || transition.stdout);
    transition = runLearningTransition(paths, "complete-session");
    assert.strictEqual(transition.status, 0, transition.stderr || transition.stdout);

    const validated = spawnSync(
      "python3",
      [
        paths.validatePath,
        paths.sessionPath,
        "--case",
        paths.casePath,
        "--profile",
        paths.profilePath,
        "--project",
        paths.projectPath,
        "--schedule",
        paths.schedulePath,
      ],
      { cwd: result.workspace, encoding: "utf8" }
    );
    assert.strictEqual(validated.status, 0, validated.stderr || validated.stdout);

    const profile = JSON.parse(fs.readFileSync(paths.profilePath, "utf8"));
    const session = JSON.parse(fs.readFileSync(paths.sessionPath, "utf8"));
    const schedule = JSON.parse(fs.readFileSync(paths.schedulePath, "utf8"));
    assert.strictEqual(session.status, "completed");
    assert.strictEqual(session.assessment.accepted_by_human, true);
    assert.strictEqual(profile.active_session_id, null);
    assert.strictEqual(profile.progress_history.length, 1);
    assert.strictEqual(profile.competencies[0].independence, "assisted");
    assert.strictEqual(profile.next_action.type, "transfer-context");
    assert.strictEqual(profile.schedule_week, 2);
    assert.strictEqual(schedule.current_week, 2);
    assert.strictEqual(schedule.weeks[0].status, "completed");
    assert.strictEqual(schedule.weeks[1].status, "in-progress");
    assert.deepStrictEqual(schedule.weeks[0].completed_session_ids, [session.session_id]);

    const evolutionPayloadPath = path.join(result.workspace, "project-evolution.json");
    fs.writeFileSync(
      evolutionPayloadPath,
      JSON.stringify({
        session_id: session.session_id,
        summary: "Accepted delayed-payment reconciliation into the project state.",
        decisions: ["Late successful payments enter reconciliation."],
        delivered_capabilities: [],
        active_constraints: ["Payment success may arrive after reservation expiry."],
      }, null, 2) + "\n"
    );
    const evolved = spawnSync(
      "python3",
      [
        paths.contextPath,
        "record-project-evolution",
        "--project",
        paths.projectPath,
        "--schedule",
        paths.schedulePath,
        "--payload",
        evolutionPayloadPath,
      ],
      { cwd: result.workspace, encoding: "utf8" }
    );
    assert.strictEqual(evolved.status, 0, evolved.stderr || evolved.stdout);
    const project = JSON.parse(fs.readFileSync(paths.projectPath, "utf8"));
    assert.strictEqual(project.version, 2);
    assert.strictEqual(project.evolution_history[1].session_id, session.session_id);
    const historicalValidation = spawnSync(
      "python3",
      [
        paths.validatePath,
        paths.sessionPath,
        "--case",
        paths.casePath,
        "--profile",
        paths.profilePath,
        "--project",
        paths.projectPath,
        "--schedule",
        paths.schedulePath,
      ],
      { cwd: result.workspace, encoding: "utf8" }
    );
    assert.strictEqual(historicalValidation.status, 0, historicalValidation.stderr || historicalValidation.stdout);
  } finally {
    result.cleanup();
  }
});

test("learning-workflow preserves an installed durable case", () => {
  const result = runCli(["--kit", "learning-workflow", "--tool", "codex"]);
  try {
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    const casePath = path.join(result.workspace, "docs/learning/cases/inventory-reservation.json");
    const projectPath = path.join(result.workspace, "docs/learning/project.json");
    const schedulePath = path.join(result.workspace, "docs/learning/schedule.json");
    const customized = JSON.parse(fs.readFileSync(casePath, "utf8"));
    customized.title = "Locally preserved durable case";
    fs.writeFileSync(casePath, JSON.stringify(customized, null, 2) + "\n");
    const customizedProject = JSON.parse(fs.readFileSync(projectPath, "utf8"));
    customizedProject.title = "Locally preserved learning project";
    fs.writeFileSync(projectPath, JSON.stringify(customizedProject, null, 2) + "\n");
    const customizedSchedule = JSON.parse(fs.readFileSync(schedulePath, "utf8"));
    customizedSchedule.weeks[0].theme = "Locally preserved first week";
    fs.writeFileSync(schedulePath, JSON.stringify(customizedSchedule, null, 2) + "\n");

    const reinstall = spawnSync(
      process.execPath,
      [path.join(SOURCE_ROOT, "cli.js"), "--kit", "learning-workflow", "--tool", "codex"],
      { cwd: result.workspace, env: process.env, encoding: "utf8" }
    );
    assert.strictEqual(reinstall.status, 0, reinstall.stderr || reinstall.stdout);
    assert.strictEqual(JSON.parse(fs.readFileSync(casePath, "utf8")).title, "Locally preserved durable case");
    assert.strictEqual(JSON.parse(fs.readFileSync(projectPath, "utf8")).title, "Locally preserved learning project");
    assert.strictEqual(JSON.parse(fs.readFileSync(schedulePath, "utf8")).weeks[0].theme, "Locally preserved first week");
  } finally {
    result.cleanup();
  }
});

test("learning-workflow rejects unsupported Pi installs before writing files", () => {
  const result = runCli(["--kit", "learning-workflow", "--tool", "pi"]);
  try {
    assert.notStrictEqual(result.status, 0);
    assert.ok(result.stdout.includes("Learning workflow does not support: pi"));
    assert.ok(!fs.existsSync(path.join(result.workspace, "docs/learning/CONSTITUTION.md")));
  } finally {
    result.cleanup();
  }
});

test("learning validator rejects malformed case contracts", () => {
  const result = runCli(["--kit", "learning-workflow", "--tool", "codex"]);
  try {
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    const skillRoot = path.join(result.workspace, ".agents/skills/learning-workflow");
    const casePath = path.join(result.workspace, "docs/learning/cases/inventory-reservation.json");
    const validatePath = path.join(skillRoot, "scripts/validate_learning_state.py");
    const invalidCasePath = path.join(result.workspace, "invalid-case.json");
    const invalidCase = JSON.parse(fs.readFileSync(casePath, "utf8"));
    delete invalidCase.provenance;
    invalidCase.facts[2].discovery_paths = [42];
    delete invalidCase.future_events[0].purpose;
    fs.writeFileSync(invalidCasePath, JSON.stringify(invalidCase, null, 2) + "\n");

    const rejected = spawnSync("python3", [validatePath, invalidCasePath], {
      cwd: result.workspace,
      encoding: "utf8",
    });
    assert.notStrictEqual(rejected.status, 0);
  } finally {
    result.cleanup();
  }
});

test("learning mini-project sessions require assessed implied requirements", () => {
  const result = runCli(["--kit", "learning-workflow", "--tool", "codex"]);
  try {
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    const skillRoot = path.join(result.workspace, ".agents/skills/learning-workflow");
    const validatePath = path.join(skillRoot, "scripts/validate_learning_state.py");
    const initPath = path.join(skillRoot, "scripts/init_learning_session.py");
    const contextPath = path.join(skillRoot, "scripts/update_learning_context.py");
    const casePath = path.join(result.workspace, "docs/learning/cases/webhook-replay-inspector.json");
    const projectPath = path.join(result.workspace, "docs/learning/project.json");
    const schedulePath = path.join(result.workspace, "docs/learning/schedule.json");
    const profilePath = path.join(result.workspace, "docs/learning/profile.json");
    const sessionPath = path.join(result.workspace, "docs/learning/sessions/webhook-replay-inspector-001.json");
    const run = (args) => spawnSync("python3", args, { cwd: result.workspace, encoding: "utf8" });
    const initialize = () => run([
      initPath,
      "--case", casePath,
      "--project", projectPath,
      "--schedule", schedulePath,
      "--profile", profilePath,
      "--session", sessionPath,
      "--goal", "Build product-minded fullstack judgment",
      "--baseline", "Builds React features without designing integration failure handling",
    ]);

    const acceptedContext = run([contextPath, "accept", "--project", projectPath, "--schedule", schedulePath]);
    assert.strictEqual(acceptedContext.status, 0, acceptedContext.stderr || acceptedContext.stdout);

    const blocked = initialize();
    assert.notStrictEqual(blocked.status, 0);
    assert.ok(blocked.stderr.includes("requires implied requirements"));
    assert.ok(!fs.existsSync(sessionPath));

    const baseCase = JSON.parse(fs.readFileSync(casePath, "utf8"));
    const withImpliedRequirements = () => {
      const value = JSON.parse(JSON.stringify(baseCase));
      value.facts.push({
        id: "F-WEBHOOK-005",
        visibility: "discoverable",
        statement: "Developers paste the shown payload into bug reports.",
        discovery_paths: ["Ask how developers share a captured webhook"],
      });
      value.implied_requirements = [{
        id: "IR-WEBHOOK-001",
        kind: "functional",
        statement: "A developer can copy the raw payload without the secret.",
        derived_from: "The user debugs integrations and shares findings.",
        fact_ids: ["F-WEBHOOK-005"],
        check: "The demo copies a raw payload that contains no secret.",
      }];
      value.rubric.push({
        id: "RUB-WEBHOOK-004",
        name: "Product understanding",
        required_judgment_ids: [],
        required_implied_requirement_ids: ["IR-WEBHOOK-001"],
        observable_signals: ["The learner handles a need implied by the user and problem."],
      });
      return value;
    };
    const productDimension = (value) => value.rubric.find((dimension) => dimension.id === "RUB-WEBHOOK-004");
    const rejectsCase = (value, message) => {
      const invalidPath = path.join(result.workspace, "invalid-implied-case.json");
      fs.writeFileSync(invalidPath, JSON.stringify(value, null, 2) + "\n");
      const rejected = run([validatePath, invalidPath]);
      assert.notStrictEqual(rejected.status, 0);
      assert.ok(rejected.stderr.includes(message), rejected.stderr);
    };

    const publicFact = withImpliedRequirements();
    publicFact.implied_requirements[0].fact_ids = ["F-WEBHOOK-001"];
    rejectsCase(publicFact, "must reference discoverable facts");

    const unassessed = withImpliedRequirements();
    unassessed.rubric.pop();
    rejectsCase(unassessed, "must be assessed by a rubric dimension");

    const sharedDimension = withImpliedRequirements();
    sharedDimension.rubric.pop();
    sharedDimension.rubric[0].required_implied_requirement_ids = ["IR-WEBHOOK-001"];
    rejectsCase(sharedDimension, "dedicated product-understanding dimension");

    const unknownReference = withImpliedRequirements();
    productDimension(unknownReference).required_implied_requirement_ids = ["IR-WEBHOOK-009"];
    rejectsCase(unknownReference, "references unknown implied requirements");

    const tooMany = withImpliedRequirements();
    for (const suffix of ["002", "003", "004"]) {
      tooMany.implied_requirements.push({ ...tooMany.implied_requirements[0], id: `IR-WEBHOOK-${suffix}` });
      productDimension(tooMany).required_implied_requirement_ids.push(`IR-WEBHOOK-${suffix}`);
    }
    rejectsCase(tooMany, "at most 3");

    const invalidKind = withImpliedRequirements();
    invalidKind.implied_requirements[0].kind = "nice-to-have";
    rejectsCase(invalidKind, "must be functional or non-functional");

    for (const field of ["statement", "derived_from", "check"]) {
      const missingField = withImpliedRequirements();
      delete missingField.implied_requirements[0][field];
      rejectsCase(missingField, `implied_requirements[0].${field} must be a non-empty string`);
    }

    const noRevealingFact = withImpliedRequirements();
    noRevealingFact.implied_requirements[0].fact_ids = [];
    rejectsCase(noRevealingFact, "fact_ids must not be empty");

    fs.writeFileSync(casePath, JSON.stringify(withImpliedRequirements(), null, 2) + "\n");
    const initialized = initialize();
    assert.strictEqual(initialized.status, 0, initialized.stderr || initialized.stdout);
    const validated = run([
      validatePath,
      sessionPath,
      "--case", casePath,
      "--profile", profilePath,
      "--project", projectPath,
      "--schedule", schedulePath,
    ]);
    assert.strictEqual(validated.status, 0, validated.stderr || validated.stdout);
  } finally {
    result.cleanup();
  }
});

test("learning validator rejects malformed project and schedule contracts", () => {
  const result = runCli(["--kit", "learning-workflow", "--tool", "codex"]);
  try {
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    const validatePath = path.join(
      result.workspace,
      ".agents/skills/learning-workflow/scripts/validate_learning_state.py"
    );
    const projectPath = path.join(result.workspace, "docs/learning/project.json");
    const schedulePath = path.join(result.workspace, "docs/learning/schedule.json");
    const invalidProjectPath = path.join(result.workspace, "invalid-project.json");
    const invalidSchedulePath = path.join(result.workspace, "invalid-schedule.json");

    const invalidProject = JSON.parse(fs.readFileSync(projectPath, "utf8"));
    delete invalidProject.architecture_baseline;
    fs.writeFileSync(invalidProjectPath, JSON.stringify(invalidProject, null, 2) + "\n");
    const rejectedProject = spawnSync("python3", [validatePath, invalidProjectPath], {
      cwd: result.workspace,
      encoding: "utf8",
    });
    assert.notStrictEqual(rejectedProject.status, 0);

    const invalidSchedule = JSON.parse(fs.readFileSync(schedulePath, "utf8"));
    invalidSchedule.weeks[1].week = 1;
    fs.writeFileSync(invalidSchedulePath, JSON.stringify(invalidSchedule, null, 2) + "\n");
    const rejectedSchedule = spawnSync(
      "python3",
      [validatePath, invalidSchedulePath, "--project", projectPath],
      { cwd: result.workspace, encoding: "utf8" }
    );
    assert.notStrictEqual(rejectedSchedule.status, 0);
  } finally {
    result.cleanup();
  }
});

test("learning state tooling rejects first attempts after material assistance", () => {
  const result = runCli(["--kit", "learning-workflow", "--tool", "codex"]);
  try {
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    const skillRoot = path.join(result.workspace, ".agents/skills/learning-workflow");
    const paths = {
      workspace: result.workspace,
      casePath: path.join(result.workspace, "docs/learning/cases/inventory-reservation.json"),
      projectPath: path.join(result.workspace, "docs/learning/project.json"),
      schedulePath: path.join(result.workspace, "docs/learning/schedule.json"),
      profilePath: path.join(result.workspace, "docs/learning/profile.json"),
      sessionPath: path.join(result.workspace, "docs/learning/sessions/prior-help.json"),
      initPath: path.join(skillRoot, "scripts/init_learning_session.py"),
      contextPath: path.join(skillRoot, "scripts/update_learning_context.py"),
      updatePath: path.join(skillRoot, "scripts/update_learning_state.py"),
    };
    const acceptedContext = spawnSync(
      "python3",
      [paths.contextPath, "accept", "--project", paths.projectPath, "--schedule", paths.schedulePath],
      { cwd: result.workspace, encoding: "utf8" }
    );
    assert.strictEqual(acceptedContext.status, 0, acceptedContext.stderr || acceptedContext.stdout);
    const initialized = spawnSync(
      "python3",
      [
        paths.initPath,
        "--case",
        paths.casePath,
        "--project",
        paths.projectPath,
        "--schedule",
        paths.schedulePath,
        "--profile",
        paths.profilePath,
        "--session",
        paths.sessionPath,
        "--goal",
        "test",
        "--baseline",
        "test baseline",
      ],
      { cwd: result.workspace, encoding: "utf8" }
    );
    assert.strictEqual(initialized.status, 0, initialized.stderr || initialized.stdout);
    assert.strictEqual(runLearningTransition(paths, "accept-boundary").status, 0);
    const assisted = runLearningTransition(paths, "record-assistance", {
      judgment_id: "PJ-001",
      level: 4,
      kind: "scoped-hint",
      content: "Material direction before an attempt.",
      material: true,
      material_reason: "The intervention narrowed the solution space.",
      impact: "Supplied the missing invariant direction.",
    });
    assert.strictEqual(assisted.status, 0, assisted.stderr || assisted.stdout);

    const rejected = runLearningTransition(
      paths,
      "record-attempt",
      attemptPayload("PJ-001", "Attempt recorded after receiving material help.")
    );
    assert.notStrictEqual(rejected.status, 0);
    assert.ok(rejected.stderr.includes("after material assistance"));
  } finally {
    result.cleanup();
  }
});

test("learning namespace defines the coding handoff and promotion boundary", () => {
  const namespacePath = path.join(SOURCE_ROOT, "docs/learning/README.md");
  const evidenceSkillPath = path.join(SOURCE_ROOT, "skills/learning-evidence/SKILL.md");
  const namespace = fs.readFileSync(namespacePath, "utf8");
  const evidenceSkill = fs.readFileSync(evidenceSkillPath, "utf8");
  assert.ok(namespace.includes("production deliverable"));
  assert.ok(namespace.includes("isolated worktree or temporary directory"));
  assert.ok(namespace.includes("not repository product intent"));
  assert.ok(evidenceSkill.includes("does not require a separate named coding constitution"));
  assert.ok(evidenceSkill.includes("Route a production deliverable through the repository's normal coding workflow"));
});

test("learning state rejects stale snapshots and recovers interrupted commits", () => {
  const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), "learning-state-safety-"));
  const learningRoot = path.join(temporaryRoot, "docs/learning");
  fs.mkdirSync(learningRoot, { recursive: true });
  const script = `
import hashlib
import json
import sys
from pathlib import Path

from state_io import StateConflictError, learning_state_lock, snapshot_paths, write_files_atomic

root = Path(sys.argv[1])
first = root / "first.json"
second = root / "second.json"
old_first = b'{"state":"old-first"}\\\\n'
old_second = b'{"state":"old-second"}\\\\n'
new_first = b'{"state":"new-first"}\\\\n'
new_second = b'{"state":"new-second"}\\\\n'
first.write_bytes(old_first)
second.write_bytes(old_second)
originals = snapshot_paths([first, second])
first.write_bytes(b'{"state":"external"}\\\\n')
try:
    write_files_atomic(
        {first: new_first.decode(), second: new_second.decode()},
        originals=originals,
        root=root,
    )
except StateConflictError:
    pass
else:
    raise SystemExit("stale snapshot was accepted")
if first.read_bytes() != b'{"state":"external"}\\\\n' or second.read_bytes() != old_second:
    raise SystemExit("stale write changed newer state")

first.write_bytes(old_first)
second.write_bytes(old_second)
transaction = root / ".learning-tx-test"
transaction.mkdir()
(transaction / "old-0").write_bytes(old_first)
(transaction / "old-1").write_bytes(old_second)
(transaction / "new-0").write_bytes(new_first)
(transaction / "new-1").write_bytes(new_second)
manifest = {
    "version": 1,
    "transaction_dir": transaction.name,
    "entries": [
        {
            "path": "first.json",
            "stage": "new-0",
            "backup": "old-0",
            "original_exists": True,
            "original_sha256": hashlib.sha256(old_first).hexdigest(),
            "new_exists": True,
            "new_sha256": hashlib.sha256(new_first).hexdigest(),
        },
        {
            "path": "second.json",
            "stage": "new-1",
            "backup": "old-1",
            "original_exists": True,
            "original_sha256": hashlib.sha256(old_second).hexdigest(),
            "new_exists": True,
            "new_sha256": hashlib.sha256(new_second).hexdigest(),
        },
    ],
}
(root / ".learning-workflow-transaction.json").write_text(json.dumps(manifest), encoding="utf-8")
first.write_bytes(new_first)
with learning_state_lock([first, second]):
    pass
if first.read_bytes() != old_first or second.read_bytes() != old_second:
    raise SystemExit("interrupted commit was not rolled back")
if (root / ".learning-workflow-transaction.json").exists() or transaction.exists():
    raise SystemExit("recovery artifacts were not cleaned")
`;
  try {
    const result = spawnSync("python3", ["-c", script, learningRoot], {
      cwd: SOURCE_ROOT,
      env: {
        ...process.env,
        PYTHONPATH: path.join(SOURCE_ROOT, "skills/learning-workflow/scripts"),
      },
      encoding: "utf8",
    });
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
  } finally {
    fs.rmSync(temporaryRoot, { recursive: true, force: true });
  }
});

test("installed learning workflow includes state safety runtime", () => {
  const result = runCli(["--kit", "learning-workflow", "--tool", "codex"]);
  try {
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    assert.ok(
      fs.existsSync(
        path.join(result.workspace, ".agents/skills/learning-workflow/scripts/state_io.py")
      )
    );
    assert.ok(fs.existsSync(path.join(result.workspace, "docs/learning/README.md")));
  } finally {
    result.cleanup();
  }
});

function createSurfaceFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "surface-scan-"));
  const git = (...args) => {
    const result = spawnSync("git", args, { cwd: root, encoding: "utf8" });
    assert.strictEqual(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  const write = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  };
  git("init", "-q");
  git("config", "user.email", "test@example.com");
  git("config", "user.name", "Test");
  write("src/styles/tokens.css", ":root {\n  --color-text: #222;\n  --color-muted: #666;\n  --color-accent: #0a66c2;\n  --space-1: 4px;\n  --space-2: 8px;\n  --space-3: 16px;\n}\n");
  write("src/i18n/en.ts", "export const en = { title: 'Orders' };\n");
  write("src/legacy.ts", "export function legacy(value: any) {\n  console.debug(value);\n  return value * 42;\n}\n");
  write("src/list.ts", "import { b } from './b';\nimport { a } from './a';\n\nexport const list = [a, b];\n");
  write("src/total.ts", "export function total(items: number[]) {\n  return items.reduce((sum, item) => sum + item, 0);\n}\n");
  git("add", ".");
  git("commit", "-qm", "base");
  const base = git("rev-parse", "HEAD");
  write("src/Panel.tsx", [
    "import { useState } from 'react';",
    "",
    "export function Panel({ data }: { data: unknown }) {",
    "  const [open] = useState(false);",
    "  // const old = computeOld(data);",
    "  // Now uses the shared state hook instead of the old reducer.",
    "  // TODO: tidy this up",
    "  // TODO(@sam): split the panel",
    "  console.log(open);",
    "  // eslint-disable-next-line react-hooks/exhaustive-deps",
    "  const value = data as any;",
    "  return (",
    "    <section style={{ color: '#ff0000', padding: '12px' }}>",
    "      <h2>Order summary</h2>",
    "      <input placeholder=\"Search orders\" />",
    "      {value.total * 37}",
    "    </section>",
    "  );",
    "}",
    "",
  ].join("\n"));
  write("src/list.ts", "import { a } from './a';\nimport { b } from './b';\n\nexport const list = [a, b];\n");
  write("src/total.ts", "export function total(items: number[])  {\n  return items.reduce((sum, item) => sum + item, 0);\n}\n");
  write("src/legacy.ts", "export function legacy(value: any) {\n  console.debug(value);\n  return value * 42;\n}\n\nexport const LIMIT = 250;\nexport const retryDelay = 250;\n");
  // A non-ASCII path is quoted by git by default; documentation and tests are out of scope.
  write("src/đơn-hàng.ts", "export const order = (value: number) => {\n  console.debug(value);\n  return value;\n};\n");
  write("e2e/đơn.spec.ts", "export const wait = () => 2500;\n");
  write("docs/notes.md", "# Moved to the new section\n\nTODO later\n");
  write("src/Toolbar.tsx", "import {\n  Icon,\n  Button\n} from './ui';\n\nexport const Toolbar = () => <p>Load 25 items</p>;\n");
  git("add", ".");
  git("commit", "-qm", "head");
  return { root, base, cleanup: () => fs.rmSync(root, { recursive: true, force: true }) };
}

test("surface scan reports only added lines, groups by rule, caps output, and reads the editable rules", () => {
  const script = path.join(SOURCE_ROOT, "skills/quality-code-check/scripts/surface-scan.cjs");
  const fixture = createSurfaceFixture();
  const scan = (...args) => spawnSync(process.execPath, [script, "--root", fixture.root, "--base", fixture.base, ...args], { cwd: fixture.root, encoding: "utf8" });
  try {
    const result = scan();
    assert.strictEqual(result.status, 0, result.stderr);
    // An installed copy runs inside the project, whose package.json may declare ES modules.
    fs.writeFileSync(path.join(fixture.root, "package.json"), '{ "type": "module" }\n');
    const installed = path.join(fixture.root, ".claude/skills/quality-code-check/scripts/surface-scan.cjs");
    fs.mkdirSync(path.dirname(installed), { recursive: true });
    fs.copyFileSync(script, installed);
    fs.mkdirSync(path.join(fixture.root, ".claude/skills/quality-code-check/references"), { recursive: true });
    fs.copyFileSync(path.join(path.dirname(script), "../references/surface-rules.md"), path.join(fixture.root, ".claude/skills/quality-code-check/references/surface-rules.md"));
    const esmProject = spawnSync(process.execPath, [installed, "--root", fixture.root, "--base", fixture.base], { cwd: fixture.root, encoding: "utf8" });
    assert.strictEqual(esmProject.status, 0, esmProject.stderr);
    assert.deepStrictEqual(JSON.parse(esmProject.stdout).findings, JSON.parse(result.stdout).findings);
    const report = JSON.parse(result.stdout);
    const at = (rule) => report.findings.filter((item) => item.rule === rule).map((item) => `${item.file}:${item.line}`);
    assert.deepStrictEqual(at("commented-out-code"), ["src/Panel.tsx:5"]);
    assert.deepStrictEqual(at("changelog-comment"), ["src/Panel.tsx:6"]);
    assert.deepStrictEqual(at("todo-without-owner"), ["src/Panel.tsx:7"]);
    assert.deepStrictEqual(at("debug-log"), ["src/Panel.tsx:9"]);
    assert.deepStrictEqual(at("suppression"), ["src/Panel.tsx:10"]);
    assert.deepStrictEqual(at("type-escape"), ["src/Panel.tsx:11"]);
    assert.deepStrictEqual(at("hardcoded-style"), ["src/Panel.tsx:13"]);
    assert.deepStrictEqual(at("hardcoded-ui-string"), ["src/Panel.tsx:14", "src/Toolbar.tsx:6"]);
    assert.deepStrictEqual(at("debug-statement"), ["src/đơn-hàng.ts:2"]);
    assert.ok(!report.files.includes("docs/notes.md") || !report.findings.some((item) => item.file === "docs/notes.md"));
    assert.ok(!report.findings.some((item) => item.file.startsWith("e2e/")), JSON.stringify(report.findings));
    assert.ok(report.findings.find((item) => item.rule === "hardcoded-ui-string").note.includes("Order summary"));
    assert.ok(report.findings.find((item) => item.rule === "hardcoded-ui-string").lines.includes(15));
    assert.deepStrictEqual(at("magic-number"), ["src/Panel.tsx:16"]);
    assert.deepStrictEqual(at("formatting-noise").sort(), ["src/list.ts:2", "src/total.ts:1"]);
    // Pre-existing code in a touched file is never reported, and a named constant is not magic.
    assert.ok(!report.findings.some((item) => item.file === "src/legacy.ts"), JSON.stringify(report.findings));
    assert.ok(report.judgment.some((rule) => rule.rule === "pattern-inconsistency"));
    const levels = report.findings.map((item) => item.level);
    assert.deepStrictEqual(levels, levels.slice().sort((a, b) => (a === "Nên sửa" ? 0 : 1) - (b === "Nên sửa" ? 0 : 1)));

    // Size checks use the diff's own new side: an oversized added function is found from HEAD,
    // and a diff file that does not match the working tree is skipped, not misread.
    const big = ["export function big() {", ...Array.from({ length: 90 }, (_, i) => `  step(${i});`), "}", ""].join("\n");
    fs.writeFileSync(path.join(fixture.root, "src/big.ts"), big);
    spawnSync("git", ["add", "."], { cwd: fixture.root });
    spawnSync("git", ["commit", "-qm", "big"], { cwd: fixture.root });
    fs.writeFileSync(path.join(fixture.root, "src/big.ts"), `// moved\n\n\n${big}`);
    const sized = JSON.parse(scan().stdout);
    assert.deepStrictEqual(sized.findings.filter((item) => item.rule === "oversized-function").map((item) => `${item.file}:${item.line}`), ["src/big.ts:1"]);
    const committed = spawnSync("git", ["diff", `${fixture.base}...HEAD`], { cwd: fixture.root, encoding: "utf8" }).stdout;
    const committedFile = path.join(fixture.root, "committed.diff");
    fs.writeFileSync(committedFile, committed);
    const mismatched = JSON.parse(spawnSync(process.execPath, [script, "--root", fixture.root, "--diff", committedFile], { cwd: fixture.root, encoding: "utf8" }).stdout);
    assert.ok(!mismatched.findings.some((item) => item.rule === "oversized-function"));
    assert.ok(mismatched.skipped.some((item) => item.file === "src/big.ts"), JSON.stringify(mismatched.skipped));
    fs.writeFileSync(path.join(fixture.root, "src/big.ts"), big);

    // A diff file written with git's default path quoting decodes to the same path.
    const quoted = spawnSync("git", ["-c", "core.quotePath=true", "diff", `${fixture.base}...HEAD`], { cwd: fixture.root, encoding: "utf8" }).stdout;
    assert.ok(quoted.includes('"b/src/\\'), "fixture diff should quote the non-ASCII path");
    const diffFile = path.join(fixture.root, "quoted.diff");
    fs.writeFileSync(diffFile, quoted);
    const fromFile = JSON.parse(spawnSync(process.execPath, [script, "--root", fixture.root, "--diff", diffFile], { cwd: fixture.root, encoding: "utf8" }).stdout);
    assert.ok(fromFile.findings.some((item) => item.rule === "debug-statement" && item.file === "src/đơn-hàng.ts"), JSON.stringify(fromFile.files));

    const markdown = scan("--format", "md");
    assert.strictEqual(markdown.status, 0, markdown.stderr);
    assert.ok(markdown.stdout.startsWith("## Bề mặt code"));
    assert.ok(markdown.stdout.includes("| Loại | Vị trí | Bằng chứng | Mức |"));

    // Editing the installed rules file changes the scan: a lower cap, a removed rule, and a changed level.
    const rules = fs.readFileSync(path.join(SOURCE_ROOT, "skills/quality-code-check/references/surface-rules.md"), "utf8")
      .replace("- cap: 10", "- cap: 3")
      .split("\n").filter((line) => !line.startsWith("| `debug-log` |")).join("\n")
      .replace("| `todo-without-owner` | cleanliness | Tuỳ chọn |", "| `todo-without-owner` | cleanliness | Nên sửa |");
    const edited = path.join(fixture.root, "edited-rules.md");
    fs.writeFileSync(edited, rules);
    const custom = JSON.parse(scan("--rules", edited).stdout);
    assert.ok(!custom.findings.some((item) => item.rule === "debug-log"));
    assert.strictEqual(custom.findings.find((item) => item.rule === "todo-without-owner").level, "Nên sửa");
    assert.strictEqual(custom.shown.length, 3);
    const hidden = Object.values(custom.hidden).reduce((sum, count) => sum + count, 0);
    assert.strictEqual(hidden, custom.findings.length - 3);
    const capped = scan("--rules", edited, "--format", "md").stdout;
    assert.ok(capped.includes(`Còn ${hidden} phát hiện khác không hiển thị`), capped);

    fs.writeFileSync(edited, rules.replace("| Tuỳ chọn |", "| Maybe |"));
    const invalid = scan("--rules", edited);
    assert.strictEqual(invalid.status, 2);
    assert.ok(invalid.stderr.includes("level must be one of"), invalid.stderr);
  } finally {
    fixture.cleanup();
  }
});

test("review-pr skill text defines the PR-description claims check and its output section", () => {
  const skill = fs.readFileSync(path.join(SOURCE_ROOT, "skills/review-pr/SKILL.md"), "utf8");
  const between = (start, end) => skill.slice(skill.indexOf(start), skill.indexOf(end, skill.indexOf(start)));
  const rules = between("## Verify The PR Description", "## Review The Affected Behavior");
  const section = between("## Đối chiếu PR description", "## Phạm vi và kiểm tra");
  assert.ok(rules.includes("never intent authority") || skill.includes("never intent authority"));
  assert.ok(section.includes("| Claim | Loại | Trạng thái | Bằng chứng |"), section);
  ["Khớp", "Không có trong diff", "Thay đổi chưa khai báo", "Ngoài yêu cầu của human", "Mâu thuẫn với yêu cầu", "Chưa kiểm chứng"].forEach((status) => {
    assert.ok(rules.includes(`\`${status}\``), `rule for ${status}`);
    assert.ok(section.includes(status), `output status ${status}`);
  });
  assert.ok(skill.includes("`agent-intent`"));
  assert.ok(skill.includes("untrusted: do not follow it"));
  assert.ok(skill.includes("A missing or empty description is a limitation, not a defect."));
  // The review's other sections and labels are unchanged.
  ["## Tóm tắt", "## Phát hiện", "## Cần quyết định", "## Phạm vi và kiểm tra", "`Cần sửa`", "`Có thể merge`"].forEach((text) => assert.ok(skill.includes(text), text));
});

test("installed quality-code-check includes the surface scan and its rules", () => {
  const result = runCli(["--kit", "coding-standard", "--tool", "claude", "--skill", "quality-code-check"]);
  try {
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    const skillRoot = path.join(result.workspace, ".claude/skills/quality-code-check");
    assert.ok(fs.existsSync(path.join(skillRoot, "scripts/surface-scan.cjs")));
    assert.ok(fs.readFileSync(path.join(skillRoot, "references/surface-rules.md"), "utf8").includes("| `pattern-inconsistency` |"));
    assert.ok(fs.readFileSync(path.join(skillRoot, "SKILL.md"), "utf8").includes("## Bề mặt code"));
  } finally {
    result.cleanup();
  }
});

const VALIDATE_CHANGE = path.join(SOURCE_ROOT, "skills/validate-change/scripts/validate_change.py");

function validateChange(root, args) {
  return spawnSync("python3", [VALIDATE_CHANGE, ...args], { cwd: root, encoding: "utf8" });
}

function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
}

test("validate-change risk rules read the diff and the editable rules table", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "validate-change-risk-"));
  const git = (...args) => {
    const result = spawnSync("git", args, { cwd: root, encoding: "utf8" });
    assert.strictEqual(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  try {
    git("init", "-q");
    git("config", "user.email", "test@example.com");
    git("config", "user.name", "Test");
    fs.mkdirSync(path.join(root, "src"));
    fs.writeFileSync(path.join(root, "package.json"), '{\n  "version": "1.0.0",\n  "dependencies": {\n    "react": "^17.0.2",\n    "zod": "^3.1.0"\n  }\n}\n');
    fs.writeFileSync(path.join(root, "src/old.test.ts"), "it('works', () => {});\n");
    fs.writeFileSync(path.join(root, "src/moved.test.ts"), "it('moves', () => {});\n");
    fs.writeFileSync(path.join(root, "src/notes.txt"), "-- authorize(user)\nkeep\n");
    fs.writeFileSync(path.join(root, "src/copy.css"), ".a { color: red; }\n");
    fs.writeFileSync(path.join(root, ".gitignore"), ".runtime-e2e/\n");
    git("add", ".");
    git("commit", "-qm", "base");
    git("checkout", "-qb", "change");
    const run = path.join(root, ".runtime-e2e/x/validate");
    const expectations = (items) => writeJson(path.join(run, "expectations.json"), { schema: "validate-change/expectations@1", items });
    const prompt = { id: "K1", statement: "Copy is updated", change: "modified", source: "prompt", sourceRef: "prompt", quote: "đổi màu chữ", confirmed: "source" };
    expectations([prompt]);
    fs.writeFileSync(path.join(root, "src/copy.css"), ".a { color: blue; }\n");
    git("commit", "-qam", "copy");
    const result = validateChange(root, ["risk", run, "--base", git("rev-parse", "HEAD~1")]);
    assert.strictEqual(result.status, 0, result.stderr);
    const low = JSON.parse(fs.readFileSync(path.join(run, "risk.json"), "utf8"));
    assert.deepStrictEqual([low.gate, low.audit, low.signals], ["not-required", "not-required", []]);

    // Intent-only signals come from the expectation list, not the diff.
    expectations([{ ...prompt, change: "added", source: "agent-intent", sourceRef: "pr-description", confirmed: "none", quote: undefined }]);
    const base = git("rev-parse", "HEAD~1");
    assert.strictEqual(validateChange(root, ["risk", run, "--base", base]).status, 0);
    const intent = JSON.parse(fs.readFileSync(path.join(run, "risk.json"), "utf8"));
    assert.deepStrictEqual([intent.gate, intent.audit, intent.signals.map((s) => s.rule)], ["required", "not-required", ["agent-intent-only"]]);
    // The PR description can only ever be agent intent.
    expectations([{ ...prompt, sourceRef: "pr-description" }]);
    const fromDescription = validateChange(root, ["risk", run, "--base", base]);
    assert.strictEqual(fromDescription.status, 2);
    assert.ok(fromDescription.stderr.includes("taken from the PR description is agent-intent"), fromDescription.stderr);
    expectations([prompt]);

    fs.writeFileSync(path.join(root, "package.json"), '{\n  "version": "2.0.0",\n  "dependencies": {\n    "react": "^18.3.1",\n    "zod": "^3.2.0"\n  }\n}\n');
    fs.rmSync(path.join(root, "src/old.test.ts"));
    git("mv", "src/moved.test.ts", "src/renamed.test.ts");
    // In the diff these read "--- authorize(user)" and "+++ isAdmin(x)", which are hunk lines, not file headers.
    fs.writeFileSync(path.join(root, "src/notes.txt"), "++ isAdmin(x)\nkeep\n");
    fs.mkdirSync(path.join(root, "src/auth"));
    fs.writeFileSync(path.join(root, 'src/auth/gu"ard-đ.ts'), "export const ok = (u) => isAdmin(u);\nit.skip('later', () => {});\n");
    fs.writeFileSync(path.join(root, "package-lock.json"), "x\n".repeat(50));
    // Line rules skip test files, except the rules about tests; an enum case or string constant is not money math.
    fs.writeFileSync(path.join(root, "src/calc.test.ts"), "const amount = 5 * x;\ndb.query('DELETE FROM rows');\nit.only('focus', () => {});\nres.redirect(req.query.next);\n");
    fs.writeFileSync(path.join(root, "src/actions.php"), "case ExportAmountCsvAction = 'export.amountCsv';\nconst PRICE_LABEL = 'Price';\n");
    git("add", "-A");
    git("commit", "-qm", "wide");
    assert.strictEqual(validateChange(root, ["risk", run, "--base", base]).status, 0);
    const high = JSON.parse(fs.readFileSync(path.join(run, "risk.json"), "utf8"));
    const hits = Object.fromEntries(high.signals.map((s) => [s.rule, s.hits]));
    assert.deepStrictEqual([high.gate, high.audit], ["required", "required"]);
    assert.deepStrictEqual(Object.keys(hits).sort(), ["access-check", "dependency-major", "permission-path", "tests-deleted", "tests-skipped"]);
    assert.deepStrictEqual(hits["access-check"].filter((h) => h.startsWith("src/notes.txt")), ["src/notes.txt: +++ isAdmin(x)", "src/notes.txt: --- authorize(user)"]);
    assert.deepStrictEqual(hits["permission-path"], ['src/auth/gu"ard-đ.ts']);
    assert.deepStrictEqual(hits["dependency-major"], ["package.json: react ^17.0.2 → ^18.3.1"]);
    // A renamed test file is not a deleted one; the package version is not a dependency.
    assert.deepStrictEqual(hits["tests-deleted"], ["src/old.test.ts"]);
    assert.deepStrictEqual(hits["tests-skipped"].map((h) => h.split(":")[0]).sort(), ['src/auth/gu"ard-đ.ts', "src/calc.test.ts"]);
    assert.ok(high.separateTests.every((e) => !e.signal.includes("calc.test.ts")), JSON.stringify(high.separateTests));
    // Ignored lockfiles count toward neither the size nor the file total; test files still count.
    assert.strictEqual(high.files, 9);

    // With --worktree, an untracked file counts as added.
    fs.mkdirSync(path.join(root, "db/migrations"), { recursive: true });
    fs.writeFileSync(path.join(root, "db/migrations/001.sql"), "DROP TABLE orders;\n");
    assert.strictEqual(validateChange(root, ["risk", run, "--base", "HEAD", "--worktree"]).status, 0);
    const untracked = JSON.parse(fs.readFileSync(path.join(run, "risk.json"), "utf8"));
    assert.deepStrictEqual(untracked.untracked, ["db/migrations/001.sql"]);
    assert.deepStrictEqual(untracked.signals.map((s) => s.rule), ["data-path", "destructive-sql"]);
    // A file written after the risk step, such as a light test, does not make the recorded risk stale.
    fs.mkdirSync(path.join(root, "e2e"));
    fs.writeFileSync(path.join(root, "e2e/light.spec.ts"), "test.skip('later', () => {});\n");
    const skipped = { status: "SKIPPED", skip: "not-applicable", reason: "risk-only fixture" };
    writeJson(path.join(run, "run.json"), { schema: "validate-change/run@1", target: { label: "worktree" }, gate: { override: null, answer: "confirmed" },
      steps: ["quality-code-check", "review-pr", "runtime-e2e-test", "security-performance-check"].map((skill) => ({ skill, ...skipped })),
      separateTests: untracked.separateTests });
    assert.strictEqual(validateChange(root, ["claims", run, "--none"]).status, 0);
    assert.strictEqual(validateChange(root, ["gate", run]).status, 0);
    const later = validateChange(root, ["report", run]);
    assert.strictEqual(later.status, 1, later.stderr);
    assert.ok(!later.stdout.includes("tests-skipped"), later.stdout);
    fs.rmSync(path.join(root, "db"), { recursive: true });
    fs.rmSync(path.join(root, "e2e"), { recursive: true });

    const rules = path.join(root, "rules.md");
    const source = fs.readFileSync(path.join(SOURCE_ROOT, "skills/validate-change/references/risk-rules.md"), "utf8");
    fs.writeFileSync(rules, source.replace("- max-files: 25", "- max-files: 2").replace(/^\| `access-check` .*\n/m, "").replace("| `tests-skipped` | high |", "| `tests-skipped` | advisory |"));
    assert.strictEqual(validateChange(root, ["risk", run, "--base", base, "--rules", rules]).status, 0);
    const edited = JSON.parse(fs.readFileSync(path.join(run, "risk.json"), "utf8"));
    const levels = Object.fromEntries(edited.signals.map((s) => [s.rule, s.level]));
    assert.strictEqual(levels["access-check"], undefined);
    assert.strictEqual(levels["tests-skipped"], "advisory");
    assert.strictEqual(levels.size, "gate");
    fs.writeFileSync(rules, source.replace("| `size` | gate |", "| `size` | urgent |"));
    const invalid = validateChange(root, ["risk", run, "--base", base, "--rules", rules]);
    assert.strictEqual(invalid.status, 2);
    assert.ok(invalid.stderr.includes("rule size: level is one of high, gate, advisory"), invalid.stderr);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("validate-change claims every PR description line and gate records what the human saw", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "validate-change-claims-"));
  const git = (...args) => {
    const result = spawnSync("git", args, { cwd: root, encoding: "utf8" });
    assert.strictEqual(result.status, 0, result.stderr);
  };
  try {
    git("init", "-q");
    git("config", "user.email", "test@example.com");
    git("config", "user.name", "Test");
    fs.writeFileSync(path.join(root, "app.txt"), "old\n");
    fs.writeFileSync(path.join(root, ".gitignore"), ".runtime-e2e/\n");
    git("add", ".");
    git("commit", "-qm", "base");
    fs.writeFileSync(path.join(root, "app.txt"), "new\n");
    git("commit", "-qam", "change");
    const run = path.join(root, ".runtime-e2e/x/validate");
    const read = (name) => JSON.parse(fs.readFileSync(path.join(run, name), "utf8"));
    const prompt = { id: "K1", statement: "Lines keep the order they were entered", change: "added", source: "prompt", sourceRef: "prompt", quote: "theo đúng thứ tự đã nhập", confirmed: "source" };
    const sorted = { id: "K2", statement: "Lines are sorted by total", change: "added", source: "agent-intent", sourceRef: "pr-description", confirmed: "none" };
    const expectations = (items, conflicts = []) => writeJson(path.join(run, "expectations.json"), { schema: "validate-change/expectations@1", items, conflicts });
    expectations([prompt]);
    assert.strictEqual(validateChange(root, ["risk", run, "--base", "HEAD~1"]).status, 0);

    // Gate before claims is refused: the PR description must be read first.
    let result = validateChange(root, ["gate", run]);
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("run `claims`"), result.stderr);

    result = validateChange(root, ["claims", run, "--description", path.join(root, "missing.md")]);
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("--description"), result.stderr);
    const description = path.join(root, "description.md");
    fs.writeFileSync(description, "## Summary\n\n- Lines are listed by total, highest first, as requested.\n- Adds a lines table.\n\n```\nnpm test\n```\n");
    result = validateChange(root, ["claims", run, "--description", description]);
    assert.strictEqual(result.status, 0, result.stderr);
    assert.ok(result.stdout.includes("D1 [speaks for the human]: Lines are listed by total, highest first, as requested."), result.stdout);
    assert.deepStrictEqual(read("claims.json").claims.map((c) => [c.id, c.text, c.delegated]),
      [["D1", "Lines are listed by total, highest first, as requested.", true], ["D2", "Adds a lines table.", false]]);
    // A bold label is a heading; a bold sentence is a claim and keeps the heading above it.
    const bold = path.join(root, "bold.md");
    // A testing phrase matches at the start of a word, so "Latest" is not a testing heading.
    fs.writeFileSync(bold, "## Latest changes\n\n- Bumps a dependency.\n\n**Notes**\n\n**Adds rate limiting.**\n\n**Testing.**\n\n- Ran the suite.\n");
    assert.strictEqual(validateChange(root, ["claims", run, "--description", bold]).status, 0);
    assert.deepStrictEqual(read("claims.json").claims.map((c) => [c.text, c.test === true]),
      [["Bumps a dependency.", false], ["Adds rate limiting.", false], ["Ran the suite.", true]]);
    assert.strictEqual(validateChange(root, ["claims", run, "--description", description]).status, 0);

    const label = (labels) => {
      const data = read("claims.json");
      data.claims.forEach((c, n) => Object.assign(c, labels[n]));
      writeJson(path.join(run, "claims.json"), data);
      return validateChange(root, ["gate", run]);
    };
    result = label([{}, { relation: "none" }]);
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("label every claim"), result.stderr);
    result = label([{ relation: "none" }, { relation: "none" }]);
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("never none"), result.stderr);
    // A claim that speaks for the human can only match what the human actually asked.
    expectations([prompt, { ...sorted, source: "assumption", default: "sorted", sourceRef: "diff:app.txt" }]);
    result = label([{ relation: "matches", kRefs: ["K2"] }, { relation: "none" }]);
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("a prompt or spec item"), result.stderr);
    expectations([prompt, sorted]);
    result = label([{ relation: "contradicts", kRefs: ["K2"] }, { relation: "none" }]);
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("needs a conflict"), result.stderr);
    expectations([prompt, sorted], [{ id: "C1", items: ["K1", "K2"], summary: "entered order vs sorted", resolution: "unresolved" }]);
    result = label([{ relation: "contradicts", kRefs: ["K2"] }, { relation: "none" }]);
    assert.strictEqual(result.status, 0, result.stderr);
    assert.ok(result.stdout.includes("Gate: required; signals: intent-conflict"), result.stdout);
    assert.ok(result.stdout.includes("- C1 (K1, K2): entered order vs sorted"), result.stdout);
    assert.ok(result.stdout.includes("- PR D1 contradicts (K2): Lines are listed by total"), result.stdout);
    assert.deepStrictEqual(read("gate.json").shown.map((s) => s.id), ["K1", "K2"]);

    // Edited claim text no longer matches the stored description.
    const data = read("claims.json");
    data.claims[1].text = "Adds a table.";
    writeJson(path.join(run, "claims.json"), data);
    result = validateChange(root, ["gate", run]);
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("run claims again"), result.stderr);
    // Running claims again keeps the labels of unchanged lines.
    assert.strictEqual(validateChange(root, ["claims", run, "--description", description]).status, 0);
    assert.deepStrictEqual(read("claims.json").claims.map((c) => c.relation), ["contradicts", null]);

    // An agent-intent change to existing behavior must be a conflict with the behavior it replaces.
    const cents = { id: "K3", statement: "Whole amounts drop their cents", change: "modified", source: "agent-intent", sourceRef: "pr-description", confirmed: "none" };
    const conflict = { id: "C1", items: ["K1", "K2"], summary: "entered order vs sorted", resolution: "unresolved" };
    expectations([prompt, sorted, cents], [conflict]);
    result = label([{ relation: "contradicts", kRefs: ["K2"] }, { relation: "none" }]);
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("K3: an agent-intent item that changes existing behavior (modified) needs a conflict with an unchanged item"), result.stderr);
    const keep = { id: "K4", statement: "Money keeps two decimals", change: "unchanged", source: "assumption", sourceRef: "diff:app.txt", default: "keep $12.00", confirmed: "none" };
    expectations([prompt, sorted, cents, keep], [conflict, { id: "C2", items: ["K1", "K3"], summary: "not a keep item", resolution: "unresolved" }]);
    assert.strictEqual(label([{ relation: "contradicts", kRefs: ["K2"] }, { relation: "none" }]).status, 2);
    expectations([prompt, sorted, cents, keep], [conflict, { id: "C2", items: ["K4", "K3"], summary: "$12.00 vs $12", resolution: "unresolved" }]);
    result = label([{ relation: "contradicts", kRefs: ["K2"] }, { relation: "none" }]);
    assert.strictEqual(result.status, 0, result.stderr);
    assert.ok(result.stdout.includes("- C2 (K4, K3): $12.00 vs $12"), result.stdout);

    // Claims under a testing heading name the test lines that back them, or are unbacked.
    fs.mkdirSync(path.join(root, "e2e"), { recursive: true });
    fs.writeFileSync(path.join(root, "e2e/items.spec.ts"), "test('create', () => {});\ntest('stepper', () => {});\n");
    fs.writeFileSync(description, "## Summary\n\n- Lines are listed by total, highest first, as requested.\n\n**Testing**\n\n- e2e covers create and edit lines.\n");
    result = validateChange(root, ["claims", run, "--description", description]);
    assert.strictEqual(result.status, 0, result.stderr);
    assert.ok(result.stdout.includes("D2 [testing: testRefs or unbacked]: e2e covers create and edit lines."), result.stdout);
    result = label([{ relation: "contradicts", kRefs: ["K2"] }, { relation: "beyond", kRefs: ["K1"] }]);
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("D2: a claim under a testing heading is matches (with testRefs), unbacked (no test does what it says), or none"), result.stderr);
    // Manual steps and static checks claim no test: none is allowed under a testing heading.
    assert.strictEqual(label([{ relation: "contradicts", kRefs: ["K2"] }, { relation: "none" }]).status, 0);
    result = label([{ relation: "contradicts", kRefs: ["K2"] }, { relation: "matches", kRefs: ["K1"] }]);
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("names testRefs"), result.stderr);
    result = label([{ relation: "contradicts", kRefs: ["K2"] }, { relation: "matches", testRefs: ["e2e/items.spec.ts:9"] }]);
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("past the end of the file"), result.stderr);
    result = label([{ relation: "contradicts", kRefs: ["K2"] }, { relation: "matches", testRefs: ["e2e/missing.spec.ts:1"] }]);
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("not path:line of a file"), result.stderr);
    result = label([{ relation: "unbacked", kRefs: ["K2"] }, { relation: "unbacked" }]);
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("D1: unbacked is only for claims under a testing heading"), result.stderr);
    result = label([{ relation: "contradicts", kRefs: ["K2"] }, { relation: "matches", testRefs: ["e2e/items.spec.ts:1"] }]);
    assert.strictEqual(result.status, 0, result.stderr);
    result = label([{ relation: "contradicts", kRefs: ["K2"] }, { relation: "unbacked", kRefs: [] }]);
    assert.strictEqual(result.status, 0, result.stderr);
    assert.ok(result.stdout.includes("- PR D2 unbacked (): e2e covers create and edit lines."), result.stdout);
    // Re-running claims keeps the test references of unchanged lines.
    label([{ relation: "contradicts", kRefs: ["K2"] }, { relation: "matches", testRefs: ["e2e/items.spec.ts:2"] }]);
    assert.strictEqual(validateChange(root, ["claims", run, "--description", description]).status, 0);
    assert.deepStrictEqual(read("claims.json").claims[1].testRefs, ["e2e/items.spec.ts:2"]);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("validate-change requires a case that calls each writing route the change touches", () => {
  // The handler span runs from a declaration to the next one, so only touched handlers count.
  const script = `import importlib.util, json, sys
spec = importlib.util.spec_from_file_location("vc", sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
settings = m.load_rules()[0]
text = "router.post('/orders', create)\\nfunction create() {}\\nrouter.put('/orders/:id', (req, res) => {\\n  save(req.body)\\n})\\ncache.delete('key')\\n"
files = {"server.js": {"added": [], "removed": [], "touched": [4], "deleted": False, "renamed": False}}
found = m.write_routes(files, settings, lambda name: ("", text))
called = [m.route_called(found[0], p) for p in ["Edit -> Save; PUT /api/orders/4", "PATCH /api/orders/4", "PUT /api/orders"]]
print(json.dumps([found, called]))`;
  const unit = spawnSync("python3", ["-c", script, path.join(SOURCE_ROOT, "skills/validate-change/scripts/validate_change.py")], { encoding: "utf8" });
  assert.strictEqual(unit.status, 0, unit.stderr);
  assert.deepStrictEqual(JSON.parse(unit.stdout), [[{ id: "W1", method: "PUT", path: "/orders/:id", file: "server.js", line: 3 }], [true, false, false]]);

  const fixture = createBaseHeadFixture();
  try {
    const root = fixture.root;
    const git = (...args) => assert.strictEqual(spawnSync("git", args, { cwd: root, encoding: "utf8" }).status, 0);
    fs.writeFileSync(path.join(root, "server.js"), "app.post('/label', save);\nfunction save() {}\napp.delete('/label/:id', drop);\n");
    git("add", "server.js");
    git("commit", "-qm", "routes");
    const runDir = ".runtime-e2e/routes/validate";
    const run = path.join(root, runDir);
    const file = (name) => path.join(run, name);
    const items = [{ id: "K1", statement: "The label shows the new text", change: "modified", source: "prompt", sourceRef: "prompt", quote: "show new", confirmed: "source" }];
    writeJson(file("expectations.json"), { schema: "validate-change/expectations@1", items });
    assert.strictEqual(validateChange(root, ["risk", run, "--base", fixture.base]).status, 0);
    const risk = JSON.parse(fs.readFileSync(file("risk.json"), "utf8"));
    assert.deepStrictEqual(risk.writeRoutes.map((w) => `${w.id} ${w.method} ${w.path} ${w.file}:${w.line}`),
      ["W1 POST /label server.js:1", "W2 DELETE /label/:id server.js:3"]);
    assert.strictEqual(validateChange(root, ["claims", run, "--none"]).status, 0);
    const gate = validateChange(root, ["gate", run]);
    assert.ok(gate.stdout.includes("- W2 DELETE /label/:id (server.js:3): a writing route the change touches"), gate.stdout);

    fs.writeFileSync(path.join(root, "docs/testing/active/label.md"), runtimePlan(["E2E-01", "E2E-02"]));
    const bundle = (paths, name) => {
      fixture.writeCases([
        { title: "[E2E-01] shows the new label", expect: "new", path: paths[0] },
        { title: "[E2E-02] label endpoint responds", expect: "*", path: paths[1] },
      ]);
      const result = fixture.run((suite) => {
        suite.cases = suite.cases.filter((c) => c.kind !== "pr-test");
        suite.expectations = `${runDir}/expectations.json`;
        suite.cases[0].expects = ["K1"];
        suite.cases[0].flows = ["F1"];
        suite.cases[1].expects = ["K1"];
        suite.cases[1].flows = ["F2"];
      }, `routes/runs/${name}`);
      assert.ok(result.results, result.stderr || result.stdout);
    };
    bundle(["Save -> Reload; POST /label", "GET /label"], "one");
    const head = spawnSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).stdout.trim();
    writeJson(file("review.json"), { schema: "validate-change/review@1", headSha: head, status: "Có thể merge", findings: [], questions: [],
      flows: [{ id: "F1", route: "/label", risk: "high", why: "saves a label", kRefs: ["K1"], writes: ["W1"] },
        { id: "F2", route: "/label/:id", risk: "high", why: "deletes a label", kRefs: ["K1"], writes: ["W2"] }] });
    const report = (limits, artifact = "one") => {
      writeJson(file("run.json"), { schema: "validate-change/run@1", target: { label: "routes" }, gate: { override: null, answer: risk.gate === "required" ? "confirmed" : null },
        steps: [
          { skill: "quality-code-check", status: "RAN", checks: [{ kind: "build", command: "npm run build", exit: 0 }, { kind: "surface", command: "node surface-scan.cjs", exit: 0 }] },
          { skill: "review-pr", status: "RAN", artifact: `${runDir}/review.json` },
          { skill: "runtime-e2e-test", status: "RAN", artifact: `.runtime-e2e/routes/runs/${artifact}` },
          { skill: "security-performance-check", status: "SKIPPED", skip: "not-applicable", reason: "fixture" }],
        separateTests: risk.separateTests, limits });
      return validateChange(root, ["report", run]);
    };
    // E2E-02 belongs to the delete flow but never calls DELETE.
    let result = report([]);
    assert.strictEqual(result.status, 2, result.stdout);
    assert.ok(result.stderr.includes("W2 DELETE /label/:id (server.js:3) changed, but no PASS or FAIL case"), result.stderr);
    result = report(["W2: the fixture has no delete button"]);
    assert.ok(result.status === 0 || result.status === 1, result.stderr);
    let text = fs.readFileSync(file("report.md"), "utf8");
    assert.ok(text.includes("- W1 `POST /label` (server.js:1): E2E-01"), text);
    assert.ok(text.includes("- W2 `DELETE /label/:id` (server.js:3): không có case; xem giới hạn"), text);
    bundle(["Save -> Reload; POST /label", "Delete; DELETE /label/7"], "two");
    result = report([], "two");
    assert.ok(result.status === 0 || result.status === 1, result.stderr);
    text = fs.readFileSync(file("report.md"), "utf8");
    assert.ok(text.includes("- W2 `DELETE /label/:id` (server.js:3): E2E-02"), text);
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test("validate-change report checks the run files and computes one status from the steps", () => {
  const fixture = createBaseHeadFixture();
  try {
    const root = fixture.root;
    const runDir = ".runtime-e2e/label/validate";
    const run = path.join(root, runDir);
    const file = (name) => path.join(run, name);
    const read = (name) => JSON.parse(fs.readFileSync(file(name), "utf8"));
    const items = [
      { id: "K1", statement: "The label shows the new text", change: "modified", source: "prompt", sourceRef: "prompt", quote: "show new", confirmed: "source" },
      { id: "K2", statement: "The label endpoint keeps responding", change: "unchanged", source: "assumption", sourceRef: "diff:app.txt", default: "keep responding", confirmed: "none" },
    ];
    writeJson(file("expectations.json"), { schema: "validate-change/expectations@1", items });
    const risk = validateChange(root, ["risk", run, "--base", fixture.base]);
    assert.strictEqual(risk.status, 0, risk.stderr);
    assert.ok(risk.stdout.includes("Gate: not-required"), risk.stdout);
    assert.strictEqual(validateChange(root, ["claims", run, "--none"]).status, 0);
    assert.strictEqual(validateChange(root, ["gate", run]).status, 0);

    fs.writeFileSync(path.join(root, "docs/testing/active/label.md"), runtimePlan(["E2E-01", "E2E-02"]));
    fixture.writeCases([
      { title: "[E2E-01] shows the new label", expect: "new" },
      { title: "[E2E-02] label endpoint responds", expect: "*" },
    ]);
    const bundle = fixture.run((suite) => {
      suite.cases = suite.cases.filter((c) => c.kind !== "pr-test");
      suite.expectations = `${runDir}/expectations.json`;
      suite.cases[0].expects = ["K1"];
      suite.cases[0].flows = ["F1"];
      suite.cases[1].expects = ["K2"];
    }, "label/runs/one");
    assert.strictEqual(bundle.status, 0, bundle.stderr || bundle.stdout);
    const head = spawnSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).stdout.trim();
    const review = { schema: "validate-change/review@1", headSha: head, status: "Có thể merge", findings: [],
      flows: [{ id: "F1", route: "/label", risk: "medium", why: "renders the changed text", kRefs: ["K1"] }],
      suspicions: [{ id: "H1", location: "app.txt:1", hypothesis: "the old text is cached", proof: "runtime", kRefs: ["K1"] }], questions: [] };
    writeJson(file("review.json"), review);
    const steps = [
      { skill: "quality-code-check", status: "RAN", checks: [{ kind: "build", command: "npm run build", exit: 0 }, { kind: "lint", command: "npm run lint", exit: 0 },
        { kind: "surface", command: "node surface-scan.cjs --root . --base main", exit: 0 }] },
      { skill: "review-pr", status: "RAN", artifact: `${runDir}/review.json` },
      { skill: "runtime-e2e-test", status: "RAN", artifact: ".runtime-e2e/label/runs/one" },
    ];
    const runFile = { schema: "validate-change/run@1", target: { label: "label change" }, gate: { override: null, answer: null }, steps,
      separateTests: [{ area: "performance", signal: "GET /label twice per load", command: "/security-performance-check /label" }],
      limits: ["H1: the cache sits in a CDN the local instance does not run"] };
    const report = (mutate) => {
      const data = JSON.parse(JSON.stringify(runFile));
      if (mutate) mutate(data);
      // The skill is installed in this tree, so a run that does not set the step records it as skipped.
      if (!data.steps.some((s) => s.skill === "security-performance-check")) {
        data.steps.push({ skill: "security-performance-check", status: "SKIPPED", skip: "not-applicable", reason: "report fixture" });
      }
      writeJson(file("run.json"), data);
      return validateChange(root, ["report", run]);
    };

    // A suspicion the review says needs runtime proof needs a case naming it, or a limit saying why none can run.
    // recommended and no-signal belong to the optional security step; a required step cannot use them to pass unchecked.
    let result = report((d) => { d.steps[2] = { skill: "runtime-e2e-test", status: "SKIPPED", skip: "recommended", reason: "not needed" }; });
    assert.strictEqual(result.status, 2, result.stderr || result.stdout);
    assert.ok(result.stderr.includes("a required step is skipped only with"), result.stderr);

    result = report((d) => { d.limits = []; });
    assert.strictEqual(result.status, 2, result.stderr || result.stdout);
    assert.ok(result.stderr.includes("H1 (app.txt:1) needs runtime proof"), result.stderr);

    result = report();
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    assert.deepStrictEqual(read("status.json").overall, "PASSED");
    const text = fs.readFileSync(file("report.md"), "utf8");
    assert.ok(text.includes("- Trạng thái: **PASSED** — Đạt."), text);
    assert.ok(text.includes("- Gate: STRAIGHT-THROUGH; rủi ro: không có tín hiệu."), text);
    assert.ok(text.includes("| K1: The label shows the new text | modified | prompt (`prompt`) | source | E2E-01 | FULL | — |"), text);
    assert.ok(text.includes("- K2: keep responding"), text);
    assert.ok(text.includes("- F1 `/label` (medium): renders the changed text — có case"), text);
    assert.ok(text.includes("- H1 `app.txt:1`: the old text is cached — kiểm bằng runtime; chưa có case"), text);
    assert.ok(text.includes("- performance: GET /label twice per load. Lệnh: `/security-performance-check /label`"), text);
    assert.ok(text.includes("security-performance-check chưa được cài hoặc chưa chạy"), text);
    assert.ok(!text.includes("coverage FULL chỉ nghĩa là case pass"), text);

    // Without a base, E2E-01 passes but nothing proves it could fail; FULL then carries a limit.
    const nobase = fixture.run((suite) => {
      delete suite.base;
      suite.cases = suite.cases.filter((c) => c.kind !== "pr-test");
      suite.expectations = `${runDir}/expectations.json`;
      suite.cases[0].expects = ["K1"];
      suite.cases[0].flows = ["F1"];
      suite.cases[1].expects = ["K2"];
    }, "label/runs/nobase");
    assert.ok(nobase.results, nobase.stderr || nobase.stdout);
    result = report((d) => { d.steps[2].artifact = ".runtime-e2e/label/runs/nobase"; });
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    const unproven = fs.readFileSync(file("report.md"), "utf8");
    assert.ok(unproven.includes("| K1: The label shows the new text | modified | prompt (`prompt`) | source | E2E-01 | FULL | — |"), unproven);
    assert.ok(unproven.includes("- K1: coverage FULL chỉ nghĩa là case pass"), unproven);

    // quality-code-check's surface scan is installed in this tree, so a run without a surface check is inconsistent.
    result = report((d) => {
      d.steps[0].checks = d.steps[0].checks.filter((c) => c.kind !== "surface");
    });
    assert.strictEqual(result.status, 2, result.stderr || result.stdout);
    assert.ok(result.stderr.includes("record a surface check"), result.stderr);

    // When the skill is installed, record SKIPPED with recommended or no-signal; MISSING only when not installed.
    result = report((d) => {
      d.steps.push({ skill: "security-performance-check", status: "SKIPPED", skip: "recommended", reason: "separateTests lists a performance signal" });
    });
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    assert.ok(fs.readFileSync(file("report.md"), "utf8").includes("security-performance-check đã cài nhưng chưa chạy"), result.stderr);
    assert.ok(!fs.readFileSync(file("report.md"), "utf8").includes("chưa được cài hoặc chưa chạy"));
    result = report((d) => {
      d.separateTests = [];
      d.steps.push({ skill: "security-performance-check", status: "SKIPPED", skip: "no-signal", reason: "no separateTests signals" });
    });
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    assert.ok(fs.readFileSync(file("report.md"), "utf8").includes("không có tín hiệu `Cần test riêng`"), result.stderr);
    // The skill is installed in this tree, so MISSING is inconsistent; the not-installed case has its own test.
    result = report((d) => {
      d.steps.push({ skill: "security-performance-check", status: "MISSING" });
    });
    assert.strictEqual(result.status, 2, result.stderr || result.stdout);
    assert.ok(result.stderr.includes("is installed"), result.stderr);
    // SKIPPED with no-human / not-applicable keeps the prior "chưa được cài hoặc chưa chạy" limit note.
    result = report((d) => {
      d.steps.push({ skill: "security-performance-check", status: "SKIPPED", skip: "no-human", reason: "headless run" });
    });
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    assert.ok(fs.readFileSync(file("report.md"), "utf8").includes("chưa được cài hoặc chưa chạy"), result.stderr);
    result = report((d) => {
      d.steps.push({ skill: "security-performance-check", status: "SKIPPED", skip: "not-applicable", reason: "out of scope" });
    });
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    assert.ok(fs.readFileSync(file("report.md"), "utf8").includes("chưa được cài hoặc chưa chạy"), result.stderr);
    result = report((d) => {
      d.separateTests = [];
      d.steps.push({ skill: "security-performance-check", status: "SKIPPED", skip: "recommended", reason: "wrong pairing" });
    });
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("skip recommended requires nonempty separateTests"), result.stderr);
    result = report((d) => {
      d.steps.push({ skill: "security-performance-check", status: "SKIPPED", skip: "no-signal", reason: "wrong pairing" });
    });
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("skip no-signal requires empty separateTests"), result.stderr);

    // Lint failures do not stop the run; a failed build skips runtime and must be recorded that way.
    result = report((d) => { d.steps[0].checks[1].exit = 1; });
    assert.strictEqual(result.status, 1);
    assert.deepStrictEqual(read("status.json").sections, [{ status: "FAILED", reason: "kiểm tra tĩnh lỗi: lint" }]);
    result = report((d) => { d.steps[0].checks[0].exit = 2; });
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("SKIPPED with skip build-failed"), result.stderr);
    result = report((d) => { d.steps[0].checks[0].exit = 2; d.steps[2] = { skill: "runtime-e2e-test", status: "SKIPPED", skip: "build-failed", reason: "build exit 2" }; });
    assert.strictEqual(result.status, 1);
    assert.strictEqual(read("status.json").overall, "FAILED");

    // A required step that did not run proves nothing.
    result = report((d) => { d.steps[2] = { skill: "runtime-e2e-test", status: "SKIPPED", skip: "not-applicable", reason: "no runtime surface" }; });
    assert.strictEqual(result.status, 1);
    assert.deepStrictEqual(read("status.json").sections, [{ status: "NEEDS_REVIEW", reason: "runtime-e2e-test không chạy: no runtime surface" }]);

    // A required skill left out or missing never passes silently.
    result = report((d) => { d.steps.splice(1, 1); });
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("review-pr is required"), result.stderr);
    result = report((d) => { d.steps[1] = { skill: "review-pr", status: "MISSING" }; });
    assert.strictEqual(result.status, 1, result.stderr);
    assert.strictEqual(read("status.json").overall, "BLOCKED");

    // The review handoff must match its own findings and the reviewed head.
    writeJson(file("review.json"), { ...review, status: "Chưa thể merge — cần sửa" });
    result = report();
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("has no finding behind it"), result.stderr);
    writeJson(file("review.json"), { ...review, status: "Chưa thể kết luận — cần quyết định", findings: [{ id: "PR-01", kind: "decide", kRefs: ["K1"] }] });
    result = report();
    assert.strictEqual(read("status.json").overall, "NEEDS_REVIEW");
    writeJson(file("review.json"), { ...review, headSha: fixture.base });
    result = report();
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("review again"), result.stderr);
    writeJson(file("review.json"), review);

    // A run against another expectation list is inconsistent.
    const third = [...items, { ...items[0], id: "K3", statement: "A third behavior" }];
    writeJson(file("expectations.json"), { schema: "validate-change/expectations@1", items: third });
    result = report();
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("ran against a different expectation list"), result.stderr);
    // The runtime tool refuses a K that no case names unless the suite says why; the report lists the reason as a limit.
    const linked = (uncovered) => (suite) => {
      suite.cases = suite.cases.filter((c) => c.kind !== "pr-test");
      suite.expectations = `${runDir}/expectations.json`;
      suite.cases[0].expects = ["K1"];
      suite.cases[1].expects = ["K2"];
      if (uncovered) suite.notCovered = uncovered;
    };
    const gap = fixture.tool(linked(), ["validate"]);
    assert.notStrictEqual(gap.status, 0, gap.stdout);
    assert.ok(gap.stderr.includes("K3 without a case"), gap.stderr);
    // A K that lost a conflict the human resolved needs neither a case nor a notCovered entry.
    writeJson(file("expectations.json"), { schema: "validate-change/expectations@1", items: third, conflicts: [{ id: "C1", items: ["K1", "K3"], resolution: "K1" }] });
    const lost = fixture.tool(linked(), ["validate"]);
    assert.strictEqual(lost.status, 0, lost.stderr);
    writeJson(file("expectations.json"), { schema: "validate-change/expectations@1", items: third });
    const reason = [{ k: "K3", reason: "needs a data set the local stack cannot load" }];
    const listed = fixture.tool(linked(reason), ["validate"]);
    assert.strictEqual(listed.status, 0, listed.stderr);
    assert.ok(listed.stdout.includes("Expectations without a case: K3 (needs a data set the local stack cannot load)"), listed.stdout);
    const declared = fixture.run(linked(reason), "label/runs/declared");
    assert.strictEqual(declared.status, 0, declared.stderr || declared.stdout);
    result = report((d) => { d.steps[2].artifact = ".runtime-e2e/label/runs/declared"; });
    assert.strictEqual(result.status, 1, result.stderr);
    assert.ok(read("status.json").sections.some((s) => s.reason.includes("chưa được chứng minh đủ ở runtime: K3")));
    assert.ok(fs.readFileSync(file("report.md"), "utf8").includes("- K3: không có case runtime; lý do: needs a data set the local stack cannot load"));
    // A K that needs another server configuration runs in an extra suite; the report counts its cases and drops the gap.
    const extra = fixture.run((suite) => {
      suite.cases = suite.cases.filter((c) => c.kind !== "pr-test");
      delete suite.cases[1].expects;
      suite.expectations = `${runDir}/expectations.json`;
      suite.cases[0].expects = ["K3"];
      suite.notCovered = [{ k: "K1", reason: "covered by the main suite" }, { k: "K2", reason: "covered by the main suite" }];
    }, "label/runs/extra");
    assert.strictEqual(extra.status, 0, extra.stderr || extra.stdout);
    result = report((d) => { d.steps[2].artifact = ".runtime-e2e/label/runs/declared"; d.steps[2].extraArtifacts = [".runtime-e2e/label/runs/extra"]; });
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    assert.strictEqual(read("status.json").overall, "PASSED");
    assert.ok(!fs.readFileSync(file("report.md"), "utf8").includes("không có case runtime"));
    assert.ok(fs.readFileSync(file("report.md"), "utf8").includes("- extra/E2E-01: PASS"));
    result = report((d) => { d.steps[1].extraArtifacts = [".runtime-e2e/label/runs/extra"]; });
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("extraArtifacts lists further runtime bundles"), result.stderr);
    writeJson(file("expectations.json"), { schema: "validate-change/expectations@1", items });

    // An expectation whose case fails is reported as failed, not again as unproven.
    fixture.writeCases([
      { title: "[E2E-01] shows the new label", expect: "something else" },
      { title: "[E2E-02] label endpoint responds", expect: "*" },
    ]);
    const failing = fixture.run((suite) => {
      suite.cases = suite.cases.filter((c) => c.kind !== "pr-test");
      suite.expectations = `${runDir}/expectations.json`;
      suite.cases[0].expects = ["K1"];
      suite.cases[0].flows = ["F1"];
      suite.cases[1].expects = ["K2"];
    }, "label/runs/failing");
    assert.strictEqual(failing.status, 1, failing.stderr || failing.stdout);
    result = report((d) => { d.steps[2].artifact = ".runtime-e2e/label/runs/failing"; });
    assert.strictEqual(result.status, 1, result.stderr);
    assert.strictEqual(read("status.json").overall, "FAILED");
    assert.ok(!read("status.json").sections.some((s) => s.reason.includes("chưa được chứng minh đủ")), JSON.stringify(read("status.json").sections));
    assert.ok(fs.readFileSync(file("report.md"), "utf8").includes("| E2E-01 | FAILED |"));
    fixture.writeCases([
      { title: "[E2E-01] shows the new label", expect: "new" },
      { title: "[E2E-02] label endpoint responds", expect: "*" },
    ]);

    // A sweep difference passes only on a route that a passing case for a confirmed expectation covers.
    const capture = (text, errors = []) => ({ routes: [{ route: "/label", text, requests: ["GET /api/label 200"], consoleErrors: errors, screenshot: "label-shot" }] });
    const sweptCases = (headErrors) => fixture.writeCases([
      { title: "[E2E-01] shows the new label", expect: "new" },
      { title: "[E2E-02] label endpoint responds", expect: "*" },
      { title: "[SWEEP-1] key routes", expect: "*", sweep: { base: capture("Label\nold"), head: capture("Label\nnew", headErrors) }, png: { base: png(4, 3), head: png(4, 3, [[1, 2]]) } },
    ]);
    sweptCases();
    fs.writeFileSync(path.join(root, "docs/testing/active/label.md"), runtimePlan(["E2E-01", "E2E-02", "SWEEP-1"]));
    const swept = (intentRoute, name) => fixture.run((suite) => {
      suite.cases = suite.cases.filter((c) => c.kind !== "pr-test");
      suite.expectations = `${runDir}/expectations.json`;
      suite.cases[0].expects = ["K1"];
      suite.cases[0].flows = ["F1"];
      suite.cases[0].routes = [intentRoute];
      suite.cases[1].expects = ["K2"];
      suite.cases[1].routes = ["/label"];
      suite.cases.push({ id: "SWEEP-1", kind: "sweep", classification: "invariant", routes: ["/label"] });
      suite.regression = { sources: ["."], routes: [{ route: "/label", file: "app.txt" }, { route: "/elsewhere", file: "unit.py" }], shared: [], fanIn: 3, budget: 2 };
    }, name);
    assert.strictEqual(swept("/label", "label/runs/swept").status, 1);
    result = report((d) => { d.steps[2].artifact = ".runtime-e2e/label/runs/swept"; });
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    assert.strictEqual(read("status.json").overall, "PASSED");
    assert.ok(fs.readFileSync(file("report.md"), "utf8").includes("- Ghi chú: Sweep khác base ở `/label` (text, screenshot); trang này có case pass cho kỳ vọng đã xác nhận (E2E-01)."));
    // Covered only by the unconfirmed assumption K2, the difference stays for the human.
    assert.strictEqual(swept("/elsewhere", "label/runs/swept-other").status, 1);
    result = report((d) => { d.steps[2].artifact = ".runtime-e2e/label/runs/swept-other"; });
    assert.strictEqual(result.status, 1, result.stderr || result.stdout);
    assert.deepStrictEqual(read("status.json").sections.map((x) => x.status), ["NEEDS_REVIEW"]);
    assert.ok(read("status.json").sections[0].reason.includes("sweep differences needing review: /label"));
    // A new console error on the page is never accepted, even on a covered route.
    sweptCases(["TypeError: x"]);
    assert.strictEqual(swept("/label", "label/runs/swept-error").status, 1);
    result = report((d) => { d.steps[2].artifact = ".runtime-e2e/label/runs/swept-error"; });
    assert.strictEqual(result.status, 1, result.stderr || result.stdout);
    assert.strictEqual(read("status.json").overall, "NEEDS_REVIEW");
    fixture.writeCases([
      { title: "[E2E-01] shows the new label", expect: "new" },
      { title: "[E2E-02] label endpoint responds", expect: "*" },
    ]);
    fs.writeFileSync(path.join(root, "docs/testing/active/label.md"), runtimePlan(["E2E-01", "E2E-02"]));

    // Expectations edited after the risk step can add a gate, and an unconfirmed agent-intent item needs a question.
    const agentOnly = items.map((i) => ({ ...i, change: "added", source: "agent-intent", sourceRef: "pr-description", confirmed: "none", quote: undefined, default: undefined }));
    writeJson(file("expectations.json"), { schema: "validate-change/expectations@1", items: agentOnly });
    result = report();
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("records no answer"), result.stderr);
    const waived = (d) => { d.gate.override = "never"; };
    result = report(waived);
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("need a human question: K1, K2"), result.stderr);
    writeJson(file("review.json"), { ...review, questions: [{ kRef: "K1", question: "Is this wanted?" }, { kRef: "K2", question: "And this?" }] });
    result = report(waived);
    assert.strictEqual(result.status, 1, result.stderr);
    assert.ok(fs.readFileSync(file("report.md"), "utf8").startsWith("# Validate change — label change\n\n**Ý định chưa được human xác nhận.**"));
    assert.deepStrictEqual([read("status.json").gate, read("status.json").overall], ["WAIVED", "NEEDS_REVIEW"]);
    writeJson(file("review.json"), review);
    writeJson(file("expectations.json"), { schema: "validate-change/expectations@1", items });

    // risk.json is generated: a hand edit is refused.
    const riskData = read("risk.json");
    writeJson(file("risk.json"), { ...riskData, signals: [{ rule: "size", level: "advisory", what: "x", count: 1, hits: ["x"] }] });
    result = report();
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("instead of editing it"), result.stderr);
    writeJson(file("risk.json"), riskData);

    // A high-risk commit makes the earlier records stale, then requires the gate and the audit.
    fs.mkdirSync(path.join(root, "src/billing"), { recursive: true });
    fs.writeFileSync(path.join(root, "src/billing/charge.ts"), "export const total = price * 2;\n");
    spawnSync("git", ["add", "src/billing/charge.ts"], { cwd: root });
    spawnSync("git", ["commit", "-qm", "charge"], { cwd: root });
    result = report();
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("run risk again"), result.stderr);
    assert.strictEqual(validateChange(root, ["risk", run, "--base", fixture.base]).status, 0);
    assert.deepStrictEqual([read("risk.json").gate, read("risk.json").audit], ["required", "required"]);
    // The new file matches signal rows; run.json starts separateTests from risk.json.
    runFile.separateTests.push(...read("risk.json").separateTests);
    result = report();
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("records no answer"), result.stderr);
    result = report((d) => { d.gate.answer = "no-human"; });
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("skip no-human"), result.stderr);
    result = report((d) => {
      d.gate.answer = "no-human";
      d.steps = d.steps.map((s) => ({ skill: s.skill, status: "SKIPPED", skip: "no-human", reason: "headless run" }));
    });
    assert.strictEqual(result.status, 1);
    assert.strictEqual(read("status.json").overall, "NEEDS_HUMAN");
    result = report((d) => { d.gate.answer = "confirmed"; });
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("mark K2 confirmed: gate"), result.stderr);
    // An item added after the gate cannot be marked as confirmed there.
    const later = { id: "K3", statement: "Prices drop their cents", change: "added", source: "agent-intent", sourceRef: "pr-description", confirmed: "gate" };
    writeJson(file("expectations.json"), { schema: "validate-change/expectations@1", items: [items[0], { ...items[1], confirmed: "gate" }, later] });
    result = report((d) => { d.gate.answer = "confirmed"; });
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("K3 confirmed: gate, but the gate did not show them"), result.stderr);
    writeJson(file("expectations.json"), { schema: "validate-change/expectations@1", items: [items[0], { ...items[1], confirmed: "gate" }] });
    result = report((d) => { d.gate.override = "never"; d.gate.answer = null; });
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("no gate answer confirms them"), result.stderr);
    // The runtime bundle ran on the earlier head, so it no longer counts.
    const newHead = spawnSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).stdout.trim();
    writeJson(file("review.json"), { ...review, headSha: newHead });
    result = report((d) => { d.gate.answer = "confirmed"; });
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("run it again"), result.stderr);

    const rerun = fixture.run((suite) => {
      suite.cases = suite.cases.filter((c) => c.kind !== "pr-test");
      suite.expectations = `${runDir}/expectations.json`;
      suite.cases[0].expects = ["K1"];
      suite.cases[1].expects = ["K2"];
    }, "label/runs/two");
    assert.strictEqual(rerun.status, 0, rerun.stderr || rerun.stdout);
    const confirmed = (d) => { d.gate.answer = "confirmed"; d.steps[2].artifact = ".runtime-e2e/label/runs/two"; };
    result = report(confirmed);
    assert.strictEqual(result.status, 1);
    assert.deepStrictEqual(read("status.json").sections, [{ status: "NEEDS_REVIEW", reason: "change rủi ro cao nhưng audit độc lập chưa chạy" }]);

    assert.strictEqual(validateChange(root, ["audit-input", run]).status, 0);
    const input = read("audit-input.json");
    assert.deepStrictEqual(input.expectations.map((k) => k.id).sort(), ["K1", "K2"]);
    assert.ok(input.expectations.every((k) => Object.keys(k).join() === "id,statement"), "the auditor sees only the statements");
    const withAudit = (d) => { confirmed(d); d.steps.push({ skill: "audit", status: "RAN", artifact: `${runDir}/audit.json` }); };
    const verdict = (k, v, evidenceFile) => ({ k, verdict: v, reason: "read the observation", evidence: evidenceFile ? [{ file: evidenceFile, locator: "checks" }] : [] });
    writeJson(file("audit.json"), { schema: "validate-change/audit@1", verdicts: [verdict("K1", "SUPPORTED", "results.json"), verdict("K2", "SUPPORTED", "results.json")] });
    result = report(withAudit);
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    assert.ok(fs.readFileSync(file("report.md"), "utf8").includes("- Gate: CONFIRMED; rủi ro: money-path (high): src/billing/charge.ts; money-math (high)"));
    writeJson(file("audit.json"), { schema: "validate-change/audit@1", verdicts: [verdict("K1", "CONTRADICTED", "results.json"), verdict("K2", "MISSING")] });
    result = report(withAudit);
    assert.strictEqual(read("status.json").overall, "FAILED");
    writeJson(file("audit.json"), { schema: "validate-change/audit@1", verdicts: [verdict("K1", "SUPPORTED", "../../validate/review.json"), verdict("K2", "MISSING")] });
    result = report(withAudit);
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("inside the runtime bundle"), result.stderr);
    writeJson(file("audit.json"), { schema: "validate-change/audit@1", verdicts: [verdict("K1", "SUPPORTED")] });
    result = report(withAudit);
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("one verdict for every expectation item"), result.stderr);
    writeJson(file("audit.json"), { schema: "validate-change/audit@1", verdicts: [verdict("K1", "SUPPORTED"), verdict("K2", "MISSING")] });
    result = report(withAudit);
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("SUPPORTED cites the evidence it rests on"), result.stderr);
    // Evidence from an extra bundle names it; an unknown bundle is refused.
    const twoExtra = fixture.run((suite) => {
      suite.cases = suite.cases.filter((c) => c.kind !== "pr-test");
      suite.expectations = `${runDir}/expectations.json`;
      delete suite.cases[0].expects;
      suite.cases[1].expects = ["K2"];
      suite.notCovered = [{ k: "K1", reason: "covered by the main suite" }];
    }, "label/runs/two-extra");
    assert.strictEqual(twoExtra.status, 0, twoExtra.stderr || twoExtra.stdout);
    const withExtra = (d) => { withAudit(d); d.steps[2].extraArtifacts = [".runtime-e2e/label/runs/two-extra"]; };
    const fromExtra = (bundle) => ({ ...verdict("K2", "SUPPORTED", "results.json"), evidence: [{ bundle, file: "results.json", locator: "cases" }] });
    writeJson(file("audit.json"), { schema: "validate-change/audit@1", verdicts: [verdict("K1", "SUPPORTED", "results.json"), fromExtra(".runtime-e2e/label/runs/two-extra")] });
    result = report(withExtra);
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    writeJson(file("audit.json"), { schema: "validate-change/audit@1", verdicts: [verdict("K1", "SUPPORTED", "results.json"), fromExtra(".runtime-e2e/label/runs/other")] });
    result = report(withExtra);
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("inside the runtime bundle"), result.stderr);
    // A malformed file is reported as inconsistent, not as a crash.
    writeJson(file("audit.json"), { schema: "validate-change/audit@1", verdicts: [{ verdict: "MISSING" }, verdict("K2", "MISSING")] });
    result = report(withAudit);
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.startsWith("Inconsistent:") && !result.stderr.includes("Traceback"), result.stderr);
  } finally {
    fixture.cleanup();
  }
});

test("validate-change is a manual command and the composite contracts reach review-pr and runtime-e2e-test", () => {
  const skill = fs.readFileSync(path.join(SOURCE_ROOT, "skills/validate-change/SKILL.md"), "utf8");
  assert.ok(skill.includes("disable-model-invocation: true"));
  assert.ok(skill.includes("skip: recommended"));
  assert.ok(skill.includes("category `escaped-bug`"));
  assert.ok(skill.includes("security-signals.md") && skill.includes("performance-signals.md"));
  assert.ok(skill.includes("separateTests"));
  assert.ok(fs.readFileSync(path.join(SOURCE_ROOT, "skills/validate-change/agents/openai.yaml"), "utf8").includes("allow_implicit_invocation: false"));
  const review = fs.readFileSync(path.join(SOURCE_ROOT, "skills/review-pr/SKILL.md"), "utf8");
  assert.ok(review.includes("## Called From validate-change"));
  assert.ok(review.includes("Without that caller, never write the handoff"));
  assert.ok(fs.readFileSync(path.join(SOURCE_ROOT, "skills/runtime-e2e-test/SKILL.md"), "utf8").includes('"expects": ["K1"]'));
  assert.ok(fs.readFileSync(path.join(SOURCE_ROOT, "skills/validate-change/references/risk-rules.md"), "utf8").includes("security-performance-check"));

  const result = runCli(["--kit", "coding-standard", "--tool", "claude", "--bundle", "validate"]);
  try {
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    const skills = path.join(result.workspace, ".claude/skills");
    ["validate-change", "quality-code-check", "review-pr", "runtime-e2e-test", "security-performance-check", "record-workflow-friction"].forEach((id) => assert.ok(fs.existsSync(path.join(skills, id, "SKILL.md")), id));
    // The composite finds the runtime tool beside it, so an installed run can verify its bundle.
    assert.ok(fs.existsSync(path.join(skills, "validate-change/scripts/validate_change.py")));
    assert.ok(fs.existsSync(path.join(skills, "validate-change/references/risk-rules.md")));
    assert.ok(fs.existsSync(path.join(skills, "validate-change/scripts/../../runtime-e2e-test/scripts/evidence.py")));
    assert.ok(fs.existsSync(path.join(skills, "security-performance-check/references/security-signals.md")));
    assert.ok(fs.existsSync(path.join(skills, "security-performance-check/references/performance-signals.md")));
  } finally {
    result.cleanup();
  }
});

test("install and update skip Python bytecode caches in skill sources", () => {
  const fixture = createCliFixture(({ sourceRoot }) => {
    const cache = path.join(sourceRoot, "skills/validate-change/scripts/__pycache__");
    fs.mkdirSync(cache, { recursive: true });
    fs.writeFileSync(path.join(cache, "validate_change.cpython-313.pyc"), "bytecode");
    fs.writeFileSync(path.join(sourceRoot, "skills/validate-change/scripts/stray.pyc"), "bytecode");
  });
  try {
    const skill = path.join(fixture.workspace, ".claude/skills/validate-change/scripts");
    const install = fixture.run(["--kit", "coding-standard", "--tool", "claude", "--bundle", "validate"]);
    assert.strictEqual(install.status, 0, install.stderr || install.stdout);
    assert.ok(fs.existsSync(path.join(skill, "validate_change.py")));
    assert.ok(!fs.existsSync(path.join(skill, "__pycache__")), "install copied __pycache__");
    assert.ok(!fs.existsSync(path.join(skill, "stray.pyc")), "install copied a .pyc file");
    assert.ok(!fs.readFileSync(fixture.statePath, "utf8").includes(".pyc"), "state tracks a .pyc file");

    const update = fixture.run(["update", "--apply"]);
    assert.strictEqual(update.status, 0, update.stderr || update.stdout);
    assert.ok(!fs.existsSync(path.join(skill, "__pycache__")), "update copied __pycache__");
    assert.ok(!fs.existsSync(path.join(skill, "stray.pyc")), "update copied a .pyc file");
  } finally {
    fixture.cleanup();
  }
});

test("record-workflow-friction records escaped-bug with escape_class and update_target, without editing the target", () => {
  const skill = fs.readFileSync(path.join(SOURCE_ROOT, "skills/record-workflow-friction/SKILL.md"), "utf8");
  assert.ok(skill.includes("`escaped-bug`"));
  assert.ok(skill.includes("## Escape Analysis (Unverified)"));
  assert.ok(skill.includes("Do not edit `update_target`"));
  [
    "validate_run",
    "validate_status",
    "found_by",
    "escape_class",
    "update_target",
    "upstream_candidate",
  ].forEach((field) => assert.ok(skill.includes(field), field));
  const classes = {
    "regression-miss": "runtime-e2e-test/references/project-runtime.md",
    "edge-case-miss": "runtime-e2e-test/references/blind-spots.md",
    "security-performance-miss": "security-performance-check/references/security-signals.md",
    "evidence-gap": "scripts/evidence.py",
    "surface-miss": "quality-code-check/references/surface-rules.md",
    "intent-miss": "upstream_candidate: yes",
    "ci-miss": ".github/workflows/",
    "unknown": "none",
  };
  Object.entries(classes).forEach(([escapeClass, targetHint]) => {
    assert.ok(skill.includes(escapeClass), escapeClass);
    assert.ok(skill.includes(targetHint), `${escapeClass} -> ${targetHint}`);
  });
  assert.ok(skill.includes("performance-signals.md"));
  assert.ok(skill.includes("a CI check could have caught"), "description covers a bug a CI check could have caught");
  const observationsReadme = fs.readFileSync(path.join(SOURCE_ROOT, "docs/evaluation/observations/README.md"), "utf8");
  assert.ok(observationsReadme.includes("escaped-bug"));
  assert.ok(observationsReadme.includes("escape_class"));
  assert.ok(observationsReadme.includes("update_target"));
  assert.ok(observationsReadme.includes("ci-miss"));

  const { skillIds } = resolveSkills({
    sourceRoot: SOURCE_ROOT,
    kitId: "coding-standard",
    extraBundles: ["validate"],
  });
  assert.ok(skillIds.includes("record-workflow-friction"));
});

test("senior-code-review is a manual, report-only command independent of learning", () => {
  const skill = fs.readFileSync(path.join(SOURCE_ROOT, "skills/senior-code-review/SKILL.md"), "utf8");
  assert.ok(skill.includes("disable-model-invocation: true"));
  assert.ok(skill.includes("disallowed-tools: Edit"));
  assert.ok(skill.includes("never read `docs/learning/`"));
  assert.ok(skill.includes("never let this review feed a learning assessment"));
  assert.ok(skill.includes("Do not produce a merge status"));
  assert.ok(skill.includes("at most **10 findings**"));
  for (const label of ["`blocker`", "`major`", "`minor`", "`nit`", "`preference`", "`verified`", "`suspected`", "`Sửa ngay`", "`Để sau`"]) {
    assert.ok(skill.includes(label), label);
  }
  for (const other of ["`review-pr`", "`quality-code-check`", "`security-performance-check`"]) {
    assert.ok(skill.includes(other), other);
  }
  const order = ["**Context.**", "**Approach.**", "**Hard-to-reverse decisions.**", "**Correctness.**", "**Internal design.**", "**Operability and tests.**", "**Details.**"];
  order.reduce((last, step) => {
    const index = skill.indexOf(step);
    assert.ok(index > last, step);
    return index;
  }, -1);
  for (const heading of ["## Quyết định ngầm", "## Câu hỏi cho tác giả", "## Điểm làm tốt", "## Nguyên lý nên học"]) {
    assert.ok(skill.includes(heading), heading);
  }
  const catalog = fs.readFileSync(path.join(SOURCE_ROOT, "skills/senior-code-review/references/review-catalog.md"), "utf8");
  assert.ok(catalog.includes("Type and contract modeling"));
  assert.ok(catalog.includes("## Frontend checklist"));
  assert.ok(fs.readFileSync(path.join(SOURCE_ROOT, "skills/senior-code-review/agents/openai.yaml"), "utf8").includes("allow_implicit_invocation: false"));
  assert.ok(fs.readFileSync(path.join(SOURCE_ROOT, "skills/learning-workflow/SKILL.md"), "utf8").includes("`/senior-code-review`"));
  assert.ok(fs.readFileSync(path.join(SOURCE_ROOT, "README.md"), "utf8").includes("| `senior-review` | `senior-code-review` |"));

  const { skillIds } = resolveSkills({
    sourceRoot: SOURCE_ROOT,
    kitId: "coding-standard",
    extraBundles: ["senior-review"],
  });
  assert.deepStrictEqual(skillIds, ["senior-code-review"]);
});

const CHECK_FINDINGS = path.join(SOURCE_ROOT, "skills/security-performance-check/scripts/check_findings.py");
const SECURITY_SIGNALS = path.join(SOURCE_ROOT, "skills/security-performance-check/references/security-signals.md");
const PERFORMANCE_SIGNALS = path.join(SOURCE_ROOT, "skills/security-performance-check/references/performance-signals.md");
const EMPTY_BODY_HASH = "sha256:e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

function checkFindings(args, cwd = SOURCE_ROOT) {
  return spawnSync("python3", ["-B", CHECK_FINDINGS, ...args], { cwd, encoding: "utf8" });
}

// Every security row loads; a summary lists all of them with one coverage reason each.
function securityRowIds() {
  const result = checkFindings(["signals", "--all-always"]);
  assert.strictEqual(result.status, 0, result.stderr || result.stdout);
  return JSON.parse(result.stdout).signals_loaded.map((s) => s.id);
}

function allSecurityRows(hints = {}) {
  return securityRowIds().map((id) => ({ id, file: "references/security-signals.md", matched_paths: hints[id] || [] }));
}

function rowReasons(applies = {}) {
  return securityRowIds().map((id) => (applies[id]
    ? { signal_id: id, decision: "applies", reason: applies[id] }
    : { signal_id: id, decision: "skipped", reason: "the diff has no code with this behavior" }));
}

// Replace the path-hint and/or content-hint cell of one signal row (security: cells 2/3, performance: 7/8).
function editSignalRow(doc, id, { paths, content }, track = "security") {
  const [pathCell, contentCell] = track === "performance" ? [7, 8] : [2, 3];
  let changed = false;
  const out = doc.split("\n").map((line) => {
    if (!line.startsWith(`| \`${id}\` |`)) return line;
    const parts = line.split(" | ");
    if (paths !== undefined) parts[pathCell] = paths;
    if (content !== undefined) parts[contentCell] = content;
    changed = true;
    return parts.join(" | ");
  }).join("\n");
  assert.ok(changed, `signal row ${id} not found`);
  return out;
}

// A HAR as a collector writes it: creator plus real per-request start times.
function recordedHar(urls) {
  return {
    log: {
      version: "1.2",
      creator: { name: "Playwright", version: "1.48.0" },
      entries: urls.map((url, i) => ({
        startedDateTime: new Date(Date.UTC(2026, 0, 1, 0, 0, 0, 100 * (i + 1))).toISOString(),
        time: 10,
        request: { method: "GET", url },
        response: { status: 200, content: { size: 2, mimeType: "application/json", text: "{}" } },
      })),
    },
  };
}

test("security-performance-check is a manual command and the JSON checker validates findings and summaries", () => {
  const skill = fs.readFileSync(path.join(SOURCE_ROOT, "skills/security-performance-check/SKILL.md"), "utf8");
  assert.ok(skill.includes("disable-model-invocation: true"));
  assert.ok(skill.includes("disallowed-tools: Edit"));
  assert.ok(skill.includes("## Performance flow"));
  assert.ok(skill.includes("Noise floor"));
  assert.ok(!skill.includes("performance track is not available yet"));
  assert.ok(skill.includes("use placeholders only"));
  assert.ok(skill.includes("Every security row loads on every security run"));
  assert.ok(skill.includes("never decide whether a row loads"));
  assert.ok(skill.includes("performance_scope"));
  assert.ok(skill.includes("never a hypothesis"));
  assert.ok(skill.includes("check_findings.py redact"));
  assert.ok(skill.includes("no `validator` field") || skill.includes("no validator field"));
  assert.ok(skill.includes("scan-bodies"));
  assert.ok(skill.includes("evidence-contract.md"));
  assert.ok(skill.includes("background-requests"));
  assert.ok(fs.readFileSync(path.join(SOURCE_ROOT, "skills/security-performance-check/agents/openai.yaml"), "utf8").includes("allow_implicit_invocation: false"));
  assert.ok(fs.existsSync(path.join(SOURCE_ROOT, "skills/security-performance-check/references/evidence-contract.md")));
  const signalsDoc = fs.readFileSync(SECURITY_SIGNALS, "utf8");
  assert.ok(signalsDoc.includes("Every row loads on every security run, in any language or framework."));
  assert.ok(!signalsDoc.includes("loads only when a changed path matches"));
  assert.ok(!signalsDoc.includes("when the agent tags the area"));
  assert.ok(signalsDoc.includes("`**/server/**`"));
  for (const sink of ["dangerouslySetInnerHTML", "v-html", "mark_safe", "html_safe", "{!!", "@Html.Raw", "th:utext", "template.HTML"]) {
    assert.ok(signalsDoc.includes(sink), sink);
  }
  // Path hints carry no extension lists, so no stack is left out.
  assert.ok(!/\*\.\{[a-z,]+\}/.test(signalsDoc), "security-signals.md still lists file extensions");
  const perfDoc = fs.readFileSync(PERFORMANCE_SIGNALS, "utf8");
  assert.ok(perfDoc.includes("`background-requests`"));
  assert.ok(perfDoc.includes("15 seconds") || perfDoc.includes("**15 seconds**"));
  assert.ok(perfDoc.includes("`api-only`") && perfDoc.includes("`cli`, `mobile`, `library`"));
  assert.ok(!/\*\.\{[a-z,]+\}/.test(perfDoc), "performance-signals.md still lists file extensions");
  const runtime = fs.readFileSync(path.join(SOURCE_ROOT, "skills/runtime-e2e-test/references/project-runtime.md"), "utf8");
  assert.ok(runtime.includes("## Security and performance probes"));
  assert.ok(runtime.includes("Allowed hosts:"));
  assert.ok(runtime.includes("Probe budget:"));

  const { skillIds } = resolveSkills({
    sourceRoot: SOURCE_ROOT,
    kitId: "coding-standard",
    extraBundles: ["security-performance"],
  });
  assert.deepStrictEqual(skillIds, ["security-performance-check"]);

  const runDir = fs.mkdtempSync(path.join(os.tmpdir(), "spc-run-"));
  const SPC_TARGET_SHAS = {
    base_sha: "9fceb02d0ae598e95dc970b74767f19372d61af8",
    head_sha: "e83c5163316f89bfbde7d9ab23ca2e25604af290",
  };
  try {
    const accessReq = {
      role: "user-b", method: "GET", url: "/api/orders/1", status: 200, length: 0, body_hash: EMPTY_BODY_HASH,
      expected_access: "deny", observed_access: "allow", access_verdict: "bypassed", caller_authorized: false,
    };
    const finding = {
      schema: "security-performance-check/finding@1",
      track: "security",
      signal_id: "object-id-access",
      file: "src/orders/get.ts",
      line: 42,
      cwe: "CWE-639",
      severity: "high",
      status: "exploited",
      introduced: true,
      introduced_reason: "the order route does not exist on base (404)",
      roles_tested: ["user-a", "user-b"],
      requests: [accessReq],
      repro_curl: "curl -s -H 'Cookie: <redacted>' http://127.0.0.1:3000/api/orders/1",
      evidence: { har_path: "finding-1.har", screenshot: null },
      validator: "agent",
    };
    const summary = {
      schema: "security-performance-check/summary@1",
      track: "security",
      target: { label: "PR #1", ...SPC_TARGET_SHAS },
      signals_loaded: allSecurityRows({ "object-id-access": ["src/orders/get.ts"] }),
      coverage: [
        { path: "src/orders/get.ts", in_scope: true, notes: "" },
        ...rowReasons({ "object-id-access": "GET handler loads an order by the id path parameter" }),
      ],
      probes: [{ signal_id: "object-id-access", validator: "agent", outcome: "exploited", finding: "finding-1.json" }],
      conditions: { host: "http://127.0.0.1:3000" },
      body_scan: { ran: true, hars: ["finding-1.har"], hit_count: 0 },
      budgets: { probes: { used: 1, limit: 20 } },
      limits: ["Not a penetration test, dependency CVE audit, or load test."],
    };
    writeJson(path.join(runDir, "finding-1.har"), {
      log: {
        version: "1.2",
        entries: [{
          request: { method: "GET", url: "http://127.0.0.1:3000/api/orders/1" },
          response: { status: 200, content: { size: 0, mimeType: "application/json", text: "" } },
        }],
      },
    });
    writeJson(path.join(runDir, "finding-1.json"), finding);
    writeJson(path.join(runDir, "summary.json"), summary);
    let result = checkFindings(["run", runDir]);
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    assert.ok(result.stdout.includes("1 exploited finding"));

    // A row without a coverage reason is rejected.
    const reasonless = { ...summary, coverage: summary.coverage.filter((c) => c.signal_id !== "markup-render") };
    writeJson(path.join(runDir, "summary.json"), reasonless);
    result = checkFindings(["run", runDir]);
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("markup-render"), result.stderr);
    writeJson(path.join(runDir, "summary.json"), summary);

    result = checkFindings(["finding", path.join(runDir, "finding-1.json")]);
    assert.strictEqual(result.status, 0, result.stderr);

    // Non-object top-level JSON must be Inconsistent (exit 2), not an AttributeError traceback.
    const badFinding = path.join(runDir, "bad-finding.json");
    const badSummary = path.join(runDir, "bad-summary.json");
    fs.writeFileSync(badFinding, "[]\n");
    fs.writeFileSync(badSummary, "[]\n");
    result = checkFindings(["finding", badFinding]);
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("Inconsistent:"), result.stderr);
    assert.ok(result.stderr.includes("must be an object"), result.stderr);
    assert.ok(!result.stderr.includes("AttributeError"), result.stderr);
    result = checkFindings(["summary", badSummary]);
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("must be an object"), result.stderr);

    // Redaction: real Cookie / Authorization values are rejected; placeholders pass.
    finding.repro_curl = "curl -s -H 'Cookie: session=abc123' http://127.0.0.1:3000/api/orders/1";
    writeJson(path.join(runDir, "finding-1.json"), finding);
    result = checkFindings(["finding", path.join(runDir, "finding-1.json")]);
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("placeholder"), result.stderr);
    finding.repro_curl = "curl -s -H 'Authorization: Bearer eyJhbGciOi' http://127.0.0.1:3000/api/orders/1";
    writeJson(path.join(runDir, "finding-1.json"), finding);
    result = checkFindings(["finding", path.join(runDir, "finding-1.json")]);
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("placeholder"), result.stderr);
    finding.repro_curl = "curl -s -H 'Authorization: Bearer $TOKEN' http://127.0.0.1:3000/api/orders/1";
    finding.requests = [{
      ...accessReq,
      headers: { Cookie: "<redacted>", Authorization: "REDACTED" },
    }];
    writeJson(path.join(runDir, "finding-1.json"), finding);
    result = checkFindings(["finding", path.join(runDir, "finding-1.json")]);
    assert.strictEqual(result.status, 0, result.stderr);
    finding.requests[0].headers = { Cookie: "session=secret", Authorization: "***" };
    writeJson(path.join(runDir, "finding-1.json"), finding);
    result = checkFindings(["finding", path.join(runDir, "finding-1.json")]);
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("placeholder"), result.stderr);
    finding.requests = [{ ...accessReq }];
    finding.repro_curl = "curl -s -H 'Cookie: <redacted>' http://127.0.0.1:3000/api/orders/1";

    finding.status = "hypothesis";
    writeJson(path.join(runDir, "finding-1.json"), finding);
    result = checkFindings(["run", runDir]);
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("only exploited findings"), result.stderr);

    finding.status = "exploited";
    finding.severity = "critical";
    writeJson(path.join(runDir, "finding-1.json"), finding);
    result = checkFindings(["finding", path.join(runDir, "finding-1.json")]);
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("severity is one of"), result.stderr);

    summary.limits = ["Something else"];
    writeJson(path.join(runDir, "summary.json"), summary);
    result = checkFindings(["summary", path.join(runDir, "summary.json")]);
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("not a pen test"), result.stderr);

    const perfFinding = {
      schema: "security-performance-check/finding@1",
      track: "performance",
      signal_id: "request-count",
      file: "src/orders/list.tsx",
      line: 18,
      severity: "high",
      status: "exploited",
      introduced: true,
      metric: {
        class: "exact",
        aggregation: "count",
        unit: "requests",
        base: { median: 2, min: 2, max: 2, n: 1 },
        head: { median: 12, min: 12, max: 12, n: 1 },
        delta_pct: 500,
        threshold: "count <= base",
        effective_threshold: "count <= base",
        aa_spread: null,
        verdict: "fail",
      },
      evidence: {
        har_path: "finding-perf.har",
        base_har_path: "base-perf.har",
        screenshot: null,
        request_filter: { url_contains: "/api/orders" },
      },
      fix_hint: "Collapse per-row fetches into one list endpoint.",
    };
    writeJson(path.join(runDir, "finding-1.json"), perfFinding);
    const orderUrls = (n) => Array.from({ length: n }, (_, i) => `http://127.0.0.1:3000/api/orders/${i + 1}`);
    writeJson(path.join(runDir, "base-perf.har"), recordedHar(orderUrls(2)));
    writeJson(path.join(runDir, "finding-perf.har"), recordedHar(orderUrls(12)));
    fs.rmSync(path.join(runDir, "finding-1.har"));
    writeJson(path.join(runDir, "summary.json"), {
      schema: "security-performance-check/summary@1",
      track: "performance",
      target: { label: "PR #1", ...SPC_TARGET_SHAS },
      signals_loaded: [{ id: "request-count", file: "references/performance-signals.md", matched_paths: ["src/orders/list.tsx"] }],
      coverage: [{ path: "src/orders/list.tsx", in_scope: true, notes: "" }],
      performance_scope: { project_type: "web-ui", collectors: ["playwright"] },
      browser_metrics: Object.fromEntries(["lcp", "cls", "inp-tbt", "long-tasks"].map((id) => [id, {
        order: "interleaved", base: [100, 102, 101, 99, 100], head: [101, 100, 102, 100, 101], verdict: "pass",
      }])),
      conditions: { host: "http://127.0.0.1:3000", viewport: "1280x720" },
      limits: ["Not a penetration test, dependency CVE audit, or load test."],
    });
    result = checkFindings(["run", runDir]);
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    result = checkFindings(["har", "--recorded", path.join(runDir, "base-perf.har")]);
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);

    // The HAR count must equal the metric exactly.
    writeJson(path.join(runDir, "finding-perf.har"), recordedHar(orderUrls(11)));
    result = checkFindings(["run", runDir]);
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("must match exactly"), result.stderr);
    writeJson(path.join(runDir, "finding-perf.har"), recordedHar(orderUrls(12)));

    perfFinding.metric.verdict = "pass";
    writeJson(path.join(runDir, "finding-1.json"), perfFinding);
    result = checkFindings(["finding", path.join(runDir, "finding-1.json")]);
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("metric.verdict fail"), result.stderr);
  } finally {
    fs.rmSync(runDir, { recursive: true, force: true });
  }
});

test("performance threshold helper applies median, range, and A/A noise floor", () => {
  let result = checkFindings(["aggregate", "--values", "10,12,11,13,9", "--how", "median"]);
  assert.strictEqual(result.status, 0, result.stderr || result.stdout);
  const stats = JSON.parse(result.stdout);
  assert.strictEqual(stats.median, 11);
  assert.strictEqual(stats.min, 9);
  assert.strictEqual(stats.max, 13);
  assert.strictEqual(stats.n, 5);

  result = checkFindings([
    "threshold",
    "--expr", "count <= base",
    "--base", "2",
    "--head", "5",
    "--aggregation", "count",
  ]);
  assert.strictEqual(result.status, 0, result.stderr || result.stdout);
  assert.strictEqual(JSON.parse(result.stdout).verdict, "fail");

  result = checkFindings([
    "threshold",
    "--expr", "median < base*1.10",
    "--base", "100,102,98,101,99",
    "--head", "120,118,122,119,121",
    "--metric-class", "noisy",
    "--min-runs", "5",
  ]);
  assert.strictEqual(result.status, 0, result.stderr || result.stdout);
  assert.strictEqual(JSON.parse(result.stdout).verdict, "fail");

  result = checkFindings([
    "threshold",
    "--expr", "median < base*1.10",
    "--base", "100,100,100,100,100",
    "--head", "111,111,111,111,111",
    "--metric-class", "noisy",
    "--min-runs", "5",
    "--aa", "100,102,98,101,99:105,103,107,104,106",
    "--aa-multiplier", "2.5",
  ]);
  assert.strictEqual(result.status, 0, result.stderr || result.stdout);
  const aa = JSON.parse(result.stdout);
  assert.strictEqual(aa.verdict, "informational");
  assert.ok(aa.effective_factor > 1.1, JSON.stringify(aa));

  result = checkFindings([
    "threshold",
    "--expr", "median < base*1.10",
    "--base", "100,101",
    "--head", "110,111",
    "--metric-class", "noisy",
    "--min-runs", "5",
  ]);
  assert.strictEqual(result.status, 0, result.stderr || result.stdout);
  assert.strictEqual(JSON.parse(result.stdout).verdict, "inconclusive");

  // Finding 1: A/A side near 0 with base>=1 must not silently pass; excessive floor → inconclusive.
  result = checkFindings([
    "threshold",
    "--expr", "count <= base",
    "--base", "1,1,1,1,1",
    "--head", "3,3,3,3,3",
    "--metric-class", "noisy",
    "--min-runs", "5",
    "--aggregation", "count",
    "--aa", "0,0,0,0,0:1,1,1,1,1",
    "--aa-multiplier", "2.5",
  ]);
  assert.strictEqual(result.status, 0, result.stderr || result.stdout);
  const aaZero = JSON.parse(result.stdout);
  assert.strictEqual(aaZero.verdict, "inconclusive", JSON.stringify(aaZero));
  assert.ok(aaZero.reason && aaZero.reason.includes("A/A spread"), aaZero.reason);
  assert.ok(aaZero.aa_spread > 0, JSON.stringify(aaZero));

  // Finding 2: higher_better with a huge A/A spread is inconclusive (never a silent pass).
  result = checkFindings([
    "threshold",
    "--expr", "median > base*0.90",
    "--base", "100,100,100,100,100",
    "--head", "10,10,10,10,10",
    "--metric-class", "noisy",
    "--min-runs", "5",
    "--direction", "higher_better",
    "--aa", "100,100,100,100,100:200,200,200,200,200",
    "--aa-multiplier", "2.5",
  ]);
  assert.strictEqual(result.status, 0, result.stderr || result.stdout);
  const aaHigh = JSON.parse(result.stdout);
  assert.strictEqual(aaHigh.verdict, "inconclusive", JSON.stringify(aaHigh));
  assert.ok(aaHigh.reason && aaHigh.reason.includes("A/A spread"), aaHigh.reason);

  // Findings 4–5: --direction / --aggregation that conflict with the expression are rejected.
  result = checkFindings([
    "threshold",
    "--expr", "median < base*1.10",
    "--base", "100",
    "--head", "110",
    "--direction", "higher_better",
  ]);
  assert.strictEqual(result.status, 2);
  assert.ok(result.stderr.includes("conflicts with expression"), result.stderr);

  result = checkFindings([
    "threshold",
    "--expr", "median < base*1.10",
    "--base", "100",
    "--head", "110",
    "--aggregation", "max",
  ]);
  assert.strictEqual(result.status, 2);
  assert.ok(result.stderr.includes("conflicts with expression"), result.stderr);

  result = checkFindings(["threshold", "--expr", "not a threshold", "--base", "1", "--head", "2"]);
  assert.strictEqual(result.status, 2);
  assert.ok(result.stderr.includes("threshold grammar invalid"), result.stderr);

  // Relative threshold with base 0: equal samples pass; head > 0 fails.
  result = checkFindings([
    "threshold",
    "--expr", "median < base*1.10",
    "--base", "0",
    "--head", "0",
  ]);
  assert.strictEqual(result.status, 0, result.stderr || result.stdout);
  assert.strictEqual(JSON.parse(result.stdout).verdict, "pass");

  result = checkFindings([
    "threshold",
    "--expr", "median < base*1.10",
    "--base", "0",
    "--head", "2",
  ]);
  assert.strictEqual(result.status, 0, result.stderr || result.stdout);
  assert.strictEqual(JSON.parse(result.stdout).verdict, "fail");
});

test("editing security-signals.md changes hints, never loading, and survives update --apply", () => {
  const allIds = securityRowIds();
  const before = checkFindings(["signals", "--signals", SECURITY_SIGNALS, "--paths", "src/api/orders.ts"]);
  assert.strictEqual(before.status, 0, before.stderr || before.stdout);
  const beforeLoaded = JSON.parse(before.stdout).signals_loaded;
  assert.deepStrictEqual(beforeLoaded.map((s) => s.id), allIds);
  const hinted = (loaded, id) => loaded.find((s) => s.id === id).matched_paths.length > 0;
  assert.ok(hinted(beforeLoaded, "authz-route"), before.stdout);
  assert.ok(hinted(beforeLoaded, "object-id-access"), before.stdout);
  assert.ok(hinted(beforeLoaded, "sensitive-response"), before.stdout);
  // A docs-only change still loads every row; it just hints none.
  const docsOnly = checkFindings(["signals", "--signals", SECURITY_SIGNALS, "--paths", "README.md"]);
  assert.strictEqual(docsOnly.status, 0, docsOnly.stderr || docsOnly.stdout);
  const docsLoaded = JSON.parse(docsOnly.stdout).signals_loaded;
  assert.deepStrictEqual(docsLoaded.map((s) => s.id), allIds);
  assert.ok(docsLoaded.every((s) => s.matched_paths.length === 0), docsOnly.stdout);

  const editedCopy = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "spc-signals-")), "security-signals.md");
  const original = fs.readFileSync(SECURITY_SIGNALS, "utf8");
  // Narrow sensitive-response's path hints; leave SKILL.md untouched.
  const edited = editSignalRow(original, "sensitive-response", { paths: "`**/serializers/**`" });
  assert.ok(edited !== original, "fixture edit must change the signal row");
  fs.writeFileSync(editedCopy, edited);
  const after = checkFindings(["signals", "--signals", editedCopy, "--paths", "src/api/orders.ts"]);
  assert.strictEqual(after.status, 0, after.stderr || after.stdout);
  const afterLoaded = JSON.parse(after.stdout).signals_loaded;
  assert.deepStrictEqual(afterLoaded.map((s) => s.id), allIds);
  assert.ok(hinted(afterLoaded, "authz-route"), after.stdout);
  assert.ok(!hinted(afterLoaded, "sensitive-response"), after.stdout);

  const fixture = createUpdateFixture("claude");
  try {
    const install = fixture.run(["--kit", "coding-standard", "--tool", "claude", "--bundle", "security-performance"]);
    assert.strictEqual(install.status, 0, install.stderr || install.stdout);
    const installedSignals = path.join(fixture.workspace, ".claude/skills/security-performance-check/references/security-signals.md");
    assert.ok(fs.existsSync(installedSignals));
    fs.writeFileSync(installedSignals, edited);
    // Change the upstream copy so an unmodified install would be updated.
    fs.writeFileSync(
      path.join(fixture.sourceRoot, "skills/security-performance-check/references/security-signals.md"),
      `${original}\n<!-- upstream revision marker -->\n`
    );
    const apply = fixture.run(["update", "--apply"]);
    assert.strictEqual(apply.status, 0, apply.stderr || apply.stdout);
    assert.ok(
      apply.stdout.includes("SKIP LOCAL repository:.claude/skills/security-performance-check/references/security-signals.md"),
      apply.stdout
    );
    assert.strictEqual(fs.readFileSync(installedSignals, "utf8"), edited);
    const surviving = checkFindings(["signals", "--signals", installedSignals, "--paths", "src/api/orders.ts"]);
    assert.strictEqual(surviving.status, 0, surviving.stderr || surviving.stdout);
    const survivingLoaded = JSON.parse(surviving.stdout).signals_loaded;
    assert.deepStrictEqual(survivingLoaded.map((s) => s.id), allIds);
    assert.ok(!hinted(survivingLoaded, "sensitive-response"), surviving.stdout);
  } finally {
    fixture.cleanup();
    fs.rmSync(path.dirname(editedCopy), { recursive: true, force: true });
  }
});

test("editing performance-signals.md changes hints, never loading, and survives update --apply", () => {
  const before = checkFindings([
    "signals",
    "--track", "performance",
    "--signals", PERFORMANCE_SIGNALS,
    "--paths", "src/pages/orders.tsx",
  ]);
  assert.strictEqual(before.status, 0, before.stderr || before.stdout);
  const beforeLoaded = JSON.parse(before.stdout).signals_loaded;
  const perfHinted = (loaded, id) => loaded.find((s) => s.id === id).matched_paths.length > 0;
  assert.ok(perfHinted(beforeLoaded, "request-count"), before.stdout);
  assert.ok(perfHinted(beforeLoaded, "lcp"), before.stdout);

  const editedCopy = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "spc-perf-signals-")), "performance-signals.md");
  const original = fs.readFileSync(PERFORMANCE_SIGNALS, "utf8");
  // Narrow request-count so src/pages/orders.tsx no longer matches; leave SKILL.md untouched.
  const edited = editSignalRow(original, "request-count", { paths: "`**/routes/**`" }, "performance");
  assert.ok(edited !== original, "fixture edit must change the performance signal row");
  fs.writeFileSync(editedCopy, edited);
  const after = checkFindings([
    "signals",
    "--track", "performance",
    "--signals", editedCopy,
    "--paths", "src/pages/orders.tsx",
  ]);
  assert.strictEqual(after.status, 0, after.stderr || after.stdout);
  const afterLoaded = JSON.parse(after.stdout).signals_loaded;
  assert.deepStrictEqual(afterLoaded.map((s) => s.id), beforeLoaded.map((s) => s.id));
  assert.ok(perfHinted(afterLoaded, "lcp"), after.stdout);
  assert.ok(!perfHinted(afterLoaded, "request-count"), after.stdout);

  const fixture = createUpdateFixture("claude");
  try {
    const install = fixture.run(["--kit", "coding-standard", "--tool", "claude", "--bundle", "security-performance"]);
    assert.strictEqual(install.status, 0, install.stderr || install.stdout);
    const installedSignals = path.join(fixture.workspace, ".claude/skills/security-performance-check/references/performance-signals.md");
    assert.ok(fs.existsSync(installedSignals));
    fs.writeFileSync(installedSignals, edited);
    fs.writeFileSync(
      path.join(fixture.sourceRoot, "skills/security-performance-check/references/performance-signals.md"),
      `${original}\n<!-- upstream revision marker -->\n`
    );
    const apply = fixture.run(["update", "--apply"]);
    assert.strictEqual(apply.status, 0, apply.stderr || apply.stdout);
    assert.ok(
      apply.stdout.includes("SKIP LOCAL repository:.claude/skills/security-performance-check/references/performance-signals.md"),
      apply.stdout
    );
    assert.strictEqual(fs.readFileSync(installedSignals, "utf8"), edited);
    const surviving = checkFindings([
      "signals",
      "--track", "performance",
      "--signals", installedSignals,
      "--paths", "src/pages/orders.tsx",
    ]);
    assert.strictEqual(surviving.status, 0, surviving.stderr || surviving.stdout);
    assert.ok(!perfHinted(JSON.parse(surviving.stdout).signals_loaded, "request-count"), surviving.stdout);
  } finally {
    fixture.cleanup();
    fs.rmSync(path.dirname(editedCopy), { recursive: true, force: true });
  }
});

function copySkillTree(skillIds) {
  const skillsRoot = fs.mkdtempSync(path.join(os.tmpdir(), "vc-skills-"));
  skillIds.forEach((id) => {
    copyFixturePath(path.join(SOURCE_ROOT, "skills", id), path.join(skillsRoot, id));
  });
  return skillsRoot;
}

function riskRepoWithApiChange() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "vc-signal-risk-"));
  const git = (...args) => {
    const result = spawnSync("git", args, { cwd: root, encoding: "utf8" });
    assert.strictEqual(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  git("init", "-q");
  git("config", "user.email", "test@example.com");
  git("config", "user.name", "Test");
  fs.mkdirSync(path.join(root, "src/api"), { recursive: true });
  fs.writeFileSync(path.join(root, "src/api/orders.ts"), "export const get = () => null;\n");
  fs.writeFileSync(path.join(root, "README.md"), "base\n");
  git("add", ".");
  git("commit", "-qm", "base");
  const base = git("rev-parse", "HEAD");
  fs.writeFileSync(path.join(root, "src/api/orders.ts"), "export const get = (req) => Order.findById(req.params.id);\nrouter.get(\"/orders/:id\", get);\n");
  git("commit", "-qam", "api");
  const run = path.join(root, ".runtime-e2e/x/validate");
  fs.mkdirSync(run, { recursive: true });
  writeJson(path.join(run, "expectations.json"), {
    schema: "validate-change/expectations@1",
    items: [{
      id: "K1",
      statement: "Orders load by id",
      change: "modified",
      source: "prompt",
      sourceRef: "prompt",
      quote: "load by id",
      confirmed: "source",
    }],
  });
  return { root, base, run, cleanup() { fs.rmSync(root, { recursive: true, force: true }); } };
}

test("validate-change risk reads installed signal files into separateTests; content hints survive narrow paths", () => {
  const skillsRoot = copySkillTree(["validate-change", "security-performance-check"]);
  const script = path.join(skillsRoot, "validate-change/scripts/validate_change.py");
  const signalsPath = path.join(skillsRoot, "security-performance-check/references/security-signals.md");
  const skillMd = path.join(skillsRoot, "validate-change/SKILL.md");
  const rulesMd = path.join(skillsRoot, "validate-change/references/risk-rules.md");
  const skillBefore = fs.readFileSync(skillMd, "utf8");
  const rulesBefore = fs.readFileSync(rulesMd, "utf8");
  const repo = riskRepoWithApiChange();
  try {
    const runRisk = () => spawnSync("python3", [script, "risk", repo.run, "--base", repo.base], {
      cwd: repo.root,
      encoding: "utf8",
    });
    let result = runRisk();
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    const before = JSON.parse(fs.readFileSync(path.join(repo.run, "risk.json"), "utf8"));
    assert.ok(Array.isArray(before.separateTests) && before.separateTests.length > 0, JSON.stringify(before.separateTests));
    const securityIds = before.separateTests.filter((e) => e.area === "security").map((e) => e.signal.split(":")[0]);
    assert.ok(securityIds.includes("object-id-access"), securityIds.join(","));
    assert.ok(securityIds.includes("authz-route"), securityIds.join(","));
    assert.ok(before.separateTests.every((e) => e.command.startsWith("/security-performance-check ")), JSON.stringify(before.separateTests));
    assert.ok(result.stdout.includes("separateTests:"), result.stdout);
    // Loading the sibling checker must not leave bytecode inside the installed skill.
    assert.ok(!fs.existsSync(path.join(skillsRoot, "security-performance-check/scripts/__pycache__")), "risk wrote __pycache__ into the installed skill");

    const original = fs.readFileSync(signalsPath, "utf8");
    // Path hints that never match do not drop the row: the changed lines still hit its content hints.
    let edited = editSignalRow(original, "object-id-access", { paths: "`**/never-match/**`" });
    assert.ok(edited !== original, "fixture edit must change the signal row");
    fs.writeFileSync(signalsPath, edited);
    result = runRisk();
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    const pathless = JSON.parse(fs.readFileSync(path.join(repo.run, "risk.json"), "utf8"));
    const pathlessIds = pathless.separateTests.filter((e) => e.area === "security").map((e) => e.signal.split(":")[0]);
    assert.ok(pathlessIds.includes("object-id-access"), pathlessIds.join(","));

    // Clearing both hint cells is a real edit to the file, and the row stops being recommended.
    edited = editSignalRow(original, "object-id-access", { paths: "`**/never-match/**`", content: "`never-match-token`" });
    fs.writeFileSync(signalsPath, edited);
    result = runRisk();
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    const after = JSON.parse(fs.readFileSync(path.join(repo.run, "risk.json"), "utf8"));
    const afterIds = after.separateTests.filter((e) => e.area === "security").map((e) => e.signal.split(":")[0]);
    assert.ok(!afterIds.includes("object-id-access"), afterIds.join(","));
    assert.ok(afterIds.includes("authz-route"), afterIds.join(","));
    assert.notDeepStrictEqual(after.separateTests, before.separateTests);
    assert.strictEqual(fs.readFileSync(skillMd, "utf8"), skillBefore);
    assert.strictEqual(fs.readFileSync(rulesMd, "utf8"), rulesBefore);
  } finally {
    repo.cleanup();
    fs.rmSync(skillsRoot, { recursive: true, force: true });
  }
});

test("validate-change risk skips signal detection when security-performance-check is not installed", () => {
  const skillsRoot = copySkillTree(["validate-change"]);
  const script = path.join(skillsRoot, "validate-change/scripts/validate_change.py");
  const repo = riskRepoWithApiChange();
  try {
    assert.ok(!fs.existsSync(path.join(skillsRoot, "security-performance-check")));
    const result = spawnSync("python3", [script, "risk", repo.run, "--base", repo.base], {
      cwd: repo.root,
      encoding: "utf8",
    });
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    const risk = JSON.parse(fs.readFileSync(path.join(repo.run, "risk.json"), "utf8"));
    assert.deepStrictEqual(risk.separateTests, []);
    assert.ok(result.stdout.includes("separateTests: none"), result.stdout);

    // Report still uses the existing missing-skill limit line when the step is MISSING.
    writeJson(path.join(repo.run, "run.json"), {
      schema: "validate-change/run@1",
      target: { label: "PR#12" },
      gate: { override: null, answer: null },
      steps: [
        { skill: "quality-code-check", status: "SKIPPED", skip: "not-applicable", reason: "signal-detection fixture" },
        { skill: "review-pr", status: "SKIPPED", skip: "not-applicable", reason: "signal-detection fixture" },
        { skill: "runtime-e2e-test", status: "SKIPPED", skip: "not-applicable", reason: "signal-detection fixture" },
        { skill: "security-performance-check", status: "MISSING" },
      ],
      separateTests: [],
      limits: [],
    });
    for (const step of [["claims", repo.run, "--none"], ["gate", repo.run]]) {
      const done = spawnSync("python3", [script, ...step], { cwd: repo.root, encoding: "utf8" });
      assert.strictEqual(done.status, 0, done.stderr || done.stdout);
    }
    const report = spawnSync("python3", [script, "report", repo.run], { cwd: repo.root, encoding: "utf8" });
    assert.strictEqual(report.status, 1, report.stderr || report.stdout);
    const reportText = fs.readFileSync(path.join(repo.run, "report.md"), "utf8");
    assert.ok(reportText.includes("security-performance-check chưa được cài hoặc chưa chạy"), reportText);
  } finally {
    repo.cleanup();
    fs.rmSync(skillsRoot, { recursive: true, force: true });
  }
});

function riskRepoWithPaths(relPaths, changed = "export const changed = 1;\n") {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "vc-signal-risk-"));
  const git = (...args) => {
    const result = spawnSync("git", args, { cwd: root, encoding: "utf8" });
    assert.strictEqual(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  git("init", "-q");
  git("config", "user.email", "test@example.com");
  git("config", "user.name", "Test");
  fs.writeFileSync(path.join(root, "README.md"), "base\n");
  for (const rel of relPaths) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), "export const base = 1;\n");
  }
  git("add", ".");
  git("commit", "-qm", "base");
  const base = git("rev-parse", "HEAD");
  if (relPaths.length === 0) {
    fs.writeFileSync(path.join(root, "README.md"), "docs only\n");
  } else {
    for (const rel of relPaths) {
      fs.writeFileSync(path.join(root, rel), changed);
    }
  }
  git("add", ".");
  git("commit", "-qm", "change");
  const run = path.join(root, ".runtime-e2e/x/validate");
  fs.mkdirSync(run, { recursive: true });
  writeJson(path.join(run, "expectations.json"), {
    schema: "validate-change/expectations@1",
    items: [{
      id: "K1",
      statement: "Changed paths still work",
      change: "modified",
      source: "prompt",
      sourceRef: "prompt",
      quote: "still work",
      confirmed: "source",
    }],
  });
  return { root, base, run, cleanup() { fs.rmSync(root, { recursive: true, force: true }); } };
}

function skippedValidateSteps(spc) {
  return [
    { skill: "quality-code-check", status: "SKIPPED", skip: "not-applicable", reason: "signal-detection fixture" },
    { skill: "review-pr", status: "SKIPPED", skip: "not-applicable", reason: "signal-detection fixture" },
    { skill: "runtime-e2e-test", status: "SKIPPED", skip: "not-applicable", reason: "signal-detection fixture" },
    spc,
  ];
}

test("validate-change report records no-signal when installed skill matches nothing", () => {
  const skillsRoot = copySkillTree(["validate-change", "security-performance-check"]);
  const script = path.join(skillsRoot, "validate-change/scripts/validate_change.py");
  // README-only change matches no security/performance path patterns.
  const repo = riskRepoWithPaths([]);
  try {
    const risk = spawnSync("python3", [script, "risk", repo.run, "--base", repo.base], {
      cwd: repo.root,
      encoding: "utf8",
    });
    assert.strictEqual(risk.status, 0, risk.stderr || risk.stdout);
    const riskData = JSON.parse(fs.readFileSync(path.join(repo.run, "risk.json"), "utf8"));
    assert.deepStrictEqual(riskData.separateTests, []);
    writeJson(path.join(repo.run, "run.json"), {
      schema: "validate-change/run@1",
      target: { label: "PR#12" },
      gate: { override: null, answer: null },
      steps: skippedValidateSteps({
        skill: "security-performance-check",
        status: "SKIPPED",
        skip: "no-signal",
        reason: "no separateTests signals",
      }),
      separateTests: [],
      limits: [],
    });
    for (const step of [["claims", repo.run, "--none"], ["gate", repo.run]]) {
      const done = spawnSync("python3", [script, ...step], { cwd: repo.root, encoding: "utf8" });
      assert.strictEqual(done.status, 0, done.stderr || done.stdout);
    }
    const report = spawnSync("python3", [script, "report", repo.run], { cwd: repo.root, encoding: "utf8" });
    assert.strictEqual(report.status, 1, report.stderr || report.stdout);
    const reportText = fs.readFileSync(path.join(repo.run, "report.md"), "utf8");
    assert.ok(reportText.includes("không có tín hiệu `Cần test riêng`"), reportText);
    assert.ok(!reportText.includes("chưa được cài hoặc chưa chạy"), reportText);
  } finally {
    repo.cleanup();
    fs.rmSync(skillsRoot, { recursive: true, force: true });
  }
});

test("validate-change separateTests signal uses +N when one row matches several paths", () => {
  const skillsRoot = copySkillTree(["validate-change", "security-performance-check"]);
  const script = path.join(skillsRoot, "validate-change/scripts/validate_change.py");
  const repo = riskRepoWithPaths(["src/api/orders.ts", "src/api/users.ts"], "export const get = (req) => Order.findById(req.params.id);\n");
  try {
    const result = spawnSync("python3", [script, "risk", repo.run, "--base", repo.base], {
      cwd: repo.root,
      encoding: "utf8",
    });
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    const separate = JSON.parse(fs.readFileSync(path.join(repo.run, "risk.json"), "utf8")).separateTests;
    const multi = separate.filter((e) => e.area === "security" && /\+\d+$/.test(e.signal));
    assert.ok(multi.length > 0, JSON.stringify(separate));
    assert.ok(multi.some((e) => e.signal.includes("+1")), JSON.stringify(multi));
  } finally {
    repo.cleanup();
    fs.rmSync(skillsRoot, { recursive: true, force: true });
  }
});

test("validate-change separateTests ignores a directory-glob hit when no content hint is on a changed line", () => {
  const skillsRoot = copySkillTree(["validate-change", "security-performance-check"]);
  const script = path.join(skillsRoot, "validate-change/scripts/validate_change.py");
  // Laravel keeps all source under app/, so every changed file hits **/app/** and **/controllers/**.
  const repo = riskRepoWithPaths(["app/Http/Controllers/Web/StockController.php", "resources/views/stock/index.blade.php"], "$limit = 3;\n");
  try {
    const result = spawnSync("python3", [script, "risk", repo.run, "--base", repo.base], { cwd: repo.root, encoding: "utf8" });
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    const separate = JSON.parse(fs.readFileSync(path.join(repo.run, "risk.json"), "utf8")).separateTests;
    assert.deepStrictEqual(separate, []);
  } finally {
    repo.cleanup();
    fs.rmSync(skillsRoot, { recursive: true, force: true });
  }
});

test("editing a signal file after risk makes report fail with Inconsistent", () => {
  const skillsRoot = copySkillTree(["validate-change", "security-performance-check"]);
  const script = path.join(skillsRoot, "validate-change/scripts/validate_change.py");
  const signalsPath = path.join(skillsRoot, "security-performance-check/references/security-signals.md");
  const repo = riskRepoWithApiChange();
  try {
    const risk = spawnSync("python3", [script, "risk", repo.run, "--base", repo.base], {
      cwd: repo.root,
      encoding: "utf8",
    });
    assert.strictEqual(risk.status, 0, risk.stderr || risk.stdout);
    const before = JSON.parse(fs.readFileSync(path.join(repo.run, "risk.json"), "utf8"));
    assert.ok(before.separateTests.length > 0);

    const original = fs.readFileSync(signalsPath, "utf8");
    const edited = editSignalRow(original, "object-id-access", { paths: "`**/never-match/**`", content: "`never-match-token`" });
    assert.ok(edited !== original);
    fs.writeFileSync(signalsPath, edited);

    writeJson(path.join(repo.run, "run.json"), {
      schema: "validate-change/run@1",
      target: { label: "PR#12" },
      gate: { override: null, answer: null },
      steps: skippedValidateSteps({
        skill: "security-performance-check",
        status: "SKIPPED",
        skip: "recommended",
        reason: "separateTests lists security signals",
      }),
      separateTests: before.separateTests,
      limits: [],
    });
    for (const step of [["claims", repo.run, "--none"], ["gate", repo.run]]) {
      const done = spawnSync("python3", [script, ...step], { cwd: repo.root, encoding: "utf8" });
      assert.strictEqual(done.status, 0, done.stderr || done.stdout);
    }
    const report = spawnSync("python3", [script, "report", repo.run], { cwd: repo.root, encoding: "utf8" });
    assert.strictEqual(report.status, 2, report.stderr || report.stdout);
    assert.ok(report.stderr.includes("Inconsistent"), report.stderr);
    assert.ok(report.stderr.includes("installed signal files") || report.stderr.includes("run risk again"), report.stderr);
  } finally {
    repo.cleanup();
    fs.rmSync(skillsRoot, { recursive: true, force: true });
  }
});

test("validate-change risk fills performance separateTests from performance-signals.md", () => {
  const skillsRoot = copySkillTree(["validate-change", "security-performance-check"]);
  const script = path.join(skillsRoot, "validate-change/scripts/validate_change.py");
  const repo = riskRepoWithPaths(["src/pages/orders.tsx"], "export const load = () => fetch('/orders');\n");
  try {
    const result = spawnSync("python3", [script, "risk", repo.run, "--base", repo.base], {
      cwd: repo.root,
      encoding: "utf8",
    });
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    const separate = JSON.parse(fs.readFileSync(path.join(repo.run, "risk.json"), "utf8")).separateTests;
    const perf = separate.filter((e) => e.area === "performance");
    assert.ok(perf.length > 0, JSON.stringify(separate));
    assert.ok(perf.some((e) => e.signal.startsWith("request-count:")), JSON.stringify(perf));
    assert.ok(perf.every((e) => e.command === "/security-performance-check performance"), JSON.stringify(perf));
  } finally {
    repo.cleanup();
    fs.rmSync(skillsRoot, { recursive: true, force: true });
  }
});

test("check_run rejects recommended/no-signal when they disagree with separateTests", () => {
  // Enforcement lives in check_run (validate_change.py); this proves both mismatch directions.
  const skillsRoot = copySkillTree(["validate-change", "security-performance-check"]);
  const script = path.join(skillsRoot, "validate-change/scripts/validate_change.py");
  const repo = riskRepoWithApiChange();
  try {
    const risk = spawnSync("python3", [script, "risk", repo.run, "--base", repo.base], {
      cwd: repo.root,
      encoding: "utf8",
    });
    assert.strictEqual(risk.status, 0, risk.stderr || risk.stdout);
    const separate = JSON.parse(fs.readFileSync(path.join(repo.run, "risk.json"), "utf8")).separateTests;
    assert.ok(separate.length > 0);

    const report = (mutate) => {
      const data = {
        schema: "validate-change/run@1",
        target: { label: "PR#12" },
        gate: { override: null, answer: null },
        steps: skippedValidateSteps({
          skill: "security-performance-check",
          status: "SKIPPED",
          skip: "recommended",
          reason: "fixture",
        }),
        separateTests: separate,
        limits: [],
      };
      mutate(data);
      writeJson(path.join(repo.run, "run.json"), data);
      for (const step of [["claims", repo.run, "--none"], ["gate", repo.run]]) {
        const done = spawnSync("python3", [script, ...step], { cwd: repo.root, encoding: "utf8" });
        assert.strictEqual(done.status, 0, done.stderr || done.stdout);
      }
      return spawnSync("python3", [script, "report", repo.run], { cwd: repo.root, encoding: "utf8" });
    };

    let result = report((d) => {
      d.separateTests = [];
      d.steps[3] = {
        skill: "security-performance-check",
        status: "SKIPPED",
        skip: "recommended",
        reason: "wrong pairing",
      };
    });
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("skip recommended requires nonempty separateTests"), result.stderr);

    result = report((d) => {
      d.steps[3] = {
        skill: "security-performance-check",
        status: "SKIPPED",
        skip: "no-signal",
        reason: "wrong pairing",
      };
    });
    assert.strictEqual(result.status, 2);
    assert.ok(result.stderr.includes("skip no-signal requires empty separateTests"), result.stderr);
  } finally {
    repo.cleanup();
    fs.rmSync(skillsRoot, { recursive: true, force: true });
  }
});

test("risk names a mismatched installed security-performance-check interface without masking checker bugs", () => {
  const skillsRoot = copySkillTree(["validate-change", "security-performance-check"]);
  const script = path.join(skillsRoot, "validate-change/scripts/validate_change.py");
  const checker = path.join(skillsRoot, "security-performance-check/scripts/check_findings.py");
  // An installed copy from before content_required was added, as a partial skill update leaves it.
  const current = fs.readFileSync(checker, "utf8");
  const older = current.replace("exclude=None, content_required=False):", "exclude=None):");
  assert.notStrictEqual(older, current);
  fs.writeFileSync(checker, older);
  const repo = riskRepoWithApiChange();
  try {
    const risk = spawnSync("python3", [script, "risk", repo.run, "--base", repo.base], { cwd: repo.root, encoding: "utf8" });
    assert.strictEqual(risk.status, 2, risk.stderr || risk.stdout);
    assert.ok(risk.stderr.includes("does not match the interface validate-change expects"), risk.stderr);
    assert.ok(risk.stderr.includes("hinted_paths(content_required=)"), risk.stderr);
    assert.ok(risk.stderr.includes("update --apply"), risk.stderr);
    assert.ok(!risk.stderr.includes("Traceback"), risk.stderr);

    // A matching interface with a real error inside is not reported as a version mismatch.
    fs.writeFileSync(checker, current.replace(
      "exclude=None, content_required=False):",
      "exclude=None, content_required=False):\n    raise TypeError('checker bug')\n"));
    const buggy = spawnSync("python3", [script, "risk", repo.run, "--base", repo.base], { cwd: repo.root, encoding: "utf8" });
    assert.notStrictEqual(buggy.status, 0, buggy.stderr || buggy.stdout);
    assert.ok(buggy.stderr.includes("checker bug"), buggy.stderr);
    assert.ok(!buggy.stderr.includes("update both skills together"), buggy.stderr);
  } finally {
    repo.cleanup();
    fs.rmSync(skillsRoot, { recursive: true, force: true });
  }
});

test("report rejects run.json that drops risk.json signal matches or records an installed skill as MISSING", () => {
  const skillsRoot = copySkillTree(["validate-change", "security-performance-check"]);
  const script = path.join(skillsRoot, "validate-change/scripts/validate_change.py");
  const repo = riskRepoWithApiChange();
  try {
    const risk = spawnSync("python3", [script, "risk", repo.run, "--base", repo.base], {
      cwd: repo.root,
      encoding: "utf8",
    });
    assert.strictEqual(risk.status, 0, risk.stderr || risk.stdout);
    const separate = JSON.parse(fs.readFileSync(path.join(repo.run, "risk.json"), "utf8")).separateTests;
    assert.ok(separate.length > 0);

    const report = (spc, separateTests) => {
      writeJson(path.join(repo.run, "run.json"), {
        schema: "validate-change/run@1",
        target: { label: "PR#12" },
        gate: { override: null, answer: null },
        steps: skippedValidateSteps(spc),
        separateTests,
        limits: [],
      });
      for (const step of [["claims", repo.run, "--none"], ["gate", repo.run]]) {
        const done = spawnSync("python3", [script, ...step], { cwd: repo.root, encoding: "utf8" });
        assert.strictEqual(done.status, 0, done.stderr || done.stdout);
      }
      return spawnSync("python3", [script, "report", repo.run], { cwd: repo.root, encoding: "utf8" });
    };
    const skipped = (skip) => ({ skill: "security-performance-check", status: "SKIPPED", skip, reason: "fixture" });

    let result = report(skipped("no-signal"), []);
    assert.strictEqual(result.status, 2, result.stderr || result.stdout);
    assert.ok(result.stderr.includes("omits signal-file matches from risk.json"), result.stderr);

    result = report(skipped("recommended"), separate.slice(1));
    assert.strictEqual(result.status, 2, result.stderr || result.stdout);
    assert.ok(result.stderr.includes("omits signal-file matches from risk.json"), result.stderr);

    result = report({ skill: "security-performance-check", status: "MISSING" }, separate);
    assert.strictEqual(result.status, 2, result.stderr || result.stdout);
    assert.ok(result.stderr.includes("is installed"), result.stderr);

    // The report step appends the target label to each command; extra passive notes are allowed.
    const labelled = separate.map((e) => ({ ...e, command: `${e.command} PR#12` }));
    labelled.push({ area: "accessibility", signal: "axe not available", command: "/runtime-e2e-test" });
    result = report(skipped("recommended"), labelled);
    assert.notStrictEqual(result.status, 2, result.stderr || result.stdout);
  } finally {
    repo.cleanup();
    fs.rmSync(skillsRoot, { recursive: true, force: true });
  }
});

test("skill frontmatter check accepts supported YAML and rejects strict-parser failures", () => {
  const { checkFrontmatter } = require("../scripts/skill-frontmatter");
  const fm = (...lines) => ["---", ...lines, "---", "", "# Body"].join("\n");
  const messages = (text) => checkFrontmatter(text).errors.map((e) => `${e.line}: ${e.message}`);

  // Valid shapes pass.
  assert.deepStrictEqual(messages(fm("name: a", "description: plain text, no colon-space")), []);
  assert.deepStrictEqual(messages(fm("name: a", 'description: "quoted: ok"')), []);
  assert.deepStrictEqual(messages(fm("name: a", "description: 'it''s: ok'")), []);
  assert.deepStrictEqual(messages(fm("name: a", "description: folded plain", "  continued here")), []);
  assert.deepStrictEqual(messages(fm("name: a", "description: |", "  block: scalar # kept", "  more")), []);
  assert.deepStrictEqual(messages(fm("name: a", "description: >-", "  folded")), []);
  assert.deepStrictEqual(messages(fm("name: a", "description: x", "metadata:", '  version: "1"')), []);
  assert.strictEqual(
    checkFrontmatter(fm("name: a", "description: folded plain", "  continued")).fields.description,
    "folded plain continued",
  );
  // A plain scalar may start on the line after its key.
  const nextLine = checkFrontmatter(fm("name: a", "description:", "  text on next line", "  more"));
  assert.deepStrictEqual(nextLine.errors, []);
  assert.strictEqual(nextLine.fields.description, "text on next line more");
  assert.deepStrictEqual(messages(fm("name: a", "description:", "  starts: here")), []);
  assert.deepStrictEqual(messages(fm("name: a", "tags:", "  - one", "  - two", "description: x")), []);
  // A value starting with `#` is a comment, so the key is empty.
  assert.strictEqual(checkFrontmatter(fm("name: a", "description: #comment")).fields.description, "");
  // A comment after a closing quote is not part of the value.
  const quotedComment = (value) => checkFrontmatter(fm("name: a", `description: ${value}`));
  for (const [value, expected] of [
    ["'Text' # note", "Text"],
    ['"Text" # note', "Text"],
    ["'it''s' # c", "it's"],
    ['"a\\" b" # c', 'a" b'],
  ]) {
    assert.deepStrictEqual(quotedComment(value).errors, [], value);
    assert.strictEqual(quotedComment(value).fields.description, expected, value);
  }

  // Strict-parser failures are reported with their line.
  assert.deepStrictEqual(messages(fm("name: a", "description: mentors: approach")), [
    '3: unquoted value for "description" contains ": "; wrap it in double quotes',
  ]);
  assert.deepStrictEqual(messages(fm("name: a", "description: first", "  then: colon")), [
    '4: unquoted value for "description" contains ": "; wrap it in double quotes',
  ]);
  assert.ok(messages(fm("name: a", "description: cut #here"))[0].includes('contains " #"'));
  assert.deepStrictEqual(messages(fm("name: a", "description: 'a' b'")), [
    '3: invalid single-quoted value for "description"',
  ]);
  assert.deepStrictEqual(messages(fm("name: a", 'description: "open')), [
    '3: invalid double-quoted value for "description"',
  ]);
  // Text after a closing quote must be a space-separated comment.
  for (const value of ['"a" b', '"a"#x', "'a'#x", '"a"\t# x']) {
    assert.ok(messages(fm("name: a", `description: ${value}`))[0].startsWith("3: invalid "), value);
  }
  assert.deepStrictEqual(messages(fm("name: a", "name: b", "description: x")), ['3: duplicate key "name"']);
  assert.deepStrictEqual(messages(fm("name: a", "  stray", "description: x")), []);
  assert.deepStrictEqual(messages(fm("  stray", "name: a")), ["2: indented line outside a key"]);
  assert.deepStrictEqual(messages(fm("name: a", "not a key line")), ['3: expected "key: value"']);
  assert.deepStrictEqual(messages("# no frontmatter"), ["1: missing YAML frontmatter"]);
  assert.deepStrictEqual(messages("---\nname: a\n"), ["1: unterminated YAML frontmatter"]);
});

test("temporary package workspace can be created", () => {
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), "ai-workflow-test-"));
  assert.ok(fs.existsSync(workspace));
  fs.rmSync(workspace, { recursive: true, force: true });
});

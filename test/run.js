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
    assert.ok(installedRuntimeSkill.includes(".agents/skills/runtime-e2e-test/scripts/serve.py"));
    assert.ok(fs.existsSync(path.join(runtimeRoot, "scripts/serve.py")));
    assert.ok(fs.existsSync(path.join(runtimeRoot, "scripts/run_tests.py")));
    assert.ok(!fs.existsSync(path.join(runtimeRoot, "scripts/evidence.py")));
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

test("runtime-e2e-test serve.py and run_tests.py unit tests pass", () => {
  const units = spawnSync("python3", ["-B", path.join(SOURCE_ROOT, "test/runtime_scripts_test.py")], { encoding: "utf8", timeout: 300000 });
  assert.strictEqual(units.status, 0, units.stderr || units.stdout);
});

test("security-performance-check check_findings unit tests pass", () => {
  const units = spawnSync("python3", ["-B", path.join(SOURCE_ROOT, "test/spc_check_findings_test.py")], { encoding: "utf8" });
  assert.strictEqual(units.status, 0, units.stderr || units.stdout);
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

test("validate-change is a manual command and the composite contracts reach review-pr and runtime-e2e-test", () => {
  const skill = fs.readFileSync(path.join(SOURCE_ROOT, "skills/validate-change/SKILL.md"), "utf8");
  assert.ok(skill.includes("disable-model-invocation: true"));
  assert.ok(skill.includes("category `escaped-bug`"));
  assert.ok(skill.includes("`property`") && skill.includes("`base`") && skill.includes("Registration points (R)"));
  assert.ok(skill.includes("references/report-template.md"));
  ["properties.md", "report-template.md", "review-aspects-template.md", "risk-rules.md"].forEach((file) =>
    assert.ok(fs.existsSync(path.join(SOURCE_ROOT, "skills/validate-change/references", file)), file));
  assert.ok(!fs.existsSync(path.join(SOURCE_ROOT, "skills/validate-change/scripts")), "validate-change has no scripts");
  assert.ok(fs.readFileSync(path.join(SOURCE_ROOT, "skills/validate-change/references/report-template.md"), "utf8").includes("## Bảng truy vết"));
  assert.ok(fs.readFileSync(path.join(SOURCE_ROOT, "skills/validate-change/agents/openai.yaml"), "utf8").includes("allow_implicit_invocation: false"));
  const review = fs.readFileSync(path.join(SOURCE_ROOT, "skills/review-pr/SKILL.md"), "utf8");
  assert.ok(review.includes("## Called From validate-change"));
  assert.ok(review.includes("Without that caller, never write the handoff"));
  assert.ok(review.includes("## Review Beyond The Diff"));
  assert.ok(fs.readFileSync(path.join(SOURCE_ROOT, "skills/runtime-e2e-test/SKILL.md"), "utf8").includes("// covers K2, R1"));
  assert.ok(fs.readFileSync(path.join(SOURCE_ROOT, "skills/validate-change/references/risk-rules.md"), "utf8").includes("security-performance-check"));

  const result = runCli(["--kit", "coding-standard", "--tool", "claude", "--bundle", "validate"]);
  try {
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    const skills = path.join(result.workspace, ".claude/skills");
    ["validate-change", "quality-code-check", "review-pr", "runtime-e2e-test", "security-performance-check", "record-workflow-friction"].forEach((id) => assert.ok(fs.existsSync(path.join(skills, id, "SKILL.md")), id));
    assert.ok(fs.existsSync(path.join(skills, "validate-change/references/risk-rules.md")));
    assert.ok(fs.existsSync(path.join(skills, "validate-change/references/properties.md")));
    assert.ok(fs.existsSync(path.join(skills, "runtime-e2e-test/scripts/serve.py")));
    assert.ok(fs.existsSync(path.join(skills, "security-performance-check/references/security-signals.md")));
    assert.ok(fs.existsSync(path.join(skills, "security-performance-check/references/performance-signals.md")));
  } finally {
    result.cleanup();
  }
});

test("install and update skip Python bytecode caches in skill sources", () => {
  const fixture = createCliFixture(({ sourceRoot }) => {
    const cache = path.join(sourceRoot, "skills/runtime-e2e-test/scripts/__pycache__");
    fs.mkdirSync(cache, { recursive: true });
    fs.writeFileSync(path.join(cache, "serve.cpython-313.pyc"), "bytecode");
    fs.writeFileSync(path.join(sourceRoot, "skills/runtime-e2e-test/scripts/stray.pyc"), "bytecode");
  });
  try {
    const skill = path.join(fixture.workspace, ".claude/skills/runtime-e2e-test/scripts");
    const install = fixture.run(["--kit", "coding-standard", "--tool", "claude", "--bundle", "validate"]);
    assert.strictEqual(install.status, 0, install.stderr || install.stdout);
    assert.ok(fs.existsSync(path.join(skill, "serve.py")));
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
    "evidence-gap": "references/playwright-contract.md",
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

function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
}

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

test("verify-on-stop hook blocks failing verify twice, then asks for a report, then lets the agent stop", () => {
  const project = fs.mkdtempSync(path.join(os.tmpdir(), "ai-workflow-stop-hook-"));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ai-workflow-stop-hook-tmp-"));
  try {
    fs.writeFileSync(path.join(project, "package.json"), JSON.stringify({ scripts: { verify: "node check.js" } }));
    fs.writeFileSync(
      path.join(project, "check.js"),
      'const fs = require("fs"); fs.appendFileSync(".runs", "x");\n' +
        'if (fs.existsSync("ok")) process.exit(0); console.error("CHECK FAILED"); process.exit(1);\n'
    );
    const git = (...args) => spawnSync("git", args, { cwd: project, encoding: "utf8" });
    git("init", "-q");
    git("-c", "user.email=t@t", "-c", "user.name=t", "commit", "-q", "--allow-empty", "-m", "init");
    const hook = (stopHookActive, session = "s1") => {
      const result = spawnSync(process.execPath, [path.join(SOURCE_ROOT, ".claude/scripts/verify-on-stop.js")], {
        cwd: project,
        input: JSON.stringify({ session_id: session, stop_hook_active: stopHookActive, cwd: project }),
        env: { ...process.env, CLAUDE_PROJECT_DIR: project, TMPDIR: tmp, TMP: tmp, TEMP: tmp },
        encoding: "utf8",
      });
      assert.strictEqual(result.status, 0, result.stderr);
      return result.stdout ? JSON.parse(result.stdout) : null;
    };
    const runs = () => fs.readFileSync(path.join(project, ".runs"), "utf8").length;

    const first = hook(false);
    assert.strictEqual(first.decision, "block");
    assert.ok(first.reason.includes("attempt 1 of 2") && first.reason.includes("CHECK FAILED"), first.reason);
    assert.ok(hook(true).reason.includes("attempt 2 of 2"));
    const third = hook(true);
    assert.strictEqual(third.decision, "block");
    assert.ok(third.reason.includes("Do not change code again"), third.reason);
    const fourth = hook(true);
    assert.strictEqual(fourth.decision, undefined);
    assert.ok(fourth.systemMessage.includes("still failing"));

    // A new human turn gets fresh attempts.
    assert.ok(hook(false).reason.includes("attempt 1 of 2"));

    fs.writeFileSync(path.join(project, "ok"), "");
    assert.strictEqual(hook(true), null);
    const runsAfterPass = runs();
    // The same working state is not verified again.
    assert.strictEqual(hook(false), null);
    assert.strictEqual(runs(), runsAfterPass);

    // Projects without a verify script are skipped.
    fs.writeFileSync(path.join(project, "package.json"), JSON.stringify({ scripts: {} }));
    fs.rmSync(path.join(project, "ok"));
    assert.strictEqual(hook(false), null);
  } finally {
    fs.rmSync(project, { recursive: true, force: true });
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("Claude settings install the verify-on-stop hook", () => {
  const settings = JSON.parse(fs.readFileSync(path.join(SOURCE_ROOT, ".claude/settings.json"), "utf8"));
  const commands = settings.hooks.Stop.flatMap((entry) => entry.hooks.map((hook) => hook.command));
  assert.ok(commands.some((command) => command.includes(".claude/scripts/verify-on-stop.js")), commands.join("\n"));
});

test("temporary package workspace can be created", () => {
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), "ai-workflow-test-"));
  assert.ok(fs.existsSync(workspace));
  fs.rmSync(workspace, { recursive: true, force: true });
});

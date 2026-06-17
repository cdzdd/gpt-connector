const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { runInstall, resolveInstallTargets } = require("../../src/commands/install");
const { runPullApp } = require("../../src/commands/pull-app");
const { runPullWeb } = require("../../src/commands/pull-web");

async function outputWithConversation() {
  const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "gptc-command-"));
  await fs.promises.writeFile(path.join(dir, "conversation.md"), "# ok\n", "utf8");
  return dir;
}

test("pull web rejects non ChatGPT URL", async () => {
  const result = await runPullWeb(["https://example.com/c/abc"]);
  assert.equal(result.ok, false);
  assert.equal(result.status, "invalid_url");
});

test("pull web accepts valid URL and writes manifest with mock adapter", async () => {
  const dir = await outputWithConversation();
  const result = await runPullWeb(
    ["https://chatgpt.com/c/6a080374-11e4-83ec-b9e9-d648a05a388c"],
    { output: dir },
    {
      pullWeb: async ({ outputDir }) => ({
        ok: true,
        status: "completed",
        mode: "web",
        conversationId: "6a080374-11e4-83ec-b9e9-d648a05a388c",
        outputDir,
        conversationFile: path.join(outputDir, "conversation.md"),
        warnings: []
      })
    }
  );
  assert.equal(result.ok, true);
  assert.equal(fs.existsSync(path.join(dir, "manifest.json")), true);
});

test("pull app rejects empty query", async () => {
  const result = await runPullApp([]);
  assert.equal(result.ok, false);
  assert.equal(result.status, "missing_argument");
});

test("pull app handles uuid query and keyword query with mock adapter", async () => {
  const uuidDir = await outputWithConversation();
  const keywordDir = await outputWithConversation();
  const mock = async ({ query, outputDir }) => ({
    ok: true,
    status: "completed",
    mode: "app",
    conversationId: query.includes("-") ? query : "uuid-1",
    title: query.includes("-") ? "" : "file summary",
    outputDir,
    conversationFile: path.join(outputDir, "conversation.md"),
    warnings: []
  });
  const uuidResult = await runPullApp(["6a080374-11e4-83ec-b9e9-d648a05a388c"], { output: uuidDir }, { pullApp: mock });
  const keywordResult = await runPullApp(["file", "summary"], { output: keywordDir }, { pullApp: mock });
  assert.equal(uuidResult.ok, true);
  assert.equal(keywordResult.ok, true);
});

test("pull app returns multiple_matches unchanged", async () => {
  const result = await runPullApp(["file"], {}, {
    pullApp: async () => ({
      ok: false,
      mode: "app",
      status: "multiple_matches",
      message: "Multiple conversations matched the query.",
      candidates: [{ id: "uuid-1", title: "file", index: 0 }]
    })
  });
  assert.equal(result.status, "multiple_matches");
  assert.equal(result.candidates.length, 1);
});

test("install requires --skills", async () => {
  const result = await runInstall([], {});
  assert.equal(result.ok, false);
  assert.equal(result.status, "missing_skills_flag");
});

test("install target resolution supports default, local, user, and missing CODEX_HOME", () => {
  const root = path.resolve("C:/project");
  const codex = path.resolve("C:/codex");
  assert.equal(resolveInstallTargets({ projectRoot: root, codexHome: codex }).length, 2);
  assert.equal(resolveInstallTargets({ projectRoot: root, codexHome: codex, local: true }).length, 1);
  assert.equal(resolveInstallTargets({ projectRoot: root, codexHome: codex, user: true })[0].type, "user");
  assert.equal(resolveInstallTargets({ projectRoot: root, codexHome: null, user: true })[0].skipped, true);
});

test("install copies skill into missing target directory", async () => {
  const projectRoot = await fs.promises.mkdtemp(path.join(os.tmpdir(), "gptc-install-"));
  const result = await runInstall([], { skills: true, local: true, projectRoot });
  assert.equal(result.ok, true);
  assert.equal(fs.existsSync(path.join(projectRoot, ".claude", "skills", "gpt-connector", "SKILL.md")), true);
});

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { defaultOutputDir, getCodexHome, sanitizeFileName } = require("../../src/utils/paths");
const { ensureDir, readJson, writeJson } = require("../../src/utils/fs");
const { commandExists } = require("../../src/utils/process");
const { exitCodeForStatus } = require("../../src/utils/result");

test("sanitizeFileName removes unsafe Windows characters", () => {
  assert.equal(sanitizeFileName("a/b:c*?"), "a-b-c--");
  assert.equal(sanitizeFileName(""), "conversation");
});

test("defaultOutputDir uses conversations under project root", () => {
  const dir = defaultOutputDir("abc", { projectRoot: "C:/work/project" });
  assert.match(dir.replace(/\\/g, "/"), /C:\/work\/project\/conversations\/abc$/);
});

test("getCodexHome returns configured path or null", () => {
  assert.equal(getCodexHome({}), null);
  assert.equal(getCodexHome({ CODEX_HOME: "C:/codex" }).replace(/\\/g, "/"), "C:/codex");
});

test("JSON write and read use UTF-8", async () => {
  const tmp = await fs.promises.mkdtemp(path.join(os.tmpdir(), "gptc-utils-"));
  const file = path.join(tmp, "data.json");
  await writeJson(file, { ok: true, label: "测试" });
  assert.deepEqual(await readJson(file), { ok: true, label: "测试" });
});

test("ensureDir creates nested directories", async () => {
  const tmp = await fs.promises.mkdtemp(path.join(os.tmpdir(), "gptc-dir-"));
  const nested = path.join(tmp, "a", "b");
  await ensureDir(nested);
  assert.equal(fs.existsSync(nested), true);
});

test("commandExists returns false for missing command", async () => {
  assert.equal(await commandExists("definitely-not-a-real-gptconnect-command"), false);
});

test("status maps to stable exit codes", () => {
  assert.equal(exitCodeForStatus("completed"), 0);
  assert.equal(exitCodeForStatus("invalid_url"), 2);
  assert.equal(exitCodeForStatus("playwright_missing"), 3);
  assert.equal(exitCodeForStatus("multiple_matches"), 4);
  assert.equal(exitCodeForStatus("extract_failed"), 5);
  assert.equal(exitCodeForStatus("output_invalid"), 6);
});

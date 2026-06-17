const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { extractConversationId, pullWeb } = require("../../src/adapters/web-pull-adapter");
const { filterCandidates, isUuidQuery, pageTargets, pullApp } = require("../../src/adapters/app-pull-adapter");

async function tempDir(prefix = "gptc-adapter-") {
  return fs.promises.mkdtemp(path.join(os.tmpdir(), prefix));
}

test("extractConversationId validates ChatGPT URL", () => {
  assert.equal(extractConversationId("https://chatgpt.com/c/abc"), "abc");
  assert.equal(extractConversationId("chatgpt.com/c/abc"), "abc");
  assert.equal(extractConversationId("https://example.com/c/abc"), null);
});

test("web adapter reports playwright_missing", async () => {
  const result = await pullWeb({
    url: "https://chatgpt.com/c/abc",
    outputDir: await tempDir(),
    commandAvailable: async () => false
  });
  assert.equal(result.status, "playwright_missing");
});

test("web adapter detects auth_required from mocked output", async () => {
  const result = await pullWeb({
    url: "https://chatgpt.com/c/abc",
    outputDir: await tempDir(),
    commandAvailable: async () => true,
    runner: async () => ({ code: 1, stdout: "", stderr: "Please log in to ChatGPT" })
  });
  assert.equal(result.status, "auth_required");
});

test("web adapter can copy fixture output", async () => {
  const outputDir = await tempDir();
  const result = await pullWeb({
    url: "https://chatgpt.com/c/abc",
    outputDir,
    fixtureOutputDir: path.resolve(__dirname, "../fixtures/test02")
  });
  assert.equal(result.ok, true);
  assert.equal(fs.existsSync(path.join(outputDir, "conversation.md")), true);
});

test("app query helpers classify uuid and candidates", () => {
  assert.equal(isUuidQuery("6a080374-11e4-83ec-b9e9-d648a05a388c"), true);
  assert.equal(isUuidQuery("file summary"), false);
  assert.equal(pageTargets([{ type: "worker" }, { type: "page", webSocketDebuggerUrl: "ws://x" }]).length, 1);
  assert.deepEqual(filterCandidates([{ id: "1", title: "File Summary" }], "summary"), [{ id: "1", title: "File Summary", index: 0 }]);
  assert.deepEqual(filterCandidates([{ id: "2", title: "数学建模竞赛问题一解答" }], "数学建模竞赛问题—解答"), [
    { id: "2", title: "数学建模竞赛问题一解答", index: 0 }
  ]);
});

test("app adapter reports CDP unavailable", async () => {
  const result = await pullApp({
    query: "file",
    outputDir: await tempDir(),
    fetchJson: async () => {
      throw new Error("offline");
    }
  });
  assert.equal(result.status, "cdp_unavailable");
});

test("app adapter handles no match, one match, multiple matches, and uuid path", async () => {
  const fetchJson = async () => [{ type: "page", webSocketDebuggerUrl: "ws://local" }];
  const none = await pullApp({
    query: "none",
    outputDir: await tempDir(),
    fetchJson,
    discoverConversations: async () => [{ id: "1", title: "other" }]
  });
  assert.equal(none.status, "no_match");

  const multiple = await pullApp({
    query: "file",
    outputDir: await tempDir(),
    fetchJson,
    discoverConversations: async () => [{ id: "1", title: "file a" }, { id: "2", title: "file b" }]
  });
  assert.equal(multiple.status, "multiple_matches");

  const oneDir = await tempDir();
  const one = await pullApp({
    query: "file",
    outputDir: oneDir,
    fetchJson,
    discoverConversations: async () => [{ id: "1", title: "file a" }],
    fixtureOutputDir: path.resolve(__dirname, "../fixtures/test11")
  });
  assert.equal(one.ok, true);
  assert.equal(one.conversationId, "1");

  const uuid = await pullApp({
    query: "6a080374-11e4-83ec-b9e9-d648a05a388c",
    outputDir: await tempDir(),
    fetchJson,
    fixtureOutputDir: path.resolve(__dirname, "../fixtures/test11")
  });
  assert.equal(uuid.ok, true);
  assert.equal(uuid.conversationId, "6a080374-11e4-83ec-b9e9-d648a05a388c");
});

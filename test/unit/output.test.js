const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { validateOutput } = require("../../src/output/validate-output");
const { writeManifest } = require("../../src/output/write-manifest");

async function tempDir() {
  return fs.promises.mkdtemp(path.join(os.tmpdir(), "gptc-output-"));
}

test("validateOutput fails for missing output directory", async () => {
  const result = await validateOutput({ outputDir: path.join(os.tmpdir(), "missing-gptc-dir") });
  assert.equal(result.ok, false);
  assert.equal(result.status, "output_invalid");
});

test("validateOutput fails for missing or empty conversation", async () => {
  const dir = await tempDir();
  let result = await validateOutput({ outputDir: dir });
  assert.equal(result.ok, false);
  await fs.promises.writeFile(path.join(dir, "conversation.md"), "", "utf8");
  result = await validateOutput({ outputDir: dir });
  assert.equal(result.ok, false);
});

test("validateOutput ignores external links and tracks local attachments", async () => {
  const dir = await tempDir();
  await fs.promises.mkdir(path.join(dir, "images"));
  await fs.promises.writeFile(path.join(dir, "images", "ok.png"), "x", "utf8");
  await fs.promises.writeFile(
    path.join(dir, "conversation.md"),
    "[site](https://example.com) ![ok](images/ok.png) [missing](missing.pdf)",
    "utf8"
  );
  const result = await validateOutput({ outputDir: dir });
  assert.equal(result.ok, true);
  assert.equal(result.files.attachments.length, 2);
  assert.equal(result.files.attachments.find((item) => item.path === "images/ok.png").status, "ok");
  assert.equal(result.files.attachments.find((item) => item.path === "missing.pdf").status, "missing");
  assert.equal(result.warnings[0].code, "attachment_missing");
});

test("writeManifest writes complete schema", async () => {
  const dir = await tempDir();
  const { manifestPath, manifest } = await writeManifest({
    outputDir: dir,
    source: { type: "web", input: "url", conversationId: "id", title: "" },
    files: { conversation: "conversation.md", attachments: [{ path: "a.png", status: "ok" }] },
    warnings: []
  });
  assert.equal(fs.existsSync(manifestPath), true);
  assert.equal(manifest.schemaVersion, 1);
  assert.equal(manifest.files.attachments[0].kind, "image");
});

test("fixtures validate offline", async () => {
  const web = await validateOutput({ outputDir: path.resolve(__dirname, "../fixtures/test02") });
  const app = await validateOutput({ outputDir: path.resolve(__dirname, "../fixtures/test11") });
  assert.equal(web.ok, true);
  assert.equal(app.ok, true);
  assert.equal(app.warnings.some((warning) => warning.code === "attachment_missing"), true);
});

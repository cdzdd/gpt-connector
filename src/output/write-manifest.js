const fs = require("node:fs");
const path = require("node:path");
const { ensureDir, exists, writeJson } = require("../utils/fs");
const { attachmentKind } = require("./validate-output");

function logFilePath(outputDir) {
  return path.join(path.resolve(outputDir), "gptconnect.log");
}

async function writeManifest({ outputDir, source, files, warnings = [] }) {
  const absoluteOutputDir = path.resolve(outputDir);
  const manifestPath = path.join(absoluteOutputDir, "manifest.json");
  const normalizedFiles = {
    conversation: files?.conversation || "conversation.md",
    attachments: (files?.attachments || []).map((item) => ({
      path: item.path,
      kind: item.kind || attachmentKind(item.path),
      status: item.status || "ok"
    }))
  };
  const manifest = {
    schemaVersion: 1,
    createdAt: new Date().toISOString(),
    source,
    files: normalizedFiles,
    warnings
  };
  await ensureDir(absoluteOutputDir);
  if (!(await exists(logFilePath(absoluteOutputDir)))) {
    await fs.promises.writeFile(logFilePath(absoluteOutputDir), `manifest created at ${manifest.createdAt}\n`, "utf8");
  }
  await writeJson(manifestPath, manifest);
  return { manifestPath, manifest };
}

module.exports = {
  logFilePath,
  writeManifest
};

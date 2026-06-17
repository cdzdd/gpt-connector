const { pullWeb } = require("../adapters/web-pull-adapter");
const { validateOutput } = require("../output/validate-output");
const { writeManifest } = require("../output/write-manifest");
const { defaultOutputDir } = require("../utils/paths");
const { failResult } = require("../utils/result");
const { extractConversationId } = require("../adapters/web-pull-adapter");

async function runPullWeb(args = [], options = {}, deps = {}) {
  const url = args[0];
  const conversationId = extractConversationId(url || "");
  if (!url || !conversationId) {
    return failResult("invalid_url", "Expected: gptconnect pull web https://chatgpt.com/c/<id>", { mode: "web" });
  }

  const outputDir = options.output || defaultOutputDir(conversationId, { projectRoot: options.projectRoot, cwd: options.cwd });
  const adapter = deps.pullWeb || pullWeb;
  const adapterResult = await adapter({
    url,
    outputDir,
    includeImages: options.includeImages !== false,
    includeFiles: options.includeFiles !== false,
    ...options.adapterOptions
  });
  if (!adapterResult.ok) return adapterResult;

  const validation = await (deps.validateOutput || validateOutput)({ outputDir: adapterResult.outputDir || outputDir });
  if (!validation.ok) return { ...validation, mode: "web", conversationId };

  const warnings = [...(adapterResult.warnings || []), ...(validation.warnings || [])];
  const manifest = await (deps.writeManifest || writeManifest)({
    outputDir: adapterResult.outputDir || outputDir,
    source: { type: "web", input: url, conversationId, title: "" },
    files: validation.files,
    warnings
  });

  return {
    ...adapterResult,
    status: "completed",
    mode: "web",
    conversationId,
    outputDir: validation.outputDir,
    conversationFile: validation.conversationFile,
    manifestFile: manifest.manifestPath,
    warnings
  };
}

module.exports = {
  runPullWeb
};

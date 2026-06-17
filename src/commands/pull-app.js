const { pullApp, isUuidQuery } = require("../adapters/app-pull-adapter");
const { validateOutput } = require("../output/validate-output");
const { writeManifest } = require("../output/write-manifest");
const { defaultOutputDir, sanitizeFileName } = require("../utils/paths");
const { failResult } = require("../utils/result");

async function runPullApp(args = [], options = {}, deps = {}) {
  const query = args.join(" ").trim();
  if (!query) {
    return failResult("missing_argument", "Expected: gptconnect pull app <title keyword|uuid>", { mode: "app" });
  }

  const outputKey = isUuidQuery(query) ? query : sanitizeFileName(query);
  const outputDir = options.output || defaultOutputDir(outputKey, { projectRoot: options.projectRoot, cwd: options.cwd });
  const adapter = deps.pullApp || pullApp;
  const adapterResult = await adapter({
    query,
    outputDir,
    includeImages: options.includeImages !== false,
    includeFiles: options.includeFiles !== false,
    autoStartCdp: options.autoStartCdp !== false && process.env.GPTCONNECTOR_DISABLE_CDP_AUTOSTART !== "1",
    ...options.adapterOptions
  });
  if (!adapterResult.ok) return adapterResult;

  const validation = await (deps.validateOutput || validateOutput)({ outputDir: adapterResult.outputDir || outputDir });
  if (!validation.ok) return { ...validation, mode: "app", conversationId: adapterResult.conversationId };

  const warnings = [...(adapterResult.warnings || []), ...(validation.warnings || [])];
  const manifest = await (deps.writeManifest || writeManifest)({
    outputDir: adapterResult.outputDir || outputDir,
    source: {
      type: "app",
      input: query,
      conversationId: adapterResult.conversationId,
      title: adapterResult.title || ""
    },
    files: validation.files,
    warnings
  });

  return {
    ...adapterResult,
    status: "completed",
    mode: "app",
    outputDir: validation.outputDir,
    conversationFile: validation.conversationFile,
    manifestFile: manifest.manifestPath,
    warnings
  };
}

module.exports = {
  runPullApp
};

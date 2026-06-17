const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const root = path.resolve(__dirname, "..", "..");
const cli = path.join(root, "bin", "cli.js");
const outputRoot = path.resolve(process.env.GPTCONNECTOR_REAL_OUTPUT_ROOT || path.join(root, "conversations", "real"));

function requireEnv(name) {
  const value = process.env[name];
  if (!value || !value.trim()) {
    throw new Error(`Missing ${name}. Example: set ${name} before running npm run test:real.`);
  }
  return value.trim();
}

function runCli(args) {
  const result = spawnSync(process.execPath, [cli, ...args, "--json"], {
    cwd: root,
    encoding: "utf8"
  });
  let parsed;
  try {
    parsed = JSON.parse(result.stdout);
  } catch (error) {
    throw new Error(`CLI stdout was not JSON.\nexit=${result.status}\nstdout=${result.stdout}\nstderr=${result.stderr}`);
  }
  return { result, parsed };
}

function assertSuccessfulPull(label, exitCode, parsed) {
  assert.equal(exitCode, 0, `${label} exited with ${exitCode}: ${JSON.stringify(parsed, null, 2)}`);
  assert.equal(parsed.ok, true, `${label} did not return ok=true`);
  assert.equal(parsed.status, "completed");
  assert.ok(parsed.outputDir, `${label} missing outputDir`);
  assert.ok(parsed.conversationFile, `${label} missing conversationFile`);
  assert.equal(fs.existsSync(parsed.conversationFile), true, `${label} conversation.md missing`);
  assert.ok(fs.statSync(parsed.conversationFile).size > 0, `${label} conversation.md is empty`);
  assert.ok(parsed.manifestFile, `${label} missing manifestFile`);
  assert.equal(fs.existsSync(parsed.manifestFile), true, `${label} manifest.json missing`);
  const manifest = JSON.parse(fs.readFileSync(parsed.manifestFile, "utf8"));
  assert.equal(manifest.schemaVersion, 1);
  assert.equal(manifest.files.conversation, "conversation.md");
}

function main() {
  const webUrl = requireEnv("GPTCONNECTOR_REAL_WEB_URL");
  const appQuery = requireEnv("GPTCONNECTOR_REAL_APP_QUERY");
  fs.mkdirSync(outputRoot, { recursive: true });

  const webOutput = path.join(outputRoot, "web");
  const appOutput = path.join(outputRoot, "app");

  const web = runCli(["pull", "web", webUrl, "--output", webOutput]);
  assertSuccessfulPull("real web pull", web.result.status, web.parsed);

  const app = runCli(["pull", "app", appQuery, "--output", appOutput]);
  assertSuccessfulPull("real app pull", app.result.status, app.parsed);

  console.log(JSON.stringify({
    ok: true,
    web: {
      outputDir: web.parsed.outputDir,
      conversationFile: web.parsed.conversationFile,
      manifestFile: web.parsed.manifestFile
    },
    app: {
      outputDir: app.parsed.outputDir,
      conversationFile: app.parsed.conversationFile,
      manifestFile: app.parsed.manifestFile
    }
  }, null, 2));
}

main();

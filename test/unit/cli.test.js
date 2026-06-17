const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const test = require("node:test");
const { parseArgv } = require("../../src/cli");

const CLI = path.resolve(__dirname, "../../bin/cli.js");

function run(args) {
  return spawnSync(process.execPath, [CLI, ...args], {
    encoding: "utf8",
    env: { ...process.env, GPTCONNECTOR_DISABLE_CDP_AUTOSTART: "1" }
  });
}

test("parseArgv supports common flags", () => {
  const parsed = parseArgv(["pull", "web", "url", "--output", "out", "--no-images", "--no-files", "--json"]);
  assert.deepEqual(parsed.positionals, ["pull", "web", "url"]);
  assert.equal(parsed.options.output, "out");
  assert.equal(parsed.options.includeImages, false);
  assert.equal(parsed.options.includeFiles, false);
  assert.equal(parsed.options.json, true);
});

test("help and version work", () => {
  const help = run(["--help"]);
  const version = run(["--version"]);
  assert.equal(help.status, 0);
  assert.match(help.stdout, /gptconnect pull web/);
  assert.equal(version.status, 0);
  assert.match(version.stdout.trim(), /^\d+\.\d+\.\d+$/);
});

test("missing arguments return stable argument errors", () => {
  const web = run(["pull", "web", "--json"]);
  const app = run(["pull", "app", "--json"]);
  const install = run(["install", "--json"]);
  assert.equal(web.status, 2);
  assert.equal(JSON.parse(web.stdout).status, "invalid_url");
  assert.equal(app.status, 2);
  assert.equal(JSON.parse(app.stdout).status, "missing_argument");
  assert.equal(install.status, 2);
  assert.equal(JSON.parse(install.stdout).status, "missing_skills_flag");
});

test("pull app test --json stdout is pure JSON", () => {
  const result = run(["pull", "app", "test", "--json"]);
  const parsed = JSON.parse(result.stdout);
  assert.equal(typeof parsed.status, "string");
  assert.equal(result.stderr, "");
});

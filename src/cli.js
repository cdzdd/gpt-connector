const fs = require("node:fs");
const path = require("node:path");
const { runInstall } = require("./commands/install");
const { runPullApp } = require("./commands/pull-app");
const { runPullWeb } = require("./commands/pull-web");
const { exitCodeForStatus, failResult } = require("./utils/result");

function readPackage() {
  return JSON.parse(fs.readFileSync(path.resolve(__dirname, "..", "package.json"), "utf8"));
}

function helpText() {
  return [
    "gptconnect - pull ChatGPT conversations into Claude Code",
    "",
    "Usage:",
    "  gptconnect --help",
    "  gptconnect --version",
    "  gptconnect pull web <url> [--output <dir>] [--no-images] [--no-files] [--json]",
    "  gptconnect pull app <query> [--output <dir>] [--no-images] [--no-files] [--json]",
    "  gptconnect install --skills [--local] [--user]",
    "",
    "Options:",
    "  --output, -o <dir>  Write output to a specific directory",
    "  --no-images         Record image skipping intent (Phase 1 does not enforce it)",
    "  --no-files          Record file skipping intent (Phase 1 does not enforce it)",
    "  --json              Print JSON only to stdout",
    "  --skills            Install the Claude Code skill",
    "  --local             Install the skill only into ./.claude/skills/",
    "  --user              Install the skill only into $CODEX_HOME/skills/"
  ].join("\n");
}

function parseArgv(argv) {
  const positionals = [];
  const options = {
    includeImages: true,
    includeFiles: true,
    json: false,
    skills: false,
    local: false,
    user: false
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--json") options.json = true;
    else if (arg === "--no-images") options.includeImages = false;
    else if (arg === "--no-files") options.includeFiles = false;
    else if (arg === "--skills") options.skills = true;
    else if (arg === "--local") options.local = true;
    else if (arg === "--user") options.user = true;
    else if (arg === "--output" || arg === "-o") {
      i += 1;
      options.output = argv[i];
    } else {
      positionals.push(arg);
    }
  }
  return { positionals, options };
}

function renderHuman(result) {
  if (result.ok) {
    if (result.mode === "install") {
      return [`OK: ${result.message}`, ...(result.targets || []).map((item) => `${item.type}: ${item.status}${item.path ? ` ${item.path}` : ""}`)].join("\n");
    }
    return [
      `OK: ${result.mode} pull completed.`,
      result.conversationId ? `Conversation: ${result.conversationId}` : "",
      result.outputDir ? `Output: ${result.outputDir}` : "",
      result.conversationFile ? `Conversation file: ${result.conversationFile}` : "",
      ...(result.warnings || []).map((warning) => `Warning: ${warning.message || warning}`)
    ].filter(Boolean).join("\n");
  }
  if (result.status === "multiple_matches") {
    return [
      `Needs selection: ${result.message}`,
      ...(result.candidates || []).map((item) => `[${item.index}] ${item.title} (${item.id})`)
    ].join("\n");
  }
  return `Error (${result.status}): ${result.message || "Command failed."}`;
}

async function dispatch(positionals, options) {
  const [command, subcommand, ...rest] = positionals;
  if (!command || command === "--help" || command === "-h") {
    return { special: "help", code: 0, text: helpText() };
  }
  if (command === "--version" || command === "-v") {
    return { special: "version", code: 0, text: readPackage().version };
  }
  if (command === "pull" && subcommand === "web") {
    return runPullWeb(rest, options);
  }
  if (command === "pull" && subcommand === "app") {
    return runPullApp(rest, options);
  }
  if (command === "install") {
    return runInstall(rest, options);
  }
  return failResult("invalid_command", "Unknown command. Run gptconnect --help for usage.");
}

async function runCli(argv = process.argv.slice(2), streams = { stdout: process.stdout, stderr: process.stderr }) {
  const { positionals, options } = parseArgv(argv);
  let result;
  try {
    result = await dispatch(positionals, options);
  } catch (error) {
    result = failResult("unknown_error", error.message);
  }

  if (result.special) {
    streams.stdout.write(`${result.text}\n`);
    return result.code;
  }

  if (options.json) {
    streams.stdout.write(`${JSON.stringify(result)}\n`);
  } else {
    const output = renderHuman(result);
    if (result.ok) streams.stdout.write(`${output}\n`);
    else streams.stderr.write(`${output}\n`);
  }
  return exitCodeForStatus(result.status);
}

function main() {
  runCli().then((code) => {
    process.exitCode = code;
  });
}

module.exports = {
  dispatch,
  helpText,
  main,
  parseArgv,
  renderHuman,
  runCli
};

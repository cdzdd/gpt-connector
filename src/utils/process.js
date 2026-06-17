const { spawn } = require("node:child_process");
const { appendLog } = require("./fs");

function commandExists(command) {
  const checker = process.platform === "win32" ? "where" : "command";
  const args = process.platform === "win32" ? [command] : ["-v", command];
  return runProcess(checker, args).then((result) => result.code === 0);
}

function runProcess(command, args = [], options = {}) {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: options.env,
      shell: options.shell === undefined ? process.platform === "win32" : options.shell
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", async (error) => {
      stderr += error.message;
      await writeLog(options.logFile, command, args, stdout, stderr);
      resolve({ code: 127, stdout, stderr, error });
    });
    child.on("close", async (code) => {
      await writeLog(options.logFile, command, args, stdout, stderr);
      resolve({ code, stdout, stderr });
    });
  });
}

async function writeLog(logFile, command, args, stdout, stderr) {
  if (!logFile) return;
  const rendered = [
    `$ ${command} ${args.join(" ")}`,
    stdout ? `stdout:\n${stdout}` : "",
    stderr ? `stderr:\n${stderr}` : ""
  ].filter(Boolean).join("\n");
  await appendLog(logFile, `${rendered}\n`);
}

module.exports = {
  commandExists,
  runProcess
};

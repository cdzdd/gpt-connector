const fs = require("node:fs");
const path = require("node:path");

function findProjectRoot(startDir = process.cwd()) {
  let current = path.resolve(startDir);
  while (true) {
    if (fs.existsSync(path.join(current, "package.json"))) {
      return current;
    }
    const parent = path.dirname(current);
    if (parent === current) {
      return path.resolve(startDir);
    }
    current = parent;
  }
}

function sanitizeFileName(input, fallback = "conversation") {
  const text = String(input || "")
    .normalize("NFKC")
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\.+/, "")
    .slice(0, 120);
  return text || fallback;
}

function defaultOutputDir(id, options = {}) {
  const root = options.projectRoot || findProjectRoot(options.cwd);
  return path.resolve(root, "conversations", sanitizeFileName(id));
}

function getCodexHome(env = process.env) {
  return env.CODEX_HOME ? path.resolve(env.CODEX_HOME) : null;
}

function packageRoot() {
  return path.resolve(__dirname, "..", "..");
}

function skillSourceDir() {
  return path.join(packageRoot(), "skills", "gpt-connector");
}

module.exports = {
  defaultOutputDir,
  findProjectRoot,
  getCodexHome,
  packageRoot,
  sanitizeFileName,
  skillSourceDir
};

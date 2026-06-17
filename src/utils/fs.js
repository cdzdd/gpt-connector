const fs = require("node:fs");
const path = require("node:path");

async function ensureDir(dir) {
  await fs.promises.mkdir(dir, { recursive: true });
  return dir;
}

async function copyDir(src, dest) {
  await ensureDir(dest);
  const entries = await fs.promises.readdir(src, { withFileTypes: true });
  for (const entry of entries) {
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      await copyDir(from, to);
    } else if (entry.isFile()) {
      await ensureDir(path.dirname(to));
      await fs.promises.copyFile(from, to);
    }
  }
}

async function exists(filePath) {
  try {
    await fs.promises.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function fileExistsAndNonEmpty(filePath) {
  try {
    const stat = await fs.promises.stat(filePath);
    return stat.isFile() && stat.size > 0;
  } catch {
    return false;
  }
}

async function readJson(filePath) {
  return JSON.parse(await fs.promises.readFile(filePath, "utf8"));
}

async function writeJson(filePath, value) {
  await ensureDir(path.dirname(filePath));
  await fs.promises.writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

async function appendLog(filePath, text) {
  if (!filePath) return;
  await ensureDir(path.dirname(filePath));
  await fs.promises.appendFile(filePath, text, "utf8");
}

module.exports = {
  appendLog,
  copyDir,
  ensureDir,
  exists,
  fileExistsAndNonEmpty,
  readJson,
  writeJson
};

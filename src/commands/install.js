const path = require("node:path");
const { copyDir, ensureDir, exists } = require("../utils/fs");
const { findProjectRoot, getCodexHome, skillSourceDir } = require("../utils/paths");
const { failResult, okResult } = require("../utils/result");

function resolveInstallTargets(options = {}) {
  const sourceDir = options.sourceDir || skillSourceDir();
  const projectRoot = options.projectRoot || findProjectRoot(options.cwd);
  const codexHome = options.codexHome === undefined ? getCodexHome(options.env) : options.codexHome;
  const wantLocal = options.local || (!options.local && !options.user);
  const wantUser = options.user || (!options.local && !options.user);
  const targets = [];

  if (wantLocal) {
    targets.push({
      type: "local",
      path: path.join(projectRoot, ".claude", "skills", "gpt-connector"),
      sourceDir
    });
  }
  if (wantUser) {
    if (codexHome) {
      targets.push({
        type: "user",
        path: path.join(codexHome, "skills", "gpt-connector"),
        sourceDir
      });
    } else {
      targets.push({
        type: "user",
        path: null,
        sourceDir,
        skipped: true,
        warning: "CODEX_HOME is not set; user-level skill install was skipped."
      });
    }
  }
  return targets;
}

async function runInstall(args = [], options = {}) {
  if (!options.skills) {
    return failResult("missing_skills_flag", "install requires --skills.", { mode: "install" });
  }

  const targets = resolveInstallTargets(options);
  const results = [];
  const warnings = [];
  for (const target of targets) {
    if (target.skipped) {
      warnings.push({ code: "codex_home_missing", message: target.warning });
      results.push({ type: target.type, status: "skipped", path: target.path, message: target.warning });
      continue;
    }
    try {
      await ensureDir(target.path);
      await copyDir(target.sourceDir, target.path);
      const skillFile = path.join(target.path, "SKILL.md");
      if (!(await exists(skillFile))) {
        return failResult("verify_failed", `Installed skill is missing SKILL.md at ${skillFile}.`, {
          mode: "install",
          targets: results
        });
      }
      results.push({ type: target.type, status: "installed", path: target.path });
    } catch (error) {
      return failResult("install_failed", error.message, {
        mode: "install",
        targets: results
      });
    }
  }

  if (results.length > 0 && results.every((item) => item.status === "skipped")) {
    return failResult("codex_home_missing", "No install target was available.", {
      mode: "install",
      targets: results,
      warnings
    });
  }

  return okResult({
    mode: "install",
    message: "Skill install completed.",
    targets: results,
    warnings
  });
}

module.exports = {
  resolveInstallTargets,
  runInstall
};

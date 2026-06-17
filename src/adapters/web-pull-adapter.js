const fs = require("node:fs");
const path = require("node:path");
const { copyDir, ensureDir } = require("../utils/fs");
const { commandExists, runProcess } = require("../utils/process");
const { failResult, okResult } = require("../utils/result");
const { logFilePath } = require("../output/write-manifest");
const { renderConversationMarkdown } = require("../utils/conversation-markdown");
const { chatGptDomExtractAllExpression } = require("../utils/chatgpt-dom-extract");

function extractConversationId(url) {
  try {
    const parsed = new URL(url.startsWith("http") ? url : `https://${url}`);
    if (!/(^|\.)chatgpt\.com$/i.test(parsed.hostname)) return null;
    const match = parsed.pathname.match(/^\/c\/([^/?#]+)\/?$/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

async function pullWeb({
  url,
  outputDir,
  includeImages = true,
  includeFiles = true,
  commandAvailable = commandExists,
  runner = runProcess,
  fixtureOutputDir
}) {
  const conversationId = extractConversationId(url);
  if (!conversationId) {
    return failResult("invalid_url", "Expected a ChatGPT URL like https://chatgpt.com/c/<id>.", { mode: "web" });
  }

  const absoluteOutputDir = path.resolve(outputDir);
  await ensureDir(absoluteOutputDir);
  const logFile = logFilePath(absoluteOutputDir);
  await fs.promises.appendFile(
    logFile,
    `web pull requested: id=${conversationId} includeImages=${includeImages} includeFiles=${includeFiles}\n`,
    "utf8"
  );

  if (fixtureOutputDir) {
    await copyDir(fixtureOutputDir, absoluteOutputDir);
    return okResult({
      mode: "web",
      conversationId,
      outputDir: absoluteOutputDir,
      conversationFile: path.join(absoluteOutputDir, "conversation.md")
    });
  }

  const hasPlaywrightCli = await commandAvailable("playwright-cli");
  const hasPlaywright = hasPlaywrightCli || await commandAvailable("playwright");
  if (!hasPlaywright) {
    return failResult("playwright_missing", "playwright-cli is not available.", { mode: "web", conversationId, outputDir: absoluteOutputDir });
  }

  const command = hasPlaywrightCli ? "playwright-cli" : "playwright";
  const openArgs = hasPlaywrightCli
    ? ["-s=chatgpt", "open", url, "--headed", "--persistent"]
    : ["open", url];
  const openResult = await runner(command, openArgs, { logFile, cwd: process.cwd() });
  if (looksLikeAuthFailure(`${openResult.stdout || ""}\n${openResult.stderr || ""}`)) {
    return failResult("auth_required", "ChatGPT web login is required before pulling this conversation.", {
      mode: "web",
      conversationId,
      outputDir: absoluteOutputDir
    });
  }
  if (openResult.code !== 0) {
    return failResult("extract_failed", "Web browser open command failed.", {
      mode: "web",
      conversationId,
      outputDir: absoluteOutputDir
    });
  }

  const extractFile = path.join(absoluteOutputDir, "extract-web.js");
  await fs.promises.writeFile(extractFile, webExtractCode(), "utf8");
  const extractArgs = hasPlaywrightCli
    ? ["-s=chatgpt", "--raw", "run-code", "--filename", extractFile]
    : ["run-code", extractFile];
  const result = await runner(command, extractArgs, { logFile, cwd: process.cwd() });
  if (looksLikeAuthFailure(result.stderr || "")) {
    return failResult("auth_required", "ChatGPT web login is required before pulling this conversation.", {
      mode: "web",
      conversationId,
      outputDir: absoluteOutputDir
    });
  }
  if (result.code !== 0) {
    return failResult("extract_failed", "Web extraction command failed.", {
      mode: "web",
      conversationId,
      outputDir: absoluteOutputDir
    });
  }

  const conversationFile = path.join(absoluteOutputDir, "conversation.md");
  try {
    const data = JSON.parse(String(result.stdout || "").trim());
    if (!Array.isArray(data.turns) || data.turns.length === 0) {
      return failResult("auth_required", "The ChatGPT conversation was not visible. Log in or open the shared conversation, then retry.", {
        mode: "web",
        conversationId,
        outputDir: absoluteOutputDir
      });
    }
    await fs.promises.writeFile(conversationFile, renderConversationMarkdown(data), "utf8");
  } catch (error) {
    await fs.promises.appendFile(logFile, `web extraction parse error: ${error.message}\nstdout:\n${result.stdout}\n`, "utf8");
    return failResult("extract_failed", "Web extraction did not produce conversation.md.", {
      mode: "web",
      conversationId,
      outputDir: absoluteOutputDir
    });
  }

  return okResult({
    mode: "web",
    conversationId,
    outputDir: absoluteOutputDir,
    conversationFile
  });
}

module.exports = {
  extractConversationId,
  pullWeb
};

function looksLikeAuthFailure(text) {
  const value = String(text || "").toLowerCase();
  return [
    "log in to chatgpt",
    "sign in to chatgpt",
    "please log in",
    "please sign in",
    "unauthorized",
    "authentication required"
  ].some((needle) => value.includes(needle));
}

function webExtractCode() {
  return `async page => {
  await page.waitForLoadState('domcontentloaded', { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(5000);
  await page.waitForSelector('[data-testid^="conversation-turn-"], [data-message-author-role], article', { timeout: 25000 }).catch(() => {});
  await page.evaluate(async () => {
    const scroller = document.scrollingElement || document.body;
    for (let y = 0; y < scroller.scrollHeight; y += 900) {
      window.scrollTo(0, y);
      await new Promise(r => setTimeout(r, 250));
    }
    window.scrollTo(0, 0);
  }).catch(() => {});
  return JSON.parse(await page.evaluate(${JSON.stringify(chatGptDomExtractAllExpression())}));
}`;
}

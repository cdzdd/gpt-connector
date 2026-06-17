const fs = require("node:fs");
const path = require("node:path");
const { fileExistsAndNonEmpty } = require("../utils/fs");
const { failResult, okResult } = require("../utils/result");

const EXTERNAL_SCHEMES = /^(https?:|mailto:|data:|tel:|ftp:|#)/i;

function attachmentKind(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if ([".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg"].includes(ext)) return "image";
  if ([".zip", ".7z", ".rar", ".tar", ".gz"].includes(ext)) return "archive";
  if ([".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".txt", ".md", ".json", ".js", ".ts", ".py", ".java"].includes(ext)) return "document";
  return "unknown";
}

function extractMarkdownLinks(markdown) {
  const links = [];
  const regex = /!?\[[^\]]*]\(([^)\n]+)\)/g;
  let match;
  while ((match = regex.exec(markdown)) !== null) {
    let target = match[1].trim();
    if ((target.startsWith("\"") && target.endsWith("\"")) || (target.startsWith("'") && target.endsWith("'"))) {
      target = target.slice(1, -1);
    }
    const withoutTitle = target.split(/\s+["'][^"']*["']$/)[0];
    links.push(withoutTitle);
  }
  return links;
}

async function validateOutput({ outputDir }) {
  const absoluteOutputDir = path.resolve(outputDir || "");
  if (!outputDir || !fs.existsSync(absoluteOutputDir)) {
    return failResult("output_invalid", "Output directory does not exist.");
  }

  const conversationFile = path.join(absoluteOutputDir, "conversation.md");
  if (!(await fileExistsAndNonEmpty(conversationFile))) {
    return failResult("output_invalid", "conversation.md is missing or empty.", {
      outputDir: absoluteOutputDir,
      conversationFile
    });
  }

  const markdown = await fs.promises.readFile(conversationFile, "utf8");
  const attachments = [];
  const warnings = [];
  const seen = new Set();

  for (const rawLink of extractMarkdownLinks(markdown)) {
    if (!rawLink || EXTERNAL_SCHEMES.test(rawLink)) continue;
    const cleanLink = rawLink.split("#")[0];
    if (!cleanLink) continue;
    let decoded = cleanLink;
    try {
      decoded = decodeURIComponent(cleanLink);
    } catch {
      decoded = cleanLink;
    }
    const absoluteTarget = path.resolve(absoluteOutputDir, decoded);
    const relative = path.relative(absoluteOutputDir, absoluteTarget);
    if (relative.startsWith("..") || path.isAbsolute(relative)) {
      warnings.push({
        code: "attachment_outside_output",
        path: decoded,
        message: `Attachment link points outside outputDir: ${decoded}`
      });
      continue;
    }
    if (seen.has(relative)) continue;
    seen.add(relative);
    const exists = fs.existsSync(absoluteTarget);
    const item = {
      path: relative.replace(/\\/g, "/"),
      kind: attachmentKind(relative),
      status: exists ? "ok" : "missing"
    };
    attachments.push(item);
    if (!exists) {
      warnings.push({
        code: "attachment_missing",
        path: item.path,
        message: `Attachment is referenced but missing: ${item.path}`
      });
    }
  }

  return okResult({
    outputDir: absoluteOutputDir,
    conversationFile,
    files: {
      conversation: "conversation.md",
      attachments
    },
    warnings
  });
}

module.exports = {
  attachmentKind,
  extractMarkdownLinks,
  validateOutput
};

function normalizeText(text) {
  return String(text || "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const path = require("node:path");

function renderConversationMarkdown(data) {
  const lines = [];
  lines.push(`# ${normalizeText(data.title) || "ChatGPT Conversation"}`);
  lines.push("");
  if (data.url) {
    lines.push(`Source: ${data.url}`);
    lines.push("");
  }

  const turns = Array.isArray(data.turns) ? data.turns : [];
  for (const turn of turns) {
    const role = turn.role === "user" ? "User" : "Assistant";
    const text = normalizeText(turn.text);
    if (!text) continue;
    lines.push(`## ${role}`);
    lines.push("");
    lines.push(text);
    lines.push("");
    const userFiles = (turn.tiles || []).map((name) => findAttachment(data.attachments, name)).filter(Boolean);
    if (userFiles.length > 0) {
      lines.push("**上传的文件**:");
      for (const file of userFiles) lines.push(`- [${file.name}](${file.name})`);
      lines.push("");
    }
    let generated = [];
    if (role === "Assistant") {
      generated = (turn.dlButtons || []).map((name) => findAttachment(data.attachments, name)).filter(Boolean);
      if (generated.length === 0) {
        generated = (data.attachments || []).filter((item) => item.source === "ChatGPT 生成");
      }
    }
    for (const file of generated) {
      lines.push(`- [${file.name}](${file.name})`);
    }
    if (generated.length > 0) lines.push("");
    const images = (turn.images || []).map((image) => findImageAttachment(data.attachments, image)).filter(Boolean);
    for (const image of images) {
      if (image.status === "ok") lines.push(`![${image.alt || image.name}](${image.name})`);
      else if (image.url) lines.push(`_[图片 ${image.name} 下载失败](${image.url})_`);
      lines.push("");
    }
  }

  if (lines.length <= 4 && data.text) {
    lines.push(normalizeText(data.text));
    lines.push("");
  }
  const attachments = dedupeAttachments(data.attachments || []);
  if (attachments.length > 0) {
    lines.push("---");
    lines.push("");
    lines.push("## 附件清单");
    lines.push("");
    lines.push("| 文件名 | 来源 | 大小 | 状态 |");
    lines.push("|--------|------|------|------|");
    for (const item of attachments) {
      lines.push(`| [${item.name}](${item.name}) | ${item.source || ""} | ${item.sizeLabel || ""} | ${item.status || "ok"} |`);
    }
  }
  return `${lines.join("\n").replace(/\n{3,}/g, "\n\n").trim()}\n`;
}

function dedupeAttachments(attachments) {
  const seen = new Set();
  const out = [];
  for (const item of attachments) {
    if (!item || !item.name || seen.has(item.name)) continue;
    seen.add(item.name);
    out.push(item);
  }
  return out;
}

function findAttachment(attachments = [], name) {
  const normalized = normalizeAttachmentName(name);
  return attachments.find((item) => normalizeAttachmentName(item.name) === normalized);
}

function findImageAttachment(attachments = [], image) {
  if (!image) return null;
  return attachments.find((item) => item.kind === "image" && (item.url === image.src || item.originalUrl === image.src || item.alt === image.alt));
}

function normalizeAttachmentName(name) {
  return path.basename(String(name || "").trim().replace(/[<>:"/\\|?*]/g, "_"));
}

module.exports = {
  dedupeAttachments,
  normalizeAttachmentName,
  normalizeText,
  renderConversationMarkdown
};

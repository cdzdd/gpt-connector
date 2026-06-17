const fs = require("node:fs");
const path = require("node:path");
const { copyDir, ensureDir } = require("../utils/fs");
const { runProcess } = require("../utils/process");
const { failResult, okResult } = require("../utils/result");
const { logFilePath } = require("../output/write-manifest");
const { cdpEvaluate, connectCdp } = require("../utils/cdp");
const { renderConversationMarkdown } = require("../utils/conversation-markdown");
const { normalizeAttachmentName } = require("../utils/conversation-markdown");
const { chatGptDomExtractAllExpression } = require("../utils/chatgpt-dom-extract");

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuidQuery(query) {
  return UUID_PATTERN.test(String(query || "").trim());
}

function pageTargets(targets) {
  return (Array.isArray(targets) ? targets : []).filter((target) => target.type === "page" && target.webSocketDebuggerUrl);
}

function filterCandidates(conversations, query) {
  const needle = normalizeSearchText(query);
  const parts = String(query || "")
    .split(/[\s\-–—_:：,，.。/\\|]+/u)
    .map(normalizeSearchText)
    .filter(Boolean);
  return conversations
    .filter((item) => {
      const title = normalizeSearchText(item.title);
      return title.includes(needle) || (parts.length > 0 && parts.every((part) => title.includes(part)));
    })
    .map((item, index) => ({ id: item.id, title: item.title, index }));
}

function normalizeSearchText(value) {
  return String(value || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s\-–—_:：,，.。/\\|]/gu, "");
}

async function defaultFetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`CDP request failed: ${response.status}`);
  return response.json();
}

async function findChatGptExePath(runner) {
  const processScript = "Get-Process -Name ChatGPT -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Path";
  let result = await runner("powershell.exe", ["-NoProfile", "-Command", processScript], { shell: false });
  let found = String(result.stdout || "").trim().split(/\r?\n/)[0] || "";
  if (found) return found;

  const appxScript = [
    "$pkg = Get-AppxPackage -Name OpenAI.ChatGPT-Desktop -ErrorAction SilentlyContinue | Select-Object -First 1",
    "if ($pkg) { Join-Path $pkg.InstallLocation 'app\\ChatGPT.exe' }"
  ].join("; ");
  result = await runner("powershell.exe", ["-NoProfile", "-Command", appxScript], { shell: false });
  found = String(result.stdout || "").trim().split(/\r?\n/)[0] || "";
  return found;
}

async function restartChatGptWithCdp({ runner, logFile }) {
  const exePath = await findChatGptExePath(runner);
  if (!exePath) {
    return { ok: false, message: "ChatGPT App process was not found, so its executable path could not be resolved." };
  }

  const script = [
    "Get-Process -Name ChatGPT -ErrorAction SilentlyContinue | Stop-Process -Force",
    "Start-Sleep -Seconds 3",
    `$exe = ${JSON.stringify(exePath)}`,
    "Start-Process -FilePath $exe -ArgumentList '--remote-debugging-port=9222'"
  ].join("; ");
  const result = await runner("powershell.exe", ["-NoProfile", "-Command", script], { logFile, shell: false });
  if (result.code !== 0) {
    return { ok: false, message: result.stderr || "Failed to restart ChatGPT App with CDP." };
  }
  return { ok: true, exePath };
}

async function waitForCdpPage({ fetchJson, timeoutMs = 120000, intervalMs = 3000 }) {
  const start = Date.now();
  let lastError = "";
  while (Date.now() - start < timeoutMs) {
    try {
      const targets = await fetchJson("http://127.0.0.1:9222/json");
      const pages = pageTargets(targets);
      if (pages.length > 0) return { ok: true, targets, pages };
      lastError = "CDP returned no page target yet.";
    } catch (error) {
      lastError = error.message;
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  return { ok: false, message: lastError || "Timed out waiting for ChatGPT App CDP." };
}

async function defaultDiscoverConversations({ target }) {
  const value = await cdpEvaluate(target.webSocketDebuggerUrl, `JSON.stringify([...document.querySelectorAll('nav a[href*="/c/"], a[href*="/c/"]')].map((a, index) => {
    const href = a.getAttribute('href') || '';
    return {
      id: (href.split('/c/')[1] || '').split(/[?#]/)[0],
      title: (a.textContent || '').trim().slice(0, 120),
      index
    };
  }).filter(item => item.id && item.title))`);
  return JSON.parse(value || "[]");
}

async function defaultExtractConversation({ target, conversationId, outputDir, runner = runProcess, logFile }) {
  const client = await connectCdp(target.webSocketDebuggerUrl);
  try {
    await client.send("Page.enable").catch(() => {});
    await logStep(logFile, "cdp: navigate via Runtime.evaluate");
    await client.send("Runtime.evaluate", {
      expression: `setTimeout(() => { location.href = ${JSON.stringify(`https://chatgpt.com/c/${conversationId}`)}; }, 0); "navigating"`,
      returnByValue: true
    }, 10000);
    await new Promise((resolve) => setTimeout(resolve, 7000));
    await logStep(logFile, "cdp: extract conversation DOM");
    const value = await client.send("Runtime.evaluate", {
      expression: appExtractExpression(),
      awaitPromise: true,
      returnByValue: true
    }, 90000);
    const data = JSON.parse(value?.result?.value || "{}");
    if (!Array.isArray(data.turns) || data.turns.length === 0) {
      throw new Error("No conversation turns were visible in ChatGPT App.");
    }

    const conversationFile = path.join(outputDir, "conversation.md");
    await fs.promises.writeFile(conversationFile, renderConversationMarkdown(data), "utf8");
    return { conversationFile, attachments: [] };
  } finally {
    client.close();
  }
}

async function discoverClickableAttachmentLabels(client) {
  const result = await client.send("Runtime.evaluate", {
    expression: `JSON.stringify([...document.querySelectorAll('button')].map(b => {
      const text = (b.innerText || '').trim();
      const aria = b.getAttribute('aria-label') || '';
      const cls = String(b.className || '');
      const label = text || aria;
      const fileLike = cls.includes('file-tile') || /\\.(docx?|xlsx?|pptx?|pdf|zip|java|py|html|md)$/i.test(label);
      const downloadLike = label.includes('下载') || /download/i.test(label);
      if (label === '下载应用') return '';
      return fileLike || downloadLike ? label : '';
    }).filter(Boolean))`,
    returnByValue: true
  }, 10000);
  try {
    return [...new Set(JSON.parse(result?.result?.value || "[]"))];
  } catch {
    return [];
  }
}

async function clickAttachmentLabel(client, label) {
  const found = await client.send("Runtime.evaluate", {
    expression: `(() => {
      const label = ${JSON.stringify(label)};
      for (const b of document.querySelectorAll('button')) {
        const text = (b.innerText || '').trim();
        const aria = b.getAttribute('aria-label') || '';
        if (text === label || aria === label) {
          b.scrollIntoView({ block: 'center' });
          const rect = b.getBoundingClientRect();
          return JSON.stringify({
            found: true,
            label,
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height / 2,
            width: rect.width,
            height: rect.height
          });
        }
      }
      return JSON.stringify({ found: false, label });
    })()`,
    returnByValue: true
  }, 10000);
  const payload = JSON.parse(found?.result?.value || "{}");
  if (!payload.found) return `not-found:${label}`;
  await new Promise((resolve) => setTimeout(resolve, 350));
  await client.send("Input.dispatchMouseEvent", {
    type: "mouseMoved",
    x: Math.max(1, payload.x),
    y: Math.max(1, payload.y),
    button: "none"
  }, 5000).catch(() => {});
  await client.send("Input.dispatchMouseEvent", {
    type: "mousePressed",
    x: Math.max(1, payload.x),
    y: Math.max(1, payload.y),
    button: "left",
    clickCount: 1
  }, 5000);
  await client.send("Input.dispatchMouseEvent", {
    type: "mouseReleased",
    x: Math.max(1, payload.x),
    y: Math.max(1, payload.y),
    button: "left",
    clickCount: 1
  }, 5000);
  return label;
}

async function saveWindowsDownloadDialog({ runner, outputDir, label, logFile }) {
  if (process.platform !== "win32") return null;
  const source = String(label || "").includes("下载") ? "ChatGPT 生成" : "用户上传";
  const guessName = normalizeAttachmentName(label);
  const script = `
$ErrorActionPreference = 'SilentlyContinue'
$outDir = ${JSON.stringify(path.resolve(outputDir))}
$guessName = ${JSON.stringify(guessName)}
$source = ${JSON.stringify(source)}
[void][System.Reflection.Assembly]::LoadWithPartialName('UIAutomationClient')
[void][System.Reflection.Assembly]::LoadWithPartialName('UIAutomationTypes')
Add-Type -AssemblyName System.Windows.Forms | Out-Null

function To-JsonLine($value) {
  $value | ConvertTo-Json -Compress -Depth 4
}

function Get-ValuePattern($element) {
  try { return $element.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern) } catch { return $null }
}

function Find-SaveDialog {
  $root = [System.Windows.Automation.AutomationElement]::RootElement
  $windowCond = New-Object System.Windows.Automation.PropertyCondition(
    [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
    [System.Windows.Automation.ControlType]::Window
  )
  for ($i = 0; $i -lt 40; $i++) {
    $windows = $root.FindAll([System.Windows.Automation.TreeScope]::Children, $windowCond)
    foreach ($window in $windows) {
      $name = $window.Current.Name
      if ($name -match '^(Save As|另存为|保存为)$') { return $window }
    }
    Start-Sleep -Milliseconds 250
  }
  return $null
}

function Invoke-NamedButton($container, [string[]]$patterns) {
  $buttonCond = New-Object System.Windows.Automation.PropertyCondition(
    [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
    [System.Windows.Automation.ControlType]::Button
  )
  $buttons = $container.FindAll([System.Windows.Automation.TreeScope]::Descendants, $buttonCond)
  foreach ($button in $buttons) {
    $name = $button.Current.Name
    foreach ($pattern in $patterns) {
      if ($name -match $pattern) {
        try {
          $invoke = $button.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)
          $invoke.Invoke()
          return $true
        } catch {}
      }
    }
  }
  return $false
}

function Confirm-Overwrite {
  $root = [System.Windows.Automation.AutomationElement]::RootElement
  $windowCond = New-Object System.Windows.Automation.PropertyCondition(
    [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
    [System.Windows.Automation.ControlType]::Window
  )
  for ($i = 0; $i -lt 12; $i++) {
    $windows = $root.FindAll([System.Windows.Automation.TreeScope]::Children, $windowCond)
    foreach ($window in $windows) {
      $name = $window.Current.Name
      if ($name -match 'Confirm Save As|确认另存为|确认保存|替换|保存') {
        if (Invoke-NamedButton $window @('^Yes$', '^是$', '^替换', '^保存')) { return $true }
      }
    }
    Start-Sleep -Milliseconds 250
  }
  return $false
}

$dialog = Find-SaveDialog
if (-not $dialog) {
  To-JsonLine @{ ok = $false; status = 'not_found' }
  exit 0
}

$editCond = New-Object System.Windows.Automation.PropertyCondition(
  [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
  [System.Windows.Automation.ControlType]::Edit
)
$edits = $dialog.FindAll([System.Windows.Automation.TreeScope]::Descendants, $editCond)
$fileEdit = $null
$fileName = ''
foreach ($edit in $edits) {
  $valuePattern = Get-ValuePattern $edit
  if ($valuePattern -ne $null) {
    $value = [string]$valuePattern.Current.Value
    if ($value.Trim()) {
      $fileEdit = $edit
      $fileName = $value.Trim()
      break
    }
  }
}
if (-not $fileName) { $fileName = $guessName }
$fileName = [System.IO.Path]::GetFileName($fileName)
if (-not $fileName) {
  To-JsonLine @{ ok = $false; status = 'missing_name' }
  exit 0
}

New-Item -ItemType Directory -Force -Path $outDir | Out-Null
$fullPath = Join-Path $outDir $fileName
if ($fileEdit -ne $null) {
  $valuePattern = Get-ValuePattern $fileEdit
  if ($valuePattern -ne $null) {
    try { $valuePattern.SetValue($fullPath) } catch {
      $fileEdit.SetFocus()
      [System.Windows.Forms.SendKeys]::SendWait('^a')
      [System.Windows.Forms.SendKeys]::SendWait($fullPath)
    }
  }
} else {
  $dialog.SetFocus()
  [System.Windows.Forms.SendKeys]::SendWait('%n')
  [System.Windows.Forms.SendKeys]::SendWait('^a')
  [System.Windows.Forms.SendKeys]::SendWait($fullPath)
}

if (-not (Invoke-NamedButton $dialog @('^Save$', '^保存'))) {
  $dialog.SetFocus()
  [System.Windows.Forms.SendKeys]::SendWait('{ENTER}')
}
Start-Sleep -Milliseconds 700
Confirm-Overwrite | Out-Null

$deadline = (Get-Date).AddSeconds(20)
while ((Get-Date) -lt $deadline) {
  if (Test-Path -LiteralPath $fullPath) {
    $item = Get-Item -LiteralPath $fullPath
    if ($item.Length -gt 0) {
      To-JsonLine @{ ok = $true; status = 'ok'; name = $fileName; path = $fullPath; size = $item.Length; source = $source }
      exit 0
    }
  }
  Start-Sleep -Milliseconds 500
}

To-JsonLine @{ ok = $false; status = 'not_saved'; name = $fileName; path = $fullPath; source = $source }
`;
  const result = await runner("powershell.exe", ["-NoProfile", "-STA", "-Command", script], { logFile, shell: false });
  const raw = String(result.stdout || "").trim().split(/\r?\n/).filter(Boolean).at(-1) || "";
  let parsed = null;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = null;
  }
  if (!parsed?.ok) {
    await logStep(logFile, `dialog: save skipped label=${label} status=${parsed?.status || "unknown"}`);
    return null;
  }
  await logStep(logFile, `dialog: saved ${parsed.name} (${parsed.size} bytes)`);
  return {
    name: normalizeAttachmentName(parsed.name),
    source: parsed.source || source,
    kind: guessKind(parsed.name),
    status: "ok",
    size: parsed.size || 0,
    sizeLabel: formatSize(parsed.size || 0)
  };
}

async function logStep(logFile, message) {
  if (!logFile) return;
  await fs.promises.appendFile(logFile, `${message}\n`, "utf8").catch(() => {});
}

async function pullApp({
  query,
  outputDir,
  includeImages = true,
  includeFiles = true,
  fetchJson = defaultFetchJson,
  discoverConversations = defaultDiscoverConversations,
  extractConversation = defaultExtractConversation,
  runner = runProcess,
  fixtureOutputDir,
  autoStartCdp = false
}) {
  const cleanedQuery = String(query || "").trim();
  if (!cleanedQuery) {
    return failResult("missing_argument", "pull app requires a title keyword or conversation uuid.", { mode: "app" });
  }

  const absoluteOutputDir = path.resolve(outputDir);
  await ensureDir(absoluteOutputDir);
  const logFile = logFilePath(absoluteOutputDir);
  await fs.promises.appendFile(
    logFile,
    `app pull requested: query=${cleanedQuery} includeImages=${includeImages} includeFiles=${includeFiles}\n`,
    "utf8"
  );

  const startupWarnings = [];
  let targets;
  try {
    targets = await fetchJson("http://127.0.0.1:9222/json");
  } catch (error) {
    if (!autoStartCdp) {
      return failResult("cdp_unavailable", "ChatGPT App CDP endpoint is not available.", { mode: "app", outputDir: absoluteOutputDir });
    }
    await fs.promises.appendFile(logFile, `CDP unavailable (${error.message}); restarting ChatGPT App with --remote-debugging-port=9222.\n`, "utf8");
    const restart = await restartChatGptWithCdp({ runner, logFile });
    if (!restart.ok) {
      return failResult("cdp_unavailable", restart.message, { mode: "app", outputDir: absoluteOutputDir });
    }
    startupWarnings.push({
      code: "chatgpt_app_restarted",
      message: "ChatGPT App was restarted with --remote-debugging-port=9222."
    });
    const waited = await waitForCdpPage({ fetchJson });
    if (!waited.ok) {
      return failResult("cdp_unavailable", waited.message, { mode: "app", outputDir: absoluteOutputDir, warnings: startupWarnings });
    }
    targets = waited.targets;
  }
  const pages = pageTargets(targets);
  if (pages.length === 0) {
    if (!autoStartCdp) {
      return failResult("cdp_unavailable", "No page target was found in the CDP target list.", { mode: "app", outputDir: absoluteOutputDir });
    }
    await fs.promises.appendFile(logFile, "CDP returned no page target; restarting ChatGPT App with --remote-debugging-port=9222.\n", "utf8");
    const restart = await restartChatGptWithCdp({ runner, logFile });
    if (!restart.ok) {
      return failResult("cdp_unavailable", restart.message, { mode: "app", outputDir: absoluteOutputDir });
    }
    startupWarnings.push({
      code: "chatgpt_app_restarted",
      message: "ChatGPT App was restarted with --remote-debugging-port=9222."
    });
    const waited = await waitForCdpPage({ fetchJson });
    if (!waited.ok) {
      return failResult("cdp_unavailable", waited.message, { mode: "app", outputDir: absoluteOutputDir, warnings: startupWarnings });
    }
    targets = waited.targets;
  }
  const activePages = pageTargets(targets);

  let conversationId = cleanedQuery;
  let title = "";
  if (!isUuidQuery(cleanedQuery)) {
    const conversations = await discoverWithRetry({ discoverConversations, target: activePages[0], query: cleanedQuery });
    const candidates = filterCandidates(conversations, cleanedQuery);
    if (candidates.length === 0) {
      return failResult("no_match", "No conversations matched the query.", { mode: "app", candidates: [], warnings: startupWarnings });
    }
    if (candidates.length > 1) {
      return failResult("multiple_matches", "Multiple conversations matched the query.", { mode: "app", candidates, warnings: startupWarnings });
    }
    conversationId = candidates[0].id;
    title = candidates[0].title;
  }

  if (fixtureOutputDir) {
    await copyDir(fixtureOutputDir, absoluteOutputDir);
    return okResult({
      mode: "app",
      conversationId,
      title,
      outputDir: absoluteOutputDir,
      conversationFile: path.join(absoluteOutputDir, "conversation.md")
    });
  }

  try {
    await extractConversation({ target: activePages[0], conversationId, title, outputDir: absoluteOutputDir, runner, logFile });
  } catch (error) {
    await fs.promises.appendFile(logFile, `app extraction error: ${error.message}\n`, "utf8");
    return failResult("extract_failed", "App extraction command failed.", {
      mode: "app",
      conversationId,
      title,
      outputDir: absoluteOutputDir
    });
  }

  const conversationFile = path.join(absoluteOutputDir, "conversation.md");
  if (!fs.existsSync(conversationFile)) {
    return failResult("extract_failed", "App extraction did not produce conversation.md.", {
      mode: "app",
      conversationId,
      title,
      outputDir: absoluteOutputDir
    });
  }

  return okResult({
    mode: "app",
    conversationId,
    title,
    outputDir: absoluteOutputDir,
    conversationFile,
    warnings: startupWarnings
  });
}

async function discoverWithRetry({ discoverConversations, target, query }) {
  const start = Date.now();
  let conversations = [];
  while (Date.now() - start < 30000) {
    conversations = await discoverConversations({ target, query });
    if (conversations.length > 0) return conversations;
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  return conversations;
}

module.exports = {
  filterCandidates,
  findChatGptExePath,
  isUuidQuery,
  normalizeSearchText,
  pageTargets,
  pullApp
};

function appExtractExpression() {
  return chatGptDomExtractAllExpression();
}

function collectImageUrls(data) {
  const out = [];
  const seen = new Set();
  let index = 1;
  for (const turn of data.turns || []) {
    for (const image of turn.images || []) {
      if (!image.src || seen.has(image.src)) continue;
      seen.add(image.src);
      out.push({
        url: image.src,
        name: `image-${String(index).padStart(2, "0")}${image.src.includes(".png") ? ".png" : ".jpg"}`,
        source: "图片",
        kind: "image",
        alt: image.alt,
        originalUrl: image.src
      });
      index += 1;
    }
  }
  return out;
}

async function downloadAttachmentsInPage(client, outputDir, items) {
  const unique = [];
  const seen = new Set();
  for (const item of items) {
    if (!item.url || seen.has(item.url)) continue;
    seen.add(item.url);
    unique.push({ ...item, name: normalizeAttachmentName(item.name) });
  }
  if (unique.length === 0) return [];
  const result = await client.send("Runtime.evaluate", {
    expression: `(async () => {
      const items = ${JSON.stringify(unique)};
      const out = [];
      async function fetchWithTimeout(url) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 25000);
        try {
          return await fetch(url, { credentials: 'include', signal: controller.signal });
        } finally {
          clearTimeout(timer);
        }
      }
      for (const item of items) {
        try {
          const response = await fetchWithTimeout(item.url);
          if (!response.ok) {
            out.push({ ...item, status: 'missing', error: 'HTTP ' + response.status });
            continue;
          }
          const buffer = await response.arrayBuffer();
          let binary = '';
          const bytes = new Uint8Array(buffer);
          for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
          out.push({ ...item, status: 'ok', size: buffer.byteLength, b64: btoa(binary) });
        } catch (error) {
          out.push({ ...item, status: 'missing', error: error.message });
        }
      }
      return JSON.stringify(out);
    })()`,
    awaitPromise: true,
    returnByValue: true
  }, 180000);
  const downloaded = JSON.parse(result?.result?.value || "[]");
  const attachments = [];
  for (const item of downloaded) {
    const attachment = {
      name: normalizeAttachmentName(item.name),
      source: item.source || "",
      kind: item.kind || guessKind(item.name),
      status: item.status || "missing",
      url: item.url,
      originalUrl: item.originalUrl,
      alt: item.alt,
      size: item.size || 0,
      sizeLabel: item.size ? formatSize(item.size) : ""
    };
    if (item.status === "ok" && item.b64) {
      const buffer = Buffer.from(item.b64, "base64");
      await fs.promises.writeFile(path.join(outputDir, attachment.name), buffer);
      attachment.size = buffer.length;
      attachment.sizeLabel = formatSize(buffer.length);
    }
    attachments.push(attachment);
  }
  return attachments;
}

async function downloadNodeAttachments(outputDir, items) {
  const attachments = [];
  for (const item of items) {
    const attachment = {
      name: normalizeAttachmentName(item.name),
      source: item.source || "",
      kind: item.kind || guessKind(item.name),
      status: "missing",
      url: item.url,
      originalUrl: item.originalUrl,
      alt: item.alt,
      size: 0,
      sizeLabel: ""
    };
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 25000);
      const response = await fetch(item.url, {
        signal: controller.signal,
        headers: {
          "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
          "referer": "https://chatgpt.com/"
        }
      });
      clearTimeout(timer);
      if (response.ok) {
        const buffer = Buffer.from(await response.arrayBuffer());
        if (buffer.length > 100) {
          await fs.promises.writeFile(path.join(outputDir, attachment.name), buffer);
          attachment.status = "ok";
          attachment.size = buffer.length;
          attachment.sizeLabel = formatSize(buffer.length);
        }
      }
    } catch {}
    attachments.push(attachment);
  }
  return attachments;
}

function guessKind(name) {
  return /\.(png|jpg|jpeg|gif|webp)$/i.test(name) ? "image" : "file";
}

function formatSize(bytes) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

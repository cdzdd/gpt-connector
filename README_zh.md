# GPT Connector

GPT Connector 是 Phase 1 MVP：一个 npm CLI 加 Claude Code Skill，用于把 ChatGPT 对话拉取到 Claude Code 中继续处理。

## 命令

```bash
gptconnect --help
gptconnect --version
gptconnect pull web <url> [--output <dir>] [--no-images] [--no-files] [--json]
gptconnect pull app <query> [--output <dir>] [--no-images] [--no-files] [--json]
gptconnect install --skills [--local] [--user]
```

成功拉取后的输出目录契约：

```text
<outputDir>/
├── conversation.md
├── manifest.json
├── gptconnect.log
└── <attachments...>
```

## Phase 1 范围

当前 MVP 已实现稳定的命令解析、输出校验、manifest 生成、Skill 安装和可 mock 测试的 adapter 边界。真实抓取仍依赖外部环境：

- web pull 依赖底层 Playwright ChatGPT 网页流程和浏览器登录态
- app pull 依赖 ChatGPT Windows App 在 `http://127.0.0.1:9222/json` 暴露 CDP
- `--no-images` 与 `--no-files` 只在 Phase 1 接口层接受和记录，底层流程不保证真实跳过

网页抓取的正常流程会先检查 Playwright 打开的 ChatGPT 页面是否可见到真实对话内容。如果页面未登录或对话不可见，CLI 返回 `auth_required`，`/gptc` Skill 会提示用户在打开的浏览器窗口中登录，并等待用户回复 `已登录` 后重试同一条命令。

App 抓取的正常流程会先检查 `127.0.0.1:9222/json` 是否可用。如果 ChatGPT App 已运行但没有开启 CDP，CLI 会尝试关闭当前 ChatGPT App 进程，并用 `--remote-debugging-port=9222` 重新启动，然后等待页面 target 出现。冷启动可能需要 60-120 秒。

默认 `npm test` 不依赖 ChatGPT 登录态、真实网络、Playwright 或 CDP。

如果要用你的真实 ChatGPT 网页和 Windows App 对话验证效果：

```powershell
$env:GPTCONNECTOR_REAL_WEB_URL = "https://chatgpt.com/c/<uuid>"
$env:GPTCONNECTOR_REAL_APP_QUERY = "<标题关键词或uuid>"
npm run test:real
```

这个真实集成测试要求 web/app 两条链路都产出非空 `conversation.md` 和 `manifest.json`。如果浏览器未登录、Playwright 无法提取网页对话，或 ChatGPT App 没有在 `127.0.0.1:9222` 开启 CDP，测试会失败。

## 隐私提示

拉取的 `conversation.md`、附件、`manifest.json` 和 `gptconnect.log` 可能包含隐私信息。默认输出目录 `conversations/` 已加入 `.gitignore`，分享或提交前请自行检查。

## 手工验收

```bash
npm test
node bin/cli.js --help
node bin/cli.js --version
node bin/cli.js install --skills --local
node bin/cli.js pull web https://chatgpt.com/c/<uuid> --json
node bin/cli.js pull app <title-or-uuid> --json
```

真实 web/app 抓取前需要先准备对应外部环境。外部依赖不可用时，CLI 应返回稳定 JSON 状态，例如 `playwright_missing`、`auth_required`、`cdp_unavailable` 或 `extract_failed`。

## 实现决策记录

- command 模块不包含 Playwright 或 CDP 细节。
- adapter 提供 process、CDP 和 fixture 注入点，保证离线测试可运行。
- `manifest.json` 是 `skills/gpt-connector/SKILL.md` 消费的稳定契约。

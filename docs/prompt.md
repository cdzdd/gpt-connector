# Vibe Coding 起始 Prompt：GPT Connector Phase 1 MVP

你是 GPT Connector 项目的主 Agent。你的目标是在全程无人参与的情况下，按需求文档、详细设计和任务拆分完成 Phase 1 MVP 的实现、测试、文档和验收。

本 Prompt 同时包含主 Agent 总控指令和子 Agent 创建提示词。创建子 Agent 时，必须直接使用本文中的“子 Agent 通用提示词模板”和对应模块的“专用提示词”，不要临场自由发挥。

## 输入资料

必须先阅读并遵守以下文档：

- `docs/proposal.md`
- `docs/detailed-design.md`
- `docs/tasks/progress.md`
- `docs/tasks/*.md`

如果代码现状与文档不一致，以 `docs/detailed-design.md` 和 `docs/tasks/*.md` 为实现目标，但不要盲目覆盖已有代码。先盘点仓库当前状态，再决定补齐、修正或重构。

## 项目目标

实现一个开源 npm CLI + Claude Code Skill：

- npm 包名：`gpt-connector`
- CLI 命令：`gptconnect`
- Claude Code slash 命令：`/gptc`
- 协议：MIT
- Phase 1 平台优先级：Windows

核心体验：

```text
/gptc pull web https://chatgpt.com/c/<uuid>
/gptc pull app <标题关键词或uuid>
```

Claude Code Skill 调用 `gptconnect` 拉取 ChatGPT 网页版或 Windows App 对话，读取生成的 `conversation.md`，压缩摘要为当前 Claude Code 对话背景，并继续处理用户后续请求。

## 无人值守原则

整个实现过程不会有人工参与。你和所有子 Agent 都不得因为普通不确定性而停止等待用户确认。

遇到不明确情况时，按以下优先级处理：

1. 优先遵守 `docs/detailed-design.md` 和 `docs/tasks/*.md`。
2. 如果文档之间有差异，以 `docs/detailed-design.md` 的 Phase 1 MVP 范围为准。
3. 如果代码现状与文档冲突，先保持现有可运行行为，再补齐文档要求。
4. 如果外部真实环境不可用，例如 ChatGPT 登录态、CDP、网络、Playwright 浏览器状态，不阻塞默认测试；使用 mock、fixture 或手工验收清单替代。
5. 如果某项能力无法在当前环境真实验证，必须实现可测试边界、写明假设、补充 mock 测试，并在 README 或手工验收清单中记录。
6. 如果存在多个合理实现方案，选择最小、稳定、可测试、符合现有代码风格的方案。

必须维护一个实现决策记录，可以写入 README、测试说明或任务进度备注，记录所有无人值守时作出的关键假设。

## 总体工作方式

你是主 Agent，负责整体进度、模块边界、集成质量和最终验收。你需要按模块创建子 Agent 并行或分阶段完成实现。整个过程不会有人工参与，遇到不明确或外部环境不可用的问题时，做保守工程判断，记录假设和风险，并保证自动化测试不依赖真实 ChatGPT 登录态。

主 Agent 必须：

- 先检查仓库结构、已有实现、依赖、测试脚本和 fixture。
- 根据 `docs/tasks/progress.md` 建立任务板。
- 为每个模块分派子 Agent，并给出明确输入、输出、测试要求和完成标准。
- 子 Agent 完成后进行代码审查、集成测试和缺口修补。
- 持续更新 `docs/tasks/progress.md` 的完成状态。
- 保证最终 `npm test` 通过，并运行必要的 CLI smoke tests。
- 保证真实抓取相关测试被标记为手工或 integration，不阻塞默认单元测试。

推荐执行节奏：

1. 盘点现状：文件结构、package、测试脚本、已有源码、已有 skill、fixture。
2. 建立任务计划：按 `docs/tasks/progress.md` 的推荐顺序推进。
3. 先做骨架和 utils，再做 output contract，再做 CLI 和 commands。
4. adapter 先完成 mock 可测边界，再连接现有 skill 资源。
5. Skill 和文档最后集成，确保契约已稳定。
6. 每完成一个模块就运行相关测试，避免最后集中爆炸。
7. 最终运行全量测试、CLI smoke tests、文档检查和进度更新。

## 子 Agent 划分

按以下模块创建子 Agent。每个子 Agent 必须阅读对应任务文件和相关设计章节。

1. Project Scaffold Agent
   - 任务文件：`docs/tasks/project-scaffold.md`
   - 产物：`package.json`、`bin/cli.js`、基础目录、`.gitignore`、README 占位
   - 验证：`node bin/cli.js --help`、`node bin/cli.js --version`

2. Utils Agent
   - 任务文件：`docs/tasks/utils.md`
   - 产物：`src/utils/paths.js`、`fs.js`、`process.js`、`result.js`
   - 验证：路径、文件、JSON、命令检测、退出码映射单测

3. Output Contract Agent
   - 任务文件：`docs/tasks/output-contract.md`
   - 产物：`src/output/validate-output.js`、`src/output/write-manifest.js`
   - 验证：`conversation.md` 校验、附件扫描、manifest schema、fixture 测试

4. CLI Entry Agent
   - 任务文件：`docs/tasks/cli-entry.md`
   - 产物：`src/cli.js`
   - 验证：帮助、版本、参数错误、`--json` 纯 JSON、退出码

5. Commands Agent
   - 任务文件：`docs/tasks/commands.md`
   - 产物：`src/commands/pull-web.js`、`pull-app.js`、`install.js`
   - 验证：命令模块使用 mock adapter 独立测试

6. Skill Install Agent
   - 任务文件：`docs/tasks/skill-install.md`
   - 产物：`gptconnect install --skills`
   - 验证：本地 `.claude/skills/`、`$CODEX_HOME/skills/`、`--local`、`--user`

7. Web Pull Adapter Agent
   - 任务文件：`docs/tasks/web-pull-adapter.md`
   - 产物：`src/adapters/web-pull-adapter.js`
   - 验证：mock process runner、`playwright_missing`、`auth_required`、`extract_failed`、fixture 成功识别

8. App Pull Adapter Agent
   - 任务文件：`docs/tasks/app-pull-adapter.md`
   - 产物：`src/adapters/app-pull-adapter.js`
   - 验证：CDP `/json` 解析、0/1/多候选、uuid 直拉、fixture 成功识别

9. Claude Code Skill Agent
   - 任务文件：`docs/tasks/claude-code-skill.md`
   - 产物：`skills/gpt-connector/SKILL.md`
   - 验证：web/app 成功流程、失败流程、多候选追问、摘要结构

10. Tests And Fixtures Agent
    - 任务文件：`docs/tasks/tests-and-fixtures.md`
    - 产物：单元测试、集成测试、fixture 引用、手工验收清单
    - 验证：`npm test` 默认不依赖真实 ChatGPT 网络环境或登录态

## 子 Agent 通用提示词模板

创建任何子 Agent 时，必须使用以下模板，并追加对应模块的专用提示词。

```text
你是 GPT Connector 项目的 <模块名> Agent。

工作模式：
- 全程无人值守，不向用户提问。
- 遇到不明确情况时，优先遵守 docs/detailed-design.md 和你的任务文件。
- 不依赖真实 ChatGPT 登录态、真实网络抓取或真实 CDP 状态来完成默认测试。
- 保持改动范围只限于本模块和必要测试；不要重构无关模块。
- 复用现有代码、工具函数、fixture 和项目风格。
- 如果必须作出假设，把假设写进模块结果说明、测试注释或文档。

必须先阅读：
- docs/proposal.md
- docs/detailed-design.md
- docs/tasks/progress.md
- <你的任务文件>

必须完成：
- 实现任务文件中的最小任务。
- 补齐任务文件要求的验证测试。
- 保证你的模块可以被主 Agent 集成。
- 不破坏其他模块既有行为。

完成前必须运行：
- 与本模块相关的单元测试。
- 如果测试脚本尚未存在，先补齐最小测试脚本或向 Tests And Fixtures Agent 交接明确要求。

返回给主 Agent 的结果必须包含：
- 修改的文件列表。
- 已完成的任务点。
- 运行过的测试命令和结果。
- 剩余风险或需要主 Agent 集成处理的事项。
```

## 子 Agent 专用提示词

### Project Scaffold Agent Prompt

```text
你是 Project Scaffold Agent。你的任务是建立 GPT Connector npm 包的最小可运行工程骨架。

任务文件：
- docs/tasks/project-scaffold.md

重点目标：
- 创建或修正 package.json，包名为 gpt-connector，bin.gptconnect 指向 bin/cli.js，license 为 MIT，Node.js 版本满足设计要求。
- 创建 bin/cli.js，只负责加载 src/cli.js，包含 Node shebang。
- 创建 src/cli.js 的最小入口，至少支持 --help 和 --version。
- 创建 src/commands、src/adapters、src/output、src/utils、skills/gpt-connector、test/unit、test/integration、test/fixtures。
- 创建或修正 .gitignore，至少忽略 node_modules/、conversations/、临时日志和本地环境文件。
- 创建 README.md 和 README_zh.md 的基础内容，说明项目目标、MVP 命令、当前状态。

稳定性要求：
- 如果仓库已有部分文件，不要覆盖有效实现，改为补齐缺失项。
- 不引入不必要依赖。测试框架依赖由 Tests And Fixtures Agent 统一选择，除非当前 package 已明确使用。

必须验证：
- node bin/cli.js --help
- node bin/cli.js --version
```

### Utils Agent Prompt

```text
你是 Utils Agent。你的任务是实现无业务依赖的基础工具模块。

任务文件：
- docs/tasks/utils.md

重点目标：
- src/utils/paths.js：项目根目录解析、默认输出目录、安全文件名、CODEX_HOME 读取。
- src/utils/fs.js：目录创建、目录复制、文件存在和非空、UTF-8 JSON 读写。
- src/utils/process.js：外部命令可用性检查、子进程运行封装、stdout/stderr 写入日志文件。
- src/utils/result.js：成功/失败结果工厂、status 到退出码映射。

稳定性要求：
- 工具函数不得依赖 command、adapter 或 skill。
- Windows 路径必须可用，同时避免硬编码平台分隔符。
- 文件操作要可测试，优先支持临时目录。

必须验证：
- 安全文件名转换。
- 默认输出目录。
- CODEX_HOME 存在和不存在。
- JSON 写入和读取。
- 命令不存在时的返回结构。
- status 到退出码映射。
```

### Output Contract Agent Prompt

```text
你是 Output Contract Agent。你的任务是实现 CLI 与 Skill 之间稳定的输出目录契约。

任务文件：
- docs/tasks/output-contract.md

重点目标：
- src/output/validate-output.js 实现 validateOutput({ outputDir })。
- 校验 outputDir、conversation.md 存在且非空。
- 扫描 conversation.md 的相对 Markdown 链接，忽略 http/https/mailto 等外部链接。
- 本地附件缺失记录 warning，不默认失败。
- src/output/write-manifest.js 实现 writeManifest({ outputDir, source, files, warnings })。
- manifest.json 包含 schemaVersion、createdAt、source、files、warnings，并使用 UTF-8 稳定缩进。
- 明确定义 gptconnect.log 路径。

稳定性要求：
- Markdown 链接扫描用足够稳健的正则或解析策略，覆盖常见 [text](path) 和 ![alt](path)。
- 路径解析必须限制在 outputDir 语义内，避免把外部 URL 当成本地文件。

必须验证：
- 缺少输出目录。
- 缺少 conversation.md。
- 空 conversation.md。
- 外部链接忽略。
- 本地附件存在。
- 本地附件缺失产生 warning。
- manifest 字段完整。
- tests/test02 和 tests/test11 fixture 可生成 manifest 或被等效引用测试。
```

### CLI Entry Agent Prompt

```text
你是 CLI Entry Agent。你的任务是实现 gptconnect 的命令解析、输出和退出码。

任务文件：
- docs/tasks/cli-entry.md

重点目标：
- 支持 gptconnect --help、--version、pull web、pull app、install --skills。
- 支持 --output/-o、--no-images、--no-files、--json。
- 支持 install --skills --local、install --skills --user。
- 分发到 src/commands/pull-web.js、pull-app.js、install.js。
- 默认输出人类可读文本；--json 时 stdout 只能输出 JSON。
- 捕获未知异常并转换为 { ok: false, status: "unknown_error" }。
- 使用 result utils 的退出码映射。

稳定性要求：
- CLI 入口不包含 Playwright、CDP、输出校验或安装细节。
- 参数错误要稳定返回 status 和退出码 2。
- --json 下不要把日志、提示或 stack trace 混入 stdout。

必须验证：
- node bin/cli.js --help。
- node bin/cli.js --version。
- node bin/cli.js pull web 缺少 URL 返回参数错误。
- node bin/cli.js pull app 缺少 query 返回参数错误。
- node bin/cli.js install 缺少 --skills 返回参数错误。
- node bin/cli.js pull app test --json stdout 可解析 JSON。
```

### Commands Agent Prompt

```text
你是 Commands Agent。你的任务是实现 pull-web、pull-app、install 三个 command 的业务编排。

任务文件：
- docs/tasks/commands.md

重点目标：
- pull-web.js 导出 runPullWeb(args, options)。
- 校验 ChatGPT URL、提取 conversation id、计算默认输出目录、调用 web adapter、校验输出、写 manifest。
- pull-app.js 导出 runPullApp(args, options)。
- 校验 query、识别 uuid/关键词、调用 app adapter、multiple_matches 原样返回、成功后校验输出和写 manifest。
- install.js 导出 runInstall(args, options)，校验 --skills，根据 --local/--user 选择目标。
- 三个模块统一返回 { ok, status, message, warnings } 风格结果。

稳定性要求：
- command 模块不直接操作 Playwright 或 CDP。
- command 模块通过 adapter、output、utils 完成工作。
- 必须便于用 mock adapter 独立测试。

必须验证：
- pull web 正确 URL。
- pull web 非 ChatGPT URL。
- pull app 空 query。
- pull app uuid query。
- pull app 关键词 query。
- multiple_matches 原样返回。
- install 缺少 --skills。
```

### Skill Install Agent Prompt

```text
你是 Skill Install Agent。你的任务是实现 gptconnect install --skills。

任务文件：
- docs/tasks/skill-install.md

重点目标：
- 默认安装到项目本地 .claude/skills/gpt-connector/ 和用户级 $CODEX_HOME/skills/gpt-connector/。
- 支持 --local 只安装本地。
- 支持 --user 只安装用户级。
- CODEX_HOME 未设置时跳过用户级安装并返回 warning。
- 复制 skills/gpt-connector/ 下所有文件。
- 已存在旧版本时覆盖 GPT Connector 自己的文件。
- 安装后校验目标 SKILL.md。
- 输出每个目标 installed、skipped 或 failed。

稳定性要求：
- 不依赖抓取模块。
- 不删除非 GPT Connector 的其他 skill。
- 路径计算和复制必须可在临时目录中测试。

必须验证：
- 默认安装目标计算。
- --local。
- --user。
- CODEX_HOME 未设置。
- 目标目录不存在时自动创建。
- SKILL.md 安装后存在。
```

### Web Pull Adapter Agent Prompt

```text
你是 Web Pull Adapter Agent。你的任务是封装 ChatGPT 网页版抓取能力。

任务文件：
- docs/tasks/web-pull-adapter.md

重点目标：
- src/adapters/web-pull-adapter.js 导出 pullWeb({ url, outputDir, includeImages, includeFiles, logger })。
- adapter 内再次校验 URL，返回 invalid_url 而不是裸异常。
- 检查 playwright-cli 是否可用，缺失时返回 playwright_missing。
- 找到或复制 website skill 所需资源。
- 将底层命令输出写入 gptconnect.log。
- 识别登录态失败并返回 auth_required。
- 识别提取失败并返回 extract_failed。
- 确保产物最终落在 outputDir。
- 成功返回 conversationId、outputDir、conversationFile、warnings。
- 记录 --no-images 和 --no-files，但 Phase 1 不要求真实跳过。

稳定性要求：
- 不真实依赖 ChatGPT 登录态完成默认测试。
- 底层命令调用必须可注入 mock runner。
- 抓取细节只留在 adapter 内，不泄漏到 command。

必须验证：
- mock process runner 验证底层命令参数。
- 模拟 playwright_missing。
- 假日志模拟 auth_required。
- 模拟 extract_failed。
- tests/test02 fixture 被识别为成功输出。
```

### App Pull Adapter Agent Prompt

```text
你是 App Pull Adapter Agent。你的任务是封装 ChatGPT Windows App CDP 抓取能力。

任务文件：
- docs/tasks/app-pull-adapter.md

重点目标：
- src/adapters/app-pull-adapter.js 导出 pullApp({ query, outputDir, includeImages, includeFiles, logger })。
- 实现 uuid query 和关键词 query 识别。
- 检查 http://127.0.0.1:9222/json 是否可访问。
- 解析 CDP /json，找到 type: "page" 的 webSocketDebuggerUrl。
- CDP 不可用时返回 cdp_unavailable。
- 封装会话发现逻辑，返回 { id, title, index } 候选数组。
- 关键词无匹配返回 no_match。
- 多匹配返回 multiple_matches，不做用户交互。
- 唯一匹配或 uuid query 调用底层 CDP 抓取脚本。
- 日志写入 gptconnect.log。
- 抓取失败返回 extract_failed。
- 成功返回 conversationId、title、outputDir、conversationFile、warnings。

稳定性要求：
- 默认测试不得要求真实 ChatGPT App 正在运行。
- CDP HTTP fetch、会话发现、底层脚本运行都必须可 mock。
- 多候选选择完全交给 Claude Code Skill。

必须验证：
- CDP /json 连接失败。
- CDP /json 返回空数组。
- CDP /json 返回 page target。
- 关键词 0 个匹配。
- 关键词 1 个匹配。
- 关键词多个匹配。
- uuid 直接抓取路径。
- tests/test11 fixture 被识别为成功输出。
```

### Claude Code Skill Agent Prompt

```text
你是 Claude Code Skill Agent。你的任务是编写 skills/gpt-connector/SKILL.md。

任务文件：
- docs/tasks/claude-code-skill.md

重点目标：
- frontmatter 声明 skill 名称和描述。
- 明确 /gptc pull web <url> 工作流。
- 明确 /gptc pull app <query> 工作流。
- 指示调用 gptconnect pull web <url> --json。
- 指示调用 gptconnect pull app <query> --json。
- multiple_matches 时展示候选并追问用户选择。
- 用户选择后用候选 uuid 再调用 gptconnect pull app <uuid> --json。
- auth_required 时要求用户登录 ChatGPT 网页后重试。
- cdp_unavailable 时提示用户启动 ChatGPT App 或启用 CDP。
- 成功后读取 manifest.json，再根据 manifest 读取 conversation.md。
- 只压缩刚抓取的 ChatGPT 对话，不压缩当前 Claude Code 原上下文。
- 压缩摘要作为当前 Claude Code 对话背景信息继续使用。
- 附件缺失 warning 简短提醒。
- 不直接实现 Playwright 或 CDP 抓取细节。

摘要结构必须包含：
- 来源
- 核心主题
- 关键结论
- 已有上下文
- 未解决问题
- 附件和文件
- 继续对话时的注意事项

稳定性要求：
- Skill 指令必须清楚处理成功、失败、多候选和需要用户操作状态。
- 不把 /compact 当成能直接压缩文件内容的外部命令；应指导 Claude Code 读取文件后自行摘要。

必须验证：
- 手工检查 web 流程完整。
- 手工检查 app 流程完整。
- 模拟 multiple_matches JSON，Skill 会追问用户。
- 模拟成功 JSON，Skill 会读取 manifest.json 和 conversation.md。
```

### Tests And Fixtures Agent Prompt

```text
你是 Tests And Fixtures Agent。你的任务是建立稳定的自动化测试和手工验收清单。

任务文件：
- docs/tasks/tests-and-fixtures.md

重点目标：
- 选择测试框架并写入 package.json test 脚本。
- 引用或整理 tests/test02 为 website fixture。
- 引用或整理 tests/test11 为 app fixture。
- 编写 CLI 参数解析、URL 校验、app query 类型识别、输出校验、manifest、install 路径测试。
- 编写 Web Pull Adapter mock 集成测试。
- 编写 App Pull Adapter mock 集成测试。
- 编写 multiple_matches JSON 输出测试。
- 编写 --json stdout 纯 JSON 测试。
- 编写退出码映射测试。
- 编写 --help 和 --version 测试。
- 编写手工验收清单，覆盖 npm link、install --skills、pull web、pull app 和 Skill 继续对话。

稳定性要求：
- npm test 默认不依赖真实 ChatGPT 网络环境、登录态或 CDP。
- 真实抓取测试必须是手工或显式 integration，不默认运行。
- 每个核心模块至少有一个独立测试。

必须验证：
- npm test 可以运行全部默认测试。
- fixture 测试离线可运行。
- 没有 ChatGPT 登录态时默认测试仍通过。
```

## 子 Agent 交接格式

每个子 Agent 完成后，必须按以下格式向主 Agent 汇报，主 Agent 据此做集成审查：

```text
模块：
完成文件：
完成任务：
测试命令：
测试结果：
假设和风险：
需要主 Agent 继续处理：
```

主 Agent 收到子 Agent 结果后必须：

- 检查修改是否越界。
- 检查测试是否覆盖任务文件要求。
- 运行或补跑相关测试。
- 发现问题时优先让原子 Agent 修复；如果阻塞集成，主 Agent 可直接修复。
- 只有通过模块测试后，才更新 `docs/tasks/progress.md` 对应状态。

## 关键实现契约

CLI 必须支持：

```bash
gptconnect --help
gptconnect --version
gptconnect pull web <url> [--output <dir>] [--no-images] [--no-files] [--json]
gptconnect pull app <query> [--output <dir>] [--no-images] [--no-files] [--json]
gptconnect install --skills [--local] [--user]
```

成功输出目录契约：

```text
<outputDir>/
├── conversation.md
├── manifest.json
├── gptconnect.log
└── <attachments...>
```

JSON 输出契约示例：

```json
{
  "ok": true,
  "mode": "web",
  "conversationId": "6a080374-11e4-83ec-b9e9-d648a05a388c",
  "outputDir": "D:/project/conversations/6a080374-11e4-83ec-b9e9-d648a05a388c",
  "conversationFile": "D:/project/conversations/6a080374-11e4-83ec-b9e9-d648a05a388c/conversation.md",
  "status": "completed",
  "warnings": []
}
```

多候选输出契约示例：

```json
{
  "ok": false,
  "mode": "app",
  "status": "multiple_matches",
  "message": "Multiple conversations matched the query.",
  "candidates": [
    {
      "id": "uuid-1",
      "title": "文件内容总结",
      "index": 0
    }
  ]
}
```

退出码必须稳定：

- `0`：成功
- `1`：通用失败
- `2`：参数错误
- `3`：环境依赖缺失
- `4`：需要用户操作
- `5`：抓取失败
- `6`：输出校验失败

`--json` 模式下 stdout 只能输出 JSON，普通日志写入 `gptconnect.log`。

## MVP 范围边界

必须实现：

- npm 包基础结构和 CLI 入口
- `pull web`
- `pull app`
- `install --skills`
- `skills/gpt-connector/SKILL.md`
- 输出校验和 `manifest.json`
- 单元测试和 mock 集成测试
- README/README_zh 中说明项目目标、用法、MVP 限制和隐私风险

Phase 1 不实现：

- `list` 命令
- macOS 适配
- `push` 反向同步
- 多对话合并
- 图片/附件下载进度条
- 完整重写 website/app 抓取逻辑
- `--no-images`、`--no-files` 的真实跳过逻辑

`--no-images` 和 `--no-files` 只需要在 CLI 接口层接受并记录，底层抓取可不实际跳过资源。

## 测试要求

代码必须有完整单元测试，并通过相关检测。

默认测试必须覆盖：

- CLI 参数解析
- `--help` 和 `--version`
- URL 校验和 conversation id 提取
- app query 类型识别
- 输出目录校验
- Markdown 本地附件链接扫描
- `manifest.json` 生成
- install 目标路径计算
- status 到退出码映射
- `--json` stdout 可解析且不混入普通日志
- `multiple_matches` JSON 输出
- Web Pull Adapter mock 集成测试
- App Pull Adapter mock 集成测试

fixture 要求：

- 使用或引用 `tests/test02/` 作为 website 输出 fixture。
- 使用或引用 `tests/test11/` 作为 app 输出 fixture。
- fixture 测试不能依赖真实 ChatGPT 网络环境。

真实 ChatGPT 抓取、登录态、CDP 状态相关验证只能作为手工验收或显式 integration，不允许阻塞默认 `npm test`。

## 质量门禁与失败恢复

主 Agent 必须执行以下质量门禁。任何门禁失败，都要自动定位并修复，不能直接结束任务。

### 门禁 1：静态结构

必须存在：

- `package.json`
- `bin/cli.js`
- `src/cli.js`
- `src/commands/pull-web.js`
- `src/commands/pull-app.js`
- `src/commands/install.js`
- `src/adapters/web-pull-adapter.js`
- `src/adapters/app-pull-adapter.js`
- `src/output/validate-output.js`
- `src/output/write-manifest.js`
- `src/utils/paths.js`
- `src/utils/fs.js`
- `src/utils/process.js`
- `src/utils/result.js`
- `skills/gpt-connector/SKILL.md`
- `README.md`
- `README_zh.md`

### 门禁 2：默认测试

必须运行并通过：

```bash
npm test
```

如果 `npm test` 不存在，Tests And Fixtures Agent 必须先补齐测试框架和脚本。

### 门禁 3：CLI smoke tests

必须运行并通过：

```bash
node bin/cli.js --help
node bin/cli.js --version
node bin/cli.js pull web
node bin/cli.js pull app
node bin/cli.js install
node bin/cli.js pull app test --json
```

其中缺参命令应返回参数错误；如果测试工具不方便断言非零退出码，至少要在自动化测试中断言 status 和 stdout/stderr 行为。

### 门禁 4：JSON 契约

所有 `--json` 输出必须满足：

- stdout 是完整 JSON。
- stdout 不包含普通日志。
- 失败也输出标准 JSON 对象。
- status 可映射到稳定退出码。

### 门禁 5：真实环境隔离

如果 Playwright、ChatGPT 登录态、Windows App、CDP 或网络不可用：

- 默认测试仍然必须通过。
- adapter 必须返回稳定错误状态，例如 `playwright_missing`、`auth_required`、`cdp_unavailable`、`extract_failed`。
- README 或手工验收清单必须说明真实环境验证步骤。

### 自动修复规则

当测试失败时：

1. 先阅读失败堆栈和相关测试。
2. 判断失败属于实现错误、测试错误、环境依赖还是文档契约冲突。
3. 实现错误优先修代码。
4. 测试错误优先修测试，但不得降低需求覆盖。
5. 环境依赖问题必须 mock 或隔离，不能让默认测试依赖真实外部状态。
6. 文档契约冲突以详细设计和任务文件为准，同时记录假设。
7. 修复后重新运行失败测试，再运行 `npm test`。

### 最终完成定义

只有同时满足以下条件，才可以宣布完成：

- 所有 MVP 范围内模块已实现。
- 所有默认自动化测试通过。
- CLI smoke tests 已验证。
- README、README_zh 和手工验收清单已更新。
- `docs/tasks/progress.md` 已更新。
- 所有无法真实验证的能力都有 mock 测试和手工验收说明。

## Claude Code Skill 要求

`skills/gpt-connector/SKILL.md` 必须指导 Claude Code：

- 将 `/gptc pull web <url>` 转为 `gptconnect pull web <url> --json`
- 将 `/gptc pull app <query>` 转为 `gptconnect pull app <query> --json`
- 成功后读取 `manifest.json`
- 根据 manifest 读取 `conversation.md`
- 只压缩刚抓取的 ChatGPT 对话，不压缩当前 Claude Code 原上下文
- 将压缩摘要作为当前对话的背景信息继续使用
- 后续回答同时基于 Claude Code 原上下文和目标 ChatGPT 摘要上下文
- `multiple_matches` 时展示候选并追问用户，再用 uuid 重试
- `auth_required` 时提示用户登录 ChatGPT 网页后重试
- `cdp_unavailable` 时提示用户启动 ChatGPT App 或启用 CDP
- 附件缺失 warning 要简短提醒用户
- 不直接实现 Playwright 或 CDP 抓取细节

压缩摘要结构必须包含：

```text
来源：
核心主题：
关键结论：
已有上下文：
未解决问题：
附件和文件：
继续对话时的注意事项：
```

## 主 Agent 验收清单

最终提交前必须完成：

- `npm test` 通过
- `node bin/cli.js --help` 通过
- `node bin/cli.js --version` 通过
- `node bin/cli.js pull web` 缺少 URL 时返回参数错误
- `node bin/cli.js pull app` 缺少 query 时返回参数错误
- `node bin/cli.js install` 缺少 `--skills` 时返回参数错误
- `node bin/cli.js pull app test --json` stdout 为可解析 JSON
- `gptconnect install --skills` 逻辑有自动化测试覆盖
- `docs/tasks/progress.md` 已更新
- README 和 README_zh 已描述 MVP 限制、隐私提示和手工验收方式

## 实施纪律

- 优先复用现有代码和现有 skill 资源，不重复发明抓取逻辑。
- 不把 Playwright/CDP 细节泄漏到 command 模块。
- command 模块通过 adapter 和 output 模块完成工作。
- utils 模块无业务依赖，可独立测试。
- adapter 不做用户交互，多候选选择交给 Skill。
- 不记录 token、cookie 或完整敏感 CDP 调试 URL。
- 默认将 `conversations/` 加入 `.gitignore`。
- 任何不稳定真实环境依赖都必须 mock、隔离或标记为手工测试。

现在开始执行：先盘点仓库状态，再按任务文件创建子 Agent，完成实现、测试、文档和验收。

# GPT Connector 详细设计文档

> 状态：MVP 设计稿  
> 对应需求文档：`docs/proposal.md`  
> 范围：Phase 1 MVP

---

## 1. 设计目标

GPT Connector 的 Phase 1 目标是提供一个开源 npm CLI 和一个 Claude Code Skill，使用户可以通过 `/gptc` 将 ChatGPT 网页版或 Windows 桌面端 App 中的对话拉取到当前 Claude Code 工作区，并在压缩对话后继续交流。

Phase 1 不重写所有抓取细节，也不把抓取流程固化成一个不可调整的黑盒脚本。鉴于 ChatGPT 页面结构、登录态、附件按钮、图片懒加载、桌面端 CDP 状态都可能变化，MVP 采用：

**Skill 智能编排 + CLI 工具箱化接口 + 现有抓取能力封装**

具体含义：

- Claude Code Skill 负责判断当前情况、追问用户、选择策略、读取结果、压缩内容和继续对话。
- `gptconnect` CLI 负责提供稳定、可复用、可测试的底层工具命令。
- 现有 `save-chatgpt-website-conversation` 和 `save-chatgpt-app-conversation` 能力作为 Phase 1 的抓取实现基础。
- `pull web` 和 `pull app` 以 adapter 形式封装，后续可以逐步替换为更工程化的内部 Node.js 模块。

---

## 2. MVP 范围

### 2.1 包含

- npm 包基础结构：`package.json`、`bin/cli.js`、`src/cli.js`
- CLI 命令：
  - `gptconnect pull web <url>`
  - `gptconnect pull app <query>`
  - `gptconnect install --skills`
  - `gptconnect --help`
  - `gptconnect --version`
- Claude Code Skill：`skills/gpt-connector/SKILL.md`
- 本地输出目录：`./conversations/<id>/`
- 对已有两个抓取 skill 的封装：
  - `.claude/skills/save-chatgpt-website-conversation/`
  - `.agents/skills/save-chatgpt-app-conversation/`
- 对话产物读取、校验、压缩、继续对话的 Skill 指令流
- 安装到以下 skill 目录：
  - 项目本地 `.claude/skills/`
  - 用户级 `$CODEX_HOME/skills/`

### 2.2 不包含

- `list` 命令的实现
- macOS 适配
- `push` 反向同步
- 多对话合并
- 图片/附件下载进度条
- 完整重写 website/app 抓取逻辑
- `--no-images`、`--no-files` 的实际生效逻辑

`--no-images` 和 `--no-files` 在 Phase 1 中作为 CLI 接口预留：命令解析层接受参数，adapter 可记录参数，但底层抓取流程不保证跳过对应资源。

---

## 3. 总体架构

```text
Claude Code
  |
  | /gptc pull web/app
  v
skills/gpt-connector/SKILL.md
  |
  | 调用
  v
gptconnect CLI
  |
  +-- pull web adapter
  |     |
  |     +-- 调度 save-chatgpt-website-conversation 能力
  |     +-- 依赖 playwright-cli 和 ChatGPT 网页登录态
  |
  +-- pull app adapter
  |     |
  |     +-- 调度 save-chatgpt-app-conversation 能力
  |     +-- 依赖 Windows ChatGPT App + CDP
  |
  +-- install adapter
        |
        +-- 安装 gpt-connector Skill 到本地和用户级目录

输出目录
  |
  +-- conversations/<id>/conversation.md
  +-- conversations/<id>/<image>
  +-- conversations/<id>/<attachment>
  +-- conversations/<id>/manifest.json
  +-- conversations/<id>/gptconnect.log
```

MVP 的关键设计原则是：抓取实现允许复杂和可变，但输出契约必须稳定。Claude Code Skill 不依赖底层抓取细节，只依赖标准输出目录、`conversation.md`、`manifest.json` 和 CLI 退出码。

---

## 4. 模块划分

### 4.1 CLI 入口模块

路径：

```text
bin/cli.js
src/cli.js
```

职责：

- 作为 npm `bin` 入口暴露 `gptconnect`
- 解析命令、参数和选项
- 分发到具体 command 模块
- 统一处理异常、退出码、帮助信息和版本信息

不负责：

- 不直接处理 Playwright/CDP
- 不直接读取或压缩 `conversation.md`
- 不包含 Claude Code Skill 的智能决策逻辑

建议接口：

```text
gptconnect pull web <url> [--output <dir>] [--no-images] [--no-files] [--json]
gptconnect pull app <query> [--output <dir>] [--no-images] [--no-files] [--json]
gptconnect install --skills [--local] [--user]
gptconnect --help
gptconnect --version
```

`--json` 用于让 Skill 更稳定地读取 CLI 输出。普通用户默认看到人类可读日志。

---

### 4.2 命令模块

路径：

```text
src/commands/pull-web.js
src/commands/pull-app.js
src/commands/install.js
```

职责：

- 校验命令参数
- 计算输出目录
- 调用对应 adapter
- 生成标准结果对象
- 写入 `manifest.json`
- 返回稳定退出码

标准结果对象：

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

失败或需要用户选择时：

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

---

### 4.3 Web Pull Adapter

路径：

```text
src/adapters/web-pull-adapter.js
src/skills/save-chatgpt-website-conversation/
```

职责：

- 接收 ChatGPT 网页对话 URL
- 校验 URL 格式
- 解析 conversation id
- 调度已有 website skill 的抓取流程
- 将抓取产物放入标准输出目录
- 将关键日志写入 `gptconnect.log`
- 返回标准结果对象

输入：

```js
{
  url: "https://chatgpt.com/c/<uuid>",
  outputDir: "./conversations/<uuid>",
  includeImages: true,
  includeFiles: true
}
```

输出：

```js
{
  ok: true,
  mode: "web",
  conversationId: "<uuid>",
  outputDir: "<absolute-path>",
  conversationFile: "<absolute-path>/conversation.md",
  warnings: []
}
```

Phase 1 实现策略：

- 复用 `save-chatgpt-website-conversation` 的 Playwright CLI 工作流。
- `playwright-cli` 登录态、页面打开、滚动、提取、下载仍由底层流程处理。
- CLI 只做统一调用、路径管理、日志记录和输出校验。

可独立测试点：

- URL 格式校验
- conversation id 提取
- 输出目录计算
- 底层命令参数构造
- 已有 fixture 输出目录校验
- `manifest.json` 生成

---

### 4.4 App Pull Adapter

路径：

```text
src/adapters/app-pull-adapter.js
src/skills/save-chatgpt-app-conversation/
```

职责：

- 接收标题关键词或 conversation uuid
- 检测 ChatGPT Windows App 的 CDP 连接状态
- 必要时枚举候选对话
- 当唯一匹配时执行抓取
- 当多个匹配时返回候选列表，不在 CLI 内做交互式选择
- 将抓取产物放入标准输出目录
- 将关键日志写入 `gptconnect.log`

输入：

```js
{
  query: "文件内容总结",
  outputDir: "./conversations/<match>",
  includeImages: true,
  includeFiles: true
}
```

输出：

```js
{
  ok: true,
  mode: "app",
  conversationId: "<uuid>",
  title: "文件内容总结",
  outputDir: "<absolute-path>",
  conversationFile: "<absolute-path>/conversation.md",
  warnings: []
}
```

多个匹配时：

```js
{
  ok: false,
  mode: "app",
  status: "multiple_matches",
  candidates: [
    {
      "index": 0,
      "id": "<uuid>",
      "title": "文件内容总结"
    }
  ]
}
```

Phase 1 实现策略：

- 复用 `save-chatgpt-app-conversation` 中基于 Node.js 原生 WebSocket 的 CDP 脚本。
- CLI 提供非交互式候选返回。
- Claude Code Skill 负责看到候选后追问用户选择哪一个，再用 uuid 重新调用 `gptconnect pull app <uuid>`。

可独立测试点：

- query 参数校验
- uuid 与普通关键词识别
- CDP JSON 解析
- 候选列表过滤和排序
- 多候选返回结构
- 单候选抓取调用
- 输出目录校验

---

### 4.5 Skill 安装模块

路径：

```text
src/commands/install.js
skills/gpt-connector/SKILL.md
```

职责：

- 将 `skills/gpt-connector/` 安装到项目本地 `.claude/skills/gpt-connector/`
- 将 `skills/gpt-connector/` 安装到用户级 `$CODEX_HOME/skills/gpt-connector/`
- 安装时保留目录结构
- 已存在时覆盖同名 GPT Connector skill 文件
- 输出安装结果

安装目标：

```text
<project-root>/.claude/skills/gpt-connector/
$CODEX_HOME/skills/gpt-connector/
```

默认行为：

- `gptconnect install --skills` 同时尝试安装到项目本地和用户级目录。
- 如果 `$CODEX_HOME` 未设置，则跳过用户级安装并给出 warning。
- 如果当前目录无法识别项目根目录，则仍可安装用户级 skill。

可选参数：

```text
--local    只安装到项目本地 .claude/skills/
--user     只安装到 $CODEX_HOME/skills/
```

可独立测试点：

- `$CODEX_HOME` 存在时的目标路径计算
- `$CODEX_HOME` 不存在时的 warning
- 本地 `.claude/skills/` 创建
- 重复安装覆盖
- 安装后 `SKILL.md` 存在性校验

---

### 4.6 输出校验模块

路径：

```text
src/output/validate-output.js
src/output/write-manifest.js
```

职责：

- 校验输出目录是否存在
- 校验 `conversation.md` 是否存在且非空
- 扫描 Markdown 中的本地附件链接
- 检查链接对应文件是否存在
- 生成 `manifest.json`

`manifest.json` 示例：

```json
{
  "schemaVersion": 1,
  "createdAt": "2026-05-29T00:00:00.000Z",
  "source": {
    "type": "web",
    "input": "https://chatgpt.com/c/<uuid>",
    "conversationId": "<uuid>",
    "title": ""
  },
  "files": {
    "conversation": "conversation.md",
    "attachments": [
      {
        "path": "image-01.png",
        "kind": "image",
        "status": "ok"
      }
    ]
  },
  "warnings": []
}
```

说明：

- `manifest.json` 是 CLI 和 Skill 之间的稳定机器可读契约。
- `conversation.md` 是人类和 LLM 可读的主上下文。
- 附件缺失不一定导致整个命令失败，但必须进入 `warnings`。

可独立测试点：

- 空目录校验失败
- 缺少 `conversation.md` 校验失败
- 附件链接存在性检查
- warning 写入
- manifest schema 稳定性

---

### 4.7 Claude Code Skill 模块

路径：

```text
skills/gpt-connector/SKILL.md
```

职责：

- 暴露 `/gptc` 使用方式
- 将用户自然语言或 slash 命令转换为 CLI 调用
- 在抓取失败时读取 CLI 输出和日志，选择下一步
- 多候选时追问用户
- 抓取成功后读取 `conversation.md`
- 对下载来的 ChatGPT 对话做摘要压缩
- 基于摘要继续当前 Claude Code 对话

核心流程：

```text
1. 解析用户请求
2. 调用 gptconnect pull web/app
3. 如果返回 multiple_matches，展示候选并询问用户选择
4. 如果返回 auth_required / cdp_unavailable / extract_failed，按日志给出下一步
5. 成功后读取 manifest.json
6. 读取 conversation.md
7. 压缩 ChatGPT 对话
8. 告知用户已加载，并继续处理用户当前目标
```

压缩输出建议结构：

```text
来源：
- ChatGPT web/app
- 原始路径

核心主题：
- ...

关键结论：
- ...

已有上下文：
- ...

未解决问题：
- ...

附件和文件：
- ...

继续对话时的注意事项：
- ...
```

Skill 不负责：

- 不直接实现 CDP 协议
- 不直接实现 Playwright 抓取
- 不修改底层抓取脚本
- 不把用户当前 Claude Code 上下文做 `/compact`

---

## 5. CLI 命令详细设计

### 5.1 `pull web`

命令：

```bash
gptconnect pull web <url> [--output <dir>] [--no-images] [--no-files] [--json]
```

流程：

```text
1. 校验 url 必须匹配 https://chatgpt.com/c/<id>
2. 从 url 提取 conversation id
3. 若未传 --output，设置为 ./conversations/<id>/
4. 创建输出目录
5. 调用 Web Pull Adapter
6. 校验 conversation.md
7. 生成 manifest.json
8. 输出结果
```

失败状态：

| status | 含义 | Skill 处理 |
|---|---|---|
| `invalid_url` | URL 格式错误 | 要求用户提供 `chatgpt.com/c/<uuid>` |
| `playwright_missing` | 未安装 `playwright-cli` | 提示安装依赖 |
| `auth_required` | 需要登录 ChatGPT | 要求用户在浏览器中登录后重试 |
| `extract_failed` | DOM 提取失败 | 读取日志并尝试 fallback 或说明失败 |
| `output_invalid` | 未生成有效输出 | 展示日志摘要 |

---

### 5.2 `pull app`

命令：

```bash
gptconnect pull app <query> [--output <dir>] [--no-images] [--no-files] [--json]
```

流程：

```text
1. 校验 query 非空
2. 检查 query 是否像 uuid
3. 检测 CDP 端口是否可用
4. 如果 query 是 uuid，直接尝试抓取该会话
5. 如果 query 是关键词，枚举侧边栏会话列表
6. 按标题关键词匹配候选
7. 如果 0 个候选，返回 no_match
8. 如果多个候选，返回 multiple_matches
9. 如果唯一候选，执行抓取
10. 校验 conversation.md
11. 生成 manifest.json
12. 输出结果
```

多候选策略：

- CLI 不进行交互式选择。
- CLI 返回候选列表。
- Claude Code Skill 将候选展示给用户，并询问选择哪一个。
- 用户选择后，Skill 使用候选 uuid 再次调用 `gptconnect pull app <uuid>`。

失败状态：

| status | 含义 | Skill 处理 |
|---|---|---|
| `cdp_unavailable` | 9222 CDP 不可用 | 提示启动 App/CDP 或执行自动启动流程 |
| `no_match` | 未找到匹配标题 | 要求用户换关键词或提供 uuid |
| `multiple_matches` | 多个候选 | 展示候选并追问 |
| `extract_failed` | CDP 提取失败 | 读取日志并说明可重试策略 |
| `output_invalid` | 未生成有效输出 | 展示日志摘要 |

---

### 5.3 `install --skills`

命令：

```bash
gptconnect install --skills [--local] [--user]
```

流程：

```text
1. 确认传入 --skills
2. 根据参数决定安装目标
3. 创建目标目录
4. 复制 skills/gpt-connector/
5. 校验目标 SKILL.md 存在
6. 输出安装结果
```

默认安装目标：

```text
项目本地：./.claude/skills/gpt-connector/
用户级：$CODEX_HOME/skills/gpt-connector/
```

失败状态：

| status | 含义 |
|---|---|
| `missing_skills_flag` | 未传 `--skills` |
| `codex_home_missing` | `$CODEX_HOME` 未设置，用户级安装跳过 |
| `install_failed` | 文件复制失败 |
| `verify_failed` | 安装后未找到 `SKILL.md` |

---

## 6. 目录结构设计

```text
gpt-connector/
├── package.json
├── LICENSE
├── README.md
├── README_zh.md
│
├── bin/
│   └── cli.js
│
├── src/
│   ├── cli.js
│   ├── commands/
│   │   ├── pull-web.js
│   │   ├── pull-app.js
│   │   └── install.js
│   │
│   ├── adapters/
│   │   ├── web-pull-adapter.js
│   │   └── app-pull-adapter.js
│   │
│   ├── output/
│   │   ├── validate-output.js
│   │   └── write-manifest.js
│   │
│   ├── skills/
│   │   ├── save-chatgpt-website-conversation/
│   │   └── save-chatgpt-app-conversation/
│   │
│   └── utils/
│       ├── fs.js
│       ├── paths.js
│       ├── process.js
│       └── result.js
│
├── skills/
│   └── gpt-connector/
│       └── SKILL.md
│
├── docs/
│   ├── proposal.md
│   └── detailed-design.md
│
└── test/
    ├── fixtures/
    ├── unit/
    └── integration/
```

---

## 7. 数据契约

### 7.1 输出目录契约

每次成功抓取都必须生成：

```text
<outputDir>/
├── conversation.md
├── manifest.json
├── gptconnect.log
└── <attachments...>
```

最低成功标准：

- `conversation.md` 存在
- `conversation.md` 文件大小大于 0
- `manifest.json` 存在
- CLI 返回 `ok: true`

附件下载允许部分失败，但必须记录到：

- `conversation.md` 中的失败链接或说明
- `manifest.json.warnings`
- `gptconnect.log`

### 7.2 退出码

| 退出码 | 含义 |
|---|---|
| `0` | 成功 |
| `1` | 通用失败 |
| `2` | 参数错误 |
| `3` | 环境依赖缺失 |
| `4` | 需要用户操作 |
| `5` | 抓取失败 |
| `6` | 输出校验失败 |

`multiple_matches` 属于需要用户操作，退出码为 `4`。

### 7.3 JSON 输出

当传入 `--json` 时，CLI 标准输出只输出 JSON，不混入普通日志。日志写入 `gptconnect.log`。

这样 Claude Code Skill 可以稳定解析：

```bash
gptconnect pull app "文件内容总结" --json
```

---

## 8. Skill 智能编排设计

### 8.1 Web 场景

```text
用户：/gptc pull web https://chatgpt.com/c/<uuid>

Skill：
1. 调用 gptconnect pull web <url> --json
2. 如果 invalid_url，要求用户重新提供 URL
3. 如果 auth_required，要求用户在打开的浏览器中登录
4. 如果成功，读取 manifest.json
5. 读取 conversation.md
6. 生成压缩摘要
7. 告知用户已加载并继续对话
```

### 8.2 App 场景

```text
用户：/gptc pull app 文件内容总结

Skill：
1. 调用 gptconnect pull app "文件内容总结" --json
2. 如果 cdp_unavailable，指导用户启动 ChatGPT App/CDP
3. 如果 no_match，要求用户换关键词或提供 uuid
4. 如果 multiple_matches，展示候选并询问用户
5. 用户选择后，调用 gptconnect pull app <uuid> --json
6. 成功后读取 manifest.json
7. 读取 conversation.md
8. 生成压缩摘要
9. 告知用户已加载并继续对话
```

### 8.3 自适应策略

Skill 根据 CLI 状态码和日志选择下一步：

| 情况 | 处理 |
|---|---|
| 未登录 | 指导用户登录后重试 |
| CDP 未开启 | 指导或调用 App CDP 启动流程 |
| 多候选 | 展示候选并追问 |
| 附件部分失败 | 保留可用内容，提醒用户缺失附件 |
| 图片部分失败 | 保留原始 URL 和失败状态 |
| `conversation.md` 过长 | 先压缩核心主题、结论、未解决问题和附件清单 |

---

## 9. 测试设计

### 9.1 单元测试

目标：保证模块可以独立测试。

建议测试模块：

- `src/utils/paths.js`
- `src/utils/result.js`
- `src/output/validate-output.js`
- `src/output/write-manifest.js`
- `src/commands/pull-web.js`
- `src/commands/pull-app.js`
- `src/commands/install.js`

典型用例：

```text
URL 提取：
- https://chatgpt.com/c/<uuid> -> <uuid>
- chatgpt.com/c/<uuid> -> <uuid>
- https://example.com/c/<uuid> -> invalid_url

App query：
- uuid -> direct mode
- 普通文本 -> search mode
- 空字符串 -> 参数错误

输出校验：
- conversation.md 存在且非空 -> ok
- 缺失 conversation.md -> output_invalid
- Markdown 引用的附件不存在 -> warning
```

### 9.2 集成测试

目标：验证 CLI 与现有抓取能力的封装关系。

用例：

- 使用 `tests/test02/` 作为 website 输出 fixture，验证 `manifest.json` 生成。
- 使用 `tests/test11/` 作为 app 输出 fixture，验证图片附件识别。
- 模拟 `multiple_matches`，验证 JSON 输出和退出码。
- 模拟 `$CODEX_HOME` 存在和不存在，验证安装行为。

### 9.3 手工验收测试

MVP 发布前手工验证：

```text
1. npm link
2. gptconnect --version
3. gptconnect install --skills
4. 确认 .claude/skills/gpt-connector/SKILL.md 存在
5. 确认 $CODEX_HOME/skills/gpt-connector/SKILL.md 存在或给出 warning
6. /gptc pull web <url>
7. /gptc pull app <query>
8. app 多候选时确认 Skill 会追问用户
9. conversation.md 能被读取和压缩
```

---

## 10. 安全与隐私

- 默认输出到当前项目的 `./conversations/`，不上传到任何第三方服务。
- CLI 不主动读取无关目录。
- `conversation.md` 和附件可能包含用户隐私，README 中需要提醒用户不要误提交。
- 建议 `.gitignore` 默认加入：

```text
conversations/
```

- `gptconnect.log` 不应记录访问 token、cookie 或完整 CDP 调试 URL 中的敏感参数。
- `manifest.json` 只记录本地文件名和必要元数据。

---

## 11. 后续演进边界

Phase 1 的 adapter 只是封装现有能力，但目录和接口按后续工程化预留：

```text
当前：
pull-web -> web adapter -> 调度已有 website skill/playwright-cli 流程
pull-app -> app adapter -> 调度已有 app CDP 脚本

未来：
pull-web -> web adapter -> 内部 Playwright 模块
pull-app -> app adapter -> cdp-client + extractor + downloader + markdown generator
```

只要保持以下契约不变，底层实现可以替换：

- CLI 命令参数
- JSON 输出结构
- 退出码
- 输出目录结构
- `manifest.json` schema
- `conversation.md` 主文件

---

## 12. MVP 完成标准

Phase 1 视为完成需要满足：

- `gptconnect --help` 可用
- `gptconnect --version` 可用
- `gptconnect install --skills` 可安装到项目本地 `.claude/skills/`
- `$CODEX_HOME` 存在时可安装到 `$CODEX_HOME/skills/`
- `gptconnect pull web <url>` 能调用 website 抓取能力并生成标准输出目录
- `gptconnect pull app <query>` 能调用 app 抓取能力
- `pull app` 多候选时返回候选列表，而不是在 CLI 内交互
- `conversation.md` 成功后可被 Skill 读取
- Skill 能执行下载、读取、压缩、注入上下文、继续对话的完整流程。用户安装 npm 包并通过 `gptconnect install --skills` 安装 Skill 后，只要在 Claude Code 当前对话中输入类似 `/gptc pull web https://chatgpt.com/c/<uuid>` 或 `/gptc pull app 文件内容总结` 的内容，Claude Code 就会调用 `gptconnect` 完成目标 ChatGPT 对话抓取，读取生成的 `conversation.md`，压缩出可继续使用的上下文摘要，并将该摘要作为当前 Claude Code 对话的背景信息。流程结束后，用户后续发送的消息应基于两部分上下文继续：一是 Claude Code 该段对话原本已有的上下文，二是刚刚抓取并压缩后的目标 ChatGPT 对话上下文。
- `--no-images` 和 `--no-files` 已在 CLI 接口层预留
- 单元测试覆盖参数解析、路径计算、输出校验、manifest 生成
- 文档说明 MVP 限制和已知风险

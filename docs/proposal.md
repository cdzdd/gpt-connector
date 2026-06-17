# GPT Connector — 需求文档

> 状态：草案 | 日期：2026-05-23 | 作者：—

---

## 1. 项目概述

**GPT Connector** 是一个开源 CLI 工具 + Claude Code Skill，用于打通 ChatGPT（网页版 / Windows 桌面端 App）与 Claude Code 之间的对话。用户只需一条命令即可将 ChatGPT 中的某段对话（含图片、附件）完整拉取到 Claude Code 中继续对话。

- **npm 包名**：`gpt-connector`
- **CLI 命令**：`gptconnect`
- **Slash 命令**：`/gptc`
- **开源协议**：MIT
- **支持平台**：Windows（先行），macOS（后续）

---

## 2. 动机与场景

### 当前痛点
- 用户在 ChatGPT 中进行了一段有价值的对话后，希望切换到 Claude Code 继续深入
- 手动复制粘贴会丢失图片、附件、代码块格式
- 长对话上下文难以完整迁移

### 目标体验
```
用户: /gptc pull web https://chatgpt.com/c/6a080374-11e4-83ec-b9e9-d648a05a388c
Claude Code: (自动下载对话 → 压缩内容 → 载入上下文 → 提示用户继续)
```

---

## 3. 核心功能

### 3.1 Pull — 拉取对话（一期）

| 子命令 | 说明 | 输入 |
|--------|------|------|
| `gptc pull web <url>` | 从 ChatGPT 网页版拉取 | `chatgpt.com/c/<uuid>` |
| `gptc pull app <关键词\|uuid>` | 从 ChatGPT Windows 桌面端拉取 | 标题关键词 或 对话 uuid |

**下载产物**（由已有的两个 skill 完成）：一个文件夹，内含：

```
<uuid>/
├── conversation.md          # 完整对话内容，附件以 markdown link 形式内嵌在正确位置
├── <image>.png              # 对话中的图片
├── <file>.docx / .java ...  # 用户上传或 ChatGPT 生成的文件
└── ...
```

示例参见 `tests/test02/`（含文件附件）和 `tests/test11/`（含图片附件）。

### 3.2 Compact — 对话压缩

- Claude Code 读取 `conversation.md` 后，对下载的 ChatGPT 对话进行智能摘要/压缩
- 方法类似 Claude Code `/compact` 命令：让 LLM 对长对话进行关键信息提炼
- 只压缩下载来的 ChatGPT 对话，不影响用户已有的 Claude Code 对话上下文

### 3.3 Continue — 继续对话

- 压缩后的对话摘要成为 Claude Code 的上下文背景
- 通过 SKILL.md 指令让 Claude Code 以 "在这段对话的基础上继续" 的立场与用户交流
- 效果等同于 "在 Claude Code 中接着 ChatGPT 的话题继续聊"

### 3.4 Install — 一键安装 Skill

```bash
npm install -g gpt-connector
gptconnect install --skills
```

参考 `playwright-cli install --skills` 的用户体验。

---

## 4. 用户故事

### US-1：从网页版拉取对话
> 作为开发者，我在 ChatGPT 网页版有一段关于架构设计的对话，我想把它拉到 Claude Code 中让 Claude 继续帮我深化方案。

1. 用户输入 `/gptc pull web https://chatgpt.com/c/xxx`
2. Skill 调用 `gptconnect pull web https://chatgpt.com/c/xxx` 下载对话
3. 对话内容保存到 `./conversations/<uuid>/conversation.md`
4. 图片/附件保存到 `./conversations/<uuid>/` 目录
5. Claude Code 读取 `conversation.md`，对内容进行压缩提炼
6. Claude Code 提示用户："已加载这段 ChatGPT 对话，我们继续聊吧"

### US-2：从桌面端 App 拉取对话
> 作为开发者，我在 ChatGPT Windows App 中有一段对话，不想去网页版找 URL，想直接用标题搜索拉取。

1. 用户输入 `/gptc pull app 文件内容总结`
2. Skill 调用 `gptconnect pull app "文件内容总结"`
3. CLI 工具自动：
   - 检测 ChatGPT App 是否在运行 + CDP 端口是否开启
   - 枚举侧边栏对话列表，按标题关键词匹配
   - 若匹配到多个，列出让用户选择
   - 下载匹配的对话
4. 后续流程同 US-1

### US-3：安装与配置
> 作为新用户，我想用一条命令完成安装并让 Claude Code 学会这个 skill。

1. `npm install -g gpt-connector`
2. `gptconnect install --skills`
3. 重启 Claude Code 或刷新 skills
4. 在 Claude Code 中输入 `/gptc` 即可使用

---

## 5. 技术架构

```
┌─────────────────────────────────────────────────────────┐
│  Claude Code                                            │
│  ┌─────────────┐   读取 SKILL.md    ┌────────────────┐  │
│  │  /gptc 指令  │ ─────────────────→ │ SKILL.md       │  │
│  └──────┬──────┘                    │ (下载→压缩→继续) │  │
│         │                           └────────────────┘  │
│         │ 调用 gptconnect CLI                             │
│         ↓                                                │
│  ┌─────────────────────────────────────────────────┐    │
│  │              gptconnect CLI                      │    │
│  │  ┌──────────┐       ┌──────────┐                │    │
│  │  │ web pull │       │ app pull │                │    │
│  │  │ (封装已有 │       │ (封装已有 │                │    │
│  │  │  website │       │  app     │                │    │
│  │  │  skill)  │       │  skill)  │                │    │
│  │  └────┬─────┘       └────┬─────┘                │    │
│  └───────┼──────────────────┼──────────────────────┘    │
│          ↓                  ↓                            │
│   playwright-cli     CDP WebSocket                       │
│   (ChatGPT网页)      (ChatGPT桌面App)                     │
│          ↓                  ↓                            │
│  ┌──────────────────────────────────────────────┐       │
│  │  输出文件夹 (<uuid>/ 或 <title>/)              │       │
│  │  ├── conversation.md  (附件以 link 内嵌)       │       │
│  │  ├── image.png                               │       │
│  │  ├── file.docx / .java / .xlsx ...           │       │
│  │  └── ...                                     │       │
│  └──────────────────────────────────────────────┘       │
│          ↓                                               │
│  Claude Code 读取 → Compact 压缩 → Continue 继续对话       │
└─────────────────────────────────────────────────────────┘
```

### 技术选型

| 层次 | 技术 | 理由 |
|------|------|------|
| CLI 运行环境 | Node.js ≥ 21 | 内置 WebSocket（CDP 需要），npm 生态成熟 |
| 网页端数据获取 | `@playwright/cli` | 已有 website skill 的上游依赖，处理登录态、滚动懒加载 |
| 桌面端数据获取 | Node.js 原生 WebSocket (CDP) | 已有 app skill 的上游依赖，无需额外安装 |
| 对话格式输出 | Markdown（已有） | 两个 skill 已实现 conversation.md + 附件 link 内嵌 |
| Skill 安装 | 写入 Claude Code skills 目录 | 参考 playwright-cli install --skills 的方式 |

---

## 6. 项目目录结构

```
gpt-connector/
├── package.json                    # npm 包配置（bin: gptconnect）
├── LICENSE                         # MIT
├── README.md                       # 英文说明
├── README_zh.md                    # 中文说明
│
├── bin/
│   └── cli.js                      # CLI 入口（#!/usr/bin/env node）
│
├── src/
│   ├── cli.js                      # CLI 命令解析（pull / install / list）
│   ├── commands/
│   │   ├── pull-web.js            # 封装 save-chatgpt-website-conversation skill
│   │   ├── pull-app.js            # 封装 save-chatgpt-app-conversation skill
│   │   └── install.js             # install --skills 逻辑
│   │
│   ├── skills/                     # 内嵌的已有 skill 副本（作为模板/资源）
│   │   ├── save-chatgpt-website-conversation/
│   │   │   └── SKILL.md
│   │   └── save-chatgpt-app-conversation/
│   │       ├── SKILL.md
│   │       ├── _save_full.js       # CDP 主脚本
│   │       └── _extract_expr.js    # DOM 提取表达式
│   │
│   └── utils.js                    # 通用工具（路径、文件、日志等）
│
├── skills/
│   └── gpt-connector/
│       └── SKILL.md               # Claude Code 对外暴露的 skill（/gptc）
│
├── docs/
│   └── proposal.md                # 本文件
│
└── test/                           # 测试用例
    ├── fixtures/                   # 预期输出样本
    └── ...
```

---

## 7. CLI 设计

### 7.1 命令树

```
gptconnect <command> [options]

Commands:
  pull web <url>          从 ChatGPT 网页版拉取对话
  pull app <query>        从 ChatGPT 桌面 App 拉取对话
  install --skills        安装 skill 到 Claude Code
  list                    列出已下载的对话
  --help                  帮助
  --version               版本号
```

### 7.2 `pull web` 参数

| 参数 | 必填 | 说明 |
|------|------|------|
| `<url>` | 是 | ChatGPT 对话 URL，格式 `https://chatgpt.com/c/<uuid>` |
| `--output, -o` | 否 | 输出目录，默认 `./conversations/<uuid>/` |
| `--no-images` | 否 | 跳过图片下载 |
| `--no-files` | 否 | 跳过附件下载 |

### 7.3 `pull app` 参数

| 参数 | 必填 | 说明 |
|------|------|------|
| `<query>` | 是 | 对话标题关键词 或 对话 uuid |
| `--output, -o` | 否 | 输出目录，默认 `./conversations/<match>/` |
| `--no-images` | 否 | 跳过图片下载 |
| `--no-files` | 否 | 跳过附件下载 |

### 7.4 `install` 参数

| 参数 | 必填 | 说明 |
|------|------|------|
| `--skills` | 是 | 将 SKILL.md 安装到 Claude Code skills 目录 |

---

## 8. SKILL.md 设计

### 核心流程指令

SKILL.md 中将包含以下关键指令，指导 Claude Code 在处理 `/gptc` 时执行：

1. **下载阶段**：调用 `gptconnect pull web/app ...` 下载对话
2. **读取阶段**：读取 `conversation.md` 及附件
3. **压缩阶段**：对对话内容进行关键信息提炼（类似 /compact 的压缩效果），生成精炼摘要
4. **继续阶段**：基于摘要内容，以 "在这段对话的基础上继续" 的立场与用户交流

### 压缩策略

由于 `/compact` 只能作用于当前对话上下文，不能作用于文件，SKILL.md 中将指示 Claude Code：
1. 读取下载的 `conversation.md`
2. 识别对话中的核心主题、关键结论、未解决的问题
3. 生成一个简洁的对话摘要（保留必要的技术细节）
4. 将该摘要作为后续交流的背景知识

---

## 9. 安装与使用

### 安装

```bash
# 1. 安装 CLI
npm install -g gpt-connector

# 2. 安装 skill 到 Claude Code
gptconnect install --skills

# 3. (可选) 验证
gptconnect --version
```

### 使用

```
# 在 Claude Code 中：
/gptc pull web https://chatgpt.com/c/6a080374-11e4-83ec-b9e9-d648a05a388c

/gptc pull app 文件内容总结
```

---

## 10. 开发路线图

### Phase 1：MVP（当前）
- [ ] 项目脚手架搭建（package.json、CLI 入口、目录结构）
- [ ] `pull web` — 封装已有 website skill 为 CLI 子命令
- [ ] `pull app` — 封装已有 app skill 为 CLI 子命令
- [ ] `install --skills` — 一键安装 skill 到 Claude Code
- [ ] SKILL.md 编写（定义下载→读取→压缩→继续的完整指令流）
- [ ] README + 中文文档
- [ ] 发布 npm v0.1.0

> 注：下载产物（conversation.md + 附件文件夹）的生成逻辑已在两个 skill 中实现，MVP 阶段重点是封装调用 + Claude Code 集成。

### Phase 2：增强（后续）
- [ ] `list` 命令 — 列出已下载对话
- [ ] `pull app` 自动检测 App 运行状态并自动启动 CDP
- [ ] 图片/附件下载进度条
- [ ] 对话压缩质量优化（调整 compact prompt）

### Phase 3：生态扩展
- [ ] macOS 适配（桌面 App + 网页）
- [ ] `push` — Claude Code → ChatGPT 方向同步
- [ ] 多对话合并
- [ ] CI/CD 自动化测试

---

## 11. 待确认 / 风险

| 项目 | 状态 | 说明 |
|------|------|------|
| playwright-cli 作为依赖 | ✅ 已确认 | Apache-2.0 协议，无版权问题 |
| app 端 CDP 纯实现 | ✅ 已确认 | 已有可用代码，Node.js 原生支持 |
| 对话压缩策略 | ⚠️ 待验证 | 需在实际 Claude Code 中测试 compact 指令对文件内容的效果 |
| Claude Code skill 安装路径 | ⚠️ 待调研 | 需确认 `playwright-cli install --skills` 的具体实现方式 |
| npm 发布流程 | ⚠️ 待学习 | 用户无开源发布经验，需要指导 |
| ChatGPT 网页 DOM 结构变化 | ⚠️ 持续关注 | OpenAI 可能随时修改 DOM，需要维护 |

---

## 12. 附录：与现有 Skill 的关系

用户之前开发的两个 skill 已经独立可用，各自能产出完整的 `conversation.md` + 附件文件夹：

| 现有 Skill | 输入 | 产物示例 | 依赖 |
|------------|------|----------|------|
| `save-chatgpt-website-conversation` | ChatGPT 网页 URL | `tests/test02/` 含 6 个附件 + conversation.md | `@playwright/cli` |
| `save-chatgpt-app-conversation` | 标题关键词 / uuid | `tests/test11/` 含 1 张图片 + conversation.md | Node.js 原生 CDP |

### gpt-connector 的角色

gpt-connector **不是重写或替代**这两个 skill，而是在它们之上增加一层：

1. **封装**：将两个 skill 的调用封装为 `gptconnect pull web/app` CLI 命令，用户无需关心底层是 playwright-cli 还是 CDP
2. **集成**：通过 `SKILL.md` 将下载 → 读取 → 压缩 → 继续 串成一条 `/gptc` 指令
3. **分发**：通过 npm 发布，`gptconnect install --skills` 一键安装

```
gptconnect CLI  ←──  npm 包，用户安装
    │
    ├─ pull web  ──→  调用 save-chatgpt-website-conversation skill 的工作流
    │                 (playwright-cli → 提取 → 下载 → 生成文件夹)
    │
    ├─ pull app  ──→  调用 save-chatgpt-app-conversation skill 的工作流
    │                 (CDP → 提取 → 下载 → 生成文件夹)
    │
    └─ install   ──→  将 /gptc skill 注册到 Claude Code
```

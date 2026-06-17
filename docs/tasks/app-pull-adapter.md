# App Pull Adapter 任务

> 模块目标：封装 ChatGPT Windows App CDP 抓取能力，为 `gptconnect pull app <query>` 提供候选发现、单会话抓取和标准结果。

## 输入

- `docs/detailed-design.md` 第 4.4 节和第 5.2 节
- `.agents/skills/save-chatgpt-app-conversation/`
- query：标题关键词或 conversation uuid

## 输出

- `src/adapters/app-pull-adapter.js`
- 标准输出目录：`conversations/<id>/`
- `conversation.md`
- `gptconnect.log`
- 多候选 JSON 结果

## 最小任务

- [ ] 创建 `src/adapters/app-pull-adapter.js`。
- [ ] 定义 `pullApp({ query, outputDir, includeImages, includeFiles, logger })` 函数。
- [ ] 实现 uuid query 识别。
- [ ] 实现关键词 query 识别。
- [ ] 检查 CDP HTTP 地址 `http://127.0.0.1:9222/json` 是否可访问。
- [ ] 解析 CDP `/json` 返回，找到 `type: "page"` 的 `webSocketDebuggerUrl`。
- [ ] CDP 不可用时返回 `cdp_unavailable`。
- [ ] 封装会话发现逻辑，返回 `{ id, title, index }` 候选数组。
- [ ] 关键词无匹配时返回 `no_match`。
- [ ] 关键词多匹配时返回 `multiple_matches`，不在 CLI 内询问用户。
- [ ] 唯一匹配时调用底层 CDP 抓取脚本。
- [ ] uuid query 时直接调用底层 CDP 抓取脚本。
- [ ] 将底层 CDP 脚本日志写入 `gptconnect.log`。
- [ ] 抓取失败时返回 `extract_failed`。
- [ ] 成功时返回 `conversationId`、`title`、`outputDir`、`conversationFile` 和 `warnings`。
- [ ] 记录 `--no-images` 和 `--no-files` 参数，但 Phase 1 不要求底层实际跳过。

## 验证任务

- [ ] 单测覆盖 CDP `/json` 连接失败。
- [ ] 单测覆盖 CDP `/json` 返回空数组。
- [ ] 单测覆盖 CDP `/json` 返回 page target。
- [ ] 单测覆盖关键词 0 个匹配。
- [ ] 单测覆盖关键词 1 个匹配。
- [ ] 单测覆盖关键词多个匹配。
- [ ] 单测覆盖 uuid 直接抓取路径。
- [ ] 用 `tests/test11/` fixture 验证输出目录被识别为成功。

## 完成标准

- [ ] App adapter 不做用户交互。
- [ ] 多候选选择完全交给 Claude Code Skill。
- [ ] CDP 和底层脚本细节不泄漏到命令模块。

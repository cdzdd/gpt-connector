# Web Pull Adapter 任务

> 模块目标：封装 ChatGPT 网页版抓取能力，为 `gptconnect pull web <url>` 提供稳定适配层。

## 输入

- `docs/detailed-design.md` 第 4.3 节和第 5.1 节
- `.claude/skills/save-chatgpt-website-conversation/`
- ChatGPT 网页 URL：`https://chatgpt.com/c/<uuid>`

## 输出

- `src/adapters/web-pull-adapter.js`
- 标准输出目录：`conversations/<uuid>/`
- `conversation.md`
- `gptconnect.log`

## 最小任务

- [ ] 创建 `src/adapters/web-pull-adapter.js`。
- [ ] 定义 `pullWeb({ url, outputDir, includeImages, includeFiles, logger })` 函数。
- [ ] 在 adapter 内再次校验 URL，并返回 `invalid_url` 而不是抛出裸异常。
- [ ] 检查 `playwright-cli` 是否可用。
- [ ] 找到或复制 website skill 所需的资源文件。
- [ ] 将 website skill 的标准流程映射为 CLI 可调用步骤。
- [ ] 将底层命令输出写入 `gptconnect.log`。
- [ ] 检测登录态失败，并返回 `auth_required`。
- [ ] 检测 `playwright-cli` 缺失，并返回 `playwright_missing`。
- [ ] 检测提取失败，并返回 `extract_failed`。
- [ ] 确保底层产物最终落在指定 `outputDir`。
- [ ] 成功时返回 `conversationId`、`outputDir`、`conversationFile` 和 `warnings`。
- [ ] 记录 `--no-images` 和 `--no-files` 参数，但 Phase 1 不要求底层实际跳过。

## 验证任务

- [ ] 用 mock process runner 验证 adapter 构造的底层命令参数。
- [ ] 用不存在的 `playwright-cli` 模拟 `playwright_missing`。
- [ ] 用假日志模拟登录失败并返回 `auth_required`。
- [ ] 用 `tests/test02/` fixture 验证输出目录被识别为成功。
- [ ] 确认 adapter 不读取或修改 Claude Code 当前对话上下文。

## 完成标准

- [ ] Web 抓取细节被隔离在 adapter 内。
- [ ] `pull-web` 命令只依赖 adapter 的标准结果对象。
- [ ] 后续可替换为内部 Playwright 实现，而不改变 CLI 命令和 Skill 契约。

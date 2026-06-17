# Claude Code Skill 任务

> 模块目标：编写 `skills/gpt-connector/SKILL.md`，让 Claude Code 可以通过 `/gptc` 智能编排下载、读取、压缩、注入上下文和继续对话。

## 输入

- `docs/proposal.md` 第 3.2、3.3、3.4 节
- `docs/detailed-design.md` 第 4.7 节和第 8 节
- `gptconnect` CLI JSON 输出

## 输出

- `skills/gpt-connector/SKILL.md`
- `/gptc pull web <url>` 工作流
- `/gptc pull app <query>` 工作流

## 最小任务

- [ ] 创建 `skills/gpt-connector/SKILL.md`。
- [ ] 在 frontmatter 中声明 skill 名称和描述。
- [ ] 明确 `/gptc pull web <url>` 的处理流程。
- [ ] 明确 `/gptc pull app <query>` 的处理流程。
- [ ] 指示 Claude Code 调用 `gptconnect pull web <url> --json`。
- [ ] 指示 Claude Code 调用 `gptconnect pull app <query> --json`。
- [ ] 指示 Claude Code 在 `multiple_matches` 时展示候选列表并追问用户选择。
- [ ] 指示 Claude Code 在用户选择后用候选 uuid 重新调用 `gptconnect pull app <uuid> --json`。
- [ ] 指示 Claude Code 在 `auth_required` 时要求用户登录 ChatGPT 网页后重试。
- [ ] 指示 Claude Code 在 `cdp_unavailable` 时提示用户启动 ChatGPT App 或启用 CDP。
- [ ] 指示 Claude Code 抓取成功后读取 `manifest.json`。
- [ ] 指示 Claude Code 根据 `manifest.json` 找到并读取 `conversation.md`。
- [ ] 定义 ChatGPT 对话压缩摘要结构：来源、核心主题、关键结论、已有上下文、未解决问题、附件和继续注意事项。
- [ ] 明确只压缩刚抓取的 ChatGPT 对话，不压缩用户当前 Claude Code 原上下文。
- [ ] 明确压缩后的摘要要作为当前 Claude Code 对话的背景信息继续使用。
- [ ] 明确流程结束后，后续用户消息应基于 Claude Code 原上下文和目标 ChatGPT 摘要上下文共同回答。
- [ ] 指示 Claude Code 对附件缺失 warning 做简短提醒。
- [ ] 指示 Claude Code 不直接实现 Playwright 或 CDP 抓取细节。

## 验证任务

- [ ] 手工检查 `/gptc pull web https://chatgpt.com/c/<uuid>` 流程完整。
- [ ] 手工检查 `/gptc pull app 文件内容总结` 流程完整。
- [ ] 模拟 `multiple_matches` JSON，确认 Skill 会追问用户。
- [ ] 模拟成功 JSON，确认 Skill 会读取 `manifest.json` 和 `conversation.md`。
- [ ] 用一份长 `conversation.md` 验证摘要结构符合要求。
- [ ] 验证摘要进入当前对话后，后续回答会引用目标 ChatGPT 对话中的关键信息。

## 完成标准

- [ ] Skill 可以把用户输入的 `/gptc pull web/app` 转换为 CLI 调用。
- [ ] Skill 能处理成功、失败、多候选和需要用户操作的状态。
- [ ] Skill 完整实现“下载 -> 读取 -> 压缩 -> 注入上下文 -> 继续对话”的体验。

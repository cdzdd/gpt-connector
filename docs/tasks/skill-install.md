# Skill Install 任务

> 模块目标：实现 `gptconnect install --skills`，将 GPT Connector Skill 安装到项目本地和用户级目录。

## 输入

- `docs/detailed-design.md` 第 4.5 节和第 5.3 节
- `skills/gpt-connector/SKILL.md`

## 输出

- `.claude/skills/gpt-connector/SKILL.md`
- `$CODEX_HOME/skills/gpt-connector/SKILL.md`
- 安装结果 JSON

## 最小任务

- [ ] 在 `src/commands/install.js` 中实现安装目标解析。
- [ ] 默认同时尝试安装到项目本地 `.claude/skills/gpt-connector/` 和用户级 `$CODEX_HOME/skills/gpt-connector/`。
- [ ] 支持 `--local`，只安装到项目本地目录。
- [ ] 支持 `--user`，只安装到 `$CODEX_HOME/skills/`。
- [ ] `$CODEX_HOME` 未设置时跳过用户级安装并返回 warning。
- [ ] 创建目标目录。
- [ ] 复制 `skills/gpt-connector/` 目录中的所有文件。
- [ ] 已存在旧版本时覆盖 GPT Connector 自己的文件。
- [ ] 安装后校验目标 `SKILL.md` 是否存在。
- [ ] 输出每个目标的安装状态：`installed`、`skipped` 或 `failed`。
- [ ] 安装失败时返回 `install_failed` 或 `verify_failed`。

## 验证任务

- [ ] 单测覆盖默认安装目标计算。
- [ ] 单测覆盖 `--local`。
- [ ] 单测覆盖 `--user`。
- [ ] 单测覆盖 `$CODEX_HOME` 未设置。
- [ ] 单测覆盖目标目录不存在时自动创建。
- [ ] 手工验证 `.claude/skills/gpt-connector/SKILL.md` 可被创建。
- [ ] 手工验证 `$CODEX_HOME/skills/gpt-connector/SKILL.md` 可被创建或给出 warning。

## 完成标准

- [ ] 用户运行 `gptconnect install --skills` 后，Claude Code 能发现 `/gptc` Skill。
- [ ] 安装逻辑不依赖抓取模块。
- [ ] 安装结果对人类和 Skill 都可读。

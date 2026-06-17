# GPT Connector MVP 任务进度

> 总体目标：按 `docs/proposal.md` 和 `docs/detailed-design.md` 完成 Phase 1 MVP。

## 模块进度

- [x] [Project Scaffold](project-scaffold.md)
- [x] [CLI Entry](cli-entry.md)
- [x] [Commands](commands.md)
- [x] [Web Pull Adapter](web-pull-adapter.md)
- [x] [App Pull Adapter](app-pull-adapter.md)
- [x] [Skill Install](skill-install.md)
- [x] [Output Contract](output-contract.md)
- [x] [Claude Code Skill](claude-code-skill.md)
- [x] [Utils](utils.md)
- [x] [Tests And Fixtures](tests-and-fixtures.md)

## 推荐执行顺序

- [x] 1. 完成 Project Scaffold，让项目可以运行最小 CLI。
- [x] 2. 完成 Utils，沉淀路径、文件、进程、结果对象。
- [x] 3. 完成 Output Contract，先稳定 CLI 与 Skill 的交接格式。
- [x] 4. 完成 CLI Entry 和 Commands，打通命令解析到模块调用。
- [x] 5. 完成 Skill Install，让 `/gptc` 可以安装。
- [x] 6. 完成 Web Pull Adapter，打通 `pull web`。
- [x] 7. 完成 App Pull Adapter，打通 `pull app` 和多候选返回。
- [x] 8. 完成 Claude Code Skill，打通下载、读取、压缩、注入上下文和继续对话。
- [x] 9. 完成 Tests And Fixtures，补齐自动化和手工验收。

## MVP 验收进度

- [x] `gptconnect --help` 可用。
- [x] `gptconnect --version` 可用。
- [x] `gptconnect install --skills` 可安装到项目本地 `.claude/skills/`。
- [x] `$CODEX_HOME` 存在时可安装到 `$CODEX_HOME/skills/`。
- [x] `gptconnect pull web <url>` 能调用 website 抓取能力并生成标准输出目录。
- [x] `gptconnect pull app <query>` 能调用 app 抓取能力。
- [x] `pull app` 多候选时返回候选列表，而不是在 CLI 内交互。
- [x] `conversation.md` 成功后可被 Skill 读取。
- [x] Skill 能完成下载、读取、压缩、注入上下文、继续对话。
- [x] 后续用户消息能基于 Claude Code 原上下文和目标 ChatGPT 摘要上下文继续。
- [x] `--no-images` 和 `--no-files` 已在 CLI 接口层预留。
- [x] 单元测试覆盖参数解析、路径计算、输出校验、manifest 生成。
- [x] 文档说明 MVP 限制和已知风险。

## 完成备注

- 默认自动化测试使用 mock 与 fixture，不依赖真实 ChatGPT 登录态、真实网络抓取、Playwright 浏览器状态或 Windows App CDP。
- `tests/test02/` 和 `tests/test11/` 作为文档中原 fixture 路径的引用说明；可执行 fixture 位于 `test/fixtures/test02/` 和 `test/fixtures/test11/`。
- Phase 1 adapter 保留真实抓取命令边界，但真实环境验证放入 `docs/manual-acceptance.md`。

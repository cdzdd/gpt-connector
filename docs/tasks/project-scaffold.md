# Project Scaffold 任务

> 模块目标：建立 npm 包、CLI 入口、基础目录和工程约定，让后续模块可以独立开发和测试。

## 输入

- `docs/proposal.md`
- `docs/detailed-design.md`

## 输出

- `package.json`
- `bin/cli.js`
- `src/cli.js`
- `src/commands/`
- `src/adapters/`
- `src/output/`
- `src/utils/`
- `skills/gpt-connector/`
- `test/`

## 最小任务

- [ ] 创建 `package.json`，设置包名 `gpt-connector`、版本、MIT license、Node.js 版本要求和 `bin.gptconnect`。
- [ ] 创建 `bin/cli.js`，添加 Node shebang，并只负责加载 `src/cli.js`。
- [ ] 创建 `src/cli.js` 空入口，先能响应 `--help` 和 `--version`。
- [ ] 创建 `src/commands/`、`src/adapters/`、`src/output/`、`src/utils/` 目录。
- [ ] 创建 `skills/gpt-connector/` 目录，预留对外暴露的 `SKILL.md`。
- [ ] 创建 `test/unit/`、`test/integration/`、`test/fixtures/` 目录。
- [ ] 添加 `.gitignore`，至少忽略 `node_modules/`、`conversations/`、临时日志和本地环境文件。
- [ ] 添加基础 README 占位，说明项目目标、MVP 命令和当前开发状态。
- [ ] 运行 `node bin/cli.js --help`，确认 CLI 入口可以启动。
- [ ] 运行 `node bin/cli.js --version`，确认版本来自 `package.json`。

## 完成标准

- [ ] 项目目录结构与 `docs/detailed-design.md` 第 6 节一致。
- [ ] `gptconnect` bin 入口可被 npm 识别。
- [ ] 后续模块可以直接在已有目录中添加实现。

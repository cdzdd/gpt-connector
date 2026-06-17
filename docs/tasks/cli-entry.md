# CLI Entry 任务

> 模块目标：实现 `gptconnect` 的命令解析、帮助信息、版本信息、JSON 输出开关和统一错误处理。

## 输入

- `docs/detailed-design.md` 第 4.1 节和第 5 节
- `package.json`

## 输出

- `src/cli.js`
- 可执行命令：`gptconnect --help`、`gptconnect --version`、`gptconnect pull ...`、`gptconnect install ...`

## 最小任务

- [ ] 定义 CLI 支持的顶层命令：`pull`、`install`、`--help`、`--version`。
- [ ] 定义 `pull` 子命令：`web` 和 `app`。
- [ ] 支持通用选项解析：`--output`、`-o`、`--no-images`、`--no-files`、`--json`。
- [ ] 支持 `install --skills`、`install --skills --local`、`install --skills --user` 参数解析。
- [ ] 将 `pull web` 分发到 `src/commands/pull-web.js`。
- [ ] 将 `pull app` 分发到 `src/commands/pull-app.js`。
- [ ] 将 `install --skills` 分发到 `src/commands/install.js`。
- [ ] 实现人类可读帮助文本，包含 MVP 支持的所有命令和参数。
- [ ] 实现 `--version`，从 `package.json` 读取版本。
- [ ] 实现统一结果输出：默认输出人类可读文本，传入 `--json` 时只输出 JSON。
- [ ] 实现统一异常捕获，将未知异常转换为 `{ ok: false, status: "unknown_error" }`。
- [ ] 实现统一退出码映射：成功 `0`，参数错误 `2`，环境缺失 `3`，需要用户操作 `4`，抓取失败 `5`，输出校验失败 `6`。

## 验证任务

- [ ] `node bin/cli.js --help` 能输出帮助文本。
- [ ] `node bin/cli.js --version` 能输出版本。
- [ ] `node bin/cli.js pull web` 缺少 URL 时返回参数错误。
- [ ] `node bin/cli.js pull app` 缺少 query 时返回参数错误。
- [ ] `node bin/cli.js install` 缺少 `--skills` 时返回参数错误。
- [ ] `node bin/cli.js pull app test --json` 的 stdout 是可解析 JSON。

## 完成标准

- [ ] CLI 入口只负责解析、分发、输出和退出码，不包含具体抓取逻辑。
- [ ] CLI 输出结构能被 Claude Code Skill 稳定读取。

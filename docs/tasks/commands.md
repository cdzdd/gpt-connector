# Commands 任务

> 模块目标：实现 `pull-web`、`pull-app`、`install` 三个命令模块的业务编排，并保持每个命令可以独立测试。

## 输入

- `docs/detailed-design.md` 第 4.2 节和第 5 节
- `src/adapters/web-pull-adapter.js`
- `src/adapters/app-pull-adapter.js`
- `src/output/validate-output.js`
- `src/output/write-manifest.js`

## 输出

- `src/commands/pull-web.js`
- `src/commands/pull-app.js`
- `src/commands/install.js`

## 最小任务

- [ ] 在 `pull-web.js` 中实现 `runPullWeb(args, options)` 函数。
- [ ] 在 `pull-web.js` 中校验 URL 必须是 `chatgpt.com/c/<id>` 形式。
- [ ] 在 `pull-web.js` 中提取 conversation id。
- [ ] 在 `pull-web.js` 中计算默认输出目录 `./conversations/<id>/`。
- [ ] 在 `pull-web.js` 中调用 Web Pull Adapter。
- [ ] 在 `pull-web.js` 中调用输出校验模块。
- [ ] 在 `pull-web.js` 中调用 manifest 写入模块。
- [ ] 在 `pull-web.js` 中返回标准结果对象。
- [ ] 在 `pull-app.js` 中实现 `runPullApp(args, options)` 函数。
- [ ] 在 `pull-app.js` 中校验 query 非空。
- [ ] 在 `pull-app.js` 中识别 query 是 uuid 还是关键词。
- [ ] 在 `pull-app.js` 中计算默认输出目录，uuid 使用 uuid，关键词使用 adapter 返回的匹配 id 或安全 title。
- [ ] 在 `pull-app.js` 中调用 App Pull Adapter。
- [ ] 在 `pull-app.js` 中处理 `multiple_matches`，直接返回候选列表，不进入交互。
- [ ] 在 `pull-app.js` 中对成功抓取结果执行输出校验和 manifest 写入。
- [ ] 在 `install.js` 中实现 `runInstall(args, options)` 函数。
- [ ] 在 `install.js` 中校验必须传入 `--skills`。
- [ ] 在 `install.js` 中根据 `--local` 和 `--user` 决定安装目标。
- [ ] 在三个命令模块中统一返回 `{ ok, status, message, warnings }` 风格的结果。

## 验证任务

- [ ] 单测覆盖 `pull web` 正确 URL。
- [ ] 单测覆盖 `pull web` 非 ChatGPT URL。
- [ ] 单测覆盖 `pull app` 空 query。
- [ ] 单测覆盖 `pull app` uuid query。
- [ ] 单测覆盖 `pull app` 关键词 query。
- [ ] 单测覆盖 `multiple_matches` 原样返回。
- [ ] 单测覆盖 `install` 缺少 `--skills`。

## 完成标准

- [ ] 命令模块不直接操作 Playwright 或 CDP。
- [ ] 命令模块只通过 adapter 和 output 模块完成工作。
- [ ] 每个命令模块都可以用 mock adapter 独立测试。

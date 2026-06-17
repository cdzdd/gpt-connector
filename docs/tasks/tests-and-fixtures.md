# Tests And Fixtures 任务

> 模块目标：建立 MVP 的单元测试、集成测试和手工验收清单，确保每个模块可独立验证。

## 输入

- `docs/detailed-design.md` 第 9 节和第 12 节
- `tests/test02/`
- `tests/test11/`

## 输出

- `test/unit/`
- `test/integration/`
- `test/fixtures/`
- MVP 验收命令清单

## 最小任务

- [ ] 选择测试框架，并写入 `package.json` 的 `test` 脚本。
- [ ] 将 `tests/test02/` 整理或引用为 website fixture。
- [ ] 将 `tests/test11/` 整理或引用为 app fixture。
- [ ] 编写 CLI 参数解析单测。
- [ ] 编写 URL 校验和 conversation id 提取单测。
- [ ] 编写 app query 类型识别单测。
- [ ] 编写输出校验单测。
- [ ] 编写 manifest 生成单测。
- [ ] 编写 install 目标路径单测。
- [ ] 编写 Web Pull Adapter mock 集成测试。
- [ ] 编写 App Pull Adapter mock 集成测试。
- [ ] 编写 `multiple_matches` JSON 输出测试。
- [ ] 编写 `--json` stdout 纯 JSON 测试。
- [ ] 编写退出码映射测试。
- [ ] 编写 `gptconnect --help` 和 `gptconnect --version` 测试。
- [ ] 编写手工验收清单，覆盖 `npm link`、`install --skills`、`pull web`、`pull app` 和 Skill 继续对话。

## 验证任务

- [ ] `npm test` 可以运行全部单元测试。
- [ ] fixture 测试不依赖真实 ChatGPT 网络环境。
- [ ] 真实抓取相关测试被标记为手工或 integration，不默认阻塞单元测试。
- [ ] CI 或本地测试能在没有 ChatGPT 登录态时通过非真实抓取测试。

## 完成标准

- [ ] 每个核心模块至少有一个独立测试。
- [ ] MVP 完成标准有对应手工验收步骤。
- [ ] 真实环境不稳定不会影响基础单元测试。

# Output Contract 任务

> 模块目标：实现输出目录校验、附件扫描、manifest 生成和日志契约，让 CLI 与 Skill 之间有稳定交接格式。

## 输入

- `docs/detailed-design.md` 第 4.6 节和第 7 节
- adapter 返回的输出目录

## 输出

- `src/output/validate-output.js`
- `src/output/write-manifest.js`
- `manifest.json`
- `gptconnect.log`

## 最小任务

- [ ] 创建 `src/output/validate-output.js`。
- [ ] 实现 `validateOutput({ outputDir })` 函数。
- [ ] 校验 `outputDir` 是否存在。
- [ ] 校验 `conversation.md` 是否存在。
- [ ] 校验 `conversation.md` 是否非空。
- [ ] 扫描 `conversation.md` 中的相对 Markdown 链接。
- [ ] 忽略外部 URL 链接。
- [ ] 检查本地附件链接对应文件是否存在。
- [ ] 将缺失附件记录为 warning，而不是默认让整个抓取失败。
- [ ] 创建 `src/output/write-manifest.js`。
- [ ] 实现 `writeManifest({ outputDir, source, files, warnings })` 函数。
- [ ] 写入 `schemaVersion`、`createdAt`、`source`、`files`、`warnings`。
- [ ] 附件按类型粗分为 `image`、`document`、`archive`、`unknown`。
- [ ] 确保 `manifest.json` 使用 UTF-8 和稳定缩进。
- [ ] 定义日志文件路径 `gptconnect.log`。
- [ ] 确保 `--json` 模式下普通日志不进入 stdout。

## 验证任务

- [ ] 单测覆盖缺少输出目录。
- [ ] 单测覆盖缺少 `conversation.md`。
- [ ] 单测覆盖空 `conversation.md`。
- [ ] 单测覆盖外部链接被忽略。
- [ ] 单测覆盖本地附件存在。
- [ ] 单测覆盖本地附件缺失并产生 warning。
- [ ] 单测覆盖 `manifest.json` 字段完整。
- [ ] 用 `tests/test02/` fixture 生成 manifest。
- [ ] 用 `tests/test11/` fixture 生成 manifest。

## 完成标准

- [ ] 成功抓取的目录一定包含 `conversation.md`、`manifest.json` 和 `gptconnect.log`。
- [ ] 附件部分失败不会破坏主流程，但会被明确记录。
- [ ] Claude Code Skill 可以只依赖 `manifest.json` 找到主文件和风险提示。

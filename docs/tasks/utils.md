# Utils 任务

> 模块目标：提供路径、文件、进程、结果对象等通用能力，避免 command 和 adapter 中重复实现基础逻辑。

## 输入

- `docs/detailed-design.md` 第 6 节
- CLI、command、adapter、output 模块的共用需求

## 输出

- `src/utils/paths.js`
- `src/utils/fs.js`
- `src/utils/process.js`
- `src/utils/result.js`

## 最小任务

- [ ] 在 `src/utils/paths.js` 中实现项目根目录解析。
- [ ] 在 `src/utils/paths.js` 中实现输出目录默认路径计算。
- [ ] 在 `src/utils/paths.js` 中实现安全文件名转换。
- [ ] 在 `src/utils/paths.js` 中实现 `$CODEX_HOME` 读取。
- [ ] 在 `src/utils/fs.js` 中实现目录创建。
- [ ] 在 `src/utils/fs.js` 中实现目录复制。
- [ ] 在 `src/utils/fs.js` 中实现文件存在和非空检查。
- [ ] 在 `src/utils/fs.js` 中实现 UTF-8 JSON 读写。
- [ ] 在 `src/utils/process.js` 中实现外部命令可用性检查。
- [ ] 在 `src/utils/process.js` 中实现子进程运行封装。
- [ ] 在 `src/utils/process.js` 中支持将 stdout/stderr 写入日志文件。
- [ ] 在 `src/utils/result.js` 中定义成功结果工厂函数。
- [ ] 在 `src/utils/result.js` 中定义失败结果工厂函数。
- [ ] 在 `src/utils/result.js` 中定义 status 到退出码的映射。

## 验证任务

- [ ] 单测覆盖安全文件名转换。
- [ ] 单测覆盖默认输出目录。
- [ ] 单测覆盖 `$CODEX_HOME` 存在和不存在。
- [ ] 单测覆盖 JSON 写入和读取。
- [ ] 单测覆盖命令不存在时的返回结构。
- [ ] 单测覆盖 status 到退出码映射。

## 完成标准

- [ ] command、adapter、output 模块不重复实现基础路径和结果逻辑。
- [ ] utils 模块无业务依赖，可以被单独测试。

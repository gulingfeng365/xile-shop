# World63：实际公开前的 QA 排除检查

**只批准原隔离演练，不会启用正式接续。** 隔离能力只存在于本地 `tools/` + 内存夹具；不得把回环路径、测试身份、试验模式或生成的收据接入正式入口。未获得专项批准时，保留原正式非致死策略、无接续写路由、无新绑定。QA 通过不等于接续、迁移或部署授权。

## 公开前独立门禁

1. 固定待发布 commit，确认正式根还是 `development/society/world63-owner-entry.mjs`（cutover 另有 `world63-cutover-router.mjs`）；只核真实运行路径，不把 `tools/build-*.sh` 等打包工具本身算作 Worker 依赖。
2. 在允许可写的开发检出中，用已获信任的 esbuild 0.25.5 和原打包器做**本地构建**，为这次构建保留 esbuild metafile 和 gzip 打包之前的生成入口。不能用正向编译输出里“没有看到名字”取代原始依赖图。
3. 在任何上传之前执行独立检查。任何输入/边涉及 `tools/`、测试/夹具/隔离文件或未接正式的停车键，整包不通过；嵌入的 HTML/JS/CSS 也逐项解压，拒绝隔离路由或 QA 引用。缺两份实际构建证据同样不通过，不替换旧包或部署。

```sh
node tools/verify-world63-production-graph.mjs /local/build/esbuild-meta.json /local/build/generated-entry.mjs
```

现有发布脚本和动作默认不变。本检查不运行游戏、不登录、不接 DB、不发布。要生成两份材料，从仓库根按原 `tools/build-world63-cutover.sh` 的 Python/替换/编译参数在**临时本地**执行，对 esbuild 同一命令增加 `--metafile=ABSOLUTE_META_JSON`，不启任何生产工具；保留原生成入口供上述命令读取，并在结束清理临时文件。普通 owner 入口使用原 `tools/build-world63-owner-edge.sh` 的对应参数。两个原脚本目前都不把这两份临时材料作为持久产出，不能引用并不存在的产物。

## 验证边界

- 实测源码从 exact 141f 的两根递归覆盖 Worker 导入，无 QA 文件/路由标记；分别做原 owner/cutover shell 与 Python 资产生成器语法验证。
- 独立门禁单测使用明确合成的 metafile/压缩资产，证明安全资料可接收，嵌套的工具输入、gzip 中的 QA 入口和缺材料会被拒绝；合成结果不是生产构建报告。
- 当前附着机是只读检查环境，未发现可用的 pinned esbuild 0.25.5，也没有可写完整检出。不进行下载、安装、绕过或实际构建/上传。公开仍 **HOLD**，直到有能完成原构建和两份证据的环境，并具备对应授权。

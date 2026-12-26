# #528 招聘 D1 初始化 + R492 精确发布候选（离线，禁止自动远程操作）
## 物理边界
只允许已经单独获准的、物理 UUID 可核实且名称匹配 xile-*-catalog-*-staffing-* 的独立 D1。部署方从 Cloudflare 实际元数据核实 accountId、databaseId、databaseName，并取得完整相关 Worker D1 绑定列表，必须有正式 XILE_DB 且 UUID 不等于目标；目标不能同时用作其他任何数据库。不能以 JS 对象不相等冒充物理 UUID 不同。
旧正式数据库、旧职业试点库、已有未被此初始化器标记的数据，即使表名相似，也绝不自动接管或重建。保持目标试点开关关闭直到 seed ready，已有实际活跃绑定只有核验权限。禁止从浏览器提供数据库身份、凭据、seed 或预算。
## 初始化工具接口
`importCatalogStaffingSeed({seed,target:{accountId,databaseId,databaseName},transport,maxPhases:3,permit:approvedCatalogImport})`。seed 只能使用 #528 `world63-pop-catalog-staffing-initial.json`（canonical JSON SHA256 4402095380670d6f8f30816ba6e399a2be469c37a10850d8bfa62d3af94d1b87）。transport 由受信任发布者提供:
- describe(accountId,databaseId): verified=true, inventoryComplete=true, accountId,databaseId,databaseName, bindings:[{name,databaseId,active}]。必须来自真实 Cloudflare metadata 与绑定清单，不能自行假定 complete。
- read(accountId,databaseId,{sql,params}): 返回查询行。每次使用相同目标 UUID。
- batch(accountId,databaseId,[{sql,params},...]): **原子事务**，出现任一失败时整体回滚；不得通过普通逐条 REST query 冒充原子批次。没有可信原子执行能力则停，不降级。
三个事务阶段：phase0 仅检查点、保护触发器；phase1 创建现有招聘 schema（此时没有 marker，网站不能启用）；phase2 一次写入固定身份、初始招聘账本、marker 和检查点。丢失响应/超时后以相同输入重跑，读取已持久阶段；最多3个事务，不重复已提交 INSERT。确认 ready=true、identities=14、receipts=0（新库）、seedDigest 一致、目标 UUID 一致，才允许下一步。已经录用的独立试点重跑返回 replay=true、assignmentsAlreadyStarted=true，不重置。
## R492 exact 候选
输入必须 main 9cbb0ef7624da19794ece9fc9ee22a94d92177712950ecde600ddf3f703b43b5 和原有五辅件（见 build 校验清单）。`XILE_POP_ESBUILD_MODULE=<module path> node world63-pop-catalog-staffing-r492-build.mjs <exact-input-dir> <different-output-dir>`。输出主件 SHA256 920395f9995cdd96cd6008533d5772c4db8cc22c2b7eb0423f9448071c5ab058 与 runtime SHA256 653d3576b47d7714f915c4d6cee0c946e0013a5b004aeb8c459cacbbeae0f383。以上为本轮实际构建，esbuild版本变更可能改变产物，需重测并重新核验物理版本。
部署仍由唯一发布者核对实际生产基线、全部旧 binding/modules、真实回退点、使用官方统一队列、原有 #528 授权账号和 exact path admission；如果其他功能已更新，用相同经过校验的锚点重新组合、不得覆盖其他成果。
## 验收证据
1. SQLite: `node --test world63-pop-catalog-staffing-seed-import.test.mjs` 4/4，阶段断点、原子失败回滚、丢提交回执、并发、错库/活跃绑定/篡改 seed 拒绝。
2. 本地 Workerd D1: `XILE_POP_NATIVE_D1_MODULE=<miniflare path> node --test world63-pop-catalog-staffing-seed-import-native.test.mjs` 1/1，恢复后仅3次事务、独立库14身份、零录用工资。
3. exact R492+5原模块+新runtime：`XILE_POP_NATIVE_D1_MODULE=<miniflare path> node world63-pop-catalog-staffing-r492-main.qa.mjs <candidate-main> <exact-input-dir> <new-runtime> world63-pop-catalog-staffing-initial.json` 真编译主件的现有 A2 验证真实 SHA256 session-hash 流程（测试合成cookie）；普通/过期/非登录拒，混合旗标、CSP和压缩资源匹配；独立新招聘完成1次后刷新保留、工资0；再运行 seed importer 只读回放，不重复任何事务，正式测试库POP写0。
以上未新建/上传正式D1、未进行官网操作或生产发布。

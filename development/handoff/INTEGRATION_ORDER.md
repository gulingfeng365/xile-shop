# 交付与验收

1. SHARK 冻结基准，检查 Dot 写权和公共接口。各队从接管分支创建独立 worktree，例如 git worktree add -b team/geo-v1 ../xl-GEO origin/handoff/six-teams-v1。已有分支先核对远端和本地，不重建、不强推。子岗用独立任务分支，涉及同文件时主代理单写。接口先提交契约与失败测试，分队用隔离夹具并行。
2. 先集成只读 Clock、Actor、Law、Receipt，然后 Space、Demand、Place，最后 Journey、Mind、View，涉及循环依赖用上期不可变快照，写操作只走权威接口。山区旅游可共用一个父号，依次对应地貌、酒店、就业、出行、画面，SHARK 对账。真实联调移除测试替身。
3. 各队自审新老功能、重复事件、失败回滚、旧档只读兼容、单位和权限。PR 指向 SHARK 指定的隔离集成分支，注明基线、任务、涉及文件、依赖、应有与实测结果、资源新增、返工原因、性能、截图、风险、迁移及撤销。冲突由原作者与模块负责人比对三方差异，禁止整棵覆盖。派生文件统一重新生成。SHARK 另建 integration/xl-01 逐件引入，记录实际合入 SHA。未批准不动 main。
4. 执行以下独立测试，长测及浏览器串行。生产鉴权、存档升级和回滚另用脱敏隔离副本演练，未验项目逐项标记。
```sh
python tools/world/verify.py
CITY_NATIONAL=1 node --test --test-concurrency=1 tools/national-*.test.mjs tools/city2d-facades.test.mjs development/society/traffic.test.mjs
node --test --test-concurrency=1 tools/society-preview.test.mjs development/parliament/policy.test.mjs development/society/live.test.mjs tools/city2d-orbit.test.mjs tools/city2d-body.test.mjs
```
5. 全量回归、浏览器与长测见 development/society/CODEX_HANDOFF.md。再核人口、住房、账本、身份、时钟、暂停、史料、移动端、帧率、负载、旧入口。按已验收功能、测试覆盖、资源、返工和风险记工作量。上线须另获授权、核部署目标、备份与逆迁移。只在发布成功并实访版本后标已发布。失败停止切流，恢复上个制品，按迁移方案补偿，禁止改写账本历史。

---
v1.0 · 2026-12-16T17:08:49+00:00 · 游戏基准 29443bf41dfeb875bdc73ddce055bd716cdcbde9 · 接管有效，未授权发布

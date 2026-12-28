# 按区复核已提交的活动与上班计划

本模块默认关闭。没有生产队列写入、迁移、开关变更、HTTP 或定时入口。

## 调用

```js
const scheduler = createNationalScheduler(env,
  {directory, queue, daily, household, assessment, funded},
  {enabled: true, c38, initializationDeploymentApproval, readApprovedDistrict, workOwners},
  nationalSchedulerAuthority);
const page = await scheduler.readDue(cursor);
if (page.ok) {
  for (const hint of page.hints) {
    const prepared = await scheduler.prepareWave(hint);
    if (!prepared.ok) continue;
    // 调用方保存 prepared.wave。已独立授权的原队列提交后，使用同一份 wave 复核。
    const review = await scheduler.readCommitted(prepared.wave);
  }
}
```

- queue、directory 来自 #1021 的原始模块命名空间。其余命名空间以及 workOwners 见 `world63-national-work-intents-evidence.md`。c38 和初始化审批沿用原活动所有者的读取接口。
- 服务端 `readApprovedDistrict(hint)` 必须从独立审批来源读取 `{rawScope, deploymentApproval}`，分别为原始 #1021 范围字符串和已冻结的部署审批。目录提示不具备授权效力。若环境已有固定区范围，拒绝不匹配的范围。不能从请求填充审批、身份或回执读取器。
- 原目录每次最多读 64 个到期项及 8 个任务提示。用 cursor 和 mayHaveMore 继续本时钟页，新时钟会重置游标。每次准备只涉及一个任务及最多 3 个分区，每区间至多 512 个序号。受原小时额度、批准范围及真实到期时间限制。空提示不能说明全国已推进完成。
- readCommitted 要求整个 wave 的认领、持久化结果、最新活动哈希和当前正式成员版本一致。若仍有已到期步骤未追上、时钟变化、审批失效、居民发生变更或读取失败，不返回部分居民。队列用已处理时钟确定到期，实际日程按正式班次及领域回执复核。partitions 中 simulationOnlyCount 仅计模拟人数，plans 只来自正式成员，dueWork 仅包含当前时间窗内通过核验且尚待签到的居民。输出不能授权移动、任职、签入、消费或发薪。
- 若原队列已提交但计划复核中断，使用同一份 wave 再次读取，即使目录已无提示。若认领结果未知，不会自动释放或重提。已失效时钟的 wave 不可用于当前派班。读入口无写权限，移除调用即可回滚。

## 隔离验证

`world63-national-scheduler-isolated.mjs` 仅用于 Node，始终自建内存 SQLite，不能传入已有数据库。显式传入 isolatedSchedulerAuthority 后才能创建实例和调用 advance(wave, authority)。该方法先尝试复读已提交结果，再核对准确到期项后调用原 runDue。写入成功与计划复核成功分别报告。它不提供注册审批、清除未决认领或自动重试。

在 development/society 的组合构建中额外提供以下 #1021 原文件。

- world63-pop-activity-incremental-directory.mjs
- world63-pop-activity-incremental-queue.mjs
- world63-pop-activity-incremental-directory-candidate.sql
- world63-pop-activity-incremental-candidate.sql

```sh
NATIONAL_SCHEDULER_UPSTREAM=1 CITY_NATIONAL=1 node --test --test-isolation=none world63-national-scheduler.test.mjs world63-national-work-intents.test.mjs world63-national-employment.test.mjs
```

13 项通过。调度测试在最后一个区的 8 人分区运行原目录、队列、活动触发器、已处理时钟合同、正式成员及计划查询。7 人只参与模拟，1 人有已记录的家庭、住所、任职和有效班次。另测旧时钟、暂停、撤销、错误授权、重试、复核中断、故障后未决认领及次时钟无日程。初始化、私有身份批次和日程领域使用隔离替身。原 #762 签名组合测试见工作计划说明。未测试生产权限、在线吞吐或全量时钟推进。

# 分区复核任职、家庭日程与求职意愿

`world63-national-work-intents.mjs` 只在服务端组装。以模块命名空间注入四条开发线，避免将候选代码再维护一份。无需变更数据库即可撤回调用。

| 参数 | 原模块 | 读取范围 |
|---|---|---|
| daily | #762 world63-formal-npc-day-plan.mjs | 已存日程和原身份复核 |
| household | #685 world63-pop-formal-generated-household.mjs | 首批家庭及住所，追加批次单独读正式事件 |
| assessment | #849 world63-formal-job-assessment-batch.mjs | 对已核验批次中的单人及其定向空缺评估资格 |
| funded | #986 world63-formal-funded-vacancy-provider.mjs | 三方签名、需求流水、工位、固定员工时段和资金持有 |

```js
const service = createNationalWorkIntents(env, {daily, household, assessment, funded}, {
  readApplicantState, readVerifiedHome, readVerifiedWorkShift,
  readVerifiedSchoolSession, readVerifiedShoppingNeed, deploymentApproval
}, nationalWorkIntentAuthority);
const review = await service.readPartition({...q, campaignId, partitionId});
```

- q 使用 `readNationalEmployment` 的同区连续序号及归档与世界版本参数，单次至多 512 人。默认使用签名批次读取器。可选的 identityReaders 仅供受信服务注入已有正式读取器或隔离测试，不能接收 HTTP 数据。日程读取器遵循 #762 的当前领域凭证协议。deploymentApproval 由 #986 受信服务提供，必须绑定模式哈希、库标识及三个独立验签密钥。
- plans 仅含已物化成员。工作任务须同时有有效现职、当天日程、家庭住所和当前班次，受伤或已签到者不会再次进入签到任务。未知或过期家庭资料不推断同居、血缘或共享钱包。缺少当前日程时 daily 为空。失效任务进入 rejected。既有待入职选择由原招聘流程恢复。
- 求职只面向已核验且愿意求职的当前无职者。正式岗位读取器与三方凭证桥核对岗位后按偏好、薪资、开工时间排序，拒绝重复工位时段和预算。#849 使用原批次回执校验单人视图，不能将一个定向岗位用于同批其他人。当前 #986 仅支持零考试要求的行业 6 基础岗 0。没有有效岗位则 application 为空。
- 返回前复读成员、招聘意愿及世界时钟。digest 用于同一快照复读比较，不能当作任职、通勤、打卡、购物或扣薪凭据。执行前仍须由原权威系统独立验证。
- 常规路径仅查询现有日程，#762 仅可访问只读数据库门面。单独的 Node 测试入口 `createIsolatedDayFixture(daily, isolatedDayAuthority)` 始终自行创建内存库，`fixture.schedule(q, readers, isolatedDayAuthority)` 显式复用 #762 原始写入流程。不要把这个入口打入服务构建。

## 测试

在 development/society 运行基线测试。

```sh
CITY_NATIONAL=1 node --test --test-isolation=none world63-national-work-intents.test.mjs
```

组合构建中额外提供上表四个模块及原版 world63-formal-npc-day-plan-candidate.sql、world63-formal-funded-vacancy-evidence-candidate.sql 后执行以下命令。四个模块及这两份 SQL 均未复制进本提交。

```sh
CITY_NATIONAL=1 NATIONAL_WORK_UPSTREAM=1 node --test --test-isolation=none world63-national-work-intents*.test.mjs world63-national-employment.test.mjs
```

9 项通过。组合用例以隔离 SQLite、签名合成 C38、首批 60 万准入扫描和原成员事件构造一名已任职对象。原日程写后关闭写权限，再验证同库复读摘要、撤回班次、原任职离职。之后通过隔离购物扣账、招聘回执、独立签名持有和原资格评估生成求职复核，撤回持有后不再返回该岗位。批次端口、追加批次标识、领域意愿与购物需求使用测试替身，工资等关联表仅提供测试所需结构。未激活追加批次或线上调度，未测试生产读取和全量运行吞吐。

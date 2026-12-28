# 全国现职优先查询与求职筛选

仅供服务端内部读取。没有新增 HTTP 入口、定时任务、迁移、任免或工资写入。

## 业务边界

- 以 `readFormalPopMember` 验证的当前任职与出勤为准。已任职者即使受伤也保留原岗位，暂停进入工作名单。只有正式任免事件改变现职。旧固定 NPC 按已登记的 CID、代次和任职复核，不能拿固定席位号当人口序号。尚未登记到正式成员表的旧角色继续由原系统管理。
- `initialOccupation` 是人口索引的开局模型。`historicalOccupationBaseline` 是可选的 C38 档案职业。两者都不能派班、发薪、推定失业或触发招聘。签名档案只提供身份及按当前日期复算的成年条件。
- 批次至多 512 人，必须在同一区内。使用正式身份批次的实际时钟与签发回执，重新读取已物化成员，返回前再通过一条 SQL 核对整批版本、身份、时钟与纪元。任一过期即丢弃整批。
- 仅有已物化、活动、成年、当前无职且求职状态来源明确的 NPC 可进入求职筛选。缺失求职回执、待入职、未结束的已选班次、招聘表缺失均排除。筛选结果不构成承诺，使用前仍须由原岗位选择、用工和班次所有者核验资格、空缺、地点、预算与并发条件。

## 接入

```js
const deps = nationalEmploymentReaders(env, readApplicantState);
const result = await readNationalEmployment(env.XILE_DB, q, deps, nationalEmploymentAuthority);
if (result.ok) {
  for (const person of result.workers) {
    const current = await readEmploymentForWorkday(env.XILE_DB, person, nationalEmploymentAuthority);
    if (!current.ok) continue;
    // 交给原班次所有者复核预留、出勤和工作进度。
  }
}
```

`q` 沿用正式就业审查的 epochId、epochAt、worldVersion、worldMs、manifestId、sourceIdentityRoot、allocationHash、baseRangePlanHash、appendTrancheId、originDistrict、city、firstOrdinal、count。返回的 rows、workers、seekers 只给受信服务端使用。求职状态读取遵循 `world63-formal-autonomous-job-controller.mjs` 的申请人协议，省略时求职名单为空。单人历史核对可传第三参数 `{includeHistory:true}`，会增加私有档案读取。已持有班次的调度方也可按 epochId、epochAt、worldVersion、worldMs、ordinal、cid、generation、memberRevision、assignmentId 直接调用单人复核，无需再查档案。

## 隔离验证与回滚

在 development/society 运行以下命令，共 11 项通过。

```sh
CITY_NATIONAL=1 node --test --test-isolation=none world63-national-employment.test.mjs world63-pop-formal-durable.test.mjs world63-formal-autonomous-job-controller.test.mjs
```

新增 6 项使用原生内存 SQLite、正式成员候选表及事件写入器构造隔离样例，身份批次和求职意愿使用测试替身。覆盖 296 个区的末端序号、跨区拒绝、512 人批量、现职与出勤、离职后旧版本失效、旧固定角色、受伤、拒绝、重复招聘和读取竞争。既有自主求职回归单独使用签名 C38 测试档案。未读取生产档案，未执行线上全量调度。撤回本模块及调用即可回滚，无数据需要恢复。

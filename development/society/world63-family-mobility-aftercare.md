# 家庭原车出售、保养与续保

#29 的非登录主体沿用 [服务端事件](world63-family-mobility-service.md)、原全国车籍、原车行二手库存和原维修厂。仅适用于已核实的纯 NPC 家庭。家庭收入、成员或交通条件变化仅可触发重新评估。原车主须明确同意，业务方也须另行接受。没有授权的原车继续保留。

## 原始凭证

持有方各自绑定 `world63-family-mobility-aftercare.mjs` 的 `familyCareOffice` 和 `familyShopOffice`。`service.apply(env,{kind:'care',ordinal,receipt})` 只取原委托号。附带价格、车号、坐标或独立执行报价的事件都会被拒绝。没有公开写入路由。

| 依据 | 内容 |
| --- | --- |
| 双方共同核实 | 原服务范围、`verified`、`operation`、`vehicleId`、`plate`、`model`、`city`、`parkingRevision`、`bay`、`condition`、`amount` 和 `until`。报价金额为原账本单位的正整数，有效期为已处理世界时间的毫秒值 |
| `care` 本人委托 | `receipt` 唯一委托号、`quote` 对方凭证号、`consent`、`budgetApproved` 与 `protectedReserve` 生活保留金 |
| `workshop` 交易方 | `receipt` 对应 `quote`、`mandate` 对应本人委托、`accepted`。仅在同一笔申请内读取 |

`sellCar` 要求无未结清车行分期、无未完成出发预约、无驾驶中的原车、车行有款且有二手库存容量。`serviceCar` 检查原维修厂开业、库存、车况和维修金额。两种操作均要求车主和原车在车行现场。由原活动方核实接待后可按原路线权限提交 `purpose:'parking'`、`returnToDealer:true`、`receptionApproved:true`、原车行 `siteId` 与该活动凭证。仍须逐段驾驶、合法停入、按原车门位置下车。此预约本身不授权任何交易。`insureCar` 仅在原保单到期后对停妥原车办理，公库按原保费入账，无需伪造到店。

核验当前家庭、原经济主体、版本、原始车籍、在场和待办后，使用原交易规则计算金额。现场确认沿用原位置和序号，不能初始化、传送或覆盖其他位置。车主、车行或维修厂与公库收支、原账户、车辆、库存、收据和完成记录在同一批次核对。原单重试只查原回执。不可使用评估价执行自动回收，不能减免未还债务。无有效驾驶许可、保险、道路或车况时保留现场，等待对应持有方处理。

## 验收

按 [集成说明](world63-family-mobility-release.md) 准备原区域依赖。以下命令只使用临时数据库，设置 `MINIFLARE_MODULE` 可复验 Workerd D1。

```sh
export CITY_NATIONAL=1 FAMILY_MOBILITY_INTEGRATION=1
node development/society/world63-family-mobility-aftercare.test.mjs
node development/society/world63-family-mobility-aftercare-road.test.mjs
```

- 在同城两个原始人口序号的隔离家庭中验证并发出售只支付一次。车行支付 52624，另一户从原二手库存支付 55556，原车号、车牌和停车坐标不变。前户登记归零，后户登记一辆，无新增玩家。车况 61 的另一辆二手车实际消耗一件备件和 300 费用，恢复至 100，到期续保 2210。
- 原生数据库另验六次还清才允许卖、伪造或缺少委托、库存满、时钟暂停、入账前冻结、尾部失败、重复签单和收据保护。道路测试先拒绝已约定行程冲突，再按原轨迹离场 176 段、回程 146 段、车行停回并出售。离场和原位置变化后旧凭证均无效。

与 #1407、#1408 一并生成全新的联合候选，由 #32、#929、#1016 及运动、车籍、银行和交易持有方复核。没有正式迁移或部署。回退时关闭新的委托、报价和返店预约，保留已达成的产权、车行库存、既有旅程与还款。

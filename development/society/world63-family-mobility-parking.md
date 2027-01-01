# 市政标线位的实际缴费与家庭共用

与 #1407 同一次联合评审。仅覆盖原停车方明确批准的市政收费标线位、原有免费标线位和原车行交车点。没有设定全国费率，没有为任何正式玩家开账、授权或扣款。非市政车位没有统一收款方时不得推定公库代收。

## 许可与账单

原 `familyParkingOffice` 签发的 `parking` 事件继续提供位置、城市、车型、有效期、前驱和 `monthlyCost`。该金额用于预算。月费为 0 且无收费条款的标线位沿用原许可。月费大于 0 时，仅估算需求可以读未付的许可。购车、授权借车、提车、驶离、续用、停回和 NPC 路线需有对应原始收据。原标线、车身、车门、空位、步行路程和运动凭据各自校验。缴费不改变实车位置或归属。

停车持有方按原收费合同提供可选的 `tariff`。以下五个字段须全部有效。

| 字段 | 核验内容 |
| --- | --- |
| payee | 仅 `treasury`，入原社会公库 |
| bill | 停车方的唯一账单号，一次有效 |
| amount | 本期实际金额，正安全整数，允许与月度估算不同 |
| payBy | 同一世界时钟下的缴费截止毫秒，晚于当前时刻且不晚于原许可期限 |
| publicCode | 停车方公开的车位标记，2 至 16 位大写字母、数字或连字符，首位须为字母或数字。禁止填真实住址、用户或内部凭证 |

同一车位只接受当前家庭的最新授权版本。缴费后有效期仍以原许可为准。没有自动续费，过期后重新签发并独立确认。撤销不抹账，不搬车，未约定退款和私营经营方分账。

## 缴费路径

- 玩家在原地图的家庭车辆「车款」里查看本人待缴明细。按截止时间优先显示至多 8 条。界面显示城市、公开标记、缴费剩余时间、使用剩余时间、收款方与金额。勾选单次同意并单独确认。原签名 `/finance` 只收 `actionRef`。借车人不能查阅或代付。同一人的原购车贷款与银行还款仍使用各自的确认编号。
- 非登录经济主体仅接收纯 NPC 家庭的独立预算授权。在服务端用 `bindFamilySource('parkingPayment', readApprovedExpense, familyParkingPaymentOffice)` 绑定，权威符号由 `world63-family-mobility-parking.mjs` 导出。按[服务端范围](world63-family-mobility-service.md)逐项读取真实支出审批，再用 `service.apply(env,{kind:'parkingPayment',ordinal,receipt})` 核销。原凭据必须指定 `evidence` 对应车位许可、`bill`、`amount`、`payee`、`protectedReserve`，并明确 `consent` 与 `budgetApproved`。签发停车许可或同意车行分期都不构成停车扣款授权。
- 付款前重新检查家庭关系、代际、许可、账户、冻结、存款及个人保留金。拒绝自动增加授信。单条受保护的 SQL 将使用依据、原 `society_receipts`、原 `bank_accounts`、公库和原世界版本一起提交。同单或同授权号重试至多入账一次。并发撤销、过期、重复换单或公库入账失败会整笔回滚。原车行购车和偿还贷款另记。个人钱包、其他成员、当前车籍和实车占用均不因缴费改变。

## 验收与回退

按[集成交接](world63-family-mobility-release.md)准备 Node 24、区域协调源文件、Miniflare 与打包工具。在仓库根目录依次运行

```sh
export CITY_NATIONAL=1 FAMILY_MOBILITY_INTEGRATION=1
node development/society/world63-family-mobility-parking.test.mjs
FAMILY_NPC_ALL_CITIES=1 node development/society/world63-family-mobility-nationwide.test.mjs
node tools/fixtures/world63-family-mobility-release.test.mjs
node tools/world63-family-mobility-loans-browser.mjs
```

临时账单、余额、资格与家庭事件均为隔离条件。全国联验用 63 个原始序号交叉测试 42 个免费位、21 份按单收费许可与全款和分期两种支付方式。测试费率不进入服务。失联重试、不同家庭成员、同世界版本最后撤销和收据改写均有单独断言。

由 #32 复核统一原库、#929、#1016、精确包、最新签发和真实账单来源。`prepareFamilyAssembly` 在原基础上重新生成一份候选，不能先装 #1407 再叠装。#1408 单独联验为 212 个对象和 229 条操作，后续版本以[集成说明](world63-family-mobility-release.md)为准。只在审核和批准后执行联合迁移。停用时先停新报价及新授权，保留已付款的使用依据、停回、原车、原借款及收据核对。不能删除历史，也不得把未结算许可降为免费。

# 全国私家车的服务端事件接入

#29 与 #32 联合审核。由统一持有方将各部门原始依据绑定到家庭车辆实现，再与现有全国服务一同组装。没有新增 HTTP 签发入口、代跑时钟或自动建表。

## 事件如何落到账上

```js
import {bindFamilySource} from './world63-family-mobility-service.mjs'
import {familyLicenceOffice} from './world63-family-mobility-rights.mjs'
import {createFamilyVehicleRuntime,familyRuntimeAuthority} from './world63-family-mobility-runtime.mjs'

// 驾照持有方创建通道，交付不透明的句柄
const licence = bindFamilySource('licence', readVerifiedLicenceReceipt, familyLicenceOffice)
const runtime = createFamilyVehicleRuntime({
  site, bank, manifestId, mapLink: true,
  channels: [licence, parking, parkingPayment, vacancy, nonEarner, opportunity, playerOrder, withdrawal,
    underwriting, debit, route, sharing, care, workshop]
},familyRuntimeAuthority)
const {worker,service} = runtime

// 在原事件处理器内使用，入口参数不取自 HTTP 请求
await service.apply(env,{kind:'licence',ordinal,receipt})
await service.apply(env,{kind:'opportunity',ordinal,receipt:offerSetRef})
await service.advance(env,{kind:'buyer',city,limit:1})
await service.advance(env,{kind:'payment',limit:1})
await service.advance(env,{kind:'drive',limit:1})
```

`worker` 只保留原页面和本户接口。`service` 只在显式组装了句柄的服务端存在。各部门用自己的权威符号绑定 `reader(env,scope,id)`，读取对应原始证据。符号只用于防止代码接错，不替代发证者的身份、权限、同意和真实性核验。未签发返回 null，读取故障抛错。返回记录须包含已逐项对上的原始范围、`verified:true` 与对应 `receipt`。禁止由调用方复制范围字段代替核验。

范围为 `epochId, epochAt, manifestId, worldVersion, worldMs, topologyHash, householdId, ordinal, cid, generation, sourceKind, memberRevision, stateHash`。先从正式名册取得当前成员和家庭关系，证据返回后再检查时钟与名册。审批期间同户迁入一人，即使世界时刻未变也要重审购车和签发。

| 通道 | 权威接口 | 授权与作用 |
| --- | --- | --- |
| licence、parking、vacancy | familyLicenceOffice、familyParkingOffice、familyTitleOffice | 证据号等于 evidence，指定前驱并签发或撤销。已有原车禁止清除。车位须有真实地面标线和城市归属。 |
| parkingPayment | familyParkingPaymentOffice | 仅纯 NPC 家庭。独立核实申请人对一张[市政停车账单](world63-family-mobility-parking.md)的支出批准、确切金额和生活保留金。 |
| nonEarner | familyPeriodOffice | 独立核验[尚未开户的未成年成员](world63-family-mobility-dependants.md)在指定完整期间确无收入。不能代替车籍方的无车证明。 |
| opportunity | familyMarketOffice | 已批准的 NPC 家庭决策规则、完整工资期、生活保留金与必要出行缺口。仅接纳纯 NPC 家庭，排除玩家。 |
| playerOrder | familyMarketOffice | 只接受本人自愿提交的单笔[原车行申请](world63-family-mobility-market.md)。登记意愿时不扣款、不占车、不放贷。 |
| withdrawal | familyMarketOffice | 在原申请人和家庭范围内撤回尚未成交的玩家或 NPC 原单。保留原申请和授信历史，解除待购任务。 |
| underwriting | familyDealerOffice | 由借款申请按 grantRef 独立读取。核实签约主体、同意、期限、首付缺口、利息上限、本息与出资车行可用资金。不能单独触发签约。 |
| debit | familyDebitOffice | 借款人用原合同和授权版本撤回或恢复自动扣款。保留原车和未偿债务。 |
| route | familyRouteOffice | 同一车主、车辆、原活动、交通许可、路径及合法目的车位。每次由原运动事件推进。 |
| sharing | familyActivityOffice | 原玩家家庭活动的参与者与原车选择。车主须另行确认，驾驶人须经原车门核位。 |
| care | familyCareOffice | 纯 NPC 家庭的[自愿出售、保养或到期续保](world63-family-mobility-aftercare.md)。只许原车主提交本人委托。 |
| workshop | familyShopOffice | 车行、维修厂或保险方的独立凭证。仅在委托内读取，须和原车、报价、委托号及期限逐项一致。 |

### 本人申请与未成交撤回

车行持有方用 `service.apply(env,{kind:'playerOrder',ordinal,receipt})` 接收一份原始申请。原单须有 `approval===receipt`、本人 `uid`、`personalConfirmation:true`、`consent:true`、已核预算、结算周期、出行需要、具体库存和费用。拒绝模型结果及自动代购。`payment:'cash'` 不能附带贷款。`payment:'bank'` 只能附本人同意、限制转让的原行贷款，额度 20 至 1000，期限 4、8 或 12 个自然周，利息上限为非负整数。写入后由本人在地图查看[原行报价与条款](world63-family-mobility-loans.md)，到店再次确认才能成交。

持有方撤回用 `service.apply(env,{kind:'withdrawal',ordinal,receipt})`。独立回执须含 `approval` 原单号、`consent:true` 和 `withdrawalApproved:true`，玩家还须核实 `uid` 和 `personalConfirmation:true`。撤回凭据不得重复用于其他订单，`self-` 前缀留给本人页面。玩家可在车款中展开撤回说明，再按“确定撤回”。不要求到店，网页只回传独立的 `actionRef`。原车、已付停车费和已签贷款都不变。同一原单重送不能重启已撤回任务，重新申请需要新凭证。

### NPC 购车

NPC 购车服务取 `automaticPurchaseApproved, completePeriod, budgetApproved, stockVerified, travelVerified` 五项真值，以及 `driverOrdinal, from, closedAt, until, budget, need, maxPrice`。一次申请只接纳 1 至 8 个独立核验的 `offers`。每项含原交易的 `city, model, listing, stockRef, bayKey, monthlyFuel, serviceVisitsPerYear, operatingEstimateRef, finance`，新车无 listing，全款无 finance。字段规则见 [市场](world63-family-mobility-market.md) 与 [分期](world63-family-mobility-credit.md)。

系统复查原库存报价、实际工资、存款、保留金、已有车、可替代行程、驾驶资格和两处物理车位。仅在合格选项间按原车总价、12 个月用车成本、合同总利息之和择低，同价按库存编号排序。读取故障整单停止。全款或分期申请与相应授信在同一批次提交。`queued` 仅表示待到店，之后仍须通过原运动和交易核验。`held` 不签约。相同原单可安全重送。

已接入成员的补查使用 `service.consider(env,{cursor,limit})`。按已登记序号有序读取，允许跨城市、跳号，每次 1 至 32 人。此时机会读取器的 id 为 null，由持有方返回该人当前唯一获批决策或 null。每项单独提交，任务持有方仅在整页成功后记录 next，出错重试同一页。新接入或变更人员以原事件为准，不能把处理游标当作全国权属快照。常规使用单人事件，按实际数据库限额选择页长。`advance` 省略 city 时覆盖全国到期工作，每次 1 至 16 项。默认一项。暂停、缺证、未到店或车位被占用均不得扣款交车。

## 验收与交接

按 [全国组装说明](world63-family-mobility-nationwide.md) 准备原 #1016 与可选 Miniflare，再运行

```sh
export CITY_NATIONAL=1 FAMILY_MOBILITY_INTEGRATION=1
node development/society/world63-family-mobility-service.test.mjs
node development/society/world63-family-mobility-orders.test.mjs
node tools/world63-family-mobility-loans-browser.mjs
FAMILY_NPC_ALL_CITIES=1 node development/society/world63-family-mobility-nationwide.test.mjs
```

63 城单库验收为每城选择一个原始公开人口序号。家庭事件、签发、资金、到场和日程均为一次性数据库条件。63 份申请签发后名下车辆仍为 0，逐次到店成交后 63 个不同车号、车牌和物理停放位置。31 笔全款、32 笔分期，6 期 192 笔本息合计 742592。每期检查总账、各车行与存款守恒，未生成玩家。全国正式车籍总量与地图实际数量仍待同版全量证据。

正式挂接需 #32 协调各持有方、联合迁移和正式专号验收。签发和在途事件通道不能使用测试夹具。实际交车在原车行。免费标线位及已核对公库入账的市政许可可用，其他收费位保留待核验。回退时先暂停新的申请与签发，保留原驾驶恢复、停车、还款和所有回执，再按 #32 恢复既有入口。

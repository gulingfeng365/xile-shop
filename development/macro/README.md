# 喜乐.shop 宏观模拟内核

`national.mjs` 是统一的国家级周期协调器。它把分层人口、宏观经济与企业、财政与公共投资、教育医疗科研、城市基础设施、环境能源、食品供应、家庭分配、住房房地产、交通物流、公共安全、治理绩效、社会保障、信用市场、财政风险、公共政策、国家韧性和国家统计接在同一个世界时间边界上。普通人口使用年龄队列和统计群组，企业使用可追溯资产负债与交易收据，所有 period key 都支持幂等重试。

## 运行

```js
import { createNationalState, advanceNationalState, nationalSummary } from './national.mjs';

const start = Date.UTC(2026, 0, 1) - 8 * 60 * 60 * 1000;
const state = createNationalState({ worldMs: start, startPeriod: '2026-01', seed: 'isolated-fictional-world' });
const result = advanceNationalState(state, Date.UTC(2026, 2, 1) - 8 * 60 * 60 * 1000 - 1, {
  includeCurrent: true,
  transactions: [{ eventId: 'player-order-1', kind: 'sale', amount: 250, industry: 'services', region: 'central' }]
});
console.log(nationalSummary(result.state));
```

调用方必须提供已由 `xile_world_now` 验证的 `worldMs`。国家模块固定保留 50 倍世界时间倍率，按 UTC+08 日历将已关闭的月份批量推进。离线补算有周期上限，服务器重试通过各模块的 period receipt 和 D1 持久化层去重。

## 模块边界

- `population.mjs` 使用年龄带、出生死亡、迁移、家庭和劳动力聚合，不建立全人口微观行为模型。
- `economy.mjs` 使用行业供需、企业生产、库存、工资、税基和破产状态。
- `fiscal.mjs` 使用正式游戏货币单位建立收入、支出、债务、福利和公共投资账本。
- `human-capital.mjs` 处理教育容量、毕业、医疗需求、公共卫生冲击、科研和技能就业。
- `city.mjs` 处理区域住房、就业、学校、医院、水、电、通信、道路和交通容量。
- `environment.mjs` 处理能源结构、资源库存、排放、空气水质、废弃物、生物多样性、气候风险和确定性灾害。
- `public-safety.mjs` 处理治安压力、应急响应、灾害损失、公共信任和社会安全指数。
- `food-system.mjs` 处理农业产出、库存、损耗、进口依赖、食品价格、短缺和粮食安全。
- `households.mjs` 处理五分位收入与财富、消费、储蓄、债务、住房负担、贫困和社会流动。
- `housing-market.mjs` 处理区域住房存量、建设 pipeline、完工拆除、空置、租金房价、住房短缺、住房负担和按揭债务。
- `transport-logistics.mjs` 处理道路、铁路、公共交通和货运网络容量、客货需求、拥堵、旅行时间、物流成本、维护积压和投资建设反馈。
- `governance.mjs` 处理行政服务能力、政策执行、公共服务满意度、财政透明度、合规率、腐败风险、投诉积压、公共信任和政策目标滞后效果。它不触碰正式选举、公投、政党和计票规则。
- `social-protection.mjs` 处理养老金、失业保障、残障保障、困难家庭补助、退休依赖率、待遇充足度、贫困缓解、医疗支出压力和预期寿命反馈。
- `credit-market.mjs` 处理存款、贷款、利率、偿还、违约、抵押率、准备金、流动性缓冲、信用缺口和金融压力。它只使用现有正式货币单位，不发行货币。
- `fiscal-risk.mjs` 读取正式财政结果，诊断债务/GDP、利息负担、现金跑道、结构性余额、预算规则、自动稳定器需求、转移支付覆盖和危机等级，不创建第二本财政账本。
- `public-policy.mjs` 处理政策议程、行政与立法推进、咨询能力、公众满意度、政府支持度、参与率、极化、政策冲击和滞后评估。它不创建或修改选举、投票、政党成员、公投和签名字段。
- `resilience.mjs` 处理外部贸易冲击以及能源、食品、交通、水和医疗供应缺口，模拟战略储备、关键基础设施故障、恢复月份、业务连续性和系统性风险。
- `statistics.mjs` 生成月度、季度和年度报告，并审计人口、GDP、财政与账本闭环。
- `commerce-adapter.mjs` 将订单、工资、企业投资和公共支付事件压缩为幂等的宏观交易记录，只保留金额、行业、企业、地区和权威时间字段。
- `worker-adapter.mjs` 和 `database/migrations/macro-national.sql` 提供快照、历史、事件、账本和幂等 period receipt 的 D1 边界。
- `database/migrations/macro-input-queue.sql` 为账户 D1 增加不含身份信息的宏观输入队列。结账成功后写入一条幂等 sale 事件，调度器以 `runMacroScheduler(..., { options: { inputDb } })` 读取并在目标宏观周期提交后确认消费。若队列迁移尚未应用，结账仍沿用原有正式订单和货币流程。

调度器会把已结算月份写入月度历史。在季度末和年度末，若已有完整组成月份，会另外写入季度或年度报告行，不移动当前月度状态游标。

## 已审核全国政区接入

`development/macro/territories/registry.mjs` 固化了站长审核的 `1 联邦、12 州、63 市、296 区` 目录。它只保存政区编号、名称和上下级关系，保留 `territoryActivation: null` 与 `electoralUseActivated: false`，不会修改选民归属、选区状态、投票站或历史选票。

全国宏观状态使用 `development/macro/territories/national-adapter.mjs` 的 `createApprovedTerritoryNationalState` 创建。调用方必须为全部296个区提供经过核对的 `population`、`housingUnits`、`jobs`、`employed` 和 `medianRent` 等基线字段。缺少基线、出现未知区或重复汇总时会直接拒绝，规划文件中的站点预算和旧的三地区测试值不会被自动扩展成全国数据。

## XL-01-R2 候选 Demand 夹具

`buildCandidateDemandFixture()` 从现有 GEO 对照人口与结构表生成296区隔离夹具，字段明确标注人数、岗位和住宅单元；`core` 是主城区常住人数。来源版本仍是 `XL-GEO-1.0-rc1` 候选 ID，待 GEO 给出稳定 ID 对照后再替换，夹具始终标记 `candidate` 且 `productionApproved: false`。

`ruralHouseholds` 的口径是农村常住户数，单位为户，缺少对应数据时为 `null` / `unknown`。当前规划数据的住宅户型、入住率和 `requiredUnits` 描述住房需求或住宅单元，不是实际住户数；该字段不会从人口、住宅单元或选民信息推算。宏观家庭模块的候选家庭模型仍可用于隔离模拟，但不冒充这项观测户数。

`site/_worker.js` 的调度接入首装时要传入 `territoryMode: 'approved-district'` 和 `districtBaseline`。296区状态超过 D1 单行限制时由 `macro-state-chunks.sql` 分片保存。Cloudflare 调度应按月或更小分区运行，避免一次请求累计多个全国周期。

所有测试都使用隔离的虚构数据。模块不会读取真实玩家的健康、身份或账户资料，也不会改变已经确定的货币发行、银行和政治制度。

微观系统接入时应先调用 `adaptCommerceEvents` 或 `applyCommerceEvents`。事件必须带有独立的订单、支付或交易编号，不能使用玩家编号作为幂等键。适配器会丢弃原始载荷和玩家身份字段，并拒绝未知货币、负金额及缺少稳定编号的事件。

### 历史接口的交付边界

本目录承接 #17、#26 和 #1101，仅保留在原 XL-01 候选源码中。官网后续方法与购买力口径另见 #1410 及其后继。这里的三份 SQL、结账队列、调度和旧站入口均未获生产启用。不得用此分支整包替换现役站点。

月报的 revision 和季报、年报的 sourceRevision 应等于记录修订号。历史表 state_hash 校验完整报告，季报、年报内的 stateHash 另指来源月份。报告无法核验时，整次读取返回 503，页面清除旧值。若将来获准接入官网，在原入口快速切换月、季、年、月，核对图表周期和最后一次选择一致，并确认空历史、缺值和真实零值可区分。禁止另外部署测试站或修改正式数据制造异常。

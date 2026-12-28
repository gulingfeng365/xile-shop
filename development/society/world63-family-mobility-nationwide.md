# 全国家庭车籍与履约联验

对应 #29 和 #32。此分支汇合家庭车辆各段和统一集成基线 0f2ba62a（含 77d22247）。共享源码仅在 `world63-pop-formal-local-scene-feed.mjs` 增加原地图只读导出。未写入原站点入口、生产数据、人口、住房、收入、就业、世界时钟或现有运行配置。

## 核查口径

| 证据 | 覆盖范围 | 可以核实的结果 |
| --- | --- | --- |
| C38 原始收入投影及人口索引 | 63 城 296 区，48,976 个全国范围，25,000,000 人 | 13,227,834 户中单人户 5,463,382 户、多人户 7,764,452 户。首期原始范围 1,322 个和 600,000 人 |
| [需求校准](world63-family-mobility-demand.md) | 原六档、城乡、单人和多人户，波兰 GUS 及 Eurostat 各按原分母拟合 | 约 353.71 万无车户、614.05 万一车户、355.03 万多车户。此处未施加各户的实际驾照、交通、预算、产权与车位限制 |
| [车籍](world63-family-vehicle-feed.md) | 当前原家庭、玩家及正式类型 NPC 的登记、独立索引和车位核验 | 对账中可分别报告无车、一车、多车、租用、待核验和合法停放。未开户、缺少成员、登记栏未知或冲突都不能填零。全国完整产权和地图观测覆盖不足，各自返回 null |
| 单库联验 | 原生 SQLite 和隔离 Workerd D1 各取每城一名真实公开人口序号，临时入户、资质、工资、银行、行程需求、库存与车位授权 | 每库先核验 63 户无车，31 宗全款、32 宗分期后 63 辆车有不同实例、牌照及交车位。六期共记 192 笔、收回本息 742,592。各期存款、国库与车行合计守恒。无新建玩家，外键检查无错 |
| [行驶](world63-family-mobility-npc-road.md)及[原入口](world63-family-mobility-runtime.md) | 隔离原库、授权驾驶人、实际路段、真实车门和原任职地点附近标线车位 | 交车与通勤另案核验，不能将 63 笔成交算成 63 趟通勤。原入口浏览器验收中用夹具提供原到店、站立和驾驶现场记录 |

人口遍历不申请准入，不为未获准家庭造车。隔离库按每城一笔验证共享版本、跨城调度、车位互斥和还款，资产数不能外推。无正式库快照或同版本观测时无法发布正式保有量或可见量。

到场时效另由 `world63-family-mobility-arrival.test.mjs` 实时复验。阅读 2.1 秒后旧现场被拒，订单、首付和授信未消费。地图在原位置真实同步后重用该订单，银行延迟 2.1 秒，原运动服务按同一序号验证原地停留才成交。确认期间若有更新的运动回执，即使坐标相同也须重新核对。还款无需重新到店。

## 原库接入顺序

1. 上游沿用 C38 已签发清单、当前合法成员、原账本与已处理时钟。沿用 #929 经济主体和 #1016 区域协调。区分首期已核准的原家庭，以及仅有人口编号的未接入人员。原始索引的扫描和完整车籍的读取独立。
2. `prepareFamilyAssembly(db,familySchemaReview)` 只读核对完整前置结构、原银行八个对象的摘要、原 NPC 和运动门禁。只返回一次联合评审用的语句和绑定。任一来源或门禁不符、已有部分安装、缺区域栅栏均停下。上游持有方必须核对版本和迁移锁，仅一次原子批处理。提交时逐项重验原结构。不得重复套用各历史分支的单独候选，不得在启动或请求中执行。区域登记停车源同时保护原 NPC 车位变更前后范围，冲突时包括贷款、首付和新车的整单回滚。
3. [资格、车位与原车核验](world63-family-vehicle-feed.md) 通过 `recordFamilyRight` 分别留存各签发方提供的已核验证据。缺车只有显式空栏或本修订无车决定才可确认。[市场](world63-family-mobility-market.md) 复查实际共同生活开销、已关账工资、必要出行、库存和同意。收入模型无签约权。[玩家贷款](world63-family-mobility-loans.md) 走原银行周贷。[NPC 分期](world63-family-mobility-credit.md) 需独立同意与授信，车行以自有资金垫付，候选合同每期 30 个游戏日。该方案待资金及账本持有方批准。
4. 由统一组装器装配 `createFamilyVehicleRuntime`。服务端原有事件处理器以 `step` 分别按全国或城市处理一件已批准的到店、还款或驾驶工作。无需启用另一个时钟。各笔只用原始身份、真实余额、现有道路和相同车辆号，缺审核和真实位置不能推进。两秒只检验人物现场位置，禁止把旧坐标作为新到场证据。
5. 正式资产建档、联表写入、增加区域门禁和挂接原入口必须由 #32 安排持有方评审，正式发布及生产专号验收分别记录。退回先关闭新增订单、授信和签发，保留还款、停车、在途恢复与原账对账。只有入口仍匹配时使用 `undo` 还原资源。禁止删除凭证、收回资产、清空债务或直接逆改余额。

## 可重复验收

使用 Node 24，仓库根目录运行。`FAMILY_REGION_ROOT` 指向 #1016 提交 `1dcc677e9ff05282edf6112b6571a880fb72522e` 的 development/society。若同树已有原协调模块可省略。隔离 D1 另设 `MINIFLARE_MODULE` 为本地 Miniflare 入口绝对路径。各场景按序执行，无网络凭证和生产绑定。

```sh
export CITY_NATIONAL=1 FAMILY_MOBILITY_INTEGRATION=1
node tools/world63-family-mobility-national.mjs
FAMILY_NATIONAL_SCAN=1 node --test-name-pattern='national 600k' development/society/world63-family-mobility-coverage.test.mjs
FAMILY_NPC_ALL_CITIES=1 node development/society/world63-family-mobility-nationwide.test.mjs
node --test --test-concurrency=1 development/society/world63-family-mobility*.test.mjs development/society/world63-family-vehicle-feed*.test.mjs development/society/world63-household-mobility.test.mjs tools/fixtures/world63-family-mobility-national.test.mjs
node tools/world63-family-mobility-runtime-browser.mjs
```

原 C38 分布、投影校验和及来源说明见 [收入交接](world63-c38-income-distribution-handoff.md)。校验摘要 `284e23a29802487885af6347a95f7be4fdce675bd94cfd39050e87c936602dd9`。如变更须重新核对分组、人口和校准。

# 原始账本、用车需求与同帧观测

承接 #1394。读取原身份、当前家庭、领证记录、车位权利、原始车费和已关账工资。按户沿用六档 C38 与现有家庭需求模型。独立于产权交易。没有服务资料仍可按既有规则核实车籍。任何一个来源未知，都不能拿另一个数填补。

## 服务端接入

在 `createFamilyVehicleRuntime` 中可传 `projectionProof`、`readServices(env,scope)` 和 `readFrame(env,scope)`。校准输入用原仓库的 world63-c38-income-projection-proof.json。`await runtime.snapshot(env)` 绑定已处理时钟、清单、同一数据库和原地图版本，只提供服务器私有读取。无客户端选择家庭、传入收入或指定车辆的接口。

- 原人口持有方在同一不可变快照上使用 `await snapshot.openCoverage({scope,c38})`。按[首批分区](world63-family-mobility-coverage.md)的 readOwned 或 readCommitted 读取，所有原分区齐备后调用 combineByOrigin。跨分区整户只在最小序号所属区计一次。没有薪资和产权登记也可分别报告已批准的 C38 初始需求与产权未知。
- `await snapshot.openStock()` 按[原车籍](world63-family-vehicle-feed.md)的 advance 读取。各区域与已关联户新增可选 demand。households 为有完整用车依据的家庭数，observedIncome 和 initialIncome 分列其收入依据，zero、one、multiple、vehicles 为需求。verifiedZero、verifiedOne、verifiedMultiple、registeredOwned 和 verifiedParked 仍只取核验通过的原车。knownVisibility 为取得同帧证据的家庭数。无完整全国覆盖时 mapVehicles 与 nationwideOwnedVehicles 分别保留 null。
- 离线经授权且版本不变的原库也可传入完整版本调用 `openNationalFamilyObservation`。跨版本、换库、撤销或投影校验失败时不得继续旧批次。固定快照是长批处理的前提，前后版本复核不能代替数据库隔离。
- 真人会话只返回本户合计和出行选项。即使启用地图读取也不会触发收入评估。表单、浏览器存储、客户端样本和附近人数都不能提供这些授权。

## 持有方输入

两个独立的服务器读取器必须以本次传入的清单、纪元、世界版本、世界毫秒、户号、地形版本和顺序一致的成员身份及修订核查原证据。返回同一组字段与 verified、sourceRef。不可未经比对就复制请求字段。未覆盖时返回 null。

1. 用车服务另须提供现住所 area（urban 或 rural）、city、公共交通可达度 transit、实际可选车型 model、completeParking、completeLicences。可另选原本地二手 listing 编号。有效车位数来自同户按车型复查通过的原标线位使用权，计入最低月费。估算供给不会锁车位。实际购车仍受空位、使用权、收费位的真实入账凭据、库存和资金审批约束。
2. period 指明已覆盖本户全体的真实期间。from 至 closedAt 为左闭右开的 28 至 31 游戏日，须有 complete、payrollOnly 和 sourceRef。该入口限持有方证实当期仅存在工资这一收入来源的情形。原始凭证只在库内读取。正式类型 NPC 逐笔核对经济授权。玩家沿用原工资、公共岗位 dutyPay、按工作量结算的交接和退出。退款、转售、转账和借款等不作为工资。若有其他类型的收入或税费且无法完全覆盖，该字段不可用于工资专属评估。无效期间不得悄悄降级成模型。
3. 只有没有提交实际期间时，才可使用持有方给出的原 C38 initial.score、initial.scoreIncome 映射和 initial.sourceRef。没有逐户来源时不得用地区均值替代，不推算资产。budget 另需审批来源及本人序号、必要支出、原车支出、现金上限和保护储备，存款直接读取原支付主体，不能合并家人账户。缺失时不报告有支付能力。成交及贷款另行核准。
4. 地图持有方仅在同帧完整覆盖时提交 complete、frameId 及 visibleInstances 集合。只按本户实际实例取交集。来源不完整时未知，完整空集可核实本帧零辆。跨帧汇总作废。正式地图未提供此证据前保持未知。

## 验收与回退

```sh
export CITY_NATIONAL=1 FAMILY_MOBILITY_INTEGRATION=1
node development/society/world63-family-mobility-observe.test.mjs
node development/society/world63-family-mobility-coverage.test.mjs
```

按[全国联验](world63-family-mobility-nationwide.md)配置 MINIFLARE_MODULE、FAMILY_REGION_ROOT 并设 FAMILY_NPC_ALL_CITIES=1，另测隔离 Workerd D1 和 63 城单库原工资。测试中的来源凭证和画面均为临时输入，不代表在线授权。原账本测试读取公共岗位与普通工资两个正例，拒绝将借贷、退款和卖车款当工资。双证家庭在一、二车位下需求切换；未成交时车籍始终为零。回退关闭可选读取器并撤销本次源增量，保留 #1394、原账户、工资凭证与产权。

# CITY · 城乡建设问题清单

[返回问题总台账](../PROBLEM_BOARD.md)

## 本轮核对摘要

- 共享基线：`handoff/six-teams-v1`，拉取并核对到 `fa38b41`；CITY 代码分支 `team/city-v1` 工作树干净，head 为 `8c26a95193e398327c51acca2991e62ae5a6af22`。
- 本轮 CITY 代码提交：Place 生命周期 `485877354849a59674ae92358dc291e031a22e0a`，乡村服务适配器 `18a4a7a2ab59ecf1ef0d79001f556afff71e421f`，R2 隔离验收报告 `8c26a95193e398327c51acca2991e62ae5a6af22`。PR #22 当前 open / draft / mergeable，尚无 review 或状态检查结果，仍未验收。
- 本轮隔离回归：Place、房间链接与生命周期 12/12；全国工程、学校与 facade 13/13。此前指定测试 13/13、乡村容量/服务适配器 8/8、Place/门牌/拆建与 national-map 扩展回归 31/31。当前没有已知持续失败的测试。R2 命令、范围与未覆盖项见 `development/city-reports/CITY-R2.md`；其他证据见 PR #22 与 `development/city-reports/CITY-PLACE-INTEGRATION.md`。
- 本轮检查到的未结项如下。条目中的“核实分类”区分已复现、未核实和代码待验收；已提交但未验收的代码不标为已关闭。

## CITY-P001 · 建筑门牌与入住迁移

- 状态：受阻；优先级：P0；负责人：CITY（Place/门牌）主责，LIFE（入住迁移）协作，SHARK（拆建授权）依赖。
- 对应任务 / 依赖队伍：CITY-05、CITY-06、XL-01-R2-CITY；LIFE-02 / LIFE-04 的入住迁移消费端；GEO 的稳定区级 Place crosswalk；MACRO 的 R2 Demand；SHARK-02 的授权与 Receipt。需 SHARK 协调事件契约和跨队 owner。
- 问题：Place 已有新建 ID、版本楼层键和拆除墓碑；旧客户端仍走 `plotId:floor`。住宅竣工只发布 `available`，新建 Place 没有住户/occupancy 关联或拆除前迁出记录。R2 在 `YD-QL-04-D01` 的隔离验收还确认 Place 当前只有 city-level settlement ID，没有 district crosswalk；因此尚不能证明指定区的实际建筑入住者在拆建中只迁移一次，也没有 persisted room key 的双读/迁移方案。
- 核实分类：**已复现**：目前 Place/works 接口没有持久住户迁移记录，R2 隔离报告未能将真实 Place 关联到目标区；**代码已改但还没验收**：新建 ID、楼层键、旧地址 alias 和拆除墓碑已实现并通过局部测试，但 PR #22 仍是草稿，入住迁移、双客户端升级和已入住住宅拆建尚无端到端验收。
- 证据：Place 生命周期提交 `485877354849a59674ae92358dc291e031a22e0a`；PR [#22](https://github.com/gulingfeng365/xile-shop/pull/22) 当前 head `8c26a95193e398327c51acca2991e62ae5a6af22`；`development/city-reports/CITY-PLACE-INTEGRATION.md`、`CITY-05-room-links.md`、`CITY-R2.md`；R2 Place/房间链接/生命周期 12/12、全国工程/学校/facade 13/13。
- 下一步：请 SHARK-02 明确拆建授权事件和 Place revision 校验；请 LIFE 提供幂等住户迁出/迁入消费契约；请 GEO/MACRO 提供 district crosswalk 与版本化 Demand。之后用指定区的已入住 Place、旧客户端地址、重复迁移、离线重试、拆除失败和回滚夹具联测。
- 关闭条件：授权迁移在同一 Place revision 上恰好执行一次；旧门牌仍可解析到历史记录，新客户端切换后同层互动一致；失败回滚不丢住户、不覆盖后续 revision，测试和 PR 验收记录齐全。

## CITY-P002 · 全国实建 Place 总账与区级对照

- 状态：待处理；优先级：P0；负责人：CITY（Place/实建清单）主责，GEO（Space）和 MACRO（Demand）提供稳定关联数据。
- 对应任务 / 依赖队伍：CITY-01、CITY-02；GEO-01 / GEO-02 / GEO-06；MACRO-01。
- 问题：63 市、296 区需求表和 City2D 程序街区都不能给出完整的全国实际建筑清单。现有 Place 快照只覆盖 Society 建设与预留地开发记录，缺少全国既有建筑 ledger 和 settlement/district 到具体 Place 的稳定 crosswalk。因此全国实建数量、住宅/岗位/设施容量及实际差额仍为未知；不能把规划楼、规划容量或 lab 样本算作实建。
- 核实分类：**已复现**（审计报告明确返回 national actual stock unknown；缺少全量 ledger 和 crosswalk）。
- 证据：`development/city-reports/demand-versus-actual.md` 与 63 市 / 296 区 CSV；Place 中缺来源容量时为 `capacityKnown:false`、`occupancyKnown:false`；PR #22；`tools/world/verify.py` 只验证规划/地理账本，不提供实建 Place 清单。
- 下一步：确认 GEO 的稳定 settlement / district / parcel 关联；为已生成建筑提供可枚举、带 revision 的 Place 快照及容量单位，并定义采样边界。
- 关闭条件：能由实际 Place ledger 重建 296 区实际住宅、岗位与设施容量差额；规划项、未竣工项目和城市 lab 样本明确排除，缺数继续表示 unknown 而不是 0。

## CITY-P003 · city-lab 生成容量低于配置需求

- 状态：待处理；优先级：P1；负责人：CITY（城市生成与容量）主责。
- 对应任务 / 依赖队伍：CITY-02；依赖 CITY-01 的需求口径及后续 GEO / MACRO 的正式地块和 Demand 对照。
- 问题：固定种子 `city-02-audit` 的 `region` 样本只有 5,956 个已建住宅单位，对照 1,100,989 个需求单位；岗位容量 7,584，对照 1,325,000 岗位需求。该样本证明生成规模与其配置需求不匹配，但它不是全国实际总量，不能通过拉长道路、提高楼层或把项目计入已建来填差额。
- 核实分类：**已复现**（种子审计可重跑，且计划项目不增加实建容量）。
- 证据：`development/city-reports/CITY-02.md` 的 `city-02-audit` 表；PR #22；`site/city-lab-engine.mjs` 只统计已竣工/有效建筑。
- 下一步：先确认 region/urban-core/mega 的代表人口和需求边界，再设计与 settlement/parcel 关联的城市级生成规模；逐类核对住宅单位、混合用途楼层和岗位容量。
- 关闭条件：同一固定种子可复现需求口径及竣工库存；住宅、混合商业和岗位容量按单位拆分对账，规划项目仍不入实建数；生成规模达到经确认的目标而非硬编码扩容。

## CITY-P004 · 学校、医院与机关缺实际容量绑定

- 状态：待处理；优先级：P1；负责人：CITY（设施 Place）主责，LIFE（学位/服务使用）协作。
- 对应任务 / 依赖队伍：CITY-03、CITY-05；LIFE-03；若 `development/society/model.mjs` 的服务位置校验归属不明，待 SHARK 协调。
- 问题：候选数据的学校座位、门诊量和服务半径检查通过，不等于地图上对应的已建学校/医院容量。现有学校门点没有 seat/staff 设施容量，也没有把学生记录聚合绑定到具体设施 Place；医院没有病床与住院需求；政府目录不等于每级机关的实体 Place。银杏中学画面里的 7:1 人门比是装饰场景角色，不是实际学籍或员工比例。
- 核实分类：**已复现**（来源结构与审计报告均无上述实体容量字段；候选需求通过不能绑定已建 Place）。
- 证据：`development/city-reports/CITY-03.md`；`site/city2d-schools.js` 只有学校阶段/等级/入口，无座位或员工字段；Place 快照容量目前未知；national-schools 测试验证入口而非容量。
- 下一步：同 LIFE 对齐 stable facility ID、seat/staff/bed/visit 单位及使用方；把真实设施与门点和服务半径关联，保留 candidate 与 built 两种口径。
- 关闭条件：抽查银杏中学及城乡样本，设施 Place、容量单位、员工/学位或床位数据能关联到真实门点；需求、容量、距离测试使用实际绑定值，装饰人群不计入。

## CITY-P005 · 乡村 Demand 缺少 ruralHouseholds

- 状态：受阻；优先级：P1；负责人：CITY（乡村容量适配）接入，MACRO（Demand 字段/来源）提供；跨队主记录关联 MACRO-P001，不在本队重复登记 Demand 源问题。若需修改正式字段契约，由 SHARK 协调。
- 对应任务 / 依赖队伍：CITY-04；MACRO-01 / MACRO-04；GEO-02 / GEO-06。
- 问题：`development/world/rural-capacity.mjs` 需要 `ruralHouseholds` 才能拆分候选农庄和农村住宅；当前 Demand 契约只有聚合 `units`，没有该字段。缺字段时适配器会拒绝输入，不能把估算家庭或候选容量写成已建 Place。
- 核实分类：**已复现**（缺字段和无效/重复输入由 `rural-capacity.test.mjs` 拒绝）；生产或正式 MACRO 输入尚未提供。
- 证据：`development/world/rural-capacity.mjs`、`rural-capacity.test.mjs`；CITY-04 回执；`INTERFACE_CONTRACTS.md` 的 Demand 字段；MACRO-P001。
- 下一步：请 MACRO 在主记录 MACRO-P001 补充农村住户来源或经认可的推导口径，并将字段/单位纳入 Demand 契约；CITY 用真实数据复跑 296 区守恒、村庄/农庄/散居分配和道路接入。
- 关闭条件：来自 MACRO 的真实 Demand 对 296 区城乡人口和家庭守恒；所有候选容量仍明确标 candidate，只有实际完成工程才生成 Place。

## CITY-P006 · 拆建缺 SHARK 授权和结算回执写接口

- 状态：受阻；优先级：P0；负责人：CITY（建设工作流消费端）跟踪，SHARK（授权、Receipt 和结算供方）处理。
- 对应任务 / 依赖队伍：CITY-06；SHARK-04 / SHARK-06；跨队主记录关联 SHARK-P004 的结算/Receipt 缺口；请 SHARK 确认该主记录是否包含施工授权，不在 CITY 侧重复登记供方缺陷。
- 问题：当前 PR21 只提供只读权限快照与银行对账，没有施工授权、资金预留/结算、取消退款或补偿 Receipt 写 API。Society 旧 works 路径仍在本地扣款并给承包商记账，不能宣称经过 SHARK 授权；自动派工也不能代替授权。
- 核实分类：**已复现**（PR21 能力与 CITY-06 审计确认缺少写接口；当前代码路径仍是本地账务）。
- 证据：`development/city-reports/CITY-06.md`、`CITY-PLACE-INTEGRATION.md`；PR #21 能力审计；PR #22 保留的 blocker；`TEAM_REGISTRY.json` 中 CITY-06 为等待依赖。
- 下一步：SHARK 在主记录确认是否覆盖施工授权；如覆盖，提供 server-only、幂等的 request/event ID、范围授权、金额/币种、expiry、成功 Receipt、撤销/退款 Receipt 及失败无副作用约定；CITY 对接前不替 SHARK 创造本地授权。
- 关闭条件：重复请求只结算一次；伪造/过期/错金额授权拒绝且银行、库存和 Place revision 不变；取消与回滚通过对应 Receipt 留痕；SHARK 与 CITY 契约测试通过。

## CITY-P007 · 诊疗没有核验患者在院门牌

- 状态：待 SHARK 协调 owner；优先级：P1；负责人：SHARK 指定 `development/society/model.mjs` 服务动作 owner，CITY 提供 clinic Place/门牌，LIFE 核对使用规则。
- 对应任务 / 依赖队伍：CITY-03、CITY-05；可能关联 LIFE-05；模块归属在 `MODULE_OWNERSHIP.json` 中未明确，不擅自改对方清单。
- 问题：诊疗动作只检查医院机构、库存和患者状态，不检查 `spot.room`。在隔离 Society 调用中，患者位于 `street` 仍能扣 12 元、消耗一份医院库存并恢复健康，绕过诊室门牌与同层交互。
- 核实分类：**已复现**。
- 证据：`development/society/model.mjs:383-397`；隔离复现：`act(create(0), 'patient', {type:'apply', firm:6, role:0})` 后设 `patient.health=50`，再以 `spot={room:'street',x:0,y:0}` 调用 `{type:'clinic',firm:4}`，返回 `-12`、健康升至 85、医院库存由 8 降至 7；`MODULE_OWNERSHIP.json` 未登记该文件 owner。
- 下一步：SHARK 指定该动作 owner，并明确有效 clinic Place/版本门牌规则；之后由 CITY、LIFE 与 owner 联测街道、无关室内、有效诊室三种位置，并覆盖失败无副作用。
- 关闭条件：无效位置治疗被拒且健康、医院库存、资金均不变；有效诊室同层治疗成功；旧门牌继续兼容，且 owner/契约和相关回归经 SHARK 验收。

## CITY-P008 · 道路改线未证明全网持续可达

- 状态：待核实；优先级：P1；负责人：CITY（局部建设边）主责；GEO（Space/道路）和 LIFE（Journey/可达性）协作；通行权与路径验收归属不清处待 SHARK 协调。
- 对应任务 / 依赖队伍：CITY-06；GEO-06；LIFE-01。
- 问题：局部道路施工测试已验证配对边关闭后局部垂直车流消失、恢复后返回，横向车流不变；这不证明施工期仍有连续的行人、急救、家庭、货运通路，也不验证全部 Place door 可达、绕行或中断 Journey 恢复。
- 核实分类：**怀疑但未核实**（局部机制已有测试；全网 detour 与公共通行验收未执行，不能据此声称路网失联或通过）。
- 证据：`tools/city2d-works-lifecycle.test.mjs` 2/2；`tools/national-works.test.mjs` 配对边测试；`development/city-reports/CITY-06.md` 明列 connectivity / Journey 缺口。
- 下一步：GEO/LIFE 提供带 revision 的道路/门点/行程图接口；CITY 对每种封路模拟行人、急救、公交货运和住户绕行，并验证取消/复工后 Journey 恢复。
- 关闭条件：全量或有边界声明的图测试证明所有受影响 Place 和必需服务仍可达；关闭/恢复均有稳定 route revision，旅程重试幂等且测试覆盖施工中断、取消和重放。

## CITY-P009 · PR #22 代码尚未跨队验收

- 状态：待验收；优先级：P1；负责人：CITY 主代理提交与修复，SHARK 按整合流程审查。
- 对应任务 / 依赖队伍：CITY-01 至 CITY-06、XL-01-R2-CITY；SHARK-06 与 R2 的 GEO / MACRO / LIFE / SHARK-02 接口。
- 问题：Place 投影、楼层/门牌适配、需求报告及乡村服务候选道路适配已提交，但 PR #22 仍为草稿。已有本地/隔离回归不等于目标集成分支验收，也不证明 SHARK 写接口或真实入住链路。
- 核实分类：**代码已改但还没验收**。
- 证据：PR [#22](https://github.com/gulingfeng365/xile-shop/pull/22) 当前 open / draft，head `8c26a95193e398327c51acca2991e62ae5a6af22`，GitHub `mergeable=MERGEABLE`，reviews 与状态检查为空；本轮报告提交 `8c26a95193e398327c51acca2991e62ae5a6af22`；隔离测试 12/12、13/13 通过。
- 下一步：等待 SHARK review 和 GEO/MACRO/LIFE/SHARK-02 接口；按评审反馈修复并在最新 integration base 重跑指定测试、Place/门牌/拆建测试，再更新共享中心证据。
- 关闭条件：PR 获明确审查结论并合入预定集成分支；合入头的测试证据更新，兼容与回滚说明仍成立。关闭仅表示代码验收，不表示已发布或生产启用。

## CITY-P010 · 候选乡村学校路网存在未连通点

- 状态：待 GEO / LIFE 复核；优先级：P1；负责人：CITY（服务接入适配）主责，GEO（Space/候选路网）复核，LIFE（Journey/服务范围）确定规则；正式验收边界待 SHARK 协调。
- 对应任务 / 依赖队伍：CITY-04；GEO-06；LIFE-03；跨区服务政策与服务半径尚未定。
- 问题：在 296 区 GEO 参考人口夹具上，16,575 个村庄、农庄、散居点经 17,108 条候选乡村道路边到候选学校的最短路计算，有 468 个点、按候选人口权重 119,745 人没有路径；候选诊所和公交站各有 1 个点、165 人没有路径。学校候选最大路距 77.546 km。该结果可重复，但只描述候选图中的连接，不代表现实学校或道路服务失败，也没有可引用的服务半径阈值。
- 核实分类：**已复现**（GEO 参考 Demand 与候选路网夹具可重跑；不是正式 MACRO Demand，也不表示真实已建服务）。
- 证据：代码提交 `18a4a7a2ab59ecf1ef0d79001f556afff71e421f`、PR [#22](https://github.com/gulingfeng365/xile-shop/pull/22)；`development/world/rural-services.test.mjs`；`development/city-reports/CITY-04-rural-services.md`；每项输出均 `capacityKnown=false`、`placeCreated=false`。
- 下一步：GEO 逐项核对无路点与长路距是否为候选源数据缺口；LIFE 提供服务资格、半径和容量接口；使用正式版本化 MACRO Demand 重跑，不把规划设施或道路计为已建 Place。
- 关闭条件：GEO 对隔离点与路距完成校核或明确记录候选缺口；LIFE/SHARK 确认跨区服务与验收阈值；使用正式 Demand 和稳定设施 Place ID 重算，未建容量仍保持 unknown。

## CITY-P011 · 共享派发日志事件链阻止状态同步

- 状态：已关闭；优先级：P1；负责人：SHARK（共享派发日志与跨队协调），VISUAL 核对本队事件，CITY 等待恢复后补报状态。
- 对应任务 / 依赖队伍：XL-01-R2-CITY；SHARK 负责共享事件链，VISUAL 负责其派发事件。
- 问题：共享分支的全量事件重放在 VISUAL 的 R2 领取事件处发现 `previous` 与当前任务 `lastEvent` 不匹配，`center.py CITY` 因此退出。CITY 的领取回执已写入并推送；R2 隔离报告已推入 PR #22，但目前无法通过中心校验追加进度事件。
- 核实分类：**已复现**（在最新共享快照重复运行 `python development/handoff/center.py CITY`，校验报“事件版本冲突，请拉取重核”）。
- 证据：`development/handoff/DISPATCH_LOG.json` 中 VISUAL 事件 `11fcade8f9f94333a882f5a37f6bffe5` 对应任务 `XL-01-R2-VISUAL`；重放期望 `previous=4f53feb5fa298933ca913c4399e3fece`，事件记录为 `previous=243d12816a214cd584c91fc22e9628de`。CITY 领取事件 `1d3dbfd5ce2b4c76ab7032f151c1a025` 在冲突点前有效。CITY 未修改 VISUAL 的日志或任务记录。
- 关闭证据：SHARK 已校正 `11fcade8` 的同任务前序（`979c46b`），保留原作者、时间和回执；中心已成功追加 CITY 的等待依赖回执（`c353ae5`）。重跑真实 `python development/handoff/center.py CITY` 通过；在隔离副本复放旧错链，`5bd9d52` 能准确指出 VISUAL 任务及期望前序。仅关闭事件链故障，单区迁居仍待验收。
- 关闭条件：全量 `center.py CITY` 校验通过；CITY 能在共享日志追加与当前 `lastEvent` 相连的状态事件；不改写其他团队的历史归属。

---

## 新条目模板

```md
## CITY-Pxxx · 问题标题
- 状态 / 优先级 / 负责人：
- 对应任务 / 依赖队伍：
- 问题与证据（分支、提交、日志或 PR）：
- 核实分类：已复现 / 怀疑但未核实 / 代码已改但还没验收
- 下一步：
- 关闭条件与最终证据：
```

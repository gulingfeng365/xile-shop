# Owner-funded formal recruitment offer — 独立候选，不是正式录用

交接 #29/#32，关联 #979/#986/#1433。开放 #1010 持有共享 model.mjs/worker.mjs；本分支只新增三个独立源文件和本说明。禁止自动合并共享模型、生产部署或正式账户/资金操作。

## 实际业务与资金不变量

- 仅现有已认证原企业 owner 通过原正式 `act` 路径和原 `society_receipts`/原 version CAS 发布一个真实的企业出资招聘意向。验证原 owner、私营合法营业/招聘状态、空的原人类角色槽、旧正式目标 post 不冲突、原 jobAt 工资报价、现有企业现金和库存字段，以及同城既有唯一正式 frontage、真实地图 workplaceSpace 工位角色兼容性。客户端不能自行设工资、工位、预算或招录身份。
- 从原企业可用 cash 扣除一个班次的资金，放入同企业 `fundedJobOffer` 持有状态；不触及玩家银行、工资、库存、NPC 或其他企业。原收据 delta=0。其他合法企业交易仍使用剩余 cash；没有另建金融账本、全局 cash trigger 或扩大权限。任何资金总量统计必须包括 `ownerFundedOfferEscrow(s,ownerFundedOfferAuthority)`，可用现金统计保持原义。旧记录不存在该字段时为零。
- 原请求号同请求重放、CAS 竞争约束原样保留；不同请求不能重占同一企业活动持有。取消返还同一企业相同锁款，重复不能再返。普通申请仍可按原规则进入岗位；原招聘关闭、企业关闭/旧 owner 变更、已占用角色或到达预定 shiftStart 时，未录用意向按原真实经过时长归还。提前回收时点不因显示日期或浏览器时间改写。错误持有结构不自动造钱。
- 私人 owner 只读显示当前已核企业资金 hold、原请求号和取消资格；公共显示只见已出资意向、角色、真实物理工位、报价和时间，不见 owner ID、预算内部字段、原请求号。独立 SQL `readOwnerFundedOfferEvidence` 通过原企业 owner+实际 people 记录+现行原 head+原不可变 zero-delta publish receipt 严格验证当前资金锁定；不读取显示时钟，0写，非本人拒绝。
- **实际正式 vacancy 未确认**：旧 NPC 工作/占用状态与实际行业资格未知，招聘意向不等于空岗、录取或工资。`actualVacancy:null`、`authorizesHire:false`、`authorizesPay:false`。#986 的三方实际需求、排班工位、独立预算证明及既有正式 NPC target/qualification/appointment 仍须各自满足；不能把本独立通用已出资招聘意向直接当 #986 的针对具体正式 NPC 工资批准。#986 依赖现有后聘 wage schema，目前没有许可擅自新建，保持原有 owner 门禁。

## 隔离原生实际测试

实际集成 model Git blob 95e77db83dbbdfd399deddac48025d7020ff309e，SHA256 91efd9275eb84c59d096536556092303ec34ab5e10eb6878928c4d9ff498a870，worker Git blob 4a4156abafd79f4650234c248f45050203cb7779（完全匹配本地参考源码）。原模型的十个精确锚点组合器仅生成隔离模型候选（含本人显式 capability）SHA256 e8d487b1c0dad366dfeed4b19aeac58d4e3c3c8ab00a59572c67c198e5d87e70，不修改共享源码。

本地 Node 原生 SQLite in-memory 1/1 PASS，实际原 worker processWorld + 原 storage/receipt/CAS schema，当前精确模型 overlay 8976.718202ms，整个 runner 13937.418505ms。通过原 found 建两家合成测试企业；原 uid owner 判定、真实地图实际 front 工位；拒绝非本人、不够资金、错误角色/伪造工位、第二个活动 offer；同请求并发原 CAS 只锁一次、不同请求竞争仅一成功；当前原 receipt 核实的只读资金 hold 对本人公开且 0 写，公共无私密字段；无关企业原 invest 与同企业原 draw 继续执行；取消并发仅返一次、换请求重复不返；关闭招聘、真实已经过时间到期使原世界 CAS 归还资金；全阶段原可用现金+新增预招聘锁款+原银行/工作托管/国库/NPC 整体资金守恒，库存和银行无隐形扣款；所有招聘资金 hold 收据 delta=0。合成测试角色和钱从未进入主站。

复现（只在独立可弃 worktree）：复制原 `development/society/model.mjs` 为工作区外临时原件；`node development/society/world63-owner-funded-job-offer-compose.mjs <临时原件> development/society/model.mjs`；`CITY_NATIONAL=1 node --test development/society/world63-owner-funded-job-offer-native.test.mjs`；随后恢复原 model。组合器锚点不唯一/改变时立即停止。正式上线前必须由共享负责人协调接入已完成的 UI 精确候选与本人资金只读入口、更新总资金统计、明确最低适用行业资格和既有正式 target/排班/预算转结接口，核验实际当前打包版本、原业务守卫和真实官网专号流程，且核对具体写入门禁；本 PR 未做这些正式变更，无正式写或部署。回退：未接入时只移除本候选三文件；已正式启用时必须先停新准入，按原资金收据核验/归还未转结 hold，不能直接删字段或不返资金。

## 正常经营页面接续候选（实际隔离 UI / 原 API）

原集成 `site/city2d-society.js` Git blob `5fbdba9c3fc42876cb22b8ef583089ebb5b0e579`、SHA256 `1f722d092e05d1b6f20018df94c6dd5e5d0d7872840d0426046bc86b58989afa`。独立 UI 组合器两精确锚点（只加入新模块 import、原经营卡片 owner-only 区域）生成候选 SHA256 `34bf2d14ea05a348a3eb8bc5a099ad79a2ae4d51fb49b04231975f816d3ec7b3`，node --check PASS。没有改原共享页面。UI 只在当前服务器回包明确 `ownerFundedJobOfferAvailable:true`、本人企业、正式 owner、非只读时出现「企业出资招聘」，不假定旧后端支持。显示原 jobAt 真实岗位报价、确认锁款、已持有/待核验、取消归回，禁止重复点击、余额不足、暂停/旧状态/非本人。使用原 `sync(command)` 和原请求幂等/交易入口，不新增 HTTP 旁路；成功状态必须实际服务器返回同企业同岗位资金 hold/取消回包。UI 独立原组件 DOM 1/1 PASS（6.462ms），无权限、不足/错误数据、待确认与正常取消。最新 native SQLite 1/1 进一步直接由同一 UI 组件的 publish/cancel 点击驱动原 processWorld 业务入口，实际原测试企业 hold 回包、原 receipt 和实际 escrow/退款一致，最终全部资金守恒；仍是隔离 synthetic 账户/DOM，不冒充真实浏览器或官网。现役版本/主入口仍由根负责精确核验和统一授权，不能仅凭候选源码启用真实企业资金。

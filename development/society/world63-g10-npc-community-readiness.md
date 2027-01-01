# G10 · 正式 NPC 社区互动接续：只读候选，不是正式邀约
基线: `82a60912e1a13084791236cf429fd0e3befeac03`；接续 #29 / #1081。无公开路由、绑定、表、常驻任务或生产写入。

## 复用而非虚构意图
- `world63-pop-national-daily-activity.mjs::readIndividualActivity` 根据经核验的初始化分区、最新持久活动 tick、当前 canonical overlay、世界头及人口源返回正式身份和模型活动。活动类别 `social` 的正式含义仍是“模拟社会活动（非实际到访）”，`formalPresence:false`、`rightsAuthority:false`；没有指向具体同伴的求助、接受、拒绝或完成意图。
- `world63-formal-routine-behavior.mjs` 和 `world63-formal-motion-encounter.mjs` 的已提交位置、合法路线、活动目的地和首次问候证据是不同层级的事实。位置证明不是社会意图。持久锚点只证明正式场景内的该处位置，不证明实际完成过步行。
- 旧 `outings.mjs::outingAction` 的 `propose/respond`、`streetInvite` 和 `social.mjs::exchange` 是旧休闲脚本/实时玩家发起动作，不具备正式生成 NPC 当前代际、独立具体意图和原子消费凭证，不能用来假装正式 NPC 自主答应。
- 本模块使用原活动调度器及正式不可变运动回执与当前位置头；只对恰好两个服务端已解析对象作有界点查询。在同一世界头、地图版本、时间、身份代际、活动窗口及真实新鲜正式街道位置中，检查近距连续步行通道。正式账号乘车、受拘留等状态不当作步行；不连接室内或其他交通所有者。重复读取精确上下文排除读期间身份/位置变化。不接收浏览器位置及决策字段，不外泄内部身份、坐标、私有日程或回执。在任何情况下均返回 `ok:false`，只有可能返回 `contactVerified:true`；`canCreateOffer/canAnswerOffer/canConfirmOffer/npcDecisionVerified` 始终为 false。

## 接入边界
`createNpcCommunityReadiness({activityScheduler,readScope})`：实际主机在现有内部权限检查后使用正式活动调度器和现有时钟/合法地图权威。readScope 必须提供 `epochId,epochAt,worldVersion,worldMs`（处理后的世界毫秒）、`realMs,topologyHash,map,paused:false,readyForActualActivities:true`。调用 `inspect(env,{from,to},npcCommunityReadinessAuthority)` 时，两个目标均由服务端合法地解析，生成NPC目标带 ordinal/CID/generation 及原活动 partition pins+receiptId；真人目标带已认证/已解析角色的 UID/CID/generation，仅核实其当前角色并不代表已同意。不要对公众传此内部诊断或提供任意 UID/ordinal 查询路由。

前置条件尚缺：真实 NPC 日程/行为所有者必须提交明确同一 CID/代际/世界纪元/具体对端/具体请求的自主意图或回应及其有效期、去重消费/回执与原子状态头。既有模型社交时段、上一次见面、附近位置、玩家单方选择、职业、性格均不能替代。未来正式意图存在时由该所有者在一次明确授权的事务中接续 #1081 的 `offer/accept/decline/confirm/withdraw/stop` 同一协议；真人仅可用其当前独立认证会话进行决定。活跃邀约或已完成状态仍须精确 CAS、回执及新鲜在场；换角色、撤回、过期、重放和不同意都不得自动恢复/代签。当前模块根本不产生 offer 或把诊断映射成 `npc-routine` 的决策凭证；默认未挂载。

## 验收
`node --test development/society/world63-g10-npc-community-readiness.test.mjs`

5/5 隔离 Node 原生 SQLite：真实项目活动调度器产生一条新持久 tick，检查同处正式模型社交时段的两位合成 NPC；真实正式移动表与不可变回执 SQL 为同一场景合成角色登记锚点（不是实际行走）。NPC→NPC、NPC→真人、真人→NPC 三方向均只有接触资格证据而无独立意图；无落地点、跨水/过远/错误地图、过期/暂停/未推进到当前 tick、换角色与 canonical overlay、越权/夹带决策/来源撤销均不给确定行为。读取只允许 SELECT；各表计数保持不变，没有正式社会记录或资产改动。模型日程与行为决策严格分离；后续才可在同意所有者接线后用官网专号复验。回退：删除本未挂载的三个文件；无数据库、权限、时钟、资产或角色状态回退。

## 保守 NPC 意图预览候选（站长未授权正式接线）
在只读前置之后增加独立 `world63-g10-npc-intent-preview.mjs`。原 `inspect` 的拒绝动作门禁不变。新的 `createNpcCommunityReadiness({activityScheduler,readScope,intentOwners})` 的 `preview(env,{from,to,operation,kind,offerId},npcCommunityReadinessAuthority)` 默认关闭（四个明确的正式来源函数任意缺失即 unknown）。只有实际核实相遇的 NPC 本身可预览；真人作为行动者绝不由 NPC 模型决定。NPC↔NPC 需双方均有当前持久社交时段；真人目标只核实当前身份和在场。前后复读身份/代际/拓扑/正式位置/当前日程和世界时钟，变化即取消预览。

未来由既有责任团队提供下列证据接口；测试只以明确合成的 owner 响应验证候选合同，不将尚未实现的真实证明来源冒充现有能力：
- `readRelationship`: 同一具体 NPC 与具体对端的权威当前关系分类，如已知、紧张、拒斥；无法明确分类不推断。
- `readNeed`: 当前指定的自愿同行/冷静调解请求，实际请求者及对端、时间需求与窗口、未结束且明确非强迫。人群需求模型无法替代个体真实需求。
- `readAvailability`: NPC 本人的权威日历可用/忙碌及截止世界时刻；须处于真实已提交模型社交窗口。不得改变职业、排班或权益。
- `readOfferState`: 现有 #1081 的精确当前邀约状态；发起须确认该对象对的请求已清空，回应须是同一、未过期的 pending、方向和 CID/代际都一致的邀约；仅前置读取而非新造请求、写入或持久化。

四类证据均须真正来自已授权服务器端所有者，精确绑定当前世界版本/纪元/拓扑、双方 CID/代际、op/kind/offerId、独立持久回执与修订、新鲜有效期。该候选不调用网络或主动写入；不使用随机数、NPC比例、模型标签或上次见面推断意愿。已知关系、存在个体非强迫需求且现实游戏时间充足时提出 offer/accept 候选。已验证日历忙碌或关系确实拒斥时可预览 decline；对发起者不制造主动拒绝记录。任何证明、分类、对象、时间或位置不完整输出 unknown。候选结果不含 `verified:true`、动作/请求凭证或私有信息，始终 `ok:false/decisionVerified:false/canCommit:false/writes:0`，不能直接传入 #1081 代签。

新增 3 个原生 SQLite 测试：仍通过真正的既有活动和场景证据链；四个未来证据仅作合成夹具，验证 NPC→NPC/NPC→真人主动建议，收到真实方向（合成测试里的既有请求状态）后 NPC 可建议 accept/decline，真人作为动作主体只能 unknown；检验缺来源、分类未知、无有效具体需求、拒斥/忙碌、时长不足、错对端/过期/改代际、非当前场景、身份在候选读取期间被替换。8/8（前5项+本3项）通过，所有读取仅 SELECT、表计数不变。#1081 独立 18/18 对端/类型绑定与三方向同意闭环已复验。现实正式行为来源未接通、候选没有法定/游戏正式决定权，没有官网验收。

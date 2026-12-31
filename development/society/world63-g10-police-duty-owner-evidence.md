# G10 原角色、同世界勤务回执与共享正式场景证据合同（硬关闭）

依赖 #1260（原归队校验 CAS 已源合）和交通组 #1265（准确同一共享场景证据 reader，必须先合源；测试使用该PR精确blob `8cea1b00e09ec290110583c667da9cdf9239df0a`）。不另建运动账本、不挂 HTTP、不引入岗位或NPC、不改正式权限、资产、案例或生产数据。

## 权威边界与实际候选

现有 `world63-scene-authority` 原签名会话、UID/CID/代际、不可变世界初始化receipt/实时双相时钟/已持久世界版本是角色帧；原 `legal.mjs policeEmployee / fieldFor` 是独立真实人类玩家在岗任职及原合法分派条件。既有 `model.start` 创建工作状态却无耐久班次ID，不能猜历史班、最近在场或人工指定角色。新 privatePoliceService.activeDutyV1 只在原现有已认证、未重复、正常 start 真正成功后，由同一原零金额 start receipt（不另造回执）与现有 society_guard/writeState CAS 保存；根私有兄弟状态不改。原正式读投影已剥除整个 privatePoliceService，无新增公开字段。它只证明原班次被正常开始，不是到岗、派警、工资或运动证书。

当前班次读必须重新匹配原共享角色帧、实际员工、原机构 roster 与 private anchor，原 start receipt request/版本/世界时刻、角色/同批世界epoch严格相等，较晚的同世界已受理 start/apply/quit 使旧证作废。不能自动为旧班次、遗留角色补证。当前实际 fieldFor 分派仅匹配同真实案号、当班时段和唯一原 dispatchCall receipt；原 #1260 pending return 必须包含同一 durable dutyStartRequest/dutyStartVersion 与对应原 resolveCall receipt，不接受旧班次回站。当前仅原合法 game 操作原受理可以继续生成后续证据；读取双方证据不生成授权/回执。

## 实际统一场景适配器拒绝边界

#1265 当前真实 reader `readOwnStreetEvidence(request,env)` 与 `verifyEvidence(proof,request,env)` 明确只提供 `test-street-motion-receipt-v1 / approved-test-only`，真实旧批准专号的街面只读证据，`arrivalVerified:false, ownerLeaseHeld:false, formalMutationEligible:false`。它没有正式业务 mutation fence 或室内门点/班位证明。新警务 consumer 直接使用这个同一实例读/重验，不改运动owner，不以浏览器上传的presence当权威。角色、世界、版本、真实场景与点位需一并符合；当前 street测试证即便通过实际共享 reader 验证，也必须明确拒绝原出发、到场、处理、转归队、归队街面值勤；站内接手、派发、最终入局归队明确缺正式室内证据。没有可合法消费的owner lease与原原子事务fence时，#1260 的 capture/attendance/prepareCompletion 不得执行。代码硬关闭，未猜测一个虚构的 SQL fence 或其它运动服务。原现有游戏行为未被启用的新契约替换。

正式接线尚待：真实正式通用 scene owner 与非测试范围可验证运动owner lease、静态/动态拓扑及原角色事务原子fence；一楼室内权威位置/合法过门证据；原共享 legal/model/worker/scene 边界负责人确认实际同原start receipt事务、同原dispatch/resolve receipt留存、#1260 pending记录同 durable班次、合法历史与现有兼容；专号正式已在岗、真实允许派发和到场/回站实际操作及专项批准。不能为了测试新增正式警员、案件或伪造旧班次。旧相关PR的正式交付保持未完成。

## Native 证据（不是官服验收）

Node24.24.0，`CITY_NATIONAL=1 node --test development/society/world63-g10-police-duty-owner-evidence.test.mjs` 6/6。原 canonical 授权函数/session、现角色帧/readAuthority/epoch/validWorld63、真实原 start/attendance 和 legal 现岗位/fieldFor/resolve/dispatch 函数；当前 society_guard 原SQL与 readState/writeState，native SQLite 合成63城真实形态岗位入职状态和原合法 start。原 start同批安全保全、并发篡改角色或私有兄弟数据回滚、较晚原receipt使旧班失效、缺start/resolve或跨班、民籍和世界拒绝。直接加载 #1265 真 reader 和真实 motion runtime、现 motion SQL：native 合成原 approved-test-only 收据实际生成、reader brand重验成功，consumer仍拒绝任何正式警务；隔离原 #1260 合法处置与同班原resolve绑定、缺真实室内或当前正式owner lease仍拒绝回队。无生产数据或网站操作，合成场景不冒充正式地图、正式专号或新权限。

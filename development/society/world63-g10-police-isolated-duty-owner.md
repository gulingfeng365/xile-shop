# 原警务业务与共享室内运动隔离闭环（#1269/#1271/#1260）

仅内部、明确隔离 scope（同一环境对象和数据库 + 双 fixture marker + 私有 symbol）；没有正式 HTTP 挂载、生产数据写、部署、权限、职位、资金、新 movement ledger 或新正式案件。沿用原已有警务角色和合法业务，通过相同的原零金额 society receipt CAS 与 writeState 写入合成验证环境。原 #1269 正式场景门禁未改，依然硬关闭；本次只增加其已有原 dispatch/resolve receipt 的两个私有只读消费方法。

## 真正的闭环
1. 同原 canonical session/CID/代际、世界 epoch、当前角色和实际 workplace station：#1271 原真实室内走门、现有室内 lease brand + verifyIsolatedEvidence + makeIsolatedFence。拒绝起始 anchor 当作到岗。原正常 start 才在同一已有原 start receipt+CAS 保全 #1269 本班私有标识；原 review / dispatch 也须同一真实当前站位、原场景 fence 和原业务处理器。每次世界/角色版本更新必使旧 lease 不再适用，下一次合法动作必须重新获得现有真实 lease，不绕过。
2. 离局和现场：不使用浏览器自报坐标或 #1265 test-only 街面能力。原正式 motion runtime 的当前真实 observer + 现有原 head/immutable receipt + #1271 最新真实室内frame必须为街面，原真实离站 frame 在本班原dispatch后且来源于同一实际警局。每个原合法 depart/arrive/resolve 使用现在的真实场景证明，原 arrive 必有离站后实际原motion walk receipt（不以 hold/初始anchor作旅行）。原公开案件状态/身份/权限及原处理器保留；私有 isolatedFieldV1 仅绑定已有原case、原dispatch receipt和本班、原真实运动帧，不展示个人轨迹。
3. 回局：原 #1260 capture→原 resolve→afterResolve 形成真实待归队，绑原班次真实 start receipt和原resolve receipt。读取同一个原motion ledger中自resolve始的连续不可变 receipts及其真实室内frame，校验角色/epoch/顺序/静态动态地形、真实街面walk 有距离、同局门口 enter 后实际到达原站位的独立短时lease。由此派生私有只读旧 return verifier 的输入，不写可伪造的社会 presence/outfit路径。原 #1260 验证 accepted completion，仍跑原 pulse 处理器，只在原已有receipt零金额+当前 lease SQL fence+原 resolve receipt+同一持久角色/CAS 一起提交；无另造回执。原兄弟字段保留，刷新只读摘要，不泄漏原坐标或轨迹。
4. 通过共享 #1271 lease 身份/世界/站位/原motion/head proof的孤立fence，并在原CAS前重新核同一场景与会话、精确原角色持久body；当前 proof、身份或场景变化、旧回执/重复或不真实出行拒绝，完全不让它变成正式业务授权。新隔离 consumer不接生产运行。

## 实际 Native 证据
Node 24.24 native SQLite，`CITY_NATIONAL=1 node --test development/society/world63-g10-police-isolated-duty-owner.test.mjs` integrated suite 1/1 PASS，实际总64.2s（测试61.3s）。实际 canonical map/workplace 依赖：region `01a972e9…`、roam `760b468a…`、current workplace-space `a7e5685b…`、door `d5986d30…`、layout `87bd8197…`、geometry `f93b1acc…`。完整本局真实门→一楼真实岗位→原正常start、review、dispatch→真实离站→原运动实时街面行走→原到场/处理→原真实走回局、过门、站位lease、归队后原receipt持久化及刷新同回执。7个原 officer receipts/总delta=0、原余额不变、原private兄弟字段保留，普通旁人/错环境、起始anchor未到岗、旧lease、里面不能出发、原未步行不能到场、未回局不能pulse、重复归队拒绝。首轮实际南向道路边缘被原合法步行校验拒绝（真实门外南侧合法连续20单位）：重新按实际当前地图连续合法的人行道选择，仍由原运动独立逐步验证，第二轮完整通过。不是模拟“瞬移到场”。无正式账号或数据，本身是合成角色、原既有合法剧情、隔离世界时钟/静态摘要/完整物理owner fixture与真实地图和真实原事务，因此不冒称官网普通用户/真实正式业务已开放或真实接警发生。

相关 #1269 Native 6/6 复验通过（8.6s）。原短2秒 approved-test街面证据在一次慢机回归中确实过期，因此在每项原业务否例之前使用既有真实合成 motion owner 正常 hold 重新取得私有短时证据。没有延长TTL；过期同样严格拒绝，fresh test-only 也不授正式权限。

## 未启用正式入口
真实通用非测试运动/室内所有者批准、现有正式角色与业务原站点完整场景授权、现役静态地图/动态拓扑和正式原原子事务fence必须获明确独立验证；所有旧街面读取/渲染/车辆与室内room一致，正式合法原接警业务与专号测试权限、原完整浏览器验收、统一发布仍待。隔离lease一律 formalMutationEligible:false；绝不改成 true，不以隔离验证直接发布。已存在正式账户/旧历史/玩家资产无变化。

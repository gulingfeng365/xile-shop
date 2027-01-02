# R1260 原正式地图发布持有人：只读边界，尚不可切换
关联 #29 / #32 / #2582 / #2607 / #2627。2027-01-02 真实官方控制面及正式 D1 结构/聚合复核。未读取私人位置、个人标识、会话或凭据；未运行游戏、写库、创建资源、签名或部署。以下为观察，不是授权、完整清册或发布回执。
 
## 已核精确正式制品
- 官方 `xile-world63-official` 部署 `028236cb-d356-42a5-9323-7fffa6493ed9`，单一版本 `8403e42f-dbdc-4eb3-81d8-2af93ff4113c`，100%。实际 `worker.js` SHA256 `d44dccdb13a77e8f47fb080a5bd90cb1a19df4393688ff5ca225027bf1d1ba7b`；`world63-map296-runtime.mjs` SHA256 `bfe1c8b48906de58c6fb66ba8af9b4d4e0bc6a7b6fe08406b57113b202609562`。原现代 scope/journey 与原法定 motion owner 不能混为一个源。
- 现役服务绑定三条：C38 原正式世界服务、national-life 模型服务、WORLD_CLOCK；Durable Object namespace 绑定 0。对实际四个 Worker 完整 source 查找 `formalSignedMapAuthorityV2`、`original-official-signed-map-release-v2`、`compareAndSwap`、`readPositionContinuity`、`positionContinuityFenceVerified`、`/deployments`，字面匹配均为 0。这是已读源码的边界证据，不是穷尽外部程序的证明。
- C38 `a51d358e-c087-4cf5-bcbe-a282593a3c12` 100%，`official-c38-world-entry.mjs` 11207 B SHA256 `c9f39102294e0140b2050c6ee248050b1bfce266534e9e722551c01fdd87dde2`；`publication-gate.mjs` 11220 B SHA256 `f739e7a6bf8af6ea0f7bdb2417aa707c656e5766b5369d91af6c427766fb8d4b`；`c38-world-event-publisher.mjs` 5617 B SHA256 `473c9e9d8e7a5d453fc77842ef6fca7159a4b67490bb9e2418aed26383205148`。入口仅原私有 RPC；publication gate 核选举、referendum 选民、custody、法则，event publisher 签原 fictional-world-lifecycle、限定 birth/residence/outside/deceased。其服务/密钥不是地图发布持有人，严禁借作文档或新签权。
- national-life `ea038977-dd79-47af-a846-40b4ea1308ee` 100%，`national-life-official-owner.mjs` 334645B SHA256 `e9b894d5d30bd2999f1903b35959baa6ed0eaf22ba0b587e50437ec2ff4abf74`；模型/immutable checkpoints owner 非正式位置及地图发布者。
- WORLD_CLOCK `82cab216-69ee-4897-9738-696efdbf2c10` 100%，`index.mjs` 6267B SHA256 `1ca6d9da7c63037dea16d4b77e23a1342d6ffca82a6cab7a04b404c9c39269a2`；仅时钟源，不能替代位置、产权或地图签发权限。
 
## D1 真结构与合计，不读私人行
实际 `world63_formal_motion_static_revision_v1` 2 行；原现役 WORLD63_STATIC_MOTION_ACTIVE 模式确为 owner-approved-static-motion-v2。该原表的 immutable release_proof、epoch、revision、compiled static map digest、topology/prior topology、works/development/fronts，及 `world63_formal_motion_static_fence_v1` / `world63_formal_encounter_static_fence_v1` 原触发器，仅原正式 motion receipts / encounter。原特殊 reanchor 的合法持有同点 hold 也只接受原既有 motion head、旧末回执、精确 intent、相互对应的 topology 与 current world/owner/时长条件。不能伪造回执，不能据此把现代 world63_map_journeys_v1、legacy presence、室内/乘车/停车存档全锁住或宣称完整。后者原表主键为 scope，state_json 持有 actor-scene format/pin/scope，seq>0，另有原 runtime CAS。
 
实际 `society_pop_authority_proofs` CHECK authority_domain 只容许 formal-civil-admission、formal-generated-admission、formal-residence、formal-household、formal-employment、formal-attendance、formal-lifecycle；不可复用为地图签发。实际 `society_world` singleton/version/body 的 `formalSignedMapAuthorityV2` object 数量 0。数据库按名字检查 publisher/release owner/release intent 类表 0；此为命名观测，不能证明所有外部程序不存在。实际聚合 SQL 和 sqlite_master schema 读取均 changes=0、changed_db=false。
 
## #32 真实契约为何尚不能挂载
已合 gate exact Git base b9a8e1aec21471bb7fd6515b6f023982477f473b 中 `release-gate.mjs` blob 2597e32a78729365dd9768da56ba676447a47a2f。gate 带只读 inspect 和注入式原发布持有人 `compareAndSwap`，不是通用部署器；其 ownerScope 原 reads 必须与 #2582 位置 owner 真清册/geometry/persisted fence 同时成立。现有普通 Cloudflare 部署控制与 D1 是独立服务，原代码未见把同一 CAS 操作线性化于两者的真实桥。只建一张表、锁旧 motion、预检查两次、#32 issue 评论、签公开地图或 C38 私有签名均不足以证明原位置全部完整且新图唯一。当前新图尚无签、真实 typed map owner authority 尚未存在、#2627 私有人口/位置源不具实际 provider/几何和发布 CAS，不可转换为 complete。
 
唯一安全后续：原发布持有人执行独立专项批准的真实 contract（原签图 exact parent/destination、实际生效 Worker 和资源、正式原 token/revocation、#32排他、原道具/权属与原位置的完整可恢复证据、持久化 operationId 去重、原事务最后核对且实际官网版本回读）。若需跨服务 durable fence，必须由原持有人同时核证全部原位置写入路径仍可保存原位置（含在途的合法 concurrent saves）且原几何可兼容，存在不确定写入/接口/跨服务CAS覆盖缺口就延期新图。禁止用软件自报或只比世界 version 代替。现有合法普通保存及回退不受本 gate 阻断。
 
旧 indoor 原 presence 的 room/x/y/vehicle/seen 不含原 floor-frame/geometry digest；旧 scene 的固定 entry defaults 与现代物理 floor visit 不同。原则为真实同一旧 frame/房门/层/墙/通道/坐标映射一一证成，不以新入口、新出生点、最近道路、同数值或人工点击同步替代。未能核证则保旧原 scene/owner/位置、延迟相应地图候选；不可回拨或冻结现有玩家移动。原现代签图可核相同坐标的净空仅必要非充分，碰撞/实际 occupancy 权威不放松。
 
**结论：当前不存在已确认的同持有人真实桥接；不创建假 bridge、无 releaseApproved、无 authorizesWrite、无数据迁移。** 所需依赖：真实签发 holder、跨服务 durable fence、全部原位置源源权及物理连续证据。该文件仅保留真实官方结构观察，以便不重复扫描，不发布。

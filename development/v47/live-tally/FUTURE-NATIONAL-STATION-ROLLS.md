# 正式全国公投 1,024 站：未来场次私有投影候选

## 范围

沿用现有 `official-national-station-v2.mjs` 的 `projectFrozenNationalSubdivision`，把每个原冻结站编号拆为八个子站：128 × 8 = 1,024 个实体站，另有玩家的全国线上站。本候选不改变原站的居民归属，不把这些技术编号误作法定政区，也不用于议会辖区。已经冻结的场次（包括北京时间 19:15 开始的场次）不重签、不改计划、不重新归站。

复用现有 C38 500 分片的底册与存储结构，不重建源 NPC 或公开身份信息。旧场次的签章不能复制：冻结包和各分片成员根绑定各自的场次 ID 与承诺。下一场正式授权后仍需得到该场自己的合法冻结包、投票站交叉分配证明和分站清单签章。本补丁没有生成任何生产签名，未挂载公开路由，未修改活动场次、生产库或现有规则。

## 已实现

1. `future-national-station-projection.mjs`：只接收未来的、站长已授权的未开放全国公投；核对现有双角色签名交叉分配，然后用真实 v2 编译器按单位分片投影；断点继续，不重复投影已有分片。用 16 个断点一页聚合私有 compact manifest；每个已登记人数须与冻结包、分片成员根、各站核准名册逐一相符。
2. 可选的私有回调接收同次投影的合格 NPC 行和确切子站。在同一个 Worker 内派生匿名 `[stationOrdinal, gameMinute, arrivals]` 稀疏桶，数量不能超过该分片该站已登记人数，先按幂等键存桶再写断点；不输出人名、CID、票意或登记人数。**分钟桶只用于运营/负载，不足以决定真实选票。** 用户要求的按秒排队、签到与投票盒服务还需接入私有的第二级时间顺序、选择和无法反推出身份的平票顺序键；不能用这些运营桶补票、重放或替代个体出票。
3. `future-national-station-store.mjs/.sql`：候选专用 D1 对象和摘要校验；冻结分站交叉登记还有效且未开场才写断点，撤回/截止后不能继续写。仅存私有人数图和承诺，不公开 CID 或任何投票数据。迁移尚未在生产执行。
4. 独立角色 Wrapper `createFutureNationalPartitionSigner`：在两个角色各自的私有 Worker 内取受信准备数据，以现有 `nationalCrosswalkMessageV2({kind:'partitions',…})` 生成独立签名域；不取调用者提供的根。签名前后重新核对，验证签名确属角色检验公钥，再经现有 `stationJournal.stage` 登记。未经精确未来场次授权不允许调用，密钥不出已有托管范围。

## 精确的生产接线缺口

生产只读核对：`xile_ref_crosswalk_v2_journal`、`xile_ref_station_plan`、`xile_ref_npc_station_proof` 和 `xile_ref_station_publication` 均 0 行。现有 `xile-private-c38-station-directory`、`...station-roll-witness` 与 `...station-crosswalk` 已有相互独立的密钥角色、授权读取及 D1，但线上签名入口 `attest(id)` 只签 `crosswalk`，未部署 v2 投影编译器、核验 Reader、官方站点名册编译器或 `attestPartitions(id)`。两类证明签名域不同，不能相互代替。

需要把候选接到现有私有流程，绑定现有站长未来场授权/撤销查询为 `readPreparedRelease`、已签 C38 名册和冻结身份给 `readPrivatePackage`/`eligibility`、私有 D1 给 `privateStore`，并连接现有站计划双签核验作 `readVerifiedPreOpenPlan`。通过两独立角色 RPC 绑定 distinct signer 和 witness 后才可登记 partitions 根。正式计票应只消费活跃新场次的 `createVerifiedPartitionPlanReaderV2` 及现有 proof 路径，不从旧混合计票页取推测值；实时游戏时钟/私有逐票容量仍属另一接入支路。

## 验证与回滚

Node 4 组测试通过。测试逐一实际命中 1,024 个子站，并确认每站的上一级不变；用合成 500 分片名册、一个完整 50,000 序号块中的两个模拟登记人、本地独立生成的两把 Ed25519 测试密钥验证投影、断点、防重复、签名域、匿名运营桶和拒绝开场后 / 旧 ID / 不同名册；另用 SQLite 内存库跑候选迁移和撤销保护。这不是生产选举、全量压测或真实 1,024 站签发完成。撤回仅禁用独立未来场 Worker/RPC，不删底册、投票或已签历史。

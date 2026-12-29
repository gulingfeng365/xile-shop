# R895 原公交座位写入原子 grant 消费（独立源码 / 不挂载）

## 范围

延续 #1623 / #1535 / #1524 / #1261。**不含生产 grant 发行器、正式 API、正式数据迁移、账号操作、部署、收费或新业务座位账本。** 仅隔离 Native SQLite 实际原 owner writer 测试。现役 R895 main ce30158b3bce19bcc866a89768477d656b5b60ef62c8aa84a66627a29a96587b / deployment d030eecd-a003-4741-8615-51f6ce854a15 之前已核实原公交正式座位 owner 未挂接。实际线上状态不能由本目录推出。

### 原合同的确定缺口

#1535 `createReviewedBusSceneAdapter.readSnapshot` 的 `privateGrant` 只是已核验私有 grant 的**不透明 ID**，不是独立可验证签名，也没有现役正式 grant 记录或原子消费入口。原合同含 `sourceHash/proofHash/grantId/scope/frameRefs/sourceDigest/key/surfaceVersion/expiresRealMs`，另有真实外部座位 `sourceHash/proofHash/externalSeatIds`、同一 DB 与全部写者已加锁的要求；当前真实 issuer/consumer 均未安装。不能从浏览器坐标、单独 SHA 或声明“verified”的合成值创造生产 grant。
#1623 已实证原 `sceneSurface` 默认丢弃 privateGrant，原 board/direct release/recover SQL 只使用原 token/frame/window/worldVersion 等既有条件。这一候选补**原子消费端**，不虚构正式发行能力。

### 代码

- `compose.mjs` 精确 pin #1524 fleet Git blob ce9912a17115b5458fc1193f54013f3fcad662ff 与 #1261 surface 256e87fdf435139e80316f0edd4b1298d31da1f2，内存组合三个确切原 writer，保留 #1622 seatId 投影、#1524 原 canonical-arrival intent hooks 及原真实安全门禁。默认无 consumer 时仍执行同一原 SQL、原参数和原返回，默认 sceneSurface 仍不读取 grant。新私有选项仅可接收此源码候选的 private-branded **隔离** consumer；没有可挂正式路由的 factory。
- `candidate.sql` 仅是两个小型同 DB 表（拟议 grant 与独占 use 状态）及不可篡改、单向撤销、成功/消费联动的保护触发器。**绝不自动执行。** 原坐车表、原资金账本、原 canonical SQL 结构不变。原 grant ID 只能消费一次；失败未发生原写入则清理本次 reservation；成功原写入而消费缺失则整事务中止。没有凭空生成座位、付费、历史回执。
- `atomic-consumer.mjs` 仅 `explicit-synthetic-six-source-bus-grant-v1` 私有能力能构建 native fixture consumer，无生产模式。以原 #1535 grant ID 查同一 DB 的持久精确 scope；复用原 #1311/#1497 区域帧/head/watermark 条件和实际 `regionalCellsForRect`，限制同城市/拓扑/epoch/CID代际/世界版本/clock/motion/路线/车班、真实原 surface/capture/历史 window，及原 seat proof owner、外部 seat IDs 与封存 token 的 exact set。视窗的每个 cell 来自真实地图区域计算，不用任意相邻 cell 假设覆盖。
- 四步 D1 batch 候选：原子条件 reserve → **原** SQL（仅附本次 reservation + 未撤销/未过期谓词）→ 对确切原成功回执 consume → 清理未用 reservation；任一 SQL 异常整批回滚。旧角色变更、帧/watermark失效或过期在原事务前/内均拒绝，已消费 grant/其他角色/其他班次无法再次获得写入。原坐满和落地占用条件仍独立生效。本目录使用 **Native SQLite BEGIN IMMEDIATE** 验证这些条件，不冒充真实 Cloudflare D1/Workerd 原子验收。

### 原子消费仍不等于正式可运行

后续真实发行者必须由原 #1535 私有 issuer 和已核验的全部真实六源、真实外部座位 owner、实际角色/足迹 handoff、真实累计时间调度和原权限拼装，真实产出的 grant 写同一 DB、准确保存上述证明并额外绑定本人 UID/CID代际、具体 op、epoch、route/run、当前实际 rect 及 seat proof。在外部 seat/scene writer 变更时，必须同事务更新对应原 watermark 或撤销相应 grant（不得拿读侧证明当全部写者已围栏）。生产激活前必须复核 exact #1535 私有 capability、source signature/identity proof provenance、原 canonical handoff 和原 arrival intent 不被旁路、真实授权者、原 D1 原子 CAS、正式备份/迁移/门禁和官网专号实测。收费另沿用 #330 原 ticket owner，绝不把零票 fixture 当正式付费。#1597 生成 NPC 自有座位 writer 仍属另一明确前置，不从玩家空座推定真实人口座位。

当前候选也不能直接兼容所有默认原 owner 同时写同一正式角色。以后正式挂接应确保同一角色/车班只有一套获准的 seat writer，旧独立未启用路径只保留其原 scope，而不是公开旁路。未做全国高频 grant 写负荷验证；持久 grant 使用以业务实际转换而不是每帧写入为上限，长期回执保存与合规清理策略待真实 issuer 一并定案。禁止以此候选自动部署。

## 复验（仅本地独立 Native）

```sh
R895_OWNER_ROOT=/path/to/exact-original-source \
R895_HANDOFF_ROOT=/path/to/PR1524-head-e67a4737 \
R895_REGIONAL_DDL_ROOT=/path/to/PR1311-head-b7bc2e28 \
R895_SOURCE_ROOT=/path/to/PR1535-head-4b8164de \
R895_REGIONAL_ROOT=/path/to/PR1497-head-dbdefb69 \
R895_WORKER_MAIN=/path/to/exact-R895-worker-main.js \
node development/release-envelopes/r895-bus-atomic-grant-consumer/test.mjs
```

`R895_ASSET_ROOTS` 可用精确 SHA 静态素材目录（冒号分隔）替代 local main file。原 SQLite source/DDL、原 #1311 frame/watermark guards、原 #1497 实际 geometry cell survey、真实 R895 静态线2资产均按精确 pin 验证。显式 synthetic fixture 姓名/时钟/六源（含外部座位）是**仅隔离**数据，region frame 实际在原 DDL trigger 下生成，但不是线上实际 NPC、真实区域 grant 或正式收费。

预计完整正控：两笔实际原座位、两笔实际原到站释放（直接及历史错过窗），各独占消费一次，总4；原默认未启用通道不安装新 schema 仍可正常原 seat board。负控包括 scope、角色/资格原子竞态、真实 cell/watermark frame 失效/明确撤销、过期（含 reserve 后）、同座已满、实际落站占用、旧班次/已消费、外部座位集合不符；原 INSERT 已实际执行后故障 finalizer 触发整批回滚。最终实际执行结果见 proof.json。

# 第10组：#1160 自愿双人互动的 v2 motion fence 兼容候选

**本 PR 仅保存可复核、可逆、默认未挂载的源码工具和原生隔离回归；不是 #1160 上线。** 现役 R803 已有正式运动 v2 静态发布围栏（#1207/#1209），旧 #1160 路由、物理隔离数据库绑定、UI、gate均未上线。旧候选不继承任何新的正式写权限。本 PR 不修改共享入口/地图，不添加路由、绑定、用户、NPC、剧情、正式案件、资产、权限或时钟，不执行生产写。

## 精确基线与继承的业务边界

- #1160 原头 `49783dd038e1f422aa62a3eaedb1905c7a489d22`；原 gateway SHA-256 `44ab7c443328ca76487e43bd193d6c153b75a2bef86eec3e80ec94ec0b6fa8dc`。候选 `7d85e899570b36b55df9be1c1339c323431f0c23f949dc269c5d48bc62a9e7e7`。
- R803 正式制品（只读来源核对）：version `c4a6deba-7393-4dd8-92a8-23409e721fb3`，36模块；scene `6e8dde998c6f850ebb86f324401a71234e520fa7efec6a311c5d6c2253282ae0`，motion `770e7464d54a6b35817dc7015464609f2c65cdb4ea65d97b8c2ffad7d5d93106`。
- 原两名合成验收角色、各自登录、两个 uid/cid/gen 独立、可信隔离 owner 及不同物理数据库、原 scope、期限、真实已提交正式行走观察、2秒运动凭证时效、双方自愿及隔离收据 CAS 保留。原伴行/调解只改游戏内隔离互动状态，不生成现实或正式执法行为。

候选只有精确旧源的18个唯一锚。现役 v2 追加**已获批准的完整 active static fence**，核实来源、epoch、topology、静态地图hash、marker revision、release proof，向 v2 隔离 slot 加入这些字段。旧 v1 只在完全无静态字段的原正式 v1 契约下兼容，existing slot 不变；prepared/unknown/不完整 v2 不会降级。同 hash 新 revision 不自动继承授权或旧 consent，也不删除旧收据。

读取结束前及隔离 CAS 前再次核对同一认证、实际批准的隔离 owner 范围、当前正式世界帧、双方角色状态/代际及运动头/收据、真实静态 SQL fence。双人正向动作仍要求 2 秒内权威位置，不延长运动证明。旧隔离 CAS/回执幂等保留；提交后的 scope 改变不返回私有状态，不自动重试。**跨两个物理 D1 的最后一个 formal fence SELECT 与 social CAS 不是一个分布式事务**；本候选不据此声称可承担正式玩家的交易或社交数据。真正挂载前仍须明确隔离 owner 的持续许可/撤权契约、故障路径和独立物理绑定，不能用本测试的合成 owner 冒充现有正式授权。

## 实际回归

本地 Node v24.24.0 + Miniflare 5.20261217.1 / 实际原生 Workerd D1，两个独立的合成数据库，原 #1160 protocol/store/SQL 与 R803 精确 scene/motion 不变；正式侧包装明确拒绝任何非 SELECT，测试方仅在合成 fixture 库写入场景与状态突变。原生测试 1/1 PASS，真实运行约25.7秒；独立合成时钟不宣称生产RPC时延。证明双方分别接受/确认、另一轮拒绝；错误方/外人拒绝；旧动作重复不增加收据；>2秒样本拒绝；同角色换代、同epoch换帧、暂停、撤权、GET结束时撤权、同hash新marker revision全部拒绝且不泄露状态，不增加收据；测试明确重新发出合成新scope后读取空slot、不继承旧同意。最终8张预期隔离收据，0生产读个体、0生产写。旧正式运动源未修改。

### 重现方式（仅授权的本地隔离环境）

测试为不自动发现的 opt-in fixture，避免仓库一般测试缺少历史制品时产生假失败。创建临时工作目录并安装上述 Miniflare 版本，使用已核准的 R803 本地导出模块与原 Git 对象，**不可读取正式账号数据或将正式 Worker 制品提交仓库**。文件名如下：

| 临时文件 | 来源 |
|---|---|
| social-v2-compose.mjs | tools/world63-g10-social-v2-gateway-compose.mjs |
| social-v2-native.test.mjs | tools/fixtures/world63-g10-social-v2-native.fixture.mjs |
| social-1160-gateway.mjs | #1160 exact head: development/society/world63-g10-social-isolated-gateway.mjs |
| social-1160-protocol.mjs | 同 head: development/society/world63-g10-community-request.mjs |
| social-1160-store.mjs | 同 head: development/society/world63-g10-social-isolated-store.mjs |
| social-1160.sql | 同 head: development/society/world63-g10-social-isolated-candidate.sql |
| social-law.mjs | 基线 eefdde9，site/city2d-law.js |
| r799-scene.mjs | 已获授权的 R803 pop-formal-local-scene-runtime.mjs，与 R799 scene 相同（SHA 见上） |
| r799-motion-get-fence.mjs | 已获授权的 R803 pop-formal-motion-encounter-runtime.mjs（SHA 见上） |
| r797-public-guard-fixture.json | 仓库公开 tools/fixtures/world63-static-motion-guard-r797-proof.json 的 actual/expected，追加下述 baseSQL/candidate 的精确文本 |

最后一行 fixture 的 `baseSQL` = 基线 `development/society/world63-formal-motion-encounter-candidate.sql` (blob cf1ae7faecd391fb1134d52b76967904e44fd5fa)；`candidate` = 基线 `development/society/world63-static-motion-reanchor-candidate.mjs` (blob 4f1b2d2935d4b08ea2157a5687a1855b479f401e)。仅本机组装，例如从保存这些原对象的工作树复制，以 UTF-8 字节原样读取。测试写入临时 shim 与 D1 fixture，不修改来源。运行：

```sh
node --test social-v2-native.test.mjs
```

所有私有角色键为 fixture 合成值；如禁用原 2 秒门槛、跳过双方认证、把真实授权替换成测试变量、直接把原 gateway 整包上载，均不是有效验收。

## 待补，非本PR发布申请

#1160 仍需真正独立的、经授权的物理 D1 binding、可信 scope owner 与两名独立专用测试账号合法登录/双方同意（本次 QA2 登录受阻），同现役真实授权和当前版本重新精确接线后才能进入 #32 发布队列和官网双人验收。本工具不主动启动测试账号、不改变原会话、不开正式或隔离生产入口。回退只需移除未挂载工具；`inverse` 可逐字恢复原 gateway。

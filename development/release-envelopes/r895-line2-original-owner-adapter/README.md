# R895 杏花北苑2路原车、座位、回执接续（源候选）
 
本目录属于 #29 / #32 的独立待审源码，**不含正式数据库迁移、生产入口、Worker部署、正式账号操作、正式收费，也不会自行挂载**。R895 100% deployment d030eecd-a003-4741-8615-51f6ce854a15，原 Worker main SHA256 ce30158b3bce19bcc866a89768477d656b5b60ef62c8aa84a66627a29a96587b；地图依赖清单继承 #1622。普通游戏银色公交目前仍是原客户端交互，不把它算作正式车班、座位或票据。

## 直接继承的成果 / 具体接续
- #1261 原真实座位事务、车型容量、角色身份及原 SQL 继续使用；原 `world63-bus-motion.sql` SHA256 6b2c6c4d1e4a9b4da59c431f73b3eecb455816d1470cf225857cdccf427b0d9a。
- #1524 e67a4737bc7bf3ef8aed6b8079a91ac6e129014f 继承 #1522 原 canonical foot→bus handoff、原两帧开门、原真实错过窗和到站 landing/release 事务；不是重写。该候选原先只允许6路。
- #1535 4b8164de2c2f87819612da964d4103dbcf454d5d 使用原六源区域 review、真实 committed frame reader 和原 seat authority；原 source 只检查6路。
- #1622 98a1199c465e1693bf051bfd63fa0879eb84bb60 的本人 `seatId:held.seat_id` 投影并入 #1524 候选 fleet 的唯一同位置变化，保持 #1622 原独立分支不变。
- #1597 493aeeaeb94aa3242975e37984a4e56ae21d9291 原玩家实际座位冲突守卫继续使用，不能用其空座观测代替生成NPC的正式座位主。#1497 dbdefb69995ff876d2678d5a9a7ca1d8b3cde4b9 原六源审查者及依赖精确 SHA 复用。
- #330 原 paid owner / ticket factory 保持不变；本候选没有新增、改变或重复收费。

`compose.mjs` 是**仅内存**上游 source compositor，严格核验原 Git blob，且只允许唯一准确 anchor。将上述两个6路硬编码改为2路、保留首段与方向约束、原时钟/拓扑/原收据、#1524 release hooks 和 #1622 own seat 字段；不写入运行源文件。#1535 review 与原 `sceneSurface` 源保持逐字一致。转换不扩大 #1524 已限定的一段单车候选。

`adapter.mjs` 是独立私有读侧接续点（未注册 HTTP）：使用上述真实候选 reader 的 proposal/committed 和实际六源 reviewer 的 inspect，输出少量诊断布尔值和线路车数，不输出任何角色、位置、座位或名单。输入仅私有 capability、原 scope 和线路2固定范围。它的 `readSnapshot` **恒为 null**，即使上游读审查成功也不得把它交给原 fleet 构建生产座位门禁。

## 准确的正式前置阻塞
1. #1535 需要真实六源 typed projections、actual scoped regional observation、同一事务数据库的 bus-specific regional grant、真实外部 seat coverage 和已安装的 atomic writer consumer。现役 R895 并未正式运行原座位 owner；当前没有已核验的真实 grant / occupancy / registry authority 供它使用。
2. 原 `sceneSurface` 的返回值会**丢弃** #1535 `privateGrant`（Native 测试实证），原 fleet board / direct release / recovered release 最终 SQL 只检查 worldVersion、surface token、实际 frame/window 等既有条件。不能仅在 readSnapshot 中检查授权后，把普通 token 当成原子区域 grant；也不能使用 schedule proposal 或空外部数组声称授权。实际 bus-specific grant owner 完成后，才应在保留原 seat / receipt / canonical arrival 守卫基础上，把其真实私有授权绑定原同一事务的所有相关 writer（包括必要的 wait 和 release 路径），重新验证过期、并发撤销和跨角色拒绝。
3. #1524 原 canonical source 还需要准确本人身份/起始足迹/时间/正式迁移&备份、合法授权和真实区域调度者。此目录不在原 handoff 创建/写 path 放行，故不会让缺场景的 start 卡死正式足迹。
4. 公交普通免费候选并不自动覆盖收费：正式收费需接入 #330 原 ticket owner / 原账本一次扣费。#1597 只能证明原玩家独占冲突，生成NPC专属真实 seat owner 尚未存在。
5. #1617 六段大学路东2路缺原严格静态 proof 继续保留为未验证，不据此推断现实车辆无法通过。现次实际 geometry 针对杏花北苑2路，非跨城全国放行。

## Native 复验
`test.mjs` 复用 #1261 owner fixture 原 SQL（仅内存 SQLite）、原 auth、真实2路静态图及 #1524 原 fleet（含 #1622 字段）、#1535 source 以及 #1497 reviewer。未插入正式 handoff；只为原正向帧读取建立原候选空表定义，不模拟得到真实 handoff、完全区域 scene 和外部 seat coverage。测试：
- SHA pin 改变拒绝；真实线路2与原跨轮原车同座、原座位lease和回执、满座拒绝、换synthetic session同座、到站唯一释放、下一原cycle。
- timetable proposal 只能提出，原真实创建帧可被读出，未完成覆盖/无原 canonical handoff 时不得形成 formal seat source；实际 #1497 六源缺失拒绝。
- 私有符号不符、错线6拒绝，`privateGrant` 实证丢失，adapter 发出 null，实际 `sceneSurface` 对 null 原门禁关闭；假称 review ready 也不能开放。
- #1597 originalUserSeatConflict 对实际原 SQLite active lease 返回占用、真实原 seat 正确；释放后空座亦不等于 generated authority。
- 原 free fixture 零财务差额，不声称正式已收费或已官网验收。

复验依赖本地 checkout（不包含账号或正式数据）：
```sh
R895_OWNER_ROOT=/path/to/exact-original-source \
R895_HANDOFF_ROOT=/path/to/PR1524-head \
R895_SOURCE_ROOT=/path/to/PR1535-head \
R895_REGIONAL_ROOT=/path/to/PR1497-head \
R895_GENERATED_ROOT=/path/to/PR1597-head \
R895_WORKER_MAIN=/path/to/exact-R895-worker-main.js \
node development/release-envelopes/r895-line2-original-owner-adapter/test.mjs
```
`R895_ASSET_ROOTS` 可提供以冒号分隔的准确静态素材目录替代本地 Worker 主文件；每项实际依赖都检查 SHA。默认原 checkout 测试文件精确 Git blob 7bbb71cf049ee9d80ee3eb1d28d32bbd90d3ce78。另以 `R895_OFFLINE_RECOVERY=1` 执行错过窗后120000 motion-ms 的原恢复分支。不可把任何隔离 fixture 结果冒充官网真实验收。

# Closed single-role motion/lake owner candidate

This is not a second implementation of the public world. It is explicitly
an isolated QA scene, limited to one ordinary test account and one CID +
generation. Provision a dedicated simulation D1 and a separate exclusive
registry D1, with no formal D1 binding (an outer XILE_DB binding is refused).
No public route, workers.dev, browsing session transfer, account auto-grant
or self-service provisioning is part of this candidate.

Use the two unbound schema candidates only in distinct isolated databases.
The simulation database must have exactly one ordinary account and one
corresponding character, immutable identity marker, original birth/foot
and lease schema, and approved nonfatal scope. A second account, a foreign
motion row or a foreign seat denies the entire scene. No formal player data
is needed. The exact registry manifest derives from the existing real
line-7 survey and catalog: five physical vehicles, their 180 seats, one
owner-managed test actor, no externally admitted traffic or people.
Owner-managed fleet and actor are explicitly offstage **in the external
registry** since the original regional owner models their actual
positions and seat leases. Scheduled onboard riders and lane traffic are
still computed by #333; actual civic objects and roads by #343/#346.
General public pedestrians and other registered vehicles do not enter this
closed domain. It must not be presented as equivalent to the public city.

The source adapter is internal to the one private owner; it records the
actual D1 world head, foot sequence/receipt, actual lease and confirmed
seat, current health and rescue receipt. There is no browser coordinate or
seat-count endpoint and no in-process synthetic complete snapshot.
The precise registry frame is reused on identical requests, or a changed
actor receipt at the same frame is refused. Superseded/unknown frames and
foreign epochs fail closed. Reconstructed owner reads the persistent
registry and real movement tables. The registry is not a duplicate
authority for the player's actual position or welfare.

Run explicit test and bundle; no changes to ordinary UI or build entry.
A separate deployment would still require explicit operational approval,
private database setup, actual scoped identity, real Cloudflare DO +
service binding and a separately authorized private scene gateway. No
official website playtest, no production data mutation and no claim of
public-world coverage. Disabling the exclusive rollout/route keeps public
behavior unchanged. No permanent death.

## #29 统一运动与碰撞开发记录

Codex 负责本次隔离场景增量，基于 #347 的 838dffe（已含 #354 和 #359 对应的源与独占宿主）。代码检查点 ae27d85。保留原来的身份、座位和到站调度，未修改普通 Worker、数据库结构、生产绑定或正式数据。

独立 QA 域可选择 WORLD63_ISOLATED_TRAFFIC=manifest-v1。仅在新建隔离域时，在原名单末尾登记额外的 person、vehicle、closure。每项提供唯一 id、kind、epoch、groundSignature 及服务器几何 body。行人和车辆可附带单段直线 segment，使用运动时钟毫秒 start、end 以及位移 dx、dy，全长最多 720 个地图单位。车辆在起止点停放。测试示例见 world63-exclusive-isolated-owner.test.mjs。没有浏览器登记入口，也不据此签发车辆产权。

既有区域宿主在请求和公交到站闹钟时按同一时钟采样。角色脚点或乘车回执和五辆公交的实际位置进入 ownerEvidence。states 保存端点，collisionStates 保存碰撞范围。公交与角色仍由原宿主加入物理检测，避免重复占位。已有旧帧需下一次运动时钟推进后产生新格式。两次采样之间按直线中心移动和保守包围盒检测，转向或交错经过可能误拦。冲突时整帧拒绝，未提供绕行或重排。独立车辆没有额外定时器，未实现全城离线逐帧运行。

#1016 的 1dcc677 单独运行 CITY_NATIONAL=1 REGIONAL_LOCAL_SQLITE=1 node world63-regional-collision-coordinator-native.test.mjs，通过跨格占位冲突和回滚测试。六类齐全的证明使用测试数据。该协调器要求所有正式写入方在同一事务内更新来源版本。隔离库不能提供这种证明，未赋予正式租约。下一步由统一运动负责人接入正式车辆出库与行驶写入，在 #1016 同库验证旧帧失效与占位互斥，再逐类接入其余写入方。公共场景仍拒绝不完整覆盖，#29 保持开放。

回退到 838dffe 并恢复原名单的独立 QA 域。不得删除或改写正式记录。

Node 24 隔离预检 22/22，通过出生步行 172 步、重启同座、到站闹钟期间车辆移动和停车、封路、拒绝穿越、过期帧及湖区救援。未官网验收。复测命令在 development/society 执行。

```sh
CITY_NATIONAL=1 node --test --test-concurrency=1 world63-exclusive-isolated-owner.test.mjs world63-private-scene-source.test.mjs world63-bus-surface.test.mjs world63-regional-scene-composition.test.mjs
```

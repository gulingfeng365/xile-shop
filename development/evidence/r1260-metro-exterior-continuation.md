# R1260 地铁原出口 ACK 未提交后的精确幂等接续（源码候选）

## 现役真实缺陷和官方原证据

官方现役 R1260 原 entry SHA `50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724`（CF GET 与原本机 raw 逐字相同）。现役 `readMetroLandingReceipt` 在两个原 owner GET 都确认相同真实 outside、metro seq 及地面仍未提交时抛出 OrdinaryLandingPending；`recoverMetroLandingFault` 只读永循环，若原 ACK 根本未提交则无法真实出站。原按正常出口的客户端 ACK 还可能对拒绝自动做 passive refresh，提前产生与原出站回执无关的 foreign fault。

原官方 server runtime SHA `bfe1c8b48906de58c6fb66ba8af9b4d4e0bc6a7b6fe08406b57113b202609562`。已读取真实压缩服务器代码：实际 metro ACK 检验原 seq、`outside` 和原准确门点，且 `if(M.seq!==v.seq)return o4("out-of-date")`。实际 owner scene ACK 用 `M.land(u,T.point,T)`，原 D1 原 scope/revision/seq/state_json CAS；车费确认仅在真正 board 路径调用，ACK 无新收费。没有修改任何 server、账本或玩家位置保存接口。

## 新的严格原请求接续

- 原 ACK 已获成功回执的情况**永远只读**；未确认/明确拒绝，且原确切低权限角色仍在原正式签图同一个真实出口时才有候选。
- 不把一个普通 GET 或一次超时当作继续提交授权。要两个真实合并 owner GET 都证实 same life/scene/district/ground seq/point/motionMs、原 metro seq、原 line/station/exit/from/start/duration、原 outside 地面深度0、proof/trip=null、有效未暂停且单调的原 clock。原 private paid receipt 无需也不得传给浏览器，原 metro/ground 序列及实际原 state_json CAS 保留原交易历史；不会构造新票、座、付款、出行权限或新坐标。
- 在准备签图出口窗口、真实原 outside 镜像等 await 后，要再一次上述两份 fresh owner proof；若原 ACK 已提交直接安装原真实 dual-CAS落脚。若仍精确未提交，在同原 seq/session/scope/gate、同原故障及前景、没有更高 seq、没有其他实际写入的条件下，每轮恢复最多一个**原** ACK，原请求 `{id:'ack',seq:同原seq}`，不是新动作。连续未知需要更新的真实时钟证据，1.2–30秒有界 backoff；暂停/旧 clock/新角色、foreign fault、已确认 ACK 或缺原证明均不提交。
- 新增 `acknowledgeOwned` 仅替代该真实原出口的普通 ACK 提交方式：取消旧 passive GET（不取消写）、不自动 adopt denied refresh；实际同原 seq，由原 owner 决定。原服务器序列和 ground 双 CAS 保证最多一次成功。任何迟 ACK/out-of-date 后先只读实际合并回执，由原真实落脚结果更新坐标；不相信客户端位置、不直接改存档或 world time。
- 新候选记录自己的故障文本，前景或故障归属变化不清除/覆盖外来故障。整个继续过程中原 ground 不改；只有旧 `acceptMetroLanding` 在真实原已提交的 ground+metro 双回执存在后正常恢复实际出口位置。
- 未提交 proof 不足时保持原已核实 outside，绝不假称已出站。普通步行、普通存档、初始角色、私家车、铁路飞机、收费及原在途权限全部原样。

## 精确源码/压缩前置

明确依赖 #2636 V2 alight 源候选 `d72fcd66cad26bb9dcb1b5a0d5f537c0bc79a3f5` 的 exact packed parent `c7013709b097c5240b89818a83a8798f481b7ce3dee41cce90d56f9985df9b3c`。这是由现役原 entry 精确逆可恢复得到的候选，不是已上线新版本。

| 叶 | 精确父SHA | 候选SHA |
|---|---|---|
| helper | `27b9edb95b962b076112c16ee00b4202280bbc320d6a32b1209405663f3948d4` | `fa51678be07d15f5b720bbf446c9939c7a61a03fb0ded70abcffe90691d484e7` |
| session | `910d9d3061ee09669a2135c744b3ca47f7fad5da135de93a4444052f89bcd8d2` | `34574e81f4f2ba59d0710f6e50e18047573084d22ae178f4eded5774a0b2ce0a` |
| game | `ba41a7d1b22b3225dc3f5fa89a9ca150b60f351100d9fa2e21c78978a0ca6ee3` | `be0f0d1deb309634f793d629381f2486e52e27dba9fb17b31998d2280a5dcc86` |
| city | `668a08c9888b1087fc940a92a48d8c816724b596a32a5d26bb6cd794c7dd83ae` | `7108b082715a23bc8f5f039813ce81155bed00081da58a369b0ac4d3026829a6` |

- 真实源变更：helper 1 处；session 3 个精确块 + helper cache pin；game 1 pin；city 2 pins。5 Node module syntax 全通过。原精确父 entry 及源码逆向恢复逐字一致，deterministic gzip，错误父及篡改父两负例拒绝。
- 实际候选 packed entry `4764b302a1596ecf19c058a8fe7131a44df37707af40934445c2a186ed2ff0b3`，2912456 bytes。
- 12 项提取原 pending receipt 纯源码判别检查通过：两份同门同life同ground运行clock才产生续接proof；一次transient、暂停、ground motion/district变化、clock回退、其他门/role、不同saved及非空outside proof均不授权；迟原真实settled shape只走原已提交分支。
- 6 当前原故障/前景/原owner/ground/其他trip守卫 checks，5 原错误分类、5 helper 源分支 checks；全部通过。无真实身份、交易/回执、游戏运行或替代环境。只能视为必要源码预检。
- 真实官网 QA 后续须走既有专号原地铁完整乘坐、真实出站，并核对只在原确切 pending proof 后才有同seq原ACK；迟ACK/挂起/foreign fault不得假成功。不需要人为修改玩家坐标或票卡，不可用本静态结果冒充官网实操。

工具 `tools/stage-r1260-metro-exterior-continuation.mjs`。先使用 #2636 V2 工具得到精确中间父，再此工具；任何 entry 或叶 SHA 漂移必须重新核实。未部署、未写任何正式数据。

## V2 独立审查竞态修正

原实际 prepareMetro.onGroundOwnerChange 会在 await 后产生外来角色故障。初次 ACK 之前捕获 heldFault、原 saved/mirror、原 seq/出口与 foreground；ACK 后允许同镜像原 seq 或唯一合法 seq+1/空 pose，双读前后使用原守卫，不再默认 always-current。恢复路径亦在 mirror/saved/外部故障一致时才准备，原 restore 的原地面提交前守卫不变；其 await 返回后再确认同一原故障/foreground/mirror、真实已读 ground seq/motionMs/district/point 后才能清本次故障、换镜像及显示到达。外来故障、背景、换角色、换镜像、无关序列和无关 pose 不清理、不覆盖。12 个纯抽取守卫/accept 源分支（含实际原 onGroundOwnerChange 触发语义）全通过：原 outside、合法已ACK空镜、ACK 后外来故障、背景、地面更换、镜像更换、错误 seq/pose、prepare 中外来故障、restore 前/后外来故障、真实 settled 正向。此为静态源码检验，不是正式网站游玩验收。V2 exact packed candidate 4764b302a1596ecf19c058a8fe7131a44df37707af40934445c2a186ed2ff0b3，2912456B；5 syntax / 四叶 cache / 原字节逆验证通过。

## V3 隐藏页面原ACK保留与原地面/出口镜像同步提交

ACK返回后的local owner guard独立于foreground：同原saved/mirror/fault和原seq outside或合法seq+1空pose，立即保留同原ACK的本次恢复记录及自身fault，即使此刻失去前景。已接受永久read-only；未知仍须现有两次真实pending证明、前景与再次双读才可继续。其他角色、外来fault或不明seq/pose不会装本次marker。进入原restore之前仍用当前foreground+原owner guard；原restore只增加可选metro限定同步commit callback，其他调用完全不变。已核验双提交的地面同步赋值与合法空镜像、guide、scene清本次fault在同一同步段完成，之后才返给异步调用者，避免失去foreground导致新地面旧镜像。存在历史位置pending不领取路由成功。12抽取原marker与同步回调正负分支全通过，含成功ACK后背景、未知ACK后背景、外来fault/换ground/错误seq/pose、prepare外来故障、restore前外来故障、同步完成后背景、真实结算、历史位置Pending。本次V3精确packed 4764b302a1596ecf19c058a8fe7131a44df37707af40934445c2a186ed2ff0b3, 2912456B; 5 syntax/4叶/inverse replay通过，未运行游戏。
## V4 恢复路径的原签图传输临时失败不退休原回执

独立审查发现初次与接续路径已有临时签图下载容错，而主动 recover 的 catch 还会把实际原已提交回执的临时地图窗口错误退休。仅改这一个 catch：temporaryMapFailure、429、500 与原 transient/pending 一样保留本次 exact marker、原ACK状态及原读写限制；真正持续永久源不符才按原流程退休，foreign fault不碰。7抽取分支通过：map、429、500、502 transport、pending、foreign、permanent。V4 4764b302a1596ecf19c058a8fe7131a44df37707af40934445c2a186ed2ff0b3，2912456B，4叶及完整entry五syntax、逆原字节一致。restore同步回调及其它动作字节不变，未运行游戏。

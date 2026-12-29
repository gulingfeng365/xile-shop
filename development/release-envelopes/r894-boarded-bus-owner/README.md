# R894 已登车续乘与正式凭证边界

## 已存在与不存在的正式 owner
现役 R894 e8bf22ad-3096-41ab-9a46-f098007d0a46 / main ce30158b3bce19bcc866a89768477d656b5b60ef62c8aa84a66627a29a96587b，只读核验源码，不取任何玩家/专号记录。

| 系统 | 现役正式证据 | 不能冒充的东西 |
| --- | --- | --- |
| 普通城市公交 | `city2d.js enterSilverBus` 检查客户端正常实际车门/站位 + scope 后建立 silverRide，并 `persistBoardedRide(sessionStorage,...)`；刷新复用原时钟/线路守卫。Worker 中 busRide 仅两个共用运动状态/互斥检查，没有普通公交入座/车票 owner。busSeats 是企业接驳车岗位。 | localStorage/sessionStorage seat、当前投影车次、UI“已上车”不等于服务端正式座位或票据。不能用本地数据恢复到新 profile 或补发真实历史。 |
| 既有 G102/K102 | 原 society `railLife`，role `railJourney` 有 journey/request ID、generation、真实物理 motion 时长、线路/方向；新正式高铁保存 CID/worldScope，`railHistory` 到站回执。原 owner 复用 `society_receipts` CAS、零增量游戏票。 | 真实物理 seat inventory 或真实收费票尚未由该机制证明；旧 unbound 兼容不升级为新角色正式证明。 |
| G901/G902 贯通车 | 原 R868 `_xl32Express507`，exact run/request+departureId，index/同一 origin/service/terminal、onward scope，限定新出票准入，旧已获准票可完成，零费游戏行程。 | 不扩大现有准入；不把专号可开票等同于正式所有玩家票务或实际座位容量。 |

### 铁路精确接续证据（不再重复造 owner）
- #1542 的 R868 composer 共13处 server 注入片段，在当前 R894 exact main 中逐字匹配13/13，SHA逐项见 `evidence.json`。包括贯通线路表达式、原角色 scope、departureId、onward 原票、老行程过期后仍可正常完成、准入与原 GET 角色范围。
- #1542 已有原源码 SQLite/认证 HTTP 流程 `native-source-result.json`：G901/G902 各10站9段、12条零费原回执（1 board + 8 onward + 1 arrive + 2 stop toggle），余额100不变，重复/过早/错误范围拒绝，5/5；未将其说成完整 R894 packed Worker 或官网验收。
- 本轮重跑 reference 076b0855bb51bbc92a960623f588808ffc6de6f0 `world63-rail-resume.test.mjs`，Native Node24.24.0 6/6，G102/K102正反向、G102旧票两方向，同乘车ID跨认证双会话、并发防重、暂停/到站和零增量回执。旧测试基线与现役逐字锚点各自标记，不把旧版隔离测试冒充新官网。
- 保留原铁路，不加入第二个金融、车票或席位写入入口。

## 普通公交新合同（独立 source-only）
`boarded-owner.mjs` 的可执行请求处理合同，不新增生产 route、D1 表/迁移、门禁、权限、账本或生产绑定。依赖实际既有：
1. 官网普通本人 session、CID/generation/world epoch/scope、真实累计时长/当前 on-foot 或已经在车上的 authority 与真实 position proof。不能使用仅客户端的坐标/presence 作为正式凭证。
2. #1616 经正式接入的真实已批准 itinerary，及 #1617 后续当前实际路网/封路、站点和 vehicle timetable owner；真实同 run/vehicle/departure/open-door 依据，不是时间预测。
3. 独立真实座位容量/位置 owner、合法 fare policy owner（R894 普通公交仍无真实持久 seat/fare owner），依法将上车、席位占有、法定游戏收费与本人角色 CAS、原 society_receipts 一次原子提交。现行零费路线仍应为正式零增量回执。禁止直接余额改写或新建车票资金账本。
4. 正式获取同一角色原已上车状态仅 GET 读取，使用同一 run/vehicle/seat/方向/票据，不重发上车或扣费。丢失响应只用原同请求 ID 查已提交结果；旧完成回执不得重启行程。
5. 到站依原班次真实目标站/open door，原累计运动时间足额，且当前角色仍有该正式票，才能原子释放座位并写原零增量到站回执；错误车次/座位/代际/epoch/暂停或票据未认证拒绝。不从时钟预测假定到站。

## 真实 Native SQLite 隔离 fixture，22/22
`node development/release-envelopes/r894-boarded-bus-owner/boarded-owner.test.mjs`。以实际单机 SQLite 原子事务覆盖原角色/原收据/原游戏资金模式。为了验证缺失 owner 所需的真实事务语义，测试专用 `test_authority`、`test_seat` 及 synthetic 用户/班次/授权价格仅在 :memory: 存在，绝不会作为生产表或数据安装。2 联邦币仅 synthetic fixture 证明一次扣款与不足余额回滚，不改变任何正式公交价格/授权。
- 同人新 profile 原 rideId/run/vehicle/seat/receipt 相同，跨人/代际禁止读取或操作他人座位；
- 同一上车并发仅一笔，seat 冲突、余额不足完整回滚，原请求重放不扣第二次；零费独立测试；
- 暂停、提前到、错误同班车或没有实际到站证据均拒；同原班车真实 fixture 到站仅一次、释放原 seat、零增量；旧 board replay 到站后不给新座位；
- 收据请求变换、伪造局部 seat/vehicle 字段、CSRF、认证/位置并发变化等拒，未发生正式写入。

正式缺口仍需真实公交位置/座位/法定计价及原 society CAS owner 接入专项授权，真实官网同班车候车/上车/换 profile/刷新/一次账本/到站验收；本PR仅可执行接口合同和隔离证据，**未部署、未正式入座、未真实收费**。

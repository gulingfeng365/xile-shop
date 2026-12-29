# R894 未登车公交跨浏览器恢复：独立服务端意图 owner（未接入）
 
## 现役证据（只读）
R894 version e8bf22ad-3096-41ab-9a46-f098007d0a46（100%），Worker main ce30158b3bce19bcc866a89768477d656b5b60ef62c8aa84a66627a29a96587b，city2d.js 987e1840f9d2c859e9a861f4d2890796d078a1a65e07c036fc646c8b643296ce。

- `saveWalkIntent` / `saveBusQueue` / `takeBusQueue` 用 sessionStorage，位置视觉返回使用 localStorage；#1615 是同 profile 退出后重开、一次显式继续的独立候选，不能恢复丢失所有 browser storage 的新 profile。
- `enterSilverBus` 通过原客户端实车门/位置和 scope 核验后建立 silverRide 并写 sessionStorage。R894 main 中仅两处 busRide（共用运动覆盖字段与既有动作互斥），没有公交乘车凭证或预登车意图专属 owner。busSeats 是企业接驳岗位，不可冒充乘客席。
- 普通 society 状态与 presence 有身份和存储，但无明确的本人公交意图写入命令；严禁借其他命令扩大存档写入。现有 formal motion/encounter gateway 是特定授权专号、approved anchor、epoch、位置/场景 proof，不能擅自扩大成普通玩家通用行程 owner。
- 当前 main 中未见 busQueuePlan、scopedCityBusBook、routeStop、apricotBus、silverRightBus 的常规权威公交验证器；busGroundRevision 的两次出现属于地图构造修订而非乘客行程证明。不得用客户端坐标/路线、自报票据补足缺失的正式权威信息。

## 独立实现与边界
`intent-owner.mjs` 是实际可执行的同源、本人 pre-board 意图服务合同。只读/存储/声明继续/取消。没有接入现有生产 HTTP 路由，没有修改 society 命令、部署、生产表或账号。拟议独立 `intent-schema.sql` 仅供审批与隔离原型，不是正式迁移。

- 从既有普通官网认证取得本人 UID，不接受用户请求体传 UID/CID/代际、坐标、车位或扣款。使用正式 CID/代际/epoch/scope 绑定。
- 只保存服务器核准的 immutable remaining-itinerary ID + 当前下一公交 route/起终站/最终目的地/地图修订（不保存任意客户端路径）。真实服务器线路 owner 必须证明现行路网、站点和从当前已核实位置的合法步行接驳；新位置可合法推进，但不得伪造老位置。当前服务端 verifier 尚未接入。
- 新 profile 同一真实身份可读待继续意图，必须明确声明继续并经单次 CAS，随后进入原正常 verify-approach/wait。不同 UID/CID/代际/epoch、位置证明变化、过期、失效路线等拒绝。CAS 必须验证同一官方身份/位置/累计时间守卫在同一原子语句或事务内依然有效。专号 fixture 的 authority 表绝不能复制到正式数据库当真。
- TTL 使用累计真实游戏经过时长四小时及真实服务器墙钟三十分钟上限；显示 date/year 不参与。回拨实际累计时间低于原保存值拒绝。可根据实际线路验收调整 TTL。
- 一个当前版本仅可声明继续一次；网络在 CAS 成功后断开的极端情况必须重新正常规划，不能再伪造旧 intent 或旧车位；这是本次有限闭环的已知恢复边界。
- 不创建、重建、扣费或核销 seat/fare/receipt，正式车辆位置与真实乘坐仍由正常 owner 及门控另行处理。

## Native 测试
`node development/release-envelopes/r894-bus-preboard-owner/intent-owner.test.mjs`（Node 24）。在 :memory: SQLite 的真正单语句原子 CAS fixture 上运行 24 项（通过），验证并发 claim 仅一次、跨 profile 同人、他人隔离、角色代际/epoch、过期、累计时间/显示年月分离、非原生位置/过期路线拒绝、session 变化、CSRF、CAS 提交前 authority 变更、新角色独立、取消与资金/乘车负控。全部测试身份/路线/位置为明确 synthetic fixture，SQLite 钱包及 seat sentinel 不变。

## 待正式接入前置（尚缺，不得标成已上线）
1. 按 #29/#32 明确通用公交意图/导航 owner 及共享接口负责者；保留 R894 合法 session 和角色代际验证，接普通本人正式位置 proof、累计时长游标与原子 SQL fence。
2. 从已有真实路网/公交路线验证逻辑提取可复用 server verifier，按站点/线路/目的地/remaining-plan/current footing 形成规范 proof；不要直接信任客户端路线记录。
3. 专项授权后明确独立物理表/迁移/保护边界、真实入口、限时隐私保留与回滚。在网关严格 GET/POST，同源合法 session、private/no-store，禁止枚举、绝不修改其他正式数据。现在无正式 DDL 或新增门禁。
4. 验证实际普通公交流程；在正常批准路线后持久保存，在新 profile 本人读取、声明继续，真实候车/上车/收费/下车依原正规流程验收。不把此候选/单纯 source merge 或本地测试视为实际恢复。

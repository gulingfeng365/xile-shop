# 私有地面公交联调接口

供隔离场景所有者调用。未在 Worker 挂载路径，未在正式 D1 执行 world63-bus-motion.sql。禁止把测试 SQL 直接当成生产迁移。

## 绑定

用 createWorld63BusService({world,db,numbers,readSurface}) 建立实例，复用至地图版本变更。db 必须与 env.XILE_DB 是同一实例。numbers 是需要预先勘路的杏花长线编号。全量勘路耗时，禁止放在每次请求中。返回的处理函数使用标准 Request、env，响应为 private, no-store 的 JSON。服务器按原有 cookie 会话核验 UID、CID、世代、世界纪元、时钟和世界版本。请求的查询参数不参与身份、坐标、钟表和车门判断。

readSurface(frame, vehicleId) 只能由可信场景提供。vehicleId 为空时检查步行。返回 complete、coverage、epoch、revision、worldVersion、motionMs、version、bodies 和 occupiedSeats。coverage 必须逐项确认 vehicles、parked、pedestrians、closures 已齐备；occupiedSeats 只允许提供其它服务已占用的本车座位 ID，禁止传入 availableSeats。bodies 应包括该时点未被当前车队模拟的其它车辆、静止车辆和行人等真实障碍，不包含当前人物自己的脚点；车辆容量取自与公交车体尺寸相同的 v-city 车型（36 席），用同车次 scheduledBusRiders 生成的 NPC 名单预留座位，再由 SQLite 在同一占座事务内排除已有租约。尚无完整、权威的生产外部障碍供给；测试使用隔离障碍及其它服务占用数。已持久化快照与车门帧通过事务复核，外部提供方还必须在实车占用变化时同步使旧快照失效。

## 调用顺序

GET 只读取持久位置、候车或同车座位。POST 限同源 application/json，最多 512 字节。输入只允许下表所列字段。除 op、route、sequence、direction 外，不接收凭证、实体、坐标、余额、时钟或车门字段。

| op | 额外字段 | 行为 |
| --- | --- | --- |
| place | 无 | 从本架构启用后原登记事务产生的落点开始，一人一次。无旧地址补录 |
| step | direction、sequence | 东西南北之一，用 east、west、south、north。序号为上一 seq 加一，半米一步，最少 340 运动毫秒 |
| wait | route、sequence | 选当前方向的实际区段，序号为上一 seq 加一。距真实站台至多半米并且短接路段可通行时才对齐持久脚点 |
| advance | 无 | 复核当前状态，候车时采样实车，抵达后采样同一车次的站台并尝试下车。不会主动上车 |
| board | route、sequence | 使用当前候车 route 和当前 seq。必须连续观测同一辆车在同一站稳停、右门和实际上下车通道均畅通，且存在可用座位 |

步行离站或登车都会在同一事务中清掉候车意图。采样间隔必须正且不超过 200 运动毫秒，至少 40 毫秒连续静止才可开门。错过下车窗口时可凭已落库的同一车次、方向与终点开门记录进行恢复，另需检查当前落点净空。服务端调度仍需覆盖到站窗口，不能用客户端补报过去的时间。当前只支持非折返的单个区段。未接通持续调度、整个停靠窗口均无实测记录时的处理、跨区段、终点站以及时钟换版。没有扣费逻辑。

## 验证

从仓库根目录运行 CITY_NATIONAL=1 node --test development/society/world63-bus-service.test.mjs 。重建 R348 的住宅目录和布局，两份哈希都与 tools/birth-release348.mjs 对齐。用隔离账号正式登记，经过 172 个真实半米步进及最后 3 个地图单位的站台对齐，乘杏花北苑 7 路清河旧坊到喜乐青峰南街；重建服务实例后，原会话与同账号另一会话都能读取原车原座。另测拒绝自报坐标、异源提交、错误序号、站边占用和早到下车。仅使用隔离 SQLite 和可控双相时钟，未操作生产数据。

## 关页后到站的私有宿主

同一世界只创建一个 `createWorld63BusOwner({world,db,numbers,readSnapshot})` 实例。将普通公交请求交给 `owner.handle(req,env)`。即使无人在线，每次世界宿主提交真实运动帧后也调用并等待 `owner.onFrame(env)`。不要从 HTTP 发起此操作。两者互斥，遇到 owner-busy 时等下一次真实帧，不能伪造历史帧或重放上车。请求体解析在互斥区外。此接口不启动计时器，不改变时钟，也不负责扣款。

场景所有者必须在同一快照读取全部数据，调用期间禁止并发修改。readSnapshot 收到查询键 epoch、revision、worldVersion、worldMs、motionMs、vehicleId。返回值必须来自相同版本与双时钟的已提交场景，逐项核对查询键，禁止给旧数据改时间戳。另须返回以下字段。

- version 为非负整数场景版本。外部状态变动时推进版本，同一事务使受影响的 world63_bus_surfaces 记录失效。
- coverage 的 vehicles、parked、pedestrians、closures、seats 五项均须明确为 true。四种实体数组只提供内置车队和车流之外的真实障碍，清单不完整时返回 null。
- 每个实体提供全局唯一 id、x、y、朝向 c 和 s、正数 halfLength 和 halfWidth、level（surface 或 underpass）。行人可附 actor（uid、cid、generation），只排除完整匹配的当前本人。后台观察保留全部行人。
- occupiedSeats 只列当前车辆的外部已占座位。步行查询 vehicleId 为 null，此时提供空座位列表。缺失的来源不得以空数组替代。

本分支只提供接入点，仍需正式世界所有者提供连续帧和可信快照。测试使用内存 SQLite、临时角色、受控双时钟，覆盖 172 步、封路、34 个外部占座、两个真实模拟到站帧、跳过一小时运动时间后的凭证恢复。间隔跳时仅用于测试，不代表现场持续运行一小时。回退时移除宿主接入，恢复原 createWorld63BusService 入口。无数据库结构变动。

## 收费线路联调

收费实例使用 `createWorld63PaidBusOwner(options,createWorld63TicketService)`。第二个参数来自票务分支的 world63-ticket-service.mjs。工厂缺失或无效时拒绝创建。原免费试验入口保持独立。同一批线路只能挂载一个实例，收费车队只允许通过 ticket 的确认请求上车。handle 保留步行、候车、核对和下车，拒绝 board。混合运营时须事先明确分配线路，禁止给收费线路另挂免费入口。

只在内部挂载 owner.handle 和 owner.ticket，运动帧仍由世界宿主调用 owner.onFrame。票务请求先限制同源 HTTPS、方法、类型与正文长度，读完再进入共享互斥区。票务服务使用相同的车队、数据库和既有职责核验器。并发冲突时不排队、不自动重试购买。客户端先读回座位，核对已有票据。此改动不授予收款权限，也不创建票价或运营商记录。


## Canonical source preservation and #995 isolated integration candidate (Dec 28)
This successor preserves #333 `5f3ea598e5cf71df82b1d4d533ff28188a08f679`'s existing atomic board/wait/exit schema, lease/evidence/arrival-window triggers, physical route survey, motion and seat allocation. `world63-bus-motion.sql` is byte-identical (SHA256 `6b2c6c4d1e4a9b4da59c431f73b3eecb455816d1470cf225857cdccf427b0d9a`). The #995 fixture copy is the same schema, not another database or authority. Eight owner files are byte-identical to the historical candidate, three change only: shared session actor rejects an existing ordinary `busRide`/other transport state rather than opening a second journey; fleet reuses #995's single-statement exact sealed readout; service exposes that readout privately (no HTTP load endpoint).
`world63-seat-owner-candidate.mjs` can construct the old real owner only for an exact locally provided synthetic fixture environment and an explicit allowed current actor UID/CID/generation set. An absent marker, wrong DB/env, unknown session or mismatch returns closed. It installs no public route, deployment binding, migration or game permission. The fixture mark is not a grant from a browser; the same original account session query and actor clock/epoch/role gates remain authoritative. No production mode is supplied by this adapter.

### Required production handoff (not authorized/executed here)
1. The unified shared motion owner must provide the same actor's durable foot/transport state in a single approved physical D1 and authoritative current epoch, role generation, world version and motion-clock frame. Do not infer motion from visual positions or force placement for old users. Existing ordinary role `busRide`, `ride`, tram, rail, metro, flight, driving etc. must be reconciled using a single existing authority: acquire before actual boarding and release/replace only from the exact persisted lease and original curb. If no such shared contract exists, the candidate remains isolated.
2. Use exactly the existing #333 schema and original board/wait/exit lease transitions, not any parallel household/passenger ledger. Before any production schema/binding operation, perform approved backup, D1 trigger/foreign-key/CAS checks, role invariants and a separately authorized migration. Existing current owner DB must not be mistaken for the local test database.
3. The regional owner must supply its complete real external body/seat/closure observations at the same stamped frame, including already occupied seat IDs under the same ownership contract; never a timetable estimate or render NPC list. #995 returns unknown with missing/ambiguous coverage. Existing scheduled anonymous reservations are an allocation constraint only, never actual onboard people or demonstrated actual free physical capacity.
4. Use the existing paid owner from #330, `createWorld63PaidBusOwner`, with the authorized ticket service in the same serial owner, preserving pricing, role/seat/fare checks and exact-once receipt semantics. The free synthetic adapter here cannot be mounted as a production route. No paid owner changes were made. Ticket idempotency, lost acknowledgement, actual D1 latency and protected roles must be verified against approved test accounts before exposure.
5. OnFrame is a private simulation callback, never an HTTP route. The shared runtime observes actual committed motion frames even with passengers absent; do not fast-forward or invent historical door samples. Keep merge/publish queue and formal QA separately coordinated.
6. Candidate line6 covers actual current publicly shipped geometry/door/vehicle cycle in isolated SQLite. It does not open all national bus routes, metro/taxi seats, formal population movement, general production fare settlement or official website gameplay. No live deploy, migration or permission/asset change in this PR.

### Native evidence
`CITY_NATIONAL=1 node --test development/society/world63-seat-owner-candidate.test.mjs` is the canonical complete-source test. The actual executed native VM test uses exact currently published map sources, exact current `authorizeWorld63` session SQL/hash/readClock functions extracted to avoid loading unrelated application entrypoint modules, and actual current authority-read/storage/world clock/visual-return/life and boundary code. It runs the relevant actual source with local SQLite and explicitly synthetic external observation/clock; no fake production account, receipt or capacity. It exercises A and B born into genuine mapped fixture approach, original 12-unit step and wait, actual same-view line6 stationary doors/seal, one admitted seat from real 36-seat registered model with 34 synthetic external held seats and one reserved unknown, B refused full but remains queued; A rotated real isolated hashed session, recreated owner instance using the same SQLite DB, exact original route/vehicle/cycle/lease/board receipt persisted; two offline arrival frames, actual legal curb release once, B boarded actual next cycle. Foreign/wrong runtime/active busRide gates reject. Total `society_receipts` nonzero delta zero. Owner object recreated, not instrumented as cross-process database reopening.

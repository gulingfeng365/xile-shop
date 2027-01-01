# XL-RT-01 多人实时同步 · v1.0.0

原任务，Codex 单对话串行负责。[修订规格](https://github.com/gulingfeng365/xile-shop/blob/a823e200bbb0b802e136a8f92d9127e4eb77b360/development/realtime/REALTIME_SYNC_V1.md) `a823e200bbb0b802e136a8f92d9127e4eb77b360`。唯一分支 `feat/xl-rt-01`，目标 `integration/xl-63-single-signup-cutover`，工作范围 `development/realtime/`。本组只做同步、适配与隔离验证。

## S0 · 2026-12-28 13:10 UTC

- 现行联调基线 [R849](https://github.com/gulingfeng365/xile-shop/tree/0abfc853401852de72573c7d3e76a9830b92e421) `0abfc853401852de72573c7d3e76a9830b92e421`。发布依据 [#32 回执](https://github.com/gulingfeng365/xile-shop/issues/32#issuecomment-8146649400) `5161de9f-60cb-450c-877a-824e7574474f`，未访问正式账号或绑定。已看 AGENTS、项目规则、预览负载、#29（末条 8142161739）、#32（末条 8150534181）。#1419 仅 QA 合源，涉及 city2d.js，#1413 负责家庭车籍，均不改。#377、#1345 位置/职业，#1081、#1122 NPC 互动，#1387 车辆任务只读对接。#247 为旧武器线索，关闭不代表已验收。
- 查文档、当前源码、远端、关闭及开放 PR、任务台账和开关，12:59 UTC 再查原分支、XL-RT-01 标题及 PR 头均无记录。按任务书首次使用指定分支和本文件，不从文档线取源码。岗位、集会、住宅、交通、经济、警务、武器、健康、地图、NPC 及其他减负组均保留原行为和唯一写方。共享入口和正式协议需由统一合入方协调，不在本分支编辑。
- `site/open-world.html` 源标识末尾 R841-obliqueCross1340。运行构建 `python3 tools/build-city2d-worker.py --world63-owner-rollout --world63-motion-pilot-assets`，264 个资源、2,530,994 字节，SHA-256 `7ebf8440be28ed5bc3c786bc51710c40a9ed568427b8bfbdbbfac1aeb7ed80f8`。入口改为 /world63-assets/city2d.js?v=w63owner2-bridge-walk。与 `--world63-play-fixture` 的 city2d-online.js 解压摘要一致，试验入口 w63play1 不等于线上授权。
- 实际链路为 `site/city2d.js` 第 11267 行采样，经 `city2d-online.js:neighborhood`、重写后的 POST /api/world/world63/society/presence、`development/society/world63-owner-entry.mjs` 与 `world63-presence-authority.mjs` 鉴权，转原 `worker.mjs` 的 /api/world/society/presence。原 `presence.mjs` 查询后以公开 alias 差量更新，本人步行确认 4 秒，旧点插值 950ms，7 秒移除。绘制在 `city2d.js:2713,3416`。地图 `city2d-grid.js` 为 24 单位/米。楼层编码在 room 后缀。原 `city2d-associations.js`、`joinWalk`、`walkingMarch`、`nearAssembly` 和服务端 `associations.mjs` 已存在。报名、实际在场、响应、围观、跟随、NPC 不混计。
- [原始双账号证据](evidence/s0.json)，[可重复验证](test/baseline.test.mjs)，装配与测量在 fixtures/{packed,browser,instrument}.mjs。Node 24.22.3 及 Chromium，两个独立上下文共用一个原 world63PlayFixture 和内存 SQLite。真实入口 /open-world 上方向键、停步、V 驾驶与对端人物画布回调；楼层使用注入的合成地点样本，后台用 visibilitychange，阻断请求模拟断网。正常两次按键至对端位移首绘为 1359.7 和 1420 ms，断网后 7147.2 ms 才从本地可见集合消失。51 次原位置请求均 200，上下行正文 7,676 和 15,297 字节，353 个 SQL 语句，293 行返回（含 RETURNING）、64 行变更。仅本机旧版基准，浏览器时钟采用 timeOrigin+now，未校正误差，不能代表 S5 门槛。
- 从仓库根运行 `CITY_NATIONAL=1 node --test --test-isolation=none tools/city2d-walking-presence.test.mjs`，原测试 1 通过 1 失败。旧正则要求紧跟 if(!on) 的 refresh，目前多了清理停车许可的块；旧 8 秒步行与过期/车内拒绝通过。旧断言保留。进入 `development/realtime`，设置本机 `PLAYWRIGHT_MODULE` 模块绝对路径和 `CHROMIUM_PATH` 后执行 `CITY_NATIONAL=1 XLRT_REAL=1 node --test --test-isolation=none test/baseline.test.mjs` 2/2，约 29.2 秒。仅显式 XLRT_RECORD=1 才替换证据。原两次打包的 Python 子进程需要本机允许启动。浏览器拦截所有请求，不开监听端口。
- 维持原 HTTP 及其全部副作用，当前没有新写入。回滚为不装配本组模块。尚未通过现场、弱网、容量或发布验收。下一步在相同原入口补六项射击诊断，随后 S1 只读传输。

## S0 位置依赖清点（均为 R849）

以下未注明路径的文件在 `development/society/`。时间窗为真实毫秒，引用旧记录时沿用窄窗，所有命令仍由原业务写方验证。不能用渲染缓存签发位置凭证。

|现有读写者|节奏、窗口及副作用|迁移前保留的依据|
|---|---|---|
|site/city2d-online.js 与 city2d.js|1200 常规，驾驶或指挥另 240，操作前显式刷新，首登与恢复再确认。pagehide 离开，停顿时合并|原 walkingFresh 和 confirmedFooting。地图之外的绑定保留，切换只交接渲染|
|world63-owner-entry、world63-presence-authority、worker:332–394|每次会话、账号与世界校验，暂停时空列表，农场时钟、路口抓拍、交通及停车回调|原会话与世界时钟，不能合并这些业务回执|
|presence:48–180|唯一常规写入，离开清 seen，按 actor 更新位置和穿戴。连续在线 5000，近路口 550 取 6，同房 7000 取 64，横纵范围 1600/1200|公开装扮、已确认集会、交通令、农场、社交、手持物、兴趣、纠纷、执法、法院、周边日程与信号分别保留|
|worker:98,106,195,265，legal:208|羁押证人 ±195、交互 ±252、冲突现场 3000；案件追踪和法务步行 18000，业务命令或推进时读|执法、原近邻判定及同一事务；交互和显示各有独立 LIMIT 64|
|worker:143–168|涉水、停车、高速与车程 5000，周边车辆 ±400 最多 64。还车、送修按步行窗|原登记运动、车权、许可及停车回执，禁凭模拟位置交车|
|worker:169–190，world63-manufacturing-presence|值勤、交班、配送 5000，制造在命令前已新鲜且同房时最多 30000 的处理容限，社交同伴 3500|岗位计时、正式场所与别名联合读，不能取消原打卡|
|worker:175–182|轨道生活、医疗、交通、集会、生产、农场、学校、企业、出行、社交、休闲、法务、柜台及武器等命令按 18000 步行窗，载具另限|原业务收件时判定，不把旧位置刷新换成客户端自证|
|world63-pop-formal-local-scene-feed、world63-npc-bakery-first-shift-runtime|街面在行且 8000 内，读后核时点。面包房岗位 8000 内占用反证|由原人口与 NPC 服务处理。formal-motion-encounter 两套入口明示不信 presence|
|world63-g10-public-safety-government、world63-g10-police-return-v2、world63-public-safety-return|政府步行窗，警务返程 5000 或原回执的 seen 和 trace 精确比对|保留原警务凭证、事件版本与回执原子写|
|world63-owner-ak47-display、world63-qa-helmet-write-gate、world63-qa-police-write-gate|原展示 3000，QA 按原核验窗口、房间、坐标及服务器时刻再核|QA 或装备原服务负责；不会从测试入口触发正式写入|
|birth-trial、entry、fresh-national-world、world63-play-fixture、world63-bus-demand-store、bakery QA、single-signup-release|出生与空库前置查询、迁移表清单、夹具清点或禁写断言，无高频运动写权|只读或原测试守卫，保持原用途|

## RT-01～12 首轮接续对照

下表证据均为上列 R849 构建和基线源码。武器与玩法行为的改动只可由原业务组和唯一合入方接收。未实际触发的情况仅记线索。

|项|实现位置和当前证据|状态|缺口与下一步|
|---|---|---|---|
|RT-01|city2d-armory-ui.js pumpCombat、queueCombat|部分|实测首回执延迟期间第二发真正写出|
|RT-02|armory.mjs combatActionReady、markCombatAction、nextShot|部分|对照原目录两档间隔临界值和可信时间|
|RT-03|city2d.js armoryUI.submit、city2d-online.js refresh|部分|确认同代位置能否复用，测试移动、失焦和松键|
|RT-04|city2d-armory-ui.js predictShot 与 touchOptimistic|部分|核对同对象减两次风险与真实界面|
|RT-05|city2d-society.js busy、commandQueue、pending|部分|区分在途、拒绝和待核对，验证并发和乱序|
|RT-06|worker.mjs:181,195 与 armory-impact.mjs|部分|第 65 个候选与遮挡比对，不能利用可见列表裁决|
|RT-07|原地图碰撞，缺少可恢复的时点历史|缺失|测试有界位置历史、同房与区域交接|
|RT-08|worker.mjs processWorld 与 society_receipts|部分|复用原事务和回执查询验证故障重试|
|RT-09|原服务状态版本与会话|部分|验证检查点水位、交接、重启和旧包拒绝|
|RT-10|city2d-grid.js 距离与既有活动状态|缺失|按服务端当前关联状态局部升频并回落|
|RT-11|原 HTTP pending 只合并刷新|部分|按连接和区域限流，已受理回执单独恢复|
|RT-12|原 #247 与上述 S0 仅提供对照|缺失|多 RTT、弱网、故障与持续负载实测|

## LIFE 与 MASS 映射

LIFE-01/05/10 对 map、presence 与会话，S1–3；02/07 对库存、收银和原岗位回执，S3–4；03/04 对交通车籍与票务，S4；06/08 对会场权限与救援执法，S3–4；09 对原 NPC 运动与岗位，S4。MASS-01/02/04 对集会投影，03/05/10 对随队及跨区，06 对活动版本，07/08 对交通与局部事件，09 对退场和资源释放，均在 S1–4 对接、S5 重验。两套千人组合、远景鲜度、其他城市对照、故障与耐久均待实测，不另立任务。

## S0 · 原动作链路 · 13:17 UTC

- [本组 Draft #1420](https://github.com/gulingfeng365/xile-shop/pull/1420)，承接 [d5e7663](https://github.com/gulingfeng365/xile-shop/commit/d5e7663dd35dda73f82288c967157fc6eccd801a)。规格 a823e200 不变。保留 LIFE/MASS 与两套负载原映射。
- RT-01/03/04/05 实际复现。两个 R849 浏览器账号中，用原始 guest 世界、原 issue、按 J、左右移动、按住与松开、reload、再选另一模型。仅对第一发返回额外延后 680ms，原事务照常。首发预测前 60，队列中原快照字段已误变为 59，界面 58/90，原事务返回 59。后续两发预测 56、54，最终确认后 57，重装后 60，换型后 30。可确定同一路径 predictShot 修改引用再 touchOptimistic 减一，服务端每发只扣一弹。
- [原始时间线](evidence/s0-actions.json) 以按键前本机时刻为零。首发 146.2ms 进入 submit，同路 presence 于 149.64ms 收件，269.92ms 服务端收件，551.90ms 已处理完，1244.38ms 回包可发。第二发 1009.70ms 入队但到 1694.00ms 才 submit，1867.25ms 才收件。三次 fire 前均观察到位置请求。对端首个同号效果 983.2ms。仅此轮额外注入，不把本机执行时间当网络 RTT。保留序号和回执关联，动作号以本轮代号代替，未保存身份凭据。
- 增加 fixtures/action-trace.mjs，扩展 fixtures/browser.mjs 的请求观察。与上次相同环境，`XLRT_REAL=1 node --test --test-isolation=none test/action-baseline.test.mjs` 录制 1/1，补充回包扣弹、序号及双端绘制断言后复验 1/1。RT-02/06～12 及修复均待后续。无线上或入口变化。下一步 S1 默认关闭的只读区域连接、原授权接口和回退。

## S1 · 只读协议与授权 · 13:21 UTC

接续 [c3064613](https://github.com/gulingfeng365/xile-shop/commit/c30646138cb28bcd19756e61eb2a12479148cf42)。原分支、Draft #1420、规格与基线不变。新增 src/{gateway,world63,access,protocol,region}.mjs、fixtures/{connection,guests}.mjs 和对应 region、gateway 测试。

- 仅在显式布尔开启、固定 HTTPS 同源，且原 authorizeWorld63 和 readPresenceAuthority 通过后，消费所有者提供的已确认会话、角色、地点、房间与车权。缺一关闭。分区按世界及完整房间楼层或原地图 256 米网格，连接和区域分别带代次。输入白名单不含坐标。每条消息上限 1024 字节，按连接和区域限速。断线超时、替换和撤销会清理。原 presence 仍唯一写入，输入只校验不应用。未改正式登录、地图、绑定、数据库。
- `CITY_NATIONAL=1 node --test --test-isolation=none test/{region,gateway}.test.mjs` 6/6。原 sandbox 的 3 个账号经原 avatar 设置角色后用原 presence 安置。2 个 hall:2 双向可见，hall:3 无可见同伴。600 条输入，新增 SQL 写入 0。复验失效登录、来源、授权、限流、异常数字、超长、过时代次和序号、重连、租约、开关。首轮夹具错误合并了大小写 Cookie，随后仅创建账号无实体被权限拒绝，修正夹具并保留原校验。
- LIFE-05/10 仅协议及原登录隔离验证。允许进房、有效租约和撤权由夹具注入，未接现网服务。MASS/RT 及负载沿用上表待测。下一步隔离部署 WebSocketPair 与区域对象、浏览器连接、断线及显示回退。

## S1 · 隔离 Worker · 13:22 UTC

- 承接 e08d9ca8。src/worker.mjs 以私有绑定接收白名单字段，复验分区对象 ID，不转发 Cookie。复用原登录，消耗原服务授予的短期区域访问权，支持按连接句柄撤销和整区关停。最后一人断线停表。fixtures/{local-edge,miniflare}.mjs 仅在本机分配临时绑定并禁止外网，原授权服务由本地原登录夹具提供。
- `CITY_NATIONAL=1 XLRT_REAL=1 MINIFLARE_PACKAGE=<miniflare绝对入口> node --test --test-isolation=none test/worker.test.mjs`，Miniflare 4.20260730.0、esbuild 0.25.12。本轮包 15,968 字节，SHA-256 9c262f54871e733efbafbce4c1ba456daf1d53a09c9359ec1edf89c6b738cd91。1/1，Workerd 用例 4.81 秒。实走 2 个分区 Durable Object 与 WebSocketPair、3 个隔离账号、6 次鉴权含 1 次缺失 Cookie。异源在鉴权前拒绝，同层互见、异层无残影，重复序号、超长、恢复、双设备替换、ping/pong 均按预期，SQL 新增写入 0。
- LIFE-05/10 增加本机长连接证据。无官方绑定或正式门禁，未减 HTTP、未开线上开关。其余映射不变。下一步验证客户端全量后显示、缺帧、退避重连和回退。

## S1 · 浏览器断线回退 · 13:27 UTC

- 接续 f2eba882。src/channel.mjs 管理 off、握手、只读对照、全量、实时、补缺和断线退避，src/display.mjs 仅切换绘制源。fixtures/browser.mjs、map-channel.mjs 只在内存版 /open-world 放行指定回环 WS 路径并由 Playwright 拦截，保留 HTTP 和原登录。原 R849 正式 CSP 与入口不改，正式接线需由统一合入方增加同源 WSS 白名单。这里的浏览器和上次 Workerd 分别验证，未做线上端到端。
- `CITY_NATIONAL=1 node --test --test-isolation=none test/{channel,gateway,region}.test.mjs` 10/10。加上前述浏览器变量、MINIFLARE_PACKAGE、XLRT_REAL=1 跑 test/map-channel.test.mjs，1/1、14.54 秒。[双账号记录](evidence/s1-map.json) 4 次打开含切换与重连，下行 10 帧共 3584 字节。两端确认一人，停用后连续 1550ms 无新实时包，恢复原显示且区域连接为零。LIFE-10 补渲染和关停，LIFE-05 原范围不变。
- 首轮发现浏览器 Web API 作为对象方法调用异常，已改定时器绑定。原账号互见需等待双端心跳。试玩夹具缺正式 visualReturnScope，confirmedFooting 始终为 false，实测切换前后不变且 walkingFresh 有效，不伪造凭证。无正式授权、订阅、数据库或发布变更。MASS、RT 和容量仍依原索引待验。下一步 S2 原地图步行、预测和插值。

## S2 · 原地图定步校验 · 13:29 UTC

接续 675d3c5e。新增 src/{foot,step}.mjs 与 fixtures/terrain.mjs、test/step.test.mjs。沿用 city2d-geometry.blocker、city2d-journey-guide.footGait 和 city2d-traffic.pedestrianVehicleBlocked。原服务提供角色、门禁、服装影响后的体能、动态道路实体和特殊地面，没有地面授权时保守停止。影子位置只用于同步，禁止回写或作为通行证明。

- 服务器 10ms 固定子步，步行每 100ms、奔跑请求每 50ms 唤醒，输入过期 360ms 自动停，挂起不追赶。输入仅含单位方向、按键和序号。路段按原手动 X/Y 滑动和至多 2 地图单位扫掠。试验客户端的默认步速为每秒 160 地图单位，正式室外按原 footGait 缩放，不用试玩速度给正式角色加速。无有效体能许可时不能跑。
- `CITY_NATIONAL=1 node --test --test-isolation=none test/{step,channel,gateway,region}.test.mjs` 15/15。新增 5 项覆盖同一时刻 15 个输入、斜走、急停掉头、挂起、墙边滑动、权限撤回、特殊房间及车辆占用。LIFE-01/05 有隔离规则证据。RT-03 仅移动部分。跨区目前止于边界，交给 S3。其他项沿用上表。下一步校正、插值、双端原路线实测。

## S2 · 双端实测 · 13:36 UTC

- 接续 9fdce453。src/{interpolation,walking-channel}.mjs 用原运动确认序号回到本人位置，重放最多 24 个待确认方向，远端保留至多 8 点、延后 110ms、外推至多 65ms。急转和停步优先。服务端保持同方向模拟节奏。fixtures/map-walk.mjs 只在临时 R849 地图装配，玩家原控制和 HTTP 业务保留，测试位置不作为其他服务的正式确认。
- `CITY_NATIONAL=1 node --test --test-isolation=none test/{step,interpolation}.test.mjs` 8/8。同 S1 浏览器环境执行 `XLRT_REAL=1 node --test --test-isolation=none test/map-walk.test.mjs` 1/1，21.41 秒。[实测数据](evidence/s2-map.json)。301 个子步对照地图 steer 的绕墙路线，最大差为零。两端行走、停止、掉头、失焦，停下后偏差 0、未确认输入 0。2 个浏览器分别实画同一场地，未改共享文件。
- 首次浏览器适配与 footGait 局部变量同名，已修复。初测按住方向上传间隔中位数 128.22ms，漂移源于每次按当前帧重排。改为以 110ms 为样本调度起点，最多补偿半个间隔，挂起后不补发。复测 36 段按住输入 P50/P95 为 119.73/143.26ms，51 段有效位置下发为 99.62/111.22ms。6 次按键至另一端首次正确绘制 P50/P95 为 196.60/256.62ms。S0 仅两次、1359.7 及 1420ms，样本与路线不同。以上用同机 timeOrigin，未注入 RTT，不能作为 S5 通过。LIFE-01、10 和 RT-03 补移动实测，仍缺区域、弱网、多人及实机授权。其他项沿用原表。下一步 S3 订阅、分档与交接。

## S3 · 网格和人群分档 · 13:39 UTC

- 承接 1e0088d0。13:36 再查 #29/#32、最新活动 PR、两份文档分支与联调线，仍为 a823e200、6ba98086 与 R849，只有原 #1420 与 #1410 命中对应任务。原共享文件、接入和分组约束不变。
- src/interest.mjs、src/display.mjs、test/interest.test.mjs。按世界及建筑楼层或邻接格订阅。边界先订阅，滞回撤销；每个来源验证订阅句柄、代次、快照基准、范围、租约。先过滤权限、视线、房间、200 米范围。依原地图每米 24 单位，0–10、10–30、30–80、80–200 米变更周期预设 50/100/250/750ms。200 米外不传个人。仅服务器能标记直接互动，优先保留细节。拥挤时超出个人显示预算的实体合并轮廓，数量变动立即纠正；不传资产、私人活动、子弹或身份，密度数据不进入人物和碰撞接口。
- `CITY_NATIONAL=1 node --test --test-isolation=none test/{step,interpolation,channel,gateway,region,interest}.test.mjs` 23/23。MASS-01/02/04/09、LIFE-05 有隔离投影证据。100、300、500、1000 人样本打乱顺序、20 个装饰细节预算、200 次提升/降级、异层和撤权。每轮个人加密度与授权可见集合等量，未用 64 作为总人数上限。实测对区域对象间传输、可视化和吞吐不作推断。下一步 S3 慢连接、会话交接、故障恢复和检查点。

## S3 · 慢连接与区域预算 · 13:40 UTC

接续 531aa2f3。src/{channel,worker,region,interest}.mjs 与 test/pressure.test.mjs。旁观端连续收 12 个快照未随输入报告时单独确认编号。先降无关远端细节，再合并普通位置。区域和单连接限流分别验证。积压超过 32 个未确认快照或缓冲超过 256KiB 时保留一项待补全标志，不存整串待发位置；最长 3 秒退出。超过 1MiB 直接断开。回执和控制另走原连接独立帧，不进入可丢弃集合。

`CITY_NATIONAL=1 node --test --test-isolation=none test/{step,interpolation,channel,gateway,region,interest,pressure}.test.mjs` 27/27。RT-11、MASS-04/09 增加隔离证据。测试将单连接积压阈值改成 4，39 次合并、1 次重建，另一观察者收到完整 43 帧。限流时独立确认仍可写出，超时清零。实际交易恢复、区域吞吐及上线待验，其他映射不变。下一步 S3 版本交接和重启。

## S3 · 世界代次与单写交接 · 13:43 UTC

接续 a26debd3。新增 src/handoff.mjs、fixtures/fence.mjs、test/handoff.test.mjs，同步 access、channel、gateway、interest、region 和相关夹具。区域键加世界代次。登录会话、角色代次、区域持有代次及状态版本分别核验。交接须原服务认可目的地，先冻结新输入，核齐已有回执，旧所有者原子冻结，目的地仅预留。原所有者服务确认单写权切换后通知客户端重新鉴权。丢失提交应答先读原归属，不盲目解冻。冻结写超时以条件更新阻断迟到操作。归属不明要求重新定位。

- `CITY_NATIONAL=1 node --test --test-isolation=none test/{step,interpolation,channel,gateway,region,interest,pressure,handoff}.test.mjs` 32/32。交接途中同时写入者最多 1。覆盖超时、拒绝、旧事件水位、错区、错号、丢提交回执、迟到写、换设备和异世界重放。补测交接时遇到同代位置刷新触发误断，已改为校验当前身份和原许可后冻结刷新，不覆盖交接点。加世界代次后的独立 Workerd 测试 1/1（4.27 秒），非真实双区域迁移验证。
- MASS-03/10、LIFE-05/10、RT-09/11 加入隔离契约。临时条件写夹具只在 tests 使用，不能充当正式归属服务。原授权、门禁、车籍及位置服务必须在唯一合入方协调后提供同一条件写接口。无 D1 高频路径、未降原心跳。下一步有界检查点及原事件水位恢复。

## S3 · 检查点与恢复 · 13:46 UTC

承接 e1fe1cf2。src/checkpoints.mjs 按原活动来源错峰采样和分批保存，NPC 与公共交通沿用原持久化，不再写个人位置。每人仅保留最近待写项，批次由原服务校验单写权、角色代次、位置版本和事件水位。未核齐的回执、断裂的事件尾或更换身份时不恢复。位置提示不含资产、寿命、职业或乘车权。离开交战用 immediate 立即请求保存，关键结算仍由原服务即时处理。

- fixtures/position-store.mjs 为本地 SQLite 条件写夹具，无正式表变更。关闭并重开文件，验证后续已确认事件覆盖旧位置、过期写入拒绝、失败重试、慢写期间返回原处不丢最后位置、退场清理。`CITY_NATIONAL=1 node --test --test-isolation=none test/{step,interpolation,channel,gateway,region,interest,pressure,handoff,checkpoints}.test.mjs` 37/37。
- 1000 人步行，每人每秒 10 次，模拟时钟 90 秒，90 万次观察，临时 SQLite 实写 3644 行、883 批、单批峰值 10，均值 40.49 行/模拟秒。此项不含 HTTP、交易或跨区开销，不代表 S5 稳态。原 HTTP 1200/240ms 均保留。LIFE-10、RT-09 新增本地证据。未在原数据服务建表。下一步 S3 原位置依赖联测及跨区域场景，随后 S4。

## S3 · 位置凭证与原入口依赖 · 13:50 UTC

承接 004bde98。src/position.mjs 仅缓存原业务验证过的位置引用。连接、身份、世界代次、归属、室内、载具、时效和实际位置必须匹配。相同机会合并未完成的原服务读取，失败返回无证据，不从预测或检查点签发。test/position.test.mjs、test/constraints.test.mjs 覆盖 R849 临时 SQLite 离开、旧证据、中途撤销、碰撞与现场。当前保持原心跳，不调整共享入口。

- 原 18 个文件在 R849 从仓库根隔离运行，75 项，69 通过、6 失败、0 跳过。命令为 `CITY_NATIONAL=1 MINIFLARE_MODULE=<入口> FARM_CANDIDATE=<本机原构建> node --test --test-concurrency=1 development/society/{world63-manufacturing-presence,world63-presence-authority,world63-qa-walking-presence-gate,world63-g10-police-return-v2,world63-police-return-privacy,world63-farm-read,world63-home-build-owner,world63-traffic-ticket-status,traffic,tram}.test.mjs tools/{world63-presence-retry-r829,city2d-bus-sign-footing,city2d-home-footpoint,xl32-registered-parking-arrival,xl32-registered-parking-secure,xl32-vehicle-water-presence,xl32-farm-runtime,xl32-farm-formal}.test.mjs`。使用原 owner-rollout 打包，临时文件只把 world63-owner-entry.mjs 引用换为同一文件的绝对路径。原 D1 位置权限、制造、执法、住宅等测试通过。保留 S0 的旧正则失败。
- traffic.test.mjs 两处固定时刻已与当前 2.5 倍信号时钟不符，切回非全国模式仍有两项失败。原四个预期红灯时点均为绿灯。补用原 instruction、capture、issue 检查 4 方向各 49 个窗口与 48 种送货出发时间。重复处罚为 0。旧住宅 vm 缺 ruralInterior，按现役上下文验证原 near 和家居门禁。涉水旧断言 /水域/ 与原返回“未获服务器涉水位置确认”不符，现校验拒绝前后原行不变。
- 旧农场两项要求开启 farmAccess 的候选。R849 owner GET 仅返回已获准的读视图，POST 未转发试点开关。用 `FARM_NONPILOT=1` 复跑原 xl32-farm-runtime，拒绝种植且余额与地块未改变，1/1。本轮不主张正式农场写入通过。共享入口需原所有者统一合入。
- `CITY_NATIONAL=1 node --test --test-isolation=none test/{step,interpolation,channel,gateway,region,interest,pressure,handoff,checkpoints,position,constraints}.test.mjs` 44/44。LIFE-04/05/07/08、RT-03/06 增加相关证据，尚缺真实业务迁移、场景联测和 S5。下一步接入原集会及交通投影、分区连续移动，保留人数和资格原写方。

## S4 · 原集会接口、分层计数与交互边界 · 13:59 UTC

接续 03aca598。新增 src/assembly.mjs 与 test/assembly.test.mjs，仅读取 R849 原协会活动、身份、路线和交通接口。登记、实际在场、随队、围观、系统预计响应分别统计；观众靠近不自动报名；原手动移动分支可取消随队。短时表现按活动、范围、序号、有效期消费，缺号补状态，不补演历史。

- 仓库根 CITY_NATIONAL=1 node --test --test-isolation=none tools/national-associations.test.mjs 原测试 4/4。
- 本目录同参数 test/assembly.test.mjs 4/4，连同前序单测 48/48。原接口登记 100/300/500/1000，分级后人数仍为 100/300/500/1000（千人样本 195 条显示记录，另列预计响应 168）；63 城均采到原管制生效点。
- MASS-01/02/03/04/07/08/09 的接口级证据，尚非等量套接字、绘制或稳态性能验收。R849 原业务单城仅一活动、路线单程。双队、返程和演讲等只用授权输入样本验证同步，业务由原组提供。下一步跨区迁移、原图渲染与资源回收。

## S4 · 原地图人群绘制 · 14:03 UTC

接续 e7cea1d4。src/density.mjs、display.mjs、interest.mjs、fixtures/map-channel.mjs 及 test/map-crowd.test.mjs。在原 R849 地图临时副本的绘制处挂载，保持旧许可列表供车辆、瞄准、行人及案件逻辑使用。分区抽象轮廓不加入角色表，不改变真实准入或报名。关闭实时显示后清空。

本目录 CITY_NATIONAL=1、XLRT_REAL=1，配置既有浏览器路径，node --test --test-isolation=none 分别运行 test/map-channel.test.mjs 及 test/map-crowd.test.mjs，均 1/1。单测回归 48/48。[实测](evidence/s4-canvas.json)为一个真实浏览器接收合成授权邻区视图，1000 人的 25 名近场及优先对象、四块共 975 人的远景分开绘制，300 人多次调档再升回千人。跨室及拒绝样本未投递，散场后图层为零。MASS-01/02/04/09 仅绘制侧，无千人并发结论。下一步队伍穿越网格、重连与释放。

## S4 · 双队相遇与逐人交接 · 14:06 UTC

接续 e96f106d。src/subscriptions.mjs、interest.mjs、region.mjs 及 test/subscriptions.test.mjs。同一区域按需共用邻区订阅，成员逐一保留观察范围。订阅中断及撤权时清理状态，重连换句柄。队标须单独授权，撤回立即生效。独立快照先排除已过期对端。

本目录 node --test --test-isolation=none test/subscriptions.test.mjs 3/3，含原单测共 51/51。最初稀疏路线单步越区 500 人，不能用于连续移动验证。改按每 100ms 至多 16 地图单位，在 4 区两队共 500 人往返 378 步，2 次停步、5 次重连。逐人执行 2000 次交接，每步最多 50 人，旧端全部拒写。2418 个抽查视图各 499 名对端，未发现串队。租约超时释放 38/38 订阅，无成员、待发视图或水位残留。

MASS-03/05/09/10 的协议和内存接入证据。双队、转弯和返程使用隔离路线输入及临时权属接口，不修改原业务，不是公网迁移时延。下一步对接出行、交易和 NPC 回执。

## S4 · LIFE-02/10、RT-08/09 · 14:09 UTC

接续 591f321b。src/receipts.mjs 只读原 society_receipts，授权后按原账号与操作号核对命令、版本和世界时刻，缺记录或读失败为待核对，后续快照版本不能早于回执。原表未标角色代次，宿主须提供世界和角色归属证据，查询前后复验登录，不能用账号本身代替。面向旁人的进度不带订单、付款与库存。

CITY_NATIONAL=1 node --test --test-isolation=none test/receipts.test.mjs ../society/world63-private-shop-quote.test.mjs，4/4。fixtures/owner.mjs 经原 world63OwnerEntry 及临时 SQLite，100 个认证账号并发买最后 1 件，1 个成交，99 个原库存拒绝。唯一库存减 1、背包加 1、扣款及企业收入各 24 原币。丢失返回、重新认证查询、两次重发、改内容同号、代次变更均未重复结算。排队阶段为授权投影样本，真实排队信号与公开范围待商业组确认。下一步同班地铁与公交接续。

## S4 · LIFE-03/10 原地铁与公交 · 14:12 UTC

接续 3607b261。src/transit.mjs 和 test/{transit,bus-owner}.test.mjs 仅读取原行程、物理相位与公交座位。以原到站回执为准，超时只显示待下车。未授权、换代、旧请求不恢复旧行程。有车厢授权才允许同厢展示。

本目录 CITY_NATIONAL=1 node --test --test-isolation=none test/{transit,bus-owner}.test.mjs ../society/world63-{metro2-dual-phase,transit-admission}.test.mjs ../../tools/city2d-metro2-physical-timetable.test.mjs，10/10。50 个隔离账号经 R849 全国入口按序在同一班银杏路 → 喜乐市政厅上车，途中时钟 50 切至 1.5，提前到站拒绝，原 50 次上车加 50 次到站，原免费规则扣费 0，重放 2 次无新增。保留旧行程 5 秒锚点。保留 #304/#330 公交原生测试全部断言，在内存副本增加只读投影。杏花北苑 → 朱雀北苑 6 路，重连同车，票价 3 原币仅入账一次，到站恢复步行。

原地铁行程未给车厢号，公交业主试验是另一独立场景。尚无同一批账号从列车下车到公交站的全程接线证据，也未声称 50 个并行付款。待交通组提供车厢准入与连续换乘记录。下一步驾驶及事件同步。

## S4 · LIFE-04/10 驾驶、乘车与撤权 · 14:29 UTC

接续 b36ed6c9。14:21 复查分支及 #29/#32，R849、规格 a823e200 未变。src/driving.mjs、access.mjs、region.mjs 和 fixtures/road.mjs 仅同步有原许可的驾驶及同车位姿。乘客不可控车，街旁只见一辆车，不含座次、行程及车主信息。断线不自动停回，不生成处罚。超过 250ms 无可信步进、撤权等情况交回原服务。

- 本目录 CITY_NATIONAL=1 node --test --test-isolation=none test/{driving,region,channel,interest,step}.test.mjs，23/23。原道路、车辆包络和动力规则，模拟时钟 25/40Hz 最大步长 40/25ms，持续输入间隔最大 80ms，司机、乘客和旁人刹停一致。
- 仓库根同参数 tools/xl32-registered-parking-{secure,arrival}.test.mjs、tools/city2d-{hand-drive-curve,drive-ground,driver-contact,road-footprint,vehicle-collision,vehicle-durability}.test.mjs，38/39。原碰撞测试第 32 行固定 3750ms 已无横向车；按现役街道时间倍率 2.5 取 1500ms 重测，停车队列前后差 159，步行阻挡随队列移动。原失败单列保留。
- #1413 f0843ed9 在 R849 临时副本叠加原家庭出行及对应工具。development/society/world63-family-mobility-{driving,maplink-client,maplink}.test.mjs 20/20，另配 MINIFLARE_MODULE 运行同前缀 traffic.test.mjs 1/1。候选仅提供部分路况，原 resumeFamilyCabin、recordFamilyMotion 权限及写入不能被实时通道替代。未接入正式入口、未验证跨区真实车辆接管。下一步市政、工作、NPC 与事故接续。

## S4 · LIFE-06 与 MASS-06 · 15:40 UTC

接续 d1ad1f91。15:37 复查活动分支、开放 PR 及 #29/#32，新近湖区刷新 #1421 未涉及本组。规格仍为 a823e200。src/venue.mjs 在 Region 的服务端授权连接上使用原 associationView 及 ActivityCursor，逐人投递版本化阶段与有效期内的动作。加入先发当前状态，缺版重新取快照。身份、代次、房间、受众或权限变化立即撤销。禁止把议会个人选票、名册、会场外的消息发给旁人。未改共享路由和原报名接口。

本目录 CITY_NATIONAL=1 node --test --test-isolation=none test/{venue,assembly}.test.mjs 6/6。原市政厅前 200 个模拟参与者各见另外 199 人，退出一人、结束，600 次阶段投影与原报名一致，逐人重复发送标牌只显示一次。议会大楼取原机构目录，跨层、撤权、旧代次、迟回和归档均拒绝。R849 site/_worker.js 的 /api/assembly 只读历史议案，写入返回 410。标牌触发和受限会议事件采用授权样本，依赖现役会务组提供实时信号。无正式会议或 200 个公网连接的通过结论。下一步工作设备和事故接续。

## S4 · LIFE-07 工作占用与交接 · 16:06 UTC

接续 b5d51ff3。新增 src/scoped-feed.mjs 低频授权状态、src/workplace.mjs 和 test/workplace.test.mjs。使用原 R849 人员、公司、器材柜、出勤和工资回执。本人标志、占用与本人值班状态可见。借用单、身份、现金和物料不出通道。异步撤权、换角色、换层、旧读、低于已确认版本的快照不再显示。退出或开关关闭丢弃临时展示，原回执保留。

本目录 CITY_NATIONAL=1 node --test --test-isolation=none test/{workplace,receipts,venue}.test.mjs 9/9。初版合成新员工未过原考核被拒，改用有 9 班履历的测试角色，未改规则。两个同柜请求只有一人成功，归还后下一人可借，重试旧归还未改变新占用。前置出勤按原 pulse 累计满班，随后经原 HTTP 完成任务、交接、领薪，丢弃回包后逐项查证并重发。耗料 1，产出 2，工资入账 12 个 R849 旧单位，另 1 人由 1 名同事代班，回执共 3 张。非生产结果，未连接正式工厂、共享工资或银行入口。LIFE-08/09 及 S5 仍待复验。

## S4 · LIFE-08、MASS-08 警务与医疗接续 · 16:11 UTC

接续 3a1a8632。16:07 复查 #29/#32、最新 PR 与警务医疗组。src/response.mjs 只投影原 caseDesk 和 incidentView，事件编号留在服务端。现场支援只经已授权有向关系短时提频，经过原房间、距离和遮挡过滤。结束或撤权清空。保持其他组原报名、调度、伤病、处罚和业务回执。撤下适配即可停止展示。

本目录 CITY_NATIONAL=1 node --test --test-isolation=none test/{response,workplace,handoff,interest}.test.mjs 18/18。原 HTTP 报警、接手、分配、出发、到场和结案共 6 张回执，依次重发后金额变化为零。两次区域交接沿用原事件。原电车事故在急救支援时同时完成另一城市 1 次购买，重试后只减 1 件库存和 1 次支援体力。另用原函数固定测试随机数构造送医前状态，治疗完成与离所走原 HTTP，重试后健康 35 → 80，2 张回执。首轮私有投影与角色代次重名未展示，分开字段后通过。1,000 人同场投影只给指定 1 名响应人提频，遮挡或到期后恢复，无人重复。未覆盖全市持续追捕、救护车实体行驶或 S5 跨城长时间负载。下一步 LIFE-09、MASS-07 及 S5。

## S4 · LIFE-09 同行、对话和精度切换 · 16:14 UTC

接续 47b8de62。src/routine-feed.mjs 使用原 identity、locate、nearbyRoutineReply、pedestrianVehicleBlocked 及原 outing 回执，合并同一居民的重复候选。距离聚合、近景与受控乘车状态互斥。换房、撤权、过期、代次变化和手动输入都能停止原跟随。没有新增人口、路线、对话或记忆账本。

本目录 CITY_NATIONAL=1 node --test --test-isolation=none test/{routine-feed,interest,transit}.test.mjs 11/11。R849 银杏路街坊在去喜乐超市途中 50 个连续样本与原日程一致，步长最大 5.003 图上单位。被车辆阻挡时不再返回直线路径，墙后不能对话。进店后街上消失，室内同一身份接续。同行、抵达、请吃饭共 3 张原 HTTP 回执，重发和重连后库存仅减 1，旧币仅扣 21。乘车互斥使用授权上下车样本，未证明正式车辆出行或全国每名居民由实时连接驱动。撤下订阅回到原日程。下一步 MASS-07，RT 专项及 S5。

## S4 · MASS-07、09 与 LIFE-04 的活动交通适配 · 16:17 UTC

接续 16678667。src/traffic.mjs 和 test/traffic.test.mjs 复用 R849 原活动投影、assemblyBounds、instruction、publicOrders、responseTraffic 和 progressDrivers。仅发布授权路口的相位及可见车辆位姿，不传车主、车牌和行程。拒绝运动时钟回退，取消授权即可清除。原规则按实际活动范围阻车，观察人数不产生管制。

本目录 CITY_NATIONAL=1 node --test --test-isolation=none test/{traffic,assembly,driving}.test.mjs 9/9。首轮测试错误将一名参与者位置当道路中线，原规则判一车在外，8/9。按真实活动边界中点放置双向车辆后，司机、乘客、行人三端与原信号完全一致。无活动的 1,000 人观察值不封路。活动中一辆公交和一辆汽车停住，原送货员持续受阻后撤销该段，重放不重复。活动到时恢复自动与原位姿。原警员独立下达清场、南北放行、恢复三端一致。R849 仅验证公交受阻与恢复，未发现可直接读取的临时改线回执，未创建线路、改写乘车或推断绕行。下一步 S5 压力与 RT 专项。

## S3/S5 · MASS-01/02/04/09 热点可见性成本 · 16:21 UTC

接续 0aa6d04c。本地同一区域达到 96 个连接时，一轮共用位置格和可复用的排序空间。每个观察者分别进行房间、权限、可见性、互动优先级、远近档滞回和密度统计。用有界堆选普通近景，保留直接互动对象，未选中的角色仍按人数显示。多区与外部订阅继续走原版本及归属核验。batched:false 可恢复原算法。

本目录 CITY_NATIONAL=1 node --test --test-isolation=none test/{plaza,interest,pressure,subscriptions,region,routine-feed}.test.mjs 22/22。原算法逐帧对照含千人 85 轮移动、增减、遮挡、换档及 104 个观察者同距排序，展示逐项一致。两支队伍共 2,000 次移交后订阅清零。node fixtures/crowd-benchmark.mjs 1000 24 0 12 及末两参数 1 12，原/新算法同预算预热 2 轮后各 12 个样本，含编码、不含收包渲染，平均每轮 2,320,921 字节相同。P50 880.75 → 106.05ms，P95 1102.31 → 375.17ms，结束进程常驻 570,527,744 → 259,862,528 字节。另一次 32 轮批处理 P50 106.48、P95 142.40ms。有长尾，未达千人稳态验收。下一步集中上线退场、分区和实际套接字复验。

## S3/S5 · LIFE-10、MASS-04/09/10 高频登录与清理 · 16:22 UTC

接续 03f54153。src/worker.mjs 在私有区域对象用 16ms 窗口合并同批成员进出后的可见性重算。src/region.mjs 仍立即注销旧连接，客户端收到首帧前禁止发送动作。最后一人离开清理待发任务。业务回执及撤权不进合并队列。撤掉 membership 参数恢复原逐次首帧。

本目录 CITY_NATIONAL=1 node --test --test-isolation=none test/{region,plaza,pressure,membership,channel}.test.mjs 17/17。1,000 人同轮握手仅一次重算，每人计到另外 999 人。Node 内存协议首轮含序列化及测试接收端解析 268.25ms。500 人同时离场另 1 人替换旧设备，余下每人 499 人，最终队列和连接清零。300 次无效握手未额外触发重算。配置 MINIFLARE_PACKAGE 和 XLRT_REAL=1，运行同参数 test/worker.test.mjs 1/1，两区真实 WebSocketPair、原登录离线访客，6 次授权读、正式写 0。隔离脚本 19,362 字节，SHA-256 9a3a7f9c7e0f6eaa22e57eaf7b7bdfa4cd5141f5daf148341ea2d6484e892e6b。未将 1,000 个内存连接作为真实 WS 测试。下一步同区长稳与正常、弱网分档。

## S5 · LIFE-01/04/09/10、MASS-04/10 回环协议短测 · 16:29 UTC

接续 0c2ead87。fixtures/load/ 在 127.0.0.1 运行独立客户端线程、真实 WS、Region、Channel、步行与驾驶步进、原加速与步速、条件写入内存 SQLite。合成身份、路面、班次和 NPC 落点。测试时间为同进程 performance.timeOrigin + performance.now()。按方向变化测到对端采纳耗时，没有计入渲染。每个连接的双向延迟保持帧顺序，弱网模式以重传等待模拟丢失。新增批量同步步进与受控本地实体注入。回退可关闭批处理并继续原通道。

第一次 2 人 24 秒切换期 1 端无效包断开。核实延后首帧与换区竞争，Handoff 拒绝首帧前移交，注入器保持同方向先后，原回执和业务不变。配置 MINIFLARE_PACKAGE、CITY_NATIONAL=1，node --test --test-isolation=none test/{membership,handoff,region,step,channel}.test.mjs 22/22。node fixtures/load/run.mjs spread 2 18 /tmp/xlrt_ws2b.json，60ms ±10ms 2 人全部恢复，2 次正式模拟移交、2 次断线，0 身份冲突、0 计数差、0 待重建、0 残留。步行 100/111ms，驾驶 82/110ms（中位/P95），NPC 段步行 P95 208ms 和换区期间 1 次转向未见仍须追查。非 5 分钟冒烟或 30 分钟容量通过结论。下一步分级增压。

## S5 · 首帧顺序与步行分批 · 16:40 UTC

接续 c9696b59。千人分散 72 秒首轮 999 人恢复，一名用户在切换驾驶角色时先收到换区消息。测试宿主现在等首帧发出后才送该消息，尚未建基线则走关闭重连。增加按阶段与握手状态区分的重置统计，各区峰值取最大。步行区将发布对齐至错开的 100ms 时钟，保留 10ms 碰撞、租约及跨格边界，单次观察只复制一次角色，客户端发送分散，同步断网不变。

中途复测分散千人 1,000/1,000 恢复，无人数差、双控或残留。仍有 2 次握手超时，步行 101/194ms，中位及 P95。50 人、200 人同区短测分别为 100/111、101/115ms。此后又减少了位置复制和输入同峰，尚待当前提交 5 分钟冒烟与稳态实测。隔离协议吞吐不代表远端实际渲染。测试 node --test --test-isolation=none test/{step,interpolation,channel,gateway,region,interest,pressure,handoff,checkpoints,position,constraints,assembly,subscriptions,receipts,transit,bus-owner,driving,venue,workplace,response,routine-feed,traffic,plaza,membership}.test.mjs 83/83，含未跨界快照、10ms 积分与临界交接。

## S5 · LIFE-10 场景转向核对 · 16:48 UTC

接续 f67d8d5e。前版分散两人 300 秒换区段有 18 次转向未被观察到。脚本跨格平移请求按人错峰，把两名相互观察者分隔一整格，最长 12.5 秒超过 200 米。该结果保留，不能认定全部为丢包或全部为离开范围。现在按对错峰，每人仍有自己的所有权交接。对端须有不早于动作的权威帧，逐次分为已观察、发出时不可见、本人重置、测量截止、可见时被下一次转向取代。所有分项之和必须等于发出次数，最后的未决也不能丢弃。

本目录 node fixtures/load/run.mjs spread 2 48 /tmp/xlrt_ws2c.json，RTT 60ms 注入。54 次转向全部观察到，其中换区段 12/12，对端协议 P95 162ms，两个客户端均恢复。仅为隔离短测。旧版五分钟矩阵按原提交继续采样，新版另做弱网和稳态，连续实际路径由 MASS-03 专项验证。

## S5 · 热点成员次序 · 16:53 UTC

接续 24a0457b。密集区域每轮只对同一份旧名单建立一次新旧序号对应表，稳定名单直接沿用，成员离开、插入或换位按别名复核。权限、优先级、距离档和结果列表仍按观察者计算，旧时钟的表不进入下一轮。减少同轮重复查找，不减少显示人数或跳过可见性判断。

本目录 node --test --test-isolation=none test/{interest,membership,plaza}.test.mjs 11/11。含 1,000 人首帧、半数退出、稳定和同长度换人、85 轮参考投影逐项比对、不同观察者的优先对象和档位隔离。未用此项单测推断千人网络性能。

## S5 · LIFE-04/10 驾驶暂停恢复 · 16:55 UTC

接续 2cc8618d。f67d8d5e 的 200 人分散冒烟在驾驶段从 200 降到 164，换区未恢复。用 310ms 受控停顿复现一个顺序缺陷。跨过原有 250ms 时限，若控制包比定时检查更早到达，原来会被当成资格拒绝并永久停连。现在两条路径均释放旧会话，丢弃过期操作，回到原所有者重新授权。真正失去驾驶资格仍拒绝，未放宽时限。增加每段服务器间隔分布以及车辆超时、刹车和步数统计。尚未将所有异常归因于这一处。

本目录 node --test --test-isolation=none test/{region,driving,channel,step,pressure}.test.mjs 25/25。停顿后输入优先、定时器优先、先撤权、重连不重放油门均覆盖。下一步核对旧矩阵关闭原因并重复新版负载。

## S5 · LIFE-01/10、MASS-04、RT-05/08 回执核对 · 16:58 UTC

接续 769d8f0d。通过原 Region 的可选扩展检查既有操作，客户端只送请求号、连接代次和已收帧号。接线方按登录、世界、生命代次和原命令查权威回执。重复查询合并，最多同时 4 个，超时保持待核对，连接结束取消。不得传账号、资产或交易内容，也不能在该接口提交或重做交易。未接线默认关闭。

本目录 node --test --test-isolation=none test/{receipt-watch,receipts,region,channel,pressure}.test.mjs 20/20。R849 原 HTTP 购买后丢回复，重连仅核对原回执，数据库 1 张、库存减 1。别的用户、伪造字段、无效版本、超时、换代旧查询、压力与重复核对均覆盖。下一步接入两套混合负载，记录另一城的交易及待核对数。

## S5 · 两种混合负载的原交易对照 · 16:59 UTC

接续 8ffa21e9。按日常 150 名购物者、大型活动 50 名附近购物者加另外城市 100 人选取购物账号，不另增加在线人数。原 R849 world63OwnerEntry、隔离游客、内存数据库、原报价、库存、回执和银行扣款。测试初始化后读写单列，读数是返回行，写数是 SQLite total_changes 增量，含原业务触发器及初始化后的首次业务成本，不能当作线上 D1 计费。

本目录 node --test --test-isolation=none test/{load-commerce,receipt-watch}.test.mjs 4/4。各组 2 笔成功、2 次重发、2 次原号核对，共扣原计价 30；大型活动组在两个不同城市各成交一次。每组统计 46 次读、32,835 返回行、4,694 变更行。非千人持续吞吐。接下来把原请求与有界回执查询接入并发测量。

## S5 · 混合负载交易首测 · 17:06 UTC

接续 ed8553d5。原 HTTP 交易与移动通道分线程，回环请求仅接受该组临时身份。付款命令仍由 R849 服务处理。WS 只核对原回执。按下单阶段和同城、异城统计未决、重读、恢复、重复消息和延迟，约每七次压掉一条首次回复。接线调试期间另有全国核算争用同一 4 核配额。

运行 node fixtures/load/run.mjs daily 1000 42 /tmp/xlrt_mixDaily1.json，92 次全部核对，13 条压掉的回复全部找回，200 次驾驶超时后最终 1,000 在线。期间步行 P95 194ms，未过。gathering 1000 48 /tmp/xlrt_mixGather1.json 同城 32、异城 68 笔全部结清，重复查询回复 3，误投 0。650 人同时入场时握手严重超时，末尾仅 956 人在线、期间交易 P95 超过 6 秒，不通过。两轮仅部分角色已接业务。下一步活动分批交接和实际角色适配，保留原同时迁移压力记录。

## S5 · MASS-01/03/09/10 进退场对照 · 17:13 UTC

接续 ebb9c07f。原 48 秒临时千人集会把 500 人和 150 名旁观者同时切区，结束仅 956 人在线，1,284 次超时，两地 100 笔小额结算完成。压力结果未通过，未改动原记录。补上结伴入场、疏散与同一时刻切区两种输入，均保留平台期 650 人。断开尚未完成握手的旧连接。常规广播合并已排队的成员更新，记录到场、离场、单批峰值和未释放连接。直方图在 6 秒以上按 100 毫秒向上取整，末桶报实际最大值，避免把长尾裁成 6 秒。

node --test --test-isolation=none test/{membership,load-wave,channel,driving,load-commerce}.test.mjs 16/16。含 6 秒至 30 分钟四种时长、跳帧、聚散和超长延迟。加载驱动的同刻对照用 XLRT_STORM=1。待重新跑实际 WS 压力。仍为隔离地面，原活动业务只读对接，未声称容量达标。

## S5 · MASS-03/04/10 公共街面计数 · 17:19 UTC

接续 2c793c54。60 秒千人结伴聚散已验证原方案仍有瓶颈，650 人各进出一次，超时 1,317 次，收尾 916 人在线。两地 132 笔结算完成，核对无重复扣款。另测 f67d8d5e 千人单热点，结束客户端 627 人在线，服务端 644 个视野与收尾人数不符。两项都未通过。

增加仅供原入口显式指定同一公开可见范围的空间批次。必须为同世界、同版本、同街面、全部通过许可且最远一对在 200 米内。乘客、重复车籍、私人区域、非共用可见性继续逐视角过滤。每次广播重建，途中退出立即废弃共享计数。先保留全部直接互动，再保留最近面孔，其余继续以 10 米格计数，准入、活动字段和会话权限独立。

node --test --test-isolation=none test/{public-floor,region,plaza,interest,pressure,membership,load-wave}.test.mjs 25/25。千人单轮计数与投影 35.8ms，千个视野各有 999 人，含同点百名直接互动零装饰预算和中途退出。此为内存测试。待重测网络。

## S5 · MASS-01/04 握手排队定位 · 17:24 UTC

接续 948ea821。公共街面短测 60 秒，最终 987 人在线，仍有 1,002 次握手超时。增加客户端 TCP、WebSocket、首帧、超时阶段及峰值在途数和服务端升级前后计时，按同一进程毫秒时钟对齐。只记录汇总，无会话或身份字段。

node fixtures/load/run.mjs gathering 1000 45 "$OUT" 60 0 两次对照。首轮活动期 TCP P95 6ms，全程服务端处理升级前 P95 3,236ms，接纳本身 P95 1ms，已打开后的首帧 P95 246ms。169 次超时。改为每次计算后留出 7ms 处理 I/O 的试验超时仍有 308 次，两个样本最后都恢复到千人，但结论为未达标。保留所有晚帧和超时，不放宽三秒门槛。下一步让原入口在权威移交确认后可选复用物理连接，保持代次切换、授权、全帧恢复和故障重连。

## S5 · RT-09 / MASS-01/04 连续交接 · 17:26 UTC

接续 64ba9a77。可选网关适配仅在原权威提交成功、源已失去写权限、目标身份和租约独立通过后复用物理连接。原区域立即移除成员。客户端清理旧视野，按原协议 resume 后等目标新代次全帧，期间不收新输入。旧的在途位置只计数，不得重放。身份不符、未确认、超时、非法目标、超速和队列饱和均可断开。入口未开启，正式连接仍归唯一入口方决定。隔离比较可用 XLRT_RETAIN=0 回到断开再连路径。

node --test --test-isolation=none test/{route,handoff,region,channel,public-floor}.test.mjs 21/21。node fixtures/load/run.mjs gathering 1000 45 "$OUT" 60 0，650 人入场及疏散共 1,300 次复用成功，旧输入 650 次被隔离。0 次握手超时，结束 1,000 人在线，无人数误差、双主或未释放连接。98 笔交易全部结清。交通时钟迟到触发 439 次重连，活动时步行 P95 182ms，驾驶中位 112ms，输入到对端数据 P95 305ms。短测仍未达标，未测成浏览器画面。下一步处理交通调度和同时聚散。

## S5 · LIFE-03 / MASS-07 交通迟到恢复 · 17:35 UTC

接续 2178c988。迟到超出 250ms 时无补跑、无自动沿用油门。接入可选交通方即时重新确认帧，车辆、座位修订、世界、车权、帧号与当前时间均需通过。未提供确认帧或授权失败，沿用 unavailable 后重新验证。仅隔离路面测试方可给出原地静止样本，未接手车辆、停车和行驶结算。每次迟到和原通道恢复分别计数，仍保留实际有效位置更新长尾。

node --test --test-isolation=none test/{driving,route,channel,region,handoff}.test.mjs 24/24。输入先于定时器和定时器先到均核查，覆盖失权、已换车、旧帧和无适配器。待用新快照跑千人聚散、同街区、热点和弱网。

## S5 · 七组首轮及四组分散复测 · 17:51 UTC

接续 9ee1511e。[逐轮结果和原数据](evidence/load/REPORT.md)。f67d8d5e 保留 7 组各五分钟，包括驾驶迟到误拒、握手超时和千人热点 644 个收尾视野误差。2c793c54 在 2、50、200、1000 人分散组均恢复全部连接，结束人数差、双主、未决重建和残留均为零。千人步行中位 100ms、P95 137ms，驾驶中位 84ms，普通检查点 26.453 行/秒。混合驾驶时步行 P95 182ms，仍有 73 次超时和 140 次迟到重连，未过全阶段。进程资源与其他任务共享，不能严格归因。此处对端时延为协议接收，画面见 S2 双浏览器。

node --test --test-isolation=none test/{load-summary,load-wave,route,driving}.test.mjs 14/14，含不完整计数、样本异常和隐私字段拒绝。待归档同街区及热点、30 分钟稳态和两套主混合。前条普通驾驶适配按 LIFE-04 及 MASS-07 交叉核对，LIFE-03 单列公共交通。

## S5 · 热点分级五分钟复测归档 · 17:58 UTC

接续 68aea842。只归档独立同步任务书第 145 行已运行的热点对照。对应 LIFE-01、LIFE-10、MASS-03 及 MASS-10 相关容量前置项。9ee1511e 固定副本，50、200、1000 人每组 300 秒。[原始记录和复读方法](evidence/load/REPORT.md)。千人热点启动与主动重连共 2,000 次建连，0 超时，1,400 次换区复用连接。未发现收尾视野差异、多重归属及资源残留。纯步行 P95 217ms、对端收到 P95 388ms 超出要求。200 人仍有超限，未通过整体性能验收。全部使用本地合成授权，未改交通业务。

CITY_NATIONAL=1 node --test --test-isolation=none test/load-summary.test.mjs 4/4。涵盖两轮共 14 个归档及损坏反例。下一步分离广播和队列瓶颈，按已启用的稳态工况分别核验。未接正式服。

## S5 · LIFE-01、MASS-01/02/04 热点筛选 · 19:10 UTC

接续 17bbd89f。核对原 #1420、修订规格 a823e200、#29、#32 最新 8161193927 及远端 R850 df9f7d64。没有新增同号 PR。原联调基线与授权边界保持，R850 最新载具、临时恢复和地图变化需按接口另做对照。原 9ee1511e 的 54 秒千人热点 CPU 诊断中，主线程非空闲采样的最大开销集中在筛选、分组与发送。此诊断引入分析器开销，步行 P95 199ms，结束在线仅 781，不能替代五分钟试验。

src/public-floor.mjs 把同一轮内已核准的坐标连续存储，先取全部直接互动，再用保留偏好计算最优可达距离。只有严格落在候选队尾之后才跳过比较。仍按原别名排序、十米范围与可见范围计数。关闭或非共用视野保留逐人校验，不跨轮复用视角。test/public-floor.test.mjs 以 1,000 人、18 帧、34 个视角和 6 种预算逐个对比穷举，含同坐标、优先级及授权撤销。

CITY_NATIONAL=1 node --test --test-isolation=none test/{public-floor,plaza,interest,region,pressure}.test.mjs 21/21。另验 test/subscriptions.test.mjs 所在组合 23/23，500 人转向、暂停、2,000 次换区和 5 次重连，38 订阅全部释放。无业务或共享入口修改。下一步减少热点重复分组与消息体积并实测回环，原稳态继续保留。

## S5 · MASS-01/02/04/09 人群显示与压缩 · 19:12 UTC

接续 f916702d。该提交千人热点 60 秒的私有回环短测，纯步行 P50/P95 为 102/156ms，驾驶中位 108ms，换区步行 P95 206ms，62 次超时。收尾 1,000 在线，双主、人数差与残留为 0。各阶段没有全部达到门槛。

src/{public-floor,interest,density}.mjs 与 fixtures/load/host.mjs 增加原区域可选的匿名合格计数。显式启用 mergeTiles 的公开街面到 320 人起将 10 米人群格合为 20 米，低于 192 人退出。两档保留同一批近身角色、10 米近场索引、全部直接互动及其优先级，计数扣除本人和所有独立人物。场地非共用、乘客、跨代、不同房间、撤权与中途离开均退回逐人过滤。没有变更协议字段、业务人数、命中、通行或正式服务。关闭该选项可回到原格。

CITY_NATIONAL=1 node --test --test-isolation=none test/{public-floor,plaza,interest,region,pressure}.test.mjs 22/22，含八次不同人数的双向切换，每格人数和方向核对。XLRT_REAL=1 下原 test/map-crowd.test.mjs Chromium 1/1，原合成画布的千人、300 人及散场复验，未作为新档的千连接证据。下一步对照同一档位的广播耗时、下行量、峰值与握手超时。

## S5 · LIFE-02/10、MASS-04/08/10 跨城对照与稳态 · 19:15 UTC

接续 8621fb1c。[混合样本](evidence/load/MIXED.md)保留原 ed8553d5 短测。日常 92 笔、聚集 100 笔均有原银行与库存核验。聚集时 22 次 HTTP 未正常返回，另收到 3 次重复核对回复。同城 32 笔和异城 68 笔分别核对，异城步行 P95 449ms，不能认定热点不影响其他城市。fixtures/load/summary.mjs 对四个阶段分别核验订单、收款、扣款、库存、恢复、其他城市和人数。不可核对或私密输入拒绝归档。

[2 人分散 30 分钟](evidence/load/REPORT.md#分散稳态)为原 9ee1511e 完整回环，保留原短号和摘要，462 个文件与该提交逐项一致。全员步行 P95 109ms，转向到配对客户端 P95 162ms，未记录画面，0 超时，结束 2 人在线，无残留。node --test --test-isolation=none test/load-summary.test.mjs 6/6，含缺单、错账、错投、未决和来源反例。程序与业务接线没有改动，可移除本次验证工具回退。下一步收集 50/200 人稳态与 8621fb1c 三份 5 分钟样本。

## S5 · LIFE-01/09/10、MASS-04/09/10 千人热点五分钟 · 19:18 UTC

接续 5ff60d53。固定 8621fb1c 运行 node fixtures/load/run.mjs hot 1000 300 "$OUT" 60 0。与此前同规模记录对比，纯步行 P95 从 217 降至 121ms，转向输入到对端数据 P95 从 388 降至 217ms。五阶段步行最大 P95 为换区 177ms，驾驶中位 73ms。普通位置每秒写 27.077 行，驾驶另计。2,000 次连接，超时、双写、收尾视野差及残留均为 0。重连 P95 由 329 增至 902ms，80 次方向变化未在下一次转向前观察到。[逐阶段实测及限制](evidence/load/REPORT.md#千人热点公开街面复测)。

node --test --test-isolation=none test/load-summary.test.mjs 7/7。只归档实测，未开正式服务。端到端画面、长时运行及其他城市保护仍须分开验收。下一步原双浏览器注入网络观测。

## S5 · LIFE-01/10 双端实际画面与时钟误差 · 19:19 UTC

接续 cdc9a32c。抽取原 fixtures/load/clients.mjs 的单向有序抖动和重传试验为 fixtures/load/transport.mjs。fixtures/{map-channel,map-walk}.mjs 及 test/{map-walk,load-wave}.test.mjs 共用相同链路和计数器。未修改正式网络、控制规则或现场账号。按原环境 XLRT_WALK_NETWORK=normal XLRT_REAL=1 node --test --test-isolation=none test/map-walk.test.mjs 双端 1/1。node --test --test-isolation=none test/{load-wave,channel,interpolation}.test.mjs 11/11。

[首次 RTT 60ms 实测](evidence/NETWORK.md)输入到画面 P95 270.59ms，按键到画面 P95 304.35ms，要求未满足。301 个原地图子步一致，失焦松手，停步后两端位置偏差 0，断开后一次新建连恢复。未注入时工具按原测试执行。下一步检查长时间静止后的本人首帧和近场首次位置，保留原失败样本。

## S2/S5 · LIFE-01/10、RT-03 静止后操作反馈 · 19:22 UTC

接续 ea3c3822。两个新反例复现了静止时间超过 720 毫秒后新按键也被阻挡、首次新方向必须等完 100 毫秒的问题。src/interpolation.mjs 仅允许已确认的静止点预测新按键。src/step.mjs 增加显式 promptStart 以便近场首个子步完成时发布。首次对所有场景提前处理会破坏低频区域以 10Hz 运行的既有断言，已将该项限定到 fixtures/terrain.mjs 的原地图联合试验。未改变移动总量、区域分组频率、碰撞和权限，原服务仍可关闭实时显示。

[正常与首组弱网](evidence/NETWORK.md)各 6 个动作。正常 60ms 的按键至对端画面 P95 由 304.35 降至 265.97ms，输入生成至对端画面 P95 降至 236.53ms。150ms 丢包 1% 组为 345.71 / 304.47ms。每次含一次断线，新代次恢复且停步偏差和未决数为零。XLRT_REAL=1 下试验变量 XLRT_WALK_NETWORK=normal、150-1 的 test/map-walk.test.mjs 各 1/1。test/{interpolation,step,channel,region,load-wave,map-network-evidence}.test.mjs 27/27。待补 150ms 丢包 3% 和 300ms 两组。

## S5 · LIFE-05、MASS-01/02/04/05/09 逐端人数与权限检查 · 19:25 UTC

接续 6ed02cf7。原回环测试仅比较全局收尾数字和每阶段可见人数峰值，漏掉了静止者收到的最后视野。fixtures/load/{audience,clients,host,summary}.mjs 在两套混合负载中按既定角色及地理分组独立检查每个连接。活动期间 500 名队员中的直接互动标志和旁观者分开，不能从接近推断报名。只统计投影数、匿名合计、错差、越区、标志、掉线和重复。入散场的分批切换及额外一秒传输缓冲单报过渡次数，结束后无条件再核验全部连接，包含无新位置包的观察者。原热区协议与业务系统均未改动。

CITY_NATIONAL=1 node --test --test-isolation=none test/{load-audience,load-summary,load-wave,public-floor}.test.mjs 17/17。合成受控视野覆盖每阶段 1,000 份，注入外来别名、错层、漏数、重影、串组及未重连均能标记。前批 8621fb1c 无逐端采样，继续按原证据解读。待在后续混合测试实测此项，退回前一测试版本不影响正式服务。

## S2/S5 · LIFE-02/03、MASS-07 车辆画面通知 · 19:30 UTC

接续 f367c39c。刚好在广播前到达的输入可能已经推进原交通方帧号，随后定时器距离上次处理只有几毫秒，漏报这一轮变更。test/driving.test.mjs 在 39、78 毫秒收到两次输入，第 80 毫秒原实现返回 false，已复现。src/driving.mjs 合并两次获批变化供下一轮广播，重复的定时器和未改变的帧均不重复发出。未加物理子步、控制权、交通结算或共享入口。

CITY_NATIONAL=1 node --test --test-isolation=none test/{driving,route,region,channel,load-wave,load-audience}.test.mjs 25/25，覆盖两档预算。可退回上一通知逻辑。下一步带逐端审计复跑千人混合测试，车辆显示间隔与业务效果待独立核验。

## S5 · LIFE-01/10 四档弱网双端实测 · 19:31 UTC

接续 492adc13。沿用 f367c39c 时的 R849 构建和原步行验证。在 test/map-walk.test.mjs 新增原 HTTP 和打包摘要。XLRT_REAL=1 加 XLRT_WALK_NETWORK=150-3、300-1、300-3 的 node --test --test-isolation=none test/map-walk.test.mjs 各 1/1，归档 test/map-network-evidence.test.mjs 6/6。结合已交 150-1 共四档弱网。每档各 6 次按键、301 个地图子步和一次断开恢复。按键到对端画面 P95 依次为 345.71、366.89、505.05、501.38 毫秒，恢复后位置偏差及未决输入为零。新增三组原位置 HTTP 共 104 个请求，110 行变更。样本与时钟误差见[网络报告](evidence/NETWORK.md)。未降低旧链路频率。下一步分开核对两套千人混合实测。

## S5 · LIFE-02/04、MASS-03/08/09 两套千人混合负载 · 19:32 UTC

接续 536fb554。[分阶段数据](evidence/load/MIXED.md)及 mixed-five.json.gz 来自 8621fb1c。原命令 node fixtures/load/run.mjs daily 1000 300 和 gathering 1000 300 各一次，RTT 60ms。333 笔购买原回执均结清，其中 46 笔模拟成功响应丢失并按号核对。大型活动 650 人入场、650 人离开，最大批次 6，其他城市 112 笔付款结清。原普通位置写入折合 10.14 和 25.543 行/秒。两组在线各 1,000 人，关闭后无残留。

散场步行及转向数据 P95 188 和 356 毫秒，活动期间车辆中位 103 毫秒，未达到门槛。非绘制时延。node --test --test-isolation=none test/{load-summary,load-audience,load-wave}.test.mjs 13/13。此次归档不改变运行逻辑。下一步核对原分散 50 人稳态和 492adc13 修复后的逐人抽检。

## S5 · 分散 50 人稳态 · 19:33 UTC

接续 7bf2816d。9ee1511e 原副本 462 个文件逐一核实。node fixtures/load/run.mjs spread 50 1800 完整六阶段，50 人重连后全数在线，交接 70 次，步行更新 P95 为 111 毫秒，混合驾驶期间步行 P95 为 165 毫秒，车辆更新中位数 80 毫秒，10 次重取帧。0 超时、0 所有权冲突、0 残留，普通位置每秒 0.974 行。4 次步行转向仍在途时阶段已截止，未当作成功。原试验未覆盖真实画面。更新 [REPORT](evidence/load/REPORT.md) 和 steady-spread.json.gz，node --test --test-isolation=none test/load-summary.test.mjs 8/8。无运行时改动。下一步核对逐人抽检中混合负载各阶段归属及延迟。

## S5 · LIFE-01/02/04/05、MASS-03/04/08/09 两组逐端复测 · 19:42 UTC

接续 630ecc7e。按站长要求只完成在测项和最后 20 分钟日常复测，归档后暂停开发。仅更新[两组混合报告](evidence/load/MIXED.md)及 mixed-audit.json.gz。两次 node fixtures/load/run.mjs 分别传 daily 1000 300 和 gathering 1000 300，使用同一 492adc135585ca3ba2484491514b856197c5429a 副本。已用原 summary.mjs 的 pack、rows 和 mix 解包比对原记录与报告，2/2 一致。

两组持续在线各 1,000 人，合计 334 笔原服务购物全部结清，逐端有效抽检 568,000 次，人数偏差和越权标识均为零。进退场窗口另列 31 轮。活动期间步行更新 P95 为 160 毫秒，车辆更新中位数 99 毫秒、P95 为 144 毫秒。日常和活动分别有 23 与 87 次转向在下一次转向前未观测到，活动组重取车辆帧 868 次。以上限于协议与隔离业务抽样。未改运行代码、开关和正式数据。下一步归档两人协议弱网结果。

## S5 · LIFE-01/10 四档弱网协议复测 · 19:46 UTC

接续 95ca2dd1。仅追加 [REPORT](evidence/load/REPORT.md) 及 weak-spread.json.gz。f367c39c 上 node fixtures/load/run.mjs spread 2 300 四组，RTT 150 与 300 毫秒分别注入 1% 和 3% 丢包。原 summary.mjs 解包对比源记录及表格，4/4 一致。8 次断线均恢复，按毫秒上取整为 495 至 699 毫秒，24 次移交无所有权冲突，关闭后无残留。

弱网转向到对端数据 P95 依次为 357、344、409、630 毫秒。300 毫秒 RTT 两组合计有 4 次在下一次转向前未观察到。原双浏览器结果、协议到达与正常组分别列出。未改开关和业务代码。下一步仅等待 20 分钟千人日常复测完成，核实并归档，暂停开发。

## S5 · 已按站长指示停止长测并暂停开发 · 19:55 UTC

接续 9c1c9c0d。2026 年 12 月 28 日 19:55:16 UTC 主动停止最后的千人日常回环进程，退出码 143。已核实本组压测进程全部结束。仅归档[提前停止的采样](evidence/load/MIXED.md)，运行版本 492adc13，原命令 node fixtures/load/run.mjs daily 1000 1200，约 16 分 15 秒后停止。已逐行核实第 30 至 960 秒连续 32 次采样各 1,000 人在线。未生成最终汇总，整轮对账、时延和散场清理未验收。不将此前中止的其他时长、分散 200 人或热点 50 人的局部采样计算为完整稳态。200 人热点长测未启动。

原 PR #1420 保持 Draft。未变更业务源码、生产设置或正式资产。已验证的五分钟混合试验及双端弱网独立保留。长测、其余联合验收及上线仍未完成。下一步等待站长明确恢复指令，不自动续跑。

## RT-01/04/05 · 按站长要求上传未测试草稿

原样保留 src/action-input.mjs 客户端动作输入草稿。尚未接入正式入口、联调或测试。此前复测不含该文件。开发继续暂停。

## 追加本地练习构建与测试档案

[离线复现材料](evidence/offline-replay/README.md)含地图构建、依赖锁、脱敏日志及原始测量。仅归档，未重启长测，开发仍暂停。

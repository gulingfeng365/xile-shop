# 私有票务接口与隔离验证

依赖 #305 d80fcb8 的 world63_bus_board_evidence 和实车场景。仅供隔离环境联调。未挂载 Worker，未在正式 D1 注册线路、企业或收款户。world63-ticket-ledger.sql 是隔离建表脚本，不能直接覆盖旧表或充当生产迁移。

## 服务边界

场景所有者用 serverCityFleet(config) 建立受信车队，向 createWorld63TicketService({fleet,db,verifyAdminDuty}) 传入同一车队和 env.XILE_DB。verifyAdminDuty 是可选的服务端职责核验器，按 env、主体（uid、cid、worldEpoch、version）、grant_id、动作核对。未提供时只认可企业现有所有者、高管与审批名单。提案、审批由不同身份执行。超级管理员身份不能靠客户端传入，也不能用外观权限推断。营业公司来自 society_world.enterprises，授权来源是独立登记的 bus_route_operators。收款使用已经批准的该运营方专用 bank_accounts 账户。

接口只接受同源 HTTPS POST、application/json、最多 512 字节。服务端从既有登录会话核验角色、世代、纪元、权限与时钟。线路 line 形如 apricot-city-v2/7，区段 route 与 sequence 取 #305 当前候车状态的 route 和 seq。

| op | 其他字段 | 行为 |
| --- | --- | --- |
| propose | line、amount | 提案。市内基准价 1 联邦币仍须审批。复用企业 1–200 整数范围 |
| approve | line、proposal | 核验在任提案人和独立审批人，按线路增加不可变版本 |
| quote | route、sequence | 核验本人候车记录，返回 offer、金额、站点与 expiresMotionMs。无占座或扣款 |
| confirm | route、sequence、offer | 在报价有效期内核验实车、车门、脚点和空位。过期或已改价须重新报价。无车时需乘客再次主动确认 |

报价从签发起 30 个运动秒内有效，到期边界拒绝。世界时钟版本、路线、世代或候车序号变化后需重新查询。确认时按 #305 的连续快照检查停稳、开门、合法座位和脚点。只有新增车票与银行借贷、世界版本、座位、脚点共同提交后才返回 issued。相同 offer 重放只返回既有回执，界面应通过 #305 状态查询恢复乘车或下车位置。票款、回执和实车证据独立于投诉投影。外部排班服务仍需持续提交实时场景。

## 前端

从 site/city2d-transit-ticket.js 导入 mountTransitTicket，将容器和 {endpoint,onIssued} 传入。endpoint 为挂载后的同源票务地址。每次取得 #305 状态后调用返回对象的 update(state)，退出角色或销毁场景时调用 destroy()。onIssued 只通知调用者重新读取服务端乘车状态，不产生本地凭证或自行移动角色。前端不保存账号、登录态或价格。

## 测试

CITY_NATIONAL=1 node --test development/society/world63-ticket*.test.mjs tools/city2d-bus-demand*.test.mjs

默认通过 Node 隔离银行、真实站台勘路、合成外部障碍和界面事件测试。另设 TICKET_CHROMIUM 指向已安装的 Chromium 可执行文件时，7 路购票改由 Playwright 在 360 像素宽的隔离页面执行。测试始终不访问官网。


## Current source-only restoration and regression

Original #304 ledger/service/DDL blobs restored unchanged. Existing #330 paid serial owner is reused. Exact current `database/schema.sql`, `youdan-bank.sql`, `city2d-society.sql` (society_guard and society_post), current enterprise constructor, actual R830 static map and current owner/auth source were exercised together in native SQLite in-memory with synthetic actors, bank deposits and route grant, never production. Original owner rejects free boarding; current test rejects unauthorized tariff, self-approval, repriced/expired offer, wrong actor, frozen payer/payee, insufficient funds and abort during world version update. Eight concurrent acceptance requests result in exactly one seat/ticket, two opposite receipts, deposit100→97/payee0→3 and world version exactly+1. Session rotation and new paid owner object retain original seat, offline arrival observes same vehicle, actual curb release and post-exit replay do not charge again. Native PASS, 129 ESM modules and 78 actual static map sources; see `tools/fixtures/world63-paid-owner-current-proof.json`. Native instructions use the existing packed map/authority extraction fixture pattern and `world63-paid-owner-current-native.qa.cjs` with exact source inputs including new test filename; no protected website or real credentials. Formal shared movement/scene authority, legitimate route grant and separate operator account, specialized ledger migration approval, current paid owner mounting and official real test remain missing; default closed. **No production DDL, deploy, route, binding, public permission or formal financial transaction.**

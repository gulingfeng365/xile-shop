# 私有公交试点客户端接入边界

复用 #315、#322、#323 的确认乘车状态和前后台控制面板；#324 购票控制不接入本免费试点，也不开放普通玩家付费。
入口是 site/city2d-confirmed-bus.js 的 openPrivateMotionPilot，默认返回 null。仅经批准的试点地图入口可传 enabled=true，scope 必须实时取得已经确认的当前角色 visualReturnScope。容器和 onPosition 回调均由试点入口提供。onPosition(null) 时只清除试点绘制状态/操作权限，不重置正式位置或取消真实服务器行程。该模块不自动挂载，未修改普通地图调用者。

固定使用同源 /api/world/world63/society/private-motion-pilot 及 national-63 请求头。服务端仍检查当前授权 UID、CID 和世代；客户端不提供这些可信字段、不存储或传递凭证、坐标、钟表、车门或座位。通过 read() 取得初始状态；仅服务端明确 position-not-established 后可主动 place()，服务端从现有正式出生登记校验脚点。step(direction)、wait(route) 只发送符合本试点的动作。核对按钮在候车/乘车/等待安全下车时使用 advance()；仅服务端当前确认停稳开门后可主动 boardFree()。其他状态不得自动上车。suspend()/close() 停止本地请求和显示，不擅自解除座位；恢复只重新 GET，不重播动作。新页面同样仅 GET 原座。未开404、未授权401/403立即收起，503及其他未确认响应清除可用画面/车门但保留同座复核要求。

运行：
- node --test tools/city2d-confirmed-bus.test.mjs
- CITY_NATIONAL=1 node --test development/society/world63-private-motion-client.test.mjs

第二项沿用 R348 正式登记目录哈希与真实杏花7路区段、真实区域 Owner 请求路由、内存 SQLite、受控双相时钟，以及合成外部场景（34个外部占座），验证关闭/缺绑定/非试点角色拒绝、172步及停稳上车、同一座位与车次逐时恢复、宿主关闭页面后到站证据、明确 advance 安全下车。没有操作生产账户，不能把隔离联调当成官网实测、正式场景完整、普通地图行为或全城运行证明。试点真实场景提供方、DO绑定和数据库专项授权仍是上线前置。回退仅撤下本模块、测试和文档。


## 独立部署网关（不得连接正式玩家数据）

当前地图试点仅使用同源 `/api/world/world63/isolated-motion-v1/motion`，从独占隔离 cookie `__Host-xile_isolated_session` 取得单独授权。区域 Owner 的旧 private-motion-pilot 路径仅保留给内部宿主和隔离联调，普通页面不可把旧接口成功返回或普通 visualReturnScope 当作独立试点授权。只有可信网关为独立世界绑定返回 `worldDomain: 'isolated-motion-v1'` 和服务端产生的 `pilotScope`（64位小写十六进制 HMAC）、以及合法状态或明确 409/position-not-established 后才显示入口。同一独立世界生命身份的 scope 跨刷新稳定，不能由浏览器提供 UID/CID 或自行拼装。不发送普通角色位置、钱包或身份证明。以后每次读取和动作都带 `X-Xile-Pilot-Scope` 作为身份一致性前置条件，由网关在转发前核对；这个标记本身不能作为认证。

401/403/404、成功/409 回执缺域标签或 scope 改变立即关闭试点、清除标记、停止所有未确认动作；503清除已确认画面/车门、保留原座复核，不自动重放。实际后台事件撤销本地权限；配对 visibilitychange/pageshow 只 GET 一次，旧异步回包不得复活或覆盖新试点。关闭试点只清理本地绘制和请求，不发送退出/下车/重置命令，不把脚点写回普通地图。普通地图的位置由自己的原系统保持。只有获准的独立部署和网关绑定可使这一入口出现。

`tools/city2d-private-motion-ui.test.mjs` 验证跨域/无标识拒绝、失权、切后台、旧回执、重复点击及重进；`development/society/world63-private-motion-client.test.mjs` 在真实内存 SQLite/区域 Owner 验证重复上车及下车只提交一次，UI外层标记由可信测试适配器模拟，非正式网关或官网验收。

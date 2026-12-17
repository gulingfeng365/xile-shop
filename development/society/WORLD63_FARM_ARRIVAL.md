# 正式田块的到场证据（尚无服务端签发方）

仅针对地图现有的喜乐城室外小麦示范田 `plot-ginkgo-1440`。本模块没有注册路线、写数据库、签发凭证或开放正式播种/收获。已有田块的可见样貌不是使用权。

现有数据不能证明到场：

- `site/city2d.js` 的步行、门口入室、`roomKey()` 和普通接驳 `arrive(...)` 在浏览器内更新画面及坐标。稳定地标和两张地图的对应表能指路，不能证明某玩家已经走到。
- `development/society/presence.mjs` 接收的是客户端上报的 room/x/y。登录 Cookie、最近刷新、范围上限和服务端保存这些坐标都不改变其来源。隔离农业可用来测试流程，不能据此创造正式、可售的库存。
- `site/_worker.js` 四站交通的 `transitTicket` 依据班次时刻和当前世界时间显示到达状态，不含正式地图到田块的步行记录，也不把乘客写入 63 城位置。住宅租约不是田块配额。
- 正式 `farmTrial` 仍由 `development/society/worker.mjs` 拒绝；这里没有改变后台启用条件。

后续真正存在服务端空间事件时：

1. `authorizeWorld63` 从已有会话确定 UID，`readAuthority` 读实际世界/时钟版本、时间及暂停状态。普通动作请求仅提供规范田块 ID，不提供任何可信收据。
2. 可信服务端移动记录按其实际处理的通行转移产生 stable transitionId / revision。读取器应在同一持久化快照读取该事件和人物**最新**位置转移；还须绑定正式 UID、`national-63`、稳定田块 ID、worldVersion、clockRevision、enteredAtWorldMs 和服务端制定的 validUntilWorldMs。下车、进出房间、离开田块、断线或版本更替都不得用旧事件冒充当前到场。
3. 调用 `createOfficialFarmArrivalCheck`。没有真实读取能力、时钟暂停、未知田块、过期、跨用户、旧地图和已换位置均拒绝。通过只得到 **arrival-only** 的内部结果，不能直接授权金额或库存变化，不为浏览器签发通用能力。
4. 单独核验同一 UID 在该田块的现行使用权、库存、收成版本和身份。真正执行应在同一个权威事务/CAS 中重验并消费合适的转移及权利，确保重复提交不会发放额外资产。未建设上述到场或用地服务前，不连接写入。

定向测试：

```sh
node --test development/society/world63-farm-arrival.test.mjs
CITY_NATIONAL=1 node --test development/society/world63-owner-entry.test.mjs
```

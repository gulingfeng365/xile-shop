# 全国地图本地试玩包

这是独立本机验收器，不是生产 Worker。工厂自己创建内存 SQLite，固定回环地址，拒绝外部数据库、官网账号、跨域请求和正式票务。关闭进程时销毁所有试玩数据，不访问或迁移旧玩家资料。登入 `/fixture-login` 只在本机生成独立测试会话和测试银行余额，不会给官网玩家开户、充值或创建旧档。

`/open-world` 使用 63 城地图，资源位于 `/world63-assets/`（`w63play1`）。浏览器位置和操作只发给 `/api/world/world63/society` 及其 `/presence`；旧路径一律不可用。请求还必须带新包的模式标记，标记仅隔离不同地图客户端，不替代 Cookie/同源校验，也不证明玩家真实移动。内部复用现有 Worker 的会话、规则、正式动作路径、暂停拒写和重复扣款防护，没有另写计价和物品规则。四站班表可打开，但本地工具无正式票务连接，会明确显示暂不可用。隔离农田、文稿和世界事件开关未扩大范围。

```sh
CITY_NATIONAL=1 node --test development/society/world63-play-fixture.test.mjs
CITY_NATIONAL=0 node --test development/society/world63-play-fixture.test.mjs
CITY_NATIONAL=1 node tools/world63-play-fixture-server.mjs
```

打开终端输出的回环地址登录；按 Ctrl+C 停止。用 `WORLD63_FIXTURE_PAUSED=1` 启动可人工复验暂停。服务不公开其它接口，不接受生产路由或 Cron。默认仅测试内存角色、个人背包、位置、银行余额和购物记录；不会覆盖现网或用户本地存档。

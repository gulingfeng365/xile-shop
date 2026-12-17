# 63 城官网切换 · 2026-12-17

按用户 17:27–17:31 的最新指令：取消旧版四站、不迁移旧账号，保留营业厅、身份证和选举。生产操作来自本次即时发布授权，不属于只允许隔离开发的定时任务。

- 规范入口 https://xn--fjqs1p.shop/open-world；首页和旧地图别名安装了切换路由，维持原官网账户，不再要求注册第二次。正式绑定同一个账号库及原世界时钟 Worker，没有另建一套账户。已线上验证未登录入口返回 303 到原账号页，API 无会话返回 401，发行资源 200；新账号、存款、交易重放仅在隔离环境测试，不代开生产账号。
- 先用隔离正式初始化函数生成和验证精确 28 条原子批，随后提交正式 D1。只初始化全国世界头、模拟实体和一条 0 联邦币的初始化记录。生产核验版本 1、756 个产业窗口和 3,780 个细节模拟 NPC（不是宣称这就是全国总人口），不造测试玩家、不搬旧存档。原始时刻 1802479753842、修订 1，仍暂停；显示游戏历 1995-01-01。未恢复时钟，玩法写入仍暂停。种子 SHA256 `37b6adcabfc851c5018003ec7d1c5d0f26f192a0cb6ced25528424ef4f4e0a00`。
- 生产 Worker `xile-world63-official`，上传返回 `aac64c220f494ca484d787c405ff5482`，实际包 SHA256 `5edbad561f66cfbf174bece0bc89a3c8b91a97023dfa8ae28222950327851a79`，esbuild 0.25.5 可重现。已关闭 workers.dev 及预览子域。官网营业厅、公共服务处、选举仍由原入口处理，公共页面 GET 已核验；没有代做身份证或投票操作。
- 四站规范接口（含旧 query 与尾斜线）现在 410。实际退役脚本归档于 `development/v44/transit/clock-guard-release/retired.mjs`，上传返回 `9ab641a81e8b483484f28e18b0073ec4`。不绑定 D1，不删历史票；全国地图其他交通玩法保留。
- 如地图切换需回退，只拆除本次 `xile-world63-official` 新建的 8 条入口/API/资源路由，原 Pages 与旧地图服务能力回到原路由。不要删除已初始化数据库、账号、历史选票或旧四站归档；旧四站的退役路由不随地图回退。未切换独立 3D 地图或城市实验。

```sh
ESBUILD_BIN=/path/to/esbuild sh tools/build-world63-cutover.sh /tmp/world63-release.mjs
CITY_NATIONAL=1 node tools/verify-world63-registrar-to-map.mjs /tmp/world63-release.mjs
CITY_NATIONAL=1 node --test development/society/world63-{cutover-router,auth-entry,owner-entry,personal-journal-ui,fresh-signup-bank}.test.mjs
```

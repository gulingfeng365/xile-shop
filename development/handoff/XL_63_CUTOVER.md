# 63 城官网切换检查点
2026-12-17，16:49（UTC+8）。这是 XL-FREEDOM-01 的 63 城切换子项。

- 正式已上线：官网注册一个账号即创建同 UID 的空世界存档。没有地图注册入口；不查、不迁移或删除旧账号。官网时钟原始采样与暂停状态不变；显示游戏历从 1995-01-01 开始。独立本地交通旧页已退役，原车票权威接口未动。
- 最新整合候选：[5e609c64](https://github.com/gulingfeng365/xile-shop/commit/5e609c641a66358c4d78b722fbd15c24200bc246)，基于 [eae955f](https://github.com/gulingfeng365/xile-shop/commit/eae955fdd2bee9de01ff4ce29bb029a891c17043)。未改正式入口。访客浏览器导航去账户页，API 保持拒绝匿名。官网背包只读本人原 SKU；测试购入 4、已用 1、显示 3，不能通过参数读取别人，也不扣第二份。地图内手机和街坊名册只链接原网站，不等于地图内通话/NPC 对话。3D 和独立城市实验场不合并。
- 隔离：esbuild 0.25.5 编译器目标固定全国模式，Worker 源 1866809 字节，gzip 948886 字节，源码 SHA256 ee856dbcfdde4dd2cf10ce7b1420f03a36ca749cd2a97d8deb262f9248e22d39。实际注册 Worker 签发会话 → 同隔离 SQLite → 正式形态地图通过，保留新档、不自动开户、暂停拒绝交易、无第二注册。正式初始化函数只有运维入口，不导入公开 Worker，只接受预采样且仍为暂停的同一原始时钟及修订；单批事务，不把测试数据或旧档带入。正式未执行此初始化。
- 复验：`CITY_NATIONAL=1 node --test development/society/world63-owner-entry.test.mjs development/society/world63-auth-entry.test.mjs development/society/fresh-national-world.test.mjs`，9/9。官网公开探测仍是「喜乐街区地图」，新 63 城未发布。
- 独立后续：ECO 继续实地可见庄稼和正式动作授权，CAREER 继续原站同资产预订/取消，无生产写入授权由后台接续继承。尚未具备全部试玩功能等效，尤其农业、出版、地图内通信和售票。阻塞不涉及旧账号或建筑任务。发布需能切换路由后实际验明，不恢复暂停、不假报全部发布。

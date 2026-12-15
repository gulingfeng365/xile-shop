# 理货实训

仓库模型中「平日夜班」的一局非营业练习：正式货架的规则在模拟中简化为容量 44、期初 13。12 件到货由玩家逐一归类。保存的体魄、敏捷和实务按角色工坊公式计算理货适性，决定连续可拣箱数；耗尽后真要休息才能继续。一次练习锁定开局所用数值和版本，下一轮才读取新分配。没有可领取的工资、库存、资产或账号影响，只有独立练习记录。

- Worker：`worker.mjs`、`model.mjs`、`assets.mjs`，以 `worker.mjs` 为入口，绑定 `XILE_DB`。运行 `node build.mjs` 取得模块 JSON。部署前运行仅新增练习表的 `database/migrations/stocking-practice-v1.sql`。
- 路由：`/stocking-practice*` 与 `/api/game/stocking-practice*`。后端沿用已存在的会话、玩家身份及属性；只给当前用户返回自己的练习。每次写入检查会话未过期和进度版本；失败重试不重复计数。
- 验收：`node --test development/v47/stocking-practice/stocking.test.mjs`（Node 24 SQLite）。测试同 12 箱案例中适性 80 最少休息 1 次、适性 40 最少休息 2 次，以及游客、来源、重读、旧版本和保留原余额。撤下本功能路由即可回滚；不需要删除玩家存档。

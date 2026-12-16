# 青榕区 R2 · 隔离租约迁移与存档恢复

基线 `cfa70c4` 的 GEO/MACRO/CITY 只读联调保持不变。本轮在独立模块复用现有 `society_world` 存档、实体版本检查和 `society_receipts`，把候选套号与具体建筑版本持久保存；仅允许隔离服务绑定。没有新增数据库、修改网页路由或连接生产。授权、区划及占用仍由服务端提供，测试使用显式合成证据，不将旧租约按猜测自动绑定。

通过租期保留、重开存档后去重、并行双连接抢同一套、陈旧位置拒绝、暂停中拒写、不同建筑不能覆盖原绑定、最终写入失败整批回滚（旧位置与资金不变）验证。迁居为零金额语义，原租赁扣款保留，不产生额外转账。现有码的正式 Actor、真实楼栋定位、批准的租约迁移、收费/拆建结算和浏览器入口另待核实，不在本轮隐含启用。

```sh
CITY_NATIONAL=1 node --test development/shark/housing-relocation.test.mjs development/society/shared-clock.test.mjs development/society/shark-save.test.mjs
```

回退：只舍弃此分支及临时 SQLite 测试库；不需要修改正式存档。

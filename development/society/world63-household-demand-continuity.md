# 家庭跨日消费接线

以下接口仅供获准的独立合成服务调用。当前官网候选入口、数据库结构、共享人口和地图文件保持原样。接线以现有服务端的同一版身份、存档、时钟与授权为准，客户端不可传入证明、金额或坐标。

- `readHouseholdContinuity(context, approvedHouseholdOwner)` 复用原家庭所有者的参数，返回当前成员的购物或用餐状态、出行建议及同住人数。历史统计只包含逐人明确设置 `shareConsumptionHistory=true` 且有有效 `historyFromWorldMs` 的成员，最多七个当地日。退出家庭、换代、授权到期或拒绝后重新读取。部分日单独计数。购买入包、到家用餐与门店餐饮分别核对原回执。重新打开仍按原始记录计算，不创建家庭余额。
- `planHomePastime(context, approvedHouseholdOwner)` 要求本人单独允许 `allowSoloPastime=true`，满足基础需要并按原路线回到住所。只有原走路在场记录与回程脚点一致时，才可在退休者空闲或周末给出本人的单人爱好意图。由原活动入口在操作时核对权限并执行，未执行不记完成，不自动邀请他人。
- `const compare=compileHouseholdSupply(settlements)` 在加载地区资料时编译一次。供给、人口或日历版本变化时再调用 `compare({previous,current,move},approvedHouseholdOwner)`。每个快照提供原有 `projectHouseholdStock` 的社会、门店服务区、生命周期和预算分组输入。跨区人口变化需同时带统一职业迁移的 `move.intent` 和 `move.receipt`。同日新观测替换旧预测，只有相邻两个当地日的同一区连续出现困难才标记重复短缺。缺失观察日不累计。
- 地区结果中的 `supplied` 表示当前真实营业库存可满足的模型数量。按现报价和个人预算计算的支付上限只用于拆分 `overBudget` 和 `restock`。关门与缺失服务区分别进入 `closed` 及 `unknown`。这些数字仅供上游判断补货需求。实际采购、付款、扣货、分配岗位必须由原系统另行确认。

回退时停用这三个调用即可，无目录迁移、正式存档改动或新增常驻进程。

```sh
CITY_NATIONAL=1 node --test --test-concurrency=1 development/society/world63-household-demand-{continuity,supply,pastime}.test.mjs
```

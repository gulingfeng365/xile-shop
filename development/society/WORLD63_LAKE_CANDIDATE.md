# 正式角色身份 × 可信水域推演（仅隔离候选）

本候选从开着的正式游戏时钟和现有会话取得 UID，读取同一正式存档中的角色 CID、世代、正式初始化纪元和存档版本。独立运动引擎必须已经为同一个角色、纪元、版本提供连续路径，经过实际湖面和障碍校验才会生成伤情事务提案。会话、定位点、渲染事件、两次位置上报均不是安全证明。

只有同一角色且同一世代可提案。暂停、旧世代、旧 CID、换账号、重建纪元或过程中世界变化均落空；无 CID 的旧角色不补建身份。仍用既有不死亡政策，水域不会消耗防具，不改变装备、余额或角色去向。本候选无路由，不可由前端触发，也不负责投递事务。隔离测试以正式 SQLite 事务的版本护栏演示唯一回执与竞态回滚。正式投递还需同时校验会话、角色世代、初始化纪元与时钟修订，并接入真正独立的服务端连续运动源；不得借用 presence 表。普通角色尚未建立正式 CID 的也不能放行。源码层回滚只需移除候选，不涉及迁移或生产数据。

私有证明外层与停车候选同形：{eventId, op, actor:{uid,cid,generation}, epoch:{id,at}, clockRevision, expectedVersion}。水域只接受 lake-exposure；其他业务的凭证不能互用。独立证据提供者须另外持有运动证据，不能回显查询参数来充当证明。演示存下的回执只含上述紧凑的核验字段（不含轨迹、坐标或地图定位）；它不是授权令牌，也不表示事务已提交。

以正式源码 `a8791f1` 为基准，复用共享身份读件 `a9e4ed24`（未修改）和隔离湖面验证器，运行：

```sh
CITY_NATIONAL=1 node --test development/society/world63-scene-authority.test.mjs \
  development/society/world63-lake-exposure-candidate.test.mjs \
  development/society/world63-session-lake-candidate.test.mjs
```

# 三维世界连续状态接口

## 边界

`site/world-state.js` 是建筑、居民和 NPC 在页面之间共享的客户端连续性缓存。它使用 `localStorage` 保存稳定身份和有限的语义事件，供街景、程序化室内空间和 NPC 值班台复用。账户、资产、金钱、权限和宏观城市决策仍由服务器或对应业务模块负责。

`site/world-state-bridge.js` 将现有事件总线接入缓存。

- `xile:building-entered` 记录建筑进入次数，并首次登记建筑名称、类型、街区和室内标识。
- `xile:npc-interaction` 记录 NPC 的语义话题、结果、信任变化和世界时间，并首次登记 NPC 名称与角色。
- `xile:world-state` 在本页状态变化后发布冻结快照，供 HUD 或城市渲染器订阅。

## 运行时接口

```js
const state = window.XileWorldState;
state.snapshot();
state.building('ginkgo-mart');
state.npc('NPC-148');
state.ensureBuilding({id, name, type, district, interior});
state.ensureNpc({id, name, role, district});
state.enterBuilding(id);
state.recordNpcInteraction(id, {topic, outcome, delta});
const unsubscribe = state.subscribe(snapshot => {});
```

事件、记忆和自由文本均有上限和枚举校验。快照 schema 当前为 `1`，建筑和 NPC 的 ID 在页面之间保持稳定。缓存损坏时会恢复为内置街区基线。

## 世界时钟与 Worker

`site/world-time.js` 只从 `/api/world/clock` 接收已经验证的 `worldMs/serverMs/rate` 快照，在下一次轮询前进行本地显示推进。它不会创建第二套游戏时间。连续性记录的时间戳优先使用该模块的 `worldMs`，无法同步时才使用当前浏览器时间作为离线回退。

## 页面接线顺序

需要连续性的入口按以下顺序加载脚本。

1. `world-time.js`
2. `world-state.js`
3. `world-state-bridge.js`
4. 页面业务模块

`world-handoff.js` 只传递短时的相机位置，现代三维街景支持银杏南路扩展区，兼容漫游页拒绝超出其旧边界的位置。它不承载建筑或 NPC 状态，状态由 `world-state.js` 单独持久化。

## 验证

```bash
node development/v46/world-state/test.mjs
node --test development/v46/world-state/handoff.test.mjs
```

# 路名与楼门查询

本目录只读封版地图，默认取 `rail-map`，外部核对点为 `review/stations/evidence/pin.json`。开发工具可用 `PLACES_ROOT` 和 `PLACES_PIN` 同时指定另一套制品及独立核对点。

## 游戏接入

- 客户端从 `city2d-rebuild-place-roads.js` 导入 `roadAt(session.world, [x,y])` 读脚下街道，`roadSection(segment)` 读有向行程经过的原路段，`addressOf(lot)` 读实测门牌。读不到时返回 `null`。`street` 为整街名称，`label` 含分段，`address` 和 `fullAddress` 含楼门号。`roadId` 只分组展示，寻路仍用原 `segmentId` 和楼门 ID。
- 宿主从 `city2d-rebuild-place-directory.js` 导入 `await searchPlaces(view, term, {point, limit:12})`。使用本次认证快照和宿主读取的室外位置。与原门牌结果按 `id` 去重，保留准确原名和 ID 的优先级，合计最多 12 条。按原流程从 `view.locate(id,pin)` 重读名称、聚居点和坐标后，用 `describePlace(lot,pin)` 填写 `row.place`。勿把楼名、街道别名或客户端坐标用作门号。
- 客户端从 `city2d-rebuild-place-finder.js` 导入 `streetFinder(world,term,ui.point(),ui.point)`。追加至普通找地点结果。用户仅查街道且本地有实测人行路径时，提供 `roadSide:true` 行。选择时调用 `row.point()` 重新验图、位置及完整步行路径，返回 `[x,y,name]` 或 `null`。在 `finderEntrance` 为该行禁用近似点，不能回退到车道或另一条街。

## 寻址规则

保留原主干道和原街牌。其余路名按行政区与路轴确定。沿途每 128 个路段划一个门牌段，从西向东或从北向南，左单右双，每侧每 12 米保留一个号。实测最小门面间隔 13 米。缺号不能当成空房或补发许可。同街可能有断头、河道及合并街坊，只有原寻路图能判定连通。全国远程查找建议输入市、区、路段和门号。无行政前缀的普通街名只查本区。

## 复核和回退

```sh
CITY_NATIONAL=1 node --test --test-isolation=none --test-concurrency=1 development/map-versioning/rebuild/places/*.test.mjs
CITY_NATIONAL=1 node development/map-versioning/rebuild/places/audit.mjs
```

如需回退，撤下上述挂接及新增模块，保留原搜索、导航、存档和地图。此处没有居民数据、迁移写入、权限变化或独立发布步骤。

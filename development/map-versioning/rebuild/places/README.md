# 路名与楼门查询

本目录只读封版地图，默认取 `rail-map`，外部核对点为 `review/stations/evidence/pin.json`。开发工具可用 `PLACES_ROOT` 和 `PLACES_PIN` 同时指定另一套制品及独立核对点。

## 游戏接入

- 客户端从 `city2d-rebuild-place-roads.js` 导入 `roadAt(session.world, [x,y])` 读脚下街道，`roadSection(segment)` 读有向行程经过的原路段，`addressOf(lot)` 读实测门牌。读不到时返回 `null`。`street` 为整街名称，`label` 含分段，`address` 和 `fullAddress` 含楼门号。`roadId` 只分组展示，寻路仍用原 `segmentId` 和楼门 ID。
- 宿主从 `city2d-rebuild-place-directory.js` 导入 `await searchPlaces(view, term, {point, limit:12})`。使用本次认证快照和宿主读取的室外位置。与原门牌结果按 `id` 去重，保留准确原名和 ID 的优先级，合计最多 12 条。按原流程从 `view.locate(id,pin)` 重读名称、聚居点和坐标后，用 `describePlace(lot,pin)` 填写 `row.place`。勿把楼名、街道别名或客户端坐标用作门号。
- 客户端从 `city2d-rebuild-place-finder.js` 导入 `streetFinder(world,term,ui.point(),ui.point)`。追加至普通找地点结果。用户仅查街道且本地有实测人行路径时，提供 `roadSide:true` 行。选择时调用 `row.point()` 重新验图、位置及完整步行路径，返回 `[x,y,name]` 或 `null`。在 `finderEntrance` 为该行禁用近似点，不能回退到车道或另一条街。

## 寻址规则

保留原主干道和原街牌。其余路名按行政区与路轴确定。沿途每 128 个路段划一个门牌段，从西向东或从北向南，左单右双，每侧每 12 米保留一个号。实测最小门面间隔 13 米。缺号不能当成空房或补发许可。同街可能有断头、河道及合并街坊，只有原寻路图能判定连通。全国远程查找建议输入市、区、路段和门号。无行政前缀的普通街名只查本区。

## 商务和政务入口

- `searchPlaces` 支持「商务中心」「CBD」「政务服务」「选举服务」及行政区前缀。商务结果首行为本市主中心，附圈内真实门牌。政务服务按本区距离排序。选举服务返回市级唯一入口。若搜索指定了区，入口可能在该市另一区，结果会保留真实区名。
- `row.place` 的 `kind` 可为 `business`、`municipal`、`reception`。展示 `label`、`detail`、`status` 时保留原楼名和完整地址。仅市政、社区服务返回 `links`，每个链接是 `{label,href}`。只打开站内 `/elections` 和 `/city-hall`。到场、查找或点击均不产生投票资格，不指定法定投票站。
- 客户端可按需从 `city2d-rebuild-place-centres.js` 读取 `businessCentres(pin)` 和 `businessAt(pin,point)`。只含 63 个主中心的公开摘要。政务名录留在宿主。版本不匹配时不显示旧版中心或接待信息。

每市在主城实际楼门中选址，按同一聚居点直线半径 500 米核算。圈内须有职业目录登记的单位、明确用途的办公楼及零售点或银行。优先满足三栋办公楼，继而比较按逐层设施复算的商务工位、登记单位数、配套和工位分布。工位含办公、金融、营造和传媒设施，顾客位另计。目录岗位不代表实时在岗、营业或招聘。

分级阈值为游戏内规划口径，集中在 `businessCriteria`。至少 10 栋办公楼且 1,500 个商务工位为中央商务区，至少 5 栋且 700 个工位为城市商务中心，其余为商办街区。名称和阈值不改变行政归属。只用已核封版地图生成元数据，禁止手改派生行。切换已审版本时先以相应的 `PLACES_ROOT` 和 `PLACES_PIN` 运行 `compile.mjs --write`，再独立复核。

## 复核和回退

```sh
CITY_NATIONAL=1 node development/map-versioning/rebuild/places/compile.mjs
CITY_NATIONAL=1 node --test --test-isolation=none --test-concurrency=1 development/map-versioning/rebuild/places/*.test.mjs
CITY_NATIONAL=1 node development/map-versioning/rebuild/places/audit.mjs
CITY_NATIONAL=1 node development/map-versioning/rebuild/places/visit.mjs
CITY_NATIONAL=1 node development/map-versioning/rebuild/places/retained.mjs
```

如需回退，撤下上述挂接及新增模块，保留原搜索、导航、存档和地图。此处没有居民数据、迁移写入、权限变化或独立发布步骤。

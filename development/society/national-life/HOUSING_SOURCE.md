# 给住宅分配模块的只读供给

本模块按实际街区 ID 提供本批新增住宅。现有城镇和农村住宅继续走原来的核验目录，不能将全国设计表与本批地址重复入库。分配、产权、私人交易、付款和正式人口由各自的模块负责。

## 筛选和分页

城市序号为 0 到 62。地区使用原地图行政区 ID，必须属于所选城市。

| 条件 | 含义 |
| --- | --- |
| `district` | 必填。限定一个区 |
| `locality` | `urban`、`rural` 或 `any` |
| `settlementId` | 可选。进一步限定本区聚居点 |
| `tenure` | 规划出租 `rental`、规划自有 `owned` 或 `any`。不推断住户或权属 |
| `beds` | 实际独立床位 1 至 4。默认 0 表示不限。单人户落在未配对的整套住宅时按两床查询 |
| `layoutKind` | `whole-floor-family`、`independent-studios` 或 `any` |
| `quality` | `basic`、`standard` 或 `premium`。只影响区位、楼层和面积估价 |

每页 1 至 128 套。游标绑定城市、供给版本、地区、户型与价格条件。切换条件后从首页开始。`view.at(i)` 以筛选结果为序，`view.resolve(homeId)` 只在同一筛选范围反查。底层以聚居点、户型与用途计数定位，不生成全国住户数组。估价按 30 天推演，不能转为原公寓市场的七天挂牌。

## 复核道路与户型

`inspectSupplyHome(view, map, homeId)` 读取调用方提供的地图。它检查实际门口与道路、连接点、行政区、楼高、楼层互斥、可通行户型及床位数。未建成、地块改变或道路断开时不返回可用几何。检查通过也不会把 `currentLayoutPersisted` 或 `verified` 改成真。

整层家庭住宅有 4,795,386 套，另有 3,358,680 套独立单间。相邻两间使用不同房号，共享同一个楼层互斥键。原分配模块只支持每层一个 01 房号，两个单间都保留在供给中，均不进入整层接口。

## 接入原分配模块

`housing-catalogue.mjs` 导出 `createHousingCatalogueReader`。返回函数符合 `createInitializedHouseholdHousingLink` 的 `readVerifiedHousingCatalogue(env, q)`。由服务端装配以下受信任的只读依赖。没有默认数据源，也没有玩家可调用的 HTTP 入口。

- `supply` 是上述城市供给。传入分配模块原有的世界纪元、五个来源与批次摘要、世界版本、处理时间、城市和区域。只额外接受原有住房 ID 列表，最多 16 个。
- `readCurrentMap(env, pins)` 从同一服务端快照读回原字段、`map`、`layoutRevision`、`supplyRevision`、`verified: true` 与 `authorizesWrite: false`。读取前后版本必须一致。前端地图、玩家输入和初始化推演不具备此资格。
- `readCommittedLayouts(env, query)` 返回带有相同字段和版本的已独立核验记录 `homes`，每次至多 128 套，须包含指定的新建住宅。每套必须已保存本层实际户型、门牌、区、聚居点类型和独立床位，且 `layoutSha`、`geometrySha` 分别与重新核验的室内和入户通路匹配。非市场新建房的 `legacyMarketUnit` 为 null，`nativeMarketListingExact` 为 false。不得用规划数据自行签发持久化证明。
- 如需核验既有住房，`readExisting(env, query)` 只返回原模块核实的指定地址。旧房缺失、地址替换、同层重复、整栋与单层相冲、版本变化、门牌错区等情况均返回空结果，不能换房补位。

输出只含原模块需要的核验字段。原模块随后读取当前占用、出生住房、产权、登记及租约，自己判断可否提交复核。供给不调用任何写入口。正式世界没有配置本批持久化来源，当前不会把规划住宅交给正式居民。

## 面积与快照

`building.footprintM2` 采用候选楼体的宽和进深，每米 24 个游戏单位。计算排除碰撞缓冲区。`building.grossM2` 是等截面楼体的各层合计，不能作为某套住宅的套内面积。`estimate.areaM2` 只用于估价。供给读取器不把这些字段传入分配结果。

终次读取即使版本相同，也须复核入选楼体、门牌、通路和户型。任一不符则整次查询失败。功能验证遵循官网原路径和项目权限，历史索引只供静态核对。

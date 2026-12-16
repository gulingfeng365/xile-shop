# XL-GEO-1.0-rc1 全量复核

## 基准与边界

- 复核基线：`29443bf41dfeb875bdc73ddce055bd716cdcbde9`；任务分支 `team/geo-v1`；数据状态 `candidate`，未写生产。
- 坐标：`XL-KM-SE-1`，西北原点，x 向东、y 向南，平面公里；不是经纬度。24000 地图单位/km。
- 国界：MultiPolygon，350000.000000000058 km²，bbox (0.0, 0.0, 729.0, 687.0)；大陆与两岛组成 3 个组件。
- 政区：联邦 1、州 12、市 63、区 296；372 个几何登记面积差最大 ` 0 km²`。
- 逐级闭合：76 组父子裁切；最大对称差 `5.47e-12 km²`，最大兄弟重叠面积 `7.28e-12 km²`。
- 六类聚居点共 18,138 个、人口 25,000,000；类别差额见 `settlement-class-deltas.csv`。49 座卫星城距市中心最近 `10.234505 km`、最远 `29.613621 km`。

## 土地、自然与建设筛查

- 七类全国预算与 296 区账本复算闭合，逐区逐类最大残差 `1.82e-12 km²`。`construction` 格网只记录聚居地以外的空地 `10566.772 km²`；另有 `10433.228 km²` 聚居地足迹，两者合计回到 21,000 km²。完整的 296×7差额表为 `district-land-area-deltas.csv`，全国目标对照为 `national-land-budget-deltas.csv`。
- 4 km 高程网格 21,868 点，正东/正南相邻最大高差 `1258.65 m`，跨16 km瓦片边缘最大 `906.89 m`；两项均低于 2200 m 验收限值。
- 聚居点施工筛查有 `327` 个不同点，其中采样坡度>18°有 `271`、>30°有 `115`、高程>2,000 m有 `154`；`settlement-construction-flags.csv` 列出坐标、区、市、地貌和筛查旗标。`slopeDeg` 是启发式表面值，不是工程坡度：0.5 km 有限差分绝对误差中位 `3.74°`、P90 `16.00°`、最大 `51.63°`（坐标 `422,626 km`）；完整 21,868 行见 `terrain-slope-deltas.csv`。须保持候选，不据此判施工可行。
- 农业边缘格 `91` 格、约 `287.527010 km²` 的格心没有对应 4 km terrain 行；生成器用该区格片代表点采样回退。按盐碱土、年雨量<350 mm、年均温<7°C 或采样坡度>18°筛查，得到 `7` 个需人工复核候选格（合计 `46.345 km²`），不等于已确认误配。校验器核分类互斥和面积，不核土壤、栖息地、保护区等农艺适宜性。
- 55 个地貌候选点的岩性、地形、气候、土壤与最近主线路/全陆路链距离见 `geomorphology-resource-screen.csv`；到主线路的最远直线距离 `65.974 km`，纳入乡村接驳后最远 `21.141 km`。10 个旅游产业候选点的最近铁路距离最大 `0.000000 km`，见 `tourism-candidate-access.csv`；距离不表示步行可达或设施已建。
- 两个“高山积雪保护区”仍是点，没有保护区多边形。10 km 点位筛查见 `protected-habitat-point-screen.csv`，未发现范围内施工/农业网格，但不能据此认证保护区周边安全。
- 特殊地貌样点仍是候选点而非连续资源层：喀斯特 `Z1/0` (594,634 km) 为石灰岩/1,414.57 m，丹霞 `Z2/0` (342,554 km) 为红砂岩/1,676.70 m，火山 `Z3/0` (542,202 km) 为玄武岩/1,237.64 m；冰川 `Z0/1` (434,602 km) 为2,785.77 m、-2.99°C，地形分类仍记作“高山”（高山分类阈值高于2,900 m）。详值见 `geomorphology-resource-screen.csv` 和 `terrain-and-site-review.png`；样点不是连续工程基底。

## 水文与交通

- 河网 30 条（4 主河、26 支流）、82 段；使用 `1e-9 km`（0.001 mm）边界容差复核均在国界内：`True`。精确 `covers` 对 `2` 个入海末段有浮点边界判定差异，最大端点边界距离 `7.09e-15 km`；容差复核通过。30 条下游链到海，段段下降，26 个支流按声明父河顶点汇流，河口点落国界线；5 个湖泊轴长为正。完整纵剖面为 `river-profiles.png`，逐河表为 `river-profile-and-outlet-audit.csv`。季节水量、洪泛及地下水未建模。
- 线路/接驳全量逐行表 `transport-route-audit.csv` 覆盖 632 条运输线路与 17,842 条接驳；里程、端点及陆路国界检查以 `verify.py` 为准。铁路类 128 条中 `80` 条与河流相交，跨河点坐标见 `rail-water-crossings.csv`（涉及 `80` 条路线）；35 条城市轨道中 `23` 条跨河、`3` 条采样到坡度≥19°。全铁路路线有 `21` 条的最大采样坡度≥19°，这些位置见 `coordinate-anomalies.csv`，需桥隧净空与线形工程复核。
- 重建为 `107` 条城区公交/轨道线路填入桥梁、隧道和成本字段；6 条海运/内河航运记录仍没有陆地桥隧字段。非元数据线路差异数 `0`；`transport-metadata-deltas.csv` 逐条记录基准与重建值。海上航线到 y=-10 km，现有空间索引只覆盖陆地瓦片。
- 6 个空间索引层对全部 46×43 格逐瓦片重算：0 层/瓦片不一致；完整结果为 `spatial-index-deltas.csv`。道路索引包括 632 条线路和 17,842 条接驳；国界作为单独图层，不在 `areas` 列表。
- `136,936` 个结点/折点往返坐标最大单轴误差 `0.500000` 地图单位，最大欧氏误差 `0.707107` 单位；理论各轴上界半个地图单位，即 20.833 mm 单轴、29.463 mm 欧氏误差。全局最大误差坐标见 `coordinate-anomalies.csv`。
- 18,138 个聚居点逐点归属复核差异 `0`，聚居地面几何与登记占地最大差 `0 km²`；逐点证据见 `settlement-point-assignment-audit.csv`。全部风险/人工复核坐标汇总见 `coordinate-anomalies.csv`。

## Space 接口与回归

- `development/world/space.mjs` 提供只读候选空间行、区界 GeoJSON、空间索引 tile、静态线路及 XL-KM-SE-1/map-unit 往返转换。每次查询必须由调用方传 `eventId` 和 SHARK 的 Clock 快照；本模块不生成时钟、身份、人口或交通运行状态。
- `development/world/planning.mjs` 继续作为 CITY/MACRO 规划适配器；`site/city2d-nation.js` 继续消费现有离线投影/交通数据。`Space` 不连接生产入口。
- `python tools/world/verify.py`: PASS，28698 土地单元、632 线路、17842 接驳、21868 地形点、1066 景观点、1488 瓦片；350000 km²、25000000 居民、10879469 住房单位、3374342 规划建筑。
- `node development/world/planning.mjs`: PASS，63 市档、296 宏观行、25000000 规划人口。
- `python tools/world/test_basin_check.py`: 7/7；`python tools/world/test_transport_infrastructure.py`: 1/1；`node --test development/world/space.test.mjs`: 5/5。
- `python tools/world/build.py` 由 GEO 主代理统一执行；派生结果只改 `design/world/transport-network.json` 的 107 条城区线路，其他数据重建无差异。重新运行 `verify.py` 与 `planning.mjs` 均 PASS。

## 继承分支对照与限制

- `dot/federal-territory-authoring` (`8e8c5450`) 的独有变更是公民治理/发布协调，不含 `tools/world`、`design/world`、`development/world` 或 `site/city2d-nation.js` 地理生成实现。名称中的 territory 指治理域，不可替代本次政区几何。
- `dot/intercity-planning-station-bridge` (`065d4b26`) 的独有变更是站点目录、规划器页面与测试；不含本地空间生成器或 `design/world` 线路几何。`source/corridors.json` 继续按设计档继承 `dot/intercity-game-api` 的 v0.2 目录，再由 `tools/world/transport.py` 离线重算线路。
- 规划边界、分区、中心、人口拆分、产业和施工/旅游资源都仍为候选。通过证明内部数据自洽，不证明现实海岸、真实道路、工程可行、街道接入或生产迁移已批准。

## 证据文件

- `administrative-area-deltas.csv` — 全部 372 个政区几何/登记面积差。
- `hierarchy-closure-deltas.csv` — 联邦、州、市 76 组裁切闭合、重叠与对称差。
- `district-land-area-deltas.csv` / `national-land-budget-deltas.csv` — 区级和全国七类面积差额；`construction` 的格网值加上聚居地足迹后与登记额对账。
- `settlement-construction-flags.csv` — 聚居点高坡/高程候选坐标。
- `settlement-point-assignment-audit.csv` — 18,138 个中心点、行政归属与足迹几何面积复核。
- `terrain-slope-deltas.csv` — 全量 terrain 样点储存坡度与 0.5 km 高程梯度差。
- `transport-route-audit.csv` / `transport-metadata-deltas.csv` — 全路线筛查及重建字段差。
- `rail-water-crossings.csv` — 铁路河道交点坐标与现有桥隧字段。
- `spatial-index-deltas.csv` — 六层、全部格网逐瓦片差额。
- `agriculture-edge-cells.csv` / `agriculture-suitability-review.csv` — 边缘格回退与农艺筛查候选。
- `geomorphology-resource-screen.csv` / `tourism-candidate-access.csv` / `protected-habitat-point-screen.csv` — 地貌、旅游与保护地候选点筛查。
- `coordinate-anomalies.csv` — 边界浮点点位、坡度/高程施工筛查、铁路桥水点位、农业适宜性候选和坐标往返极值。
- `world-overview.png` / `terrain-and-site-review.png` / `river-profiles.png` — 全国版图、施工/旅游筛查与河流剖面图。

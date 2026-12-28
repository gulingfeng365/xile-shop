# 既有站点真实路缘/标线接驳候选与旧地铁夹具修复
R850 df9f7d64。保持原公交站域、metro gate、地图道路几何，先用原 surveyedZebraExit / surveyedCurbExit 探查已有路缘，随后读取原 localFootwaySpan 的真实人行铺装与 pedestrianWalkingPenalty 并逐≤1单位扫原碰撞、路面、铁路隔离、市界。总站牌立柱紧邻停候点，原路缘 helper 不接受某些很短的侧移；静态候选可沿真实人行铺装的邻接方向在24世界单位（1m）未标记道路累计限额内寻找短路唇脱离，离开路面不重入，仍须动态交通核验。不可将候选入口当已搬迁，也不可将道路 lip 或静态站点测试当合法正式过街。

全国63城的63原公交位置、63原地铁门都找到至少一个原铺装路缘候选：1,487短路唇和55原路缘 helper 候选，原标线 helper 在这些门点未返回候选。严格非未标记车道的左右候选路缘之间以原 findFootPath（8单位网格，最多8组候选点对）复核，只有1城得到候选之间静态连接，62城仍未证；0城获自动换乘/正式到场批准。不能把1,487个路径尝试误当新公交站或门点；确实使用原铺装和真地图，正式动态信号、车辆、权限、接驳经营与所有原数据未改。

旧 `tools/city2d-metro-entrance-progress.test.mjs` 三个失败系旧VM夹具缺依赖：R850 `site/city2d.js:1642` 已真实声明 `let pedestrianRoadFramePending=false;`，7165 guard使用，但老夹具只抽取7162–7398。新独立 `xl-map-02-b-metro-harness.test.mjs` 复用原三测试并从真实源码提取声明，新测试 pending=true 时无移动/排队、解除后原路径规划；4/4。本组不改旧测试、宿主或签署。

复验 `CITY_NATIONAL=1 node --test development/map-versioning/xl-map-02-b-transit-footway.test.mjs development/map-versioning/xl-map-02-b-transit-transfer.test.mjs development/map-versioning/xl-map-02-b-metro-harness.test.mjs` 7/7。生产未上线、无正式或真机验收。

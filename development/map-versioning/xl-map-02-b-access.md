# XL-MAP-02 B · 全国本地门点道路证据
基线 df9f7d64ef055fa51ee71226381734b749f8b79e（integration/xl-63-single-signup-cutover）。仅源码候选，未接官网。复用原 region/expand、districtInfillSites、districtAtKm、blocker 和 pedestrianRoadPlace。63 城中心 + 233 既有地区补点，共 12 州、63 市、296 区，每区一块；713 个不同现有建筑门点，607 个经实际地图本地路径可达道路边界、106 个不通过或有待验证；不代表所有楼栋、全线可达、实际运营、权限或人口容量。
 
`districtAccessInventory(world)` 输出按原行政区 ID 的样本；`localDoorAccess(world,tile,id)` 输出可逐单位复核的非对角路径或未验证原因，不证明过街或上下车。`compareDoorAccess(before,after)` 对原 stable door ID 拒绝删除、门点移动未审及既有局部路径丢失，保留原存档交权威持有方解决；只读、无正式坐标写入。
 
复验：`CITY_NATIONAL=1 node --test development/map-versioning/xl-map-02-b-access.test.mjs tools/city2d-residential-door-footway.test.mjs` 4/4。测试通过表示报告真实，包括所有未验证项，不表示 106 个门点修复。后续需原道路/建筑持有方按候选分片验证这些门点，接续实际步行、驾车、公交全路网和跨块边界、签署资源专项授权；全国每栋楼最终验收仍未完成。回退仅移除本组新增三文件；无生产数据影响。

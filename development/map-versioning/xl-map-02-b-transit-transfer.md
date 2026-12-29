# 全国63城既有公交站到地铁口静态接驳
直接引用原 fixed surveyed/certified bus specs、原 stations/lines 目录、原 surveyBusBerth、原地铁门点；不启动运行时车辆、不新造线路、也不借规划目录证明运营。每城最多4个真实候选门对、两块距离（斜向最大2×2实际块）内原路径规划与逐≤1单位碰撞、车道、区所属城市、精确终点复查。若只有经过未标记车道的静态几何，则仅供道路与实际交通owner复查，不输出自动换乘批准。

R850 df9f7d64 实际源码地图：全63城共尝试90个既有候选，63城均有静态连接，其中3城跨块；63个选中原公交foot和地铁门均在原 pedestrianRoadPlace 分类的 road，故0个通过严格无未标记车道步行条件，全部需要交通确认与门点复核。这不是实际乘客未能转车或真实列车可用的证明。不能把物理公交静态 berth、地铁目录门与运行车辆/轨道/票务/正式权限混淆。现有站点名称、坐标和全局 registry 原样保留，正式到场/车次/权限/收费保持 unknown。 

`CITY_NATIONAL=1 node --test development/map-versioning/xl-map-02-b-transit-transfer.test.mjs` 2/2（全城与假输入）；原 `tools/city2d-door-alignment.test.mjs` 2/2，原 `tools/city2d-metro-entrance-progress.test.mjs` 3项基线和候选均因 VM 夹具缺 `pedestrianRoadFramePending` 失败，不修改原宿主/测试或冒称回归通过。后续需授权现行动态街面和真实运营 owner 的站口及路线接线，精确制品/签署及官网实际转车另验。

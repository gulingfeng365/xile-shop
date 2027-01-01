# B组影子道路标线与原跨城线路局部几何影响
R850 df9f7d64，5条实际静态标线候选影子矩形的原跨城线路依赖复查。逐条读取原199目录的193个可取得path，分别判定原polyline与矩形精确中心线相交、原T-ID道路走廊/≤10m抽样铁路的保守覆盖近邻、原站门邻接、仅同shard依赖、其余源路径无邻近证据以及6条缺path。实际5矩形总计30条次邻近原路线走廊、0条次源中心线相交、3条次仅同shard依赖、每个候选6条原历史路径未知；条次并非独立运营线路数，不宣称实际车辆相撞或施工获准。源polyline不等于车辆行驶轨迹、铁路局部profile不等于实际车次，所有近邻仍须原owner专项审查。

`reviewRoadShadowLineImpact(world,{operations,transit,index})` 验真实source path digest、精确A shard/manifest、影子visual记录，输出逐线相交分类和摘要；旧pin拒绝。实际A9e0166c9影子预览阶段原物理未变且原path/门/双shard pin重新计算，193条已知path的部分静态证据保持，6条未知仍未知，0个物理路径变更。此结论仅适用于不改实际地图的视觉预览，未来正式新标线或物理改造必须由交通owner重新校验相关路径、停车/信号及导航版本。复验`CITY_NATIONAL=1 XL_MAP_A_SEAM_MODULE=/path/to/xl-map-02-a-manifest.mjs node --test development/map-versioning/xl-map-02-b-road-line-impact.test.mjs` 2/2；无A独立1项。原地图、权利、车次、签署、共享宿主与生产部署未改。

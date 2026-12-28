# 跨区边级依赖图和原路线接入门禁
R850 df9f7d64，依赖 A 218bd801 的实际405条行政共享边与双shard pin。图按可复核的6m原道路/足道短线分层，未知133仍保存但不连边；A声明边缺项、分段重排/摘要不符、双shard共享seam修订不一致均拒绝建图。所有边缓存的摘要由双shard digest、geometryRevision、navRevision、全manifest及真实短线路径生成，读取时比较当前pin；全局或任一shard、导航及边修订变化时停止复用。未做正式版本签发。

全296区405边，184足道边的图仍有119个连通成分（含孤立区），最大8区。272道路hull证据是另一层，不混用。实际查询有2条边级路径，但没有原起始门→边界、同区边界→边界、边界→目标门三个完整连接；返回3项缺失并拒绝路线推荐，不生成假门到门路径。 

`createCrossDistrictGraph(rows,index)` 只对当期已验证实际A+B数据创建快照，`chain` 仅返回边级依赖、实际短线及明确区内缺口。 `compileCrossDistrictCandidate(world,{graph,index,from,to,ownerRead})` 原门/原公交候车脚点/地铁门身份经原地图或既有真实spec/berth再次核对；原持有方可提供区内完整候选路径，必须带当前世界来源/manifest/geometry/nav pin、同区端点、逐单位静态碰撞与无未标记道路检验，长度/点数有限。实际原门同区路径测试通过，但公交→地铁现有含未标记车道路径仍拒，伪造标识/坐标/跨区/过期回执拒。即使完整静态几何组合也不授予动态通行、到场或推荐，缺真实持有方授权、实时交通和正式导航版本仍不可用。

复验 `CITY_NATIONAL=1 XL_MAP_A_SEAM_MODULE=/path/to/xl-map-02-a-manifest.mjs node --test development/map-versioning/xl-map-02-b-cross-graph.test.mjs development/map-versioning/xl-map-02-b-admin-road.test.mjs` 对实际 A 218bd801 联合6/6；B独立无A时两个全国A联合测试显式skip。原宿主、地图签署、权利数据及部署不动。

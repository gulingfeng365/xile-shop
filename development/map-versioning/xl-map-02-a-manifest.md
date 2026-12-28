# XL-MAP-02 A · 首个全国影子清单
基线 R850 `df9f7d64ef055fa51ee71226381734b749f8b79e`。本模块仅读取 Git 中既有候选行政边界、空间索引及正式源码农村资产索引。296 区 / 63 市 / 12 州，原 ID 作为 shardId；没有另造地块、人口、权属或地图。实际现有 rural shard 的字节和 SHA-256 逐个复核。空间索引中的 tile 是共享加载依赖，不能解释为物理接缝、公交站或通行许可。navRevision 暂为 null。清单摘要是源内容的摘要，不是签署66资产或服务部署摘要。
 
调用 createMapManifest({regions,boundaries,spatialIndex,ruralIndex,revision})，readMapShard(manifest,shardId,expectedDigest) 校验局部内容，diffMapManifests(base,next) 给出变化/未变清单；不允许凭此激活。后续由共享接口负责人接入真实局部地块、边界节点与原导航拓扑，并核对街区稳定对象 ID、实际签署与回退。measurePolygon 使用原 24 单位/米并支持洞和复合轮廓；输入几何必须经已有拓扑/碰撞校验；measureBuilding 中未核几何、未知楼层及缺公区信息保留 null；仅计算提供的楼层，不是整栋权威容量。C/D 组可使用这个纯函数，不触碰正式登记与交易。
 
复验：`CITY_NATIONAL=1 node --test development/map-versioning/xl-map-02-a-manifest.test.mjs`。3/3。第一个测试读真实原源码覆盖全国并对现有农村资产逐个验证 SHA；后两个是局部影子变化及面积数学测试，不是现网验收。未写正式数据、共享入口或签署资产、未部署。回退：不接入或撤回这三个独立文件。后续：真实物理地块/边与稳定 ID 映射、分片缓存依赖、签署边界协调、浏览器与服务制品实际验证。

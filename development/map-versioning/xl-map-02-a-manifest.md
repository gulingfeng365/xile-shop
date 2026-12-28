# XL-MAP-02 A · 首个全国影子清单
基线 R850 `df9f7d64ef055fa51ee71226381734b749f8b79e`。本模块仅读取 Git 中既有候选行政边界、空间索引及正式源码农村资产索引。296 区 / 63 市 / 12 州，原 ID 作为 shardId；没有另造地块、人口、权属或地图。实际现有 rural shard 的字节和 SHA-256 逐个复核。空间索引中的 tile 是共享加载依赖，不能解释为物理接缝、公交站或通行许可。navRevision 暂为 null。清单摘要是源内容的摘要，不是签署66资产或服务部署摘要。
 
调用 createMapManifest({regions,boundaries,spatialIndex,ruralIndex,revision})，readMapShard(manifest,shardId,expectedDigest) 校验局部内容，diffMapManifests(base,next) 给出变化/未变清单；不允许凭此激活。后续由共享接口负责人接入真实局部地块、边界节点与原导航拓扑，并核对街区稳定对象 ID、实际签署与回退。measurePolygon 使用原 24 单位/米并支持洞和复合轮廓；输入几何必须经已有拓扑/碰撞校验；measureBuilding 中未核几何、未知楼层及缺公区信息保留 null；仅计算提供的楼层，不是整栋权威容量。C/D 组可使用这个纯函数，不触碰正式登记与交易。
 
复验：`CITY_NATIONAL=1 node --test development/map-versioning/xl-map-02-a-manifest.test.mjs`。3/3。第一个测试读真实原源码覆盖全国并对现有农村资产逐个验证 SHA；后两个是局部影子变化及面积数学测试，不是现网验收。未写正式数据、共享入口或签署资产、未部署。回退：不接入或撤回这三个独立文件。后续：真实物理地块/边与稳定 ID 映射、分片缓存依赖、签署边界协调、浏览器与服务制品实际验证。
 
第二增量：仅接受 `XL-KM-SE-1` 地理坐标帧；实际行政区 GeoJSON 405 条精确匹配共有边覆盖全部296区（严格同端点、不吸附），按原两区 ID 对生成稳定 seamId、边形状摘要 revision，共享边加入两区 payload。一侧边被编辑时双方依赖失效；依然不证明街道、桥梁、入口等物理可通行。未匹配边不推断相邻。摘要 SHA-256 的输入为本模块固定生成的 UTF-8 JSON.stringify(payload)（本地源码顺序，不承诺跨语言规范哈希），未佐证同源字节时禁止据此发布。面积契约改为仅在调用者明确确认 `floorCoverageComplete:true` 才输出整栋面积，不完整时 `grossM2/usableM2=null`，已提供楼层和为 suppliedGrossM2/suppliedUsableM2。实际拓扑验证仍由原持有方进行。4/4 native 复验。

第三增量 `planMapChange(base,candidate,{expectedBase,declaredDistricts})` 与 `validateMapChange(plan,base,candidate,{expectedBase})`：必须输入当前预期的 sourceRevision/sourceGeometryVersion/manifestDigest 三元组，重算296个 payload 摘要、行政边共享依赖和空间格网双侧引用。检查本区直接几何/农村资产变更及共享 tile/seam 声明，拒绝未申明或改变区划归属的内容，不接受任意 ID 迁移。报告直接变更、所有内容发生变化/未变化的分片、保守的邻接/共格网复验区、变化格网与行政边、明确未验证的物理对象和业务权限。旧基线、被改写计划、不同修订但同内容的候选、损坏 payload、未声明范围均拒绝；结果始终 activationEligible=false / formalValidationComplete=false。不是站长授权验证，不能进行正式 stage/activate。真实全国索引上通过一个隔离共享 tile 修改，所有引用区的摘要变化、其余原样；无正式图层/资源写入。6/6 native。后续原地图权威对象 ID、合法地块重划和实际几何/导航供应方接入后才能完成正式计划与验收。

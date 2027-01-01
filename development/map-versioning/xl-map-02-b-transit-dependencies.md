# 跨城交通原线路的分片依赖与局部失效
R850 df9f7d64，A 218bd801实际清单与原行政边。原运行目录只读：`site/city2d-transit.js::lines/stops`、`nation-data.js::roads/routes` 现有T-ID路网、`hubs.js::railAxes` 原线路曲线（≤10m抽样，不能声称逐轨精确）、`K102` 共享 `G102` 原 alignment。全国跨城目录199条覆盖63市：182已有原公路路径、10原高铁及1原普通铁路（共享1条实际路径）、6历史城际/大巴目录无精确路径保持unknown。另19523同城原目录与932其他模式不纳入此跨城专项；不删除其功能。独立设计档案中93条高铁/普通客运铁路/货运铁路的原T-ID路径另列design-only，不能冒充R850线路或运营。

在原行政边与路径交点划分区间，实际源路径经过227区，653区际转换：270没有A精确共享边，不猜补邻界；167匹配B同T-ID同交点实际局部静态公交hull候选；192有精确行政交点但没有该线路同交点的物理证明；24原铁路alignment抽样点对应实际 railProfile 局部覆盖/桥/地上/地地下判定（非连续线路轨道或实车证明）。原站目录416个门点引用静态读回，2个未知（按线路/站次重复计）。全部站点不宣称票权、实际车次、座位、法定通行或正式到场；均 null/false。

`buildTransitDependencies(world,{boundaries,seams,index,roadEvidence,designNetwork})` 只读，输入A完整实际清单与共同边、B实际道路短线证据；拒绝过期或重复的边摘要。输出逐线原物理标识与pathDigest、站点digest、涉及区/shard/geometry/nav及共同边修订、逐实际交界候选/未知。 `compareTransitDependencies(before,after)` 只比较两次独立重算的原路径/门与实际本地依赖，整体manifest变更但本地依赖及来源完全一致，可保留不变的**局部证据**，仍不等于连续路径已验；缺原路径保持未知，不会判成未受影响。几何变化应使用相应当前地图/边界重新计算，旧结果不得直接用于新地图。真实样本中的独立单shard navRevision变更夹具：7已知path线受影响、186不变部分静态证据、6缺精确路径保持未知；设计93线独立测试同规则。

运行 `CITY_NATIONAL=1 XL_MAP_A_SEAM_MODULE=/path/to/xl-map-02-a-manifest.mjs node --test development/map-versioning/xl-map-02-b-transit-dependencies.test.mjs` 对实际A 218bd801联合2/2；缺A的独立B checkout保留原目录1项测试，全国A联合明确skip。原地图、线路、共享签署资源、正式数据与部署均不修改。

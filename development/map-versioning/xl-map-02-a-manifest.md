# XL-MAP-02 A · 首个全国影子清单
基线 R850 `df9f7d64ef055fa51ee71226381734b749f8b79e`。本模块仅读取 Git 中既有候选行政边界、空间索引及正式源码农村资产索引。296 区 / 63 市 / 12 州，原 ID 作为 shardId；没有另造地块、人口、权属或地图。实际现有 rural shard 的字节和 SHA-256 逐个复核。空间索引中的 tile 是共享加载依赖，不能解释为物理接缝、公交站或通行许可。navRevision 暂为 null。清单摘要是源内容的摘要，不是签署66资产或服务部署摘要。
 
调用 createMapManifest({regions,boundaries,spatialIndex,ruralIndex,revision})，readMapShard(manifest,shardId,expectedDigest) 校验局部内容，diffMapManifests(base,next) 给出变化/未变清单；不允许凭此激活。后续由共享接口负责人接入真实局部地块、边界节点与原导航拓扑，并核对街区稳定对象 ID、实际签署与回退。measurePolygon 使用原 24 单位/米并支持洞和复合轮廓；输入几何必须经已有拓扑/碰撞校验；measureBuilding 中未核几何、未知楼层及缺公区信息保留 null；仅计算提供的楼层，不是整栋权威容量。C/D 组可使用这个纯函数，不触碰正式登记与交易。
 
复验：`CITY_NATIONAL=1 node --test development/map-versioning/xl-map-02-a-manifest.test.mjs`。3/3。第一个测试读真实原源码覆盖全国并对现有农村资产逐个验证 SHA；后两个是局部影子变化及面积数学测试，不是现网验收。未写正式数据、共享入口或签署资产、未部署。回退：不接入或撤回这三个独立文件。后续：真实物理地块/边与稳定 ID 映射、分片缓存依赖、签署边界协调、浏览器与服务制品实际验证。
 
第二增量：仅接受 `XL-KM-SE-1` 地理坐标帧；实际行政区 GeoJSON 405 条精确匹配共有边覆盖全部296区（严格同端点、不吸附），按原两区 ID 对生成稳定 seamId、边形状摘要 revision，共享边加入两区 payload。一侧边被编辑时双方依赖失效；依然不证明街道、桥梁、入口等物理可通行。未匹配边不推断相邻。摘要 SHA-256 的输入为本模块固定生成的 UTF-8 JSON.stringify(payload)（本地源码顺序，不承诺跨语言规范哈希），未佐证同源字节时禁止据此发布。面积契约改为仅在调用者明确确认 `floorCoverageComplete:true` 才输出整栋面积，不完整时 `grossM2/usableM2=null`，已提供楼层和为 suppliedGrossM2/suppliedUsableM2。实际拓扑验证仍由原持有方进行。4/4 native 复验。

第三增量 `planMapChange(base,candidate,{expectedBase,declaredDistricts})` 与 `validateMapChange(plan,base,candidate,{expectedBase})`：必须输入当前预期的 sourceRevision/sourceGeometryVersion/manifestDigest 三元组，重算296个 payload 摘要、行政边共享依赖和空间格网双侧引用。检查本区直接几何/农村资产变更及共享 tile/seam 声明，拒绝未申明或改变区划归属的内容，不接受任意 ID 迁移。报告直接变更、所有内容发生变化/未变化的分片、保守的邻接/共格网复验区、变化格网与行政边、明确未验证的物理对象和业务权限。旧基线、被改写计划、不同修订但同内容的候选、损坏 payload、未声明范围均拒绝；结果始终 activationEligible=false / formalValidationComplete=false。不是站长授权验证，不能进行正式 stage/activate。真实全国索引上通过一个隔离共享 tile 修改，所有引用区的摘要变化、其余原样；无正式图层/资源写入。6/6 native。后续原地图权威对象 ID、合法地块重划和实际几何/导航供应方接入后才能完成正式计划与验收。

第四增量 `createShadowMapStore(base,{expectedBase,maxStages,maxBytes})` 提供独立进程内候选 stageMapChange(plan,candidate,{expectedBase,requestId})；默认至多8请求及64MiB内容（不包含运行时和索引占用，不是内存性能承诺）。以原 manifest digest/sourceRevision/geometryVersion 绑定已核底图；每次 stage 及同请求重放均重核计划、候选和预期底图。只有新内容摘要写入内存，未变区复用原对象，局部 O(1) 索引查询通过 reference ID + shard ID + digest 校验读取独立副本。请求 ID 同号异内容、旧基线、损坏内容和预算/请求数超限均拒绝，未产生部分写入；回退只返回精确原候选底图引用，不改变实际地图、正式权属或交易。全国真实索引与一个隔离边界变化的测试覆盖296个原始分片，比较变化区与原样区对象数，验证同号重试、衍生不同修订但同内容复用、坏写入不增加对象、回退原始字节、保留当前底图；7/7 native。完整计划重验仍扫描影子 manifest，未来持有方实际物理图层构建及正式增量性能需单独实现、测量。未创建正式资源、未上线。

第五增量 `readMapManifest(manifest,{world,revision,manifestDigest,districtId?})` / `createMapManifestReader(manifest)` 提供全国轻量只读投影及指定区读取：原地区/分片 ID、摘要、geometryRevision、共享 tile/seam 引用、现有农村资产引用；不发送行政多边形、详细 tile、具体 payload 或私有记录。可复用 reader 一次校验并保存独立影子快照；读取按修订与全国摘要核验、区 ID/digest 取对应分片，只返回独立副本，拒绝过期、未知、错摘要。实际 R850 296区完整清单 JSON UTF-8 4,796,398 字节，全国轻量索引234,096字节（-95.12%），首区1,441字节；没有声称 gzip 传输、浏览器启动或线上负载提升。全部296区按索引逐区读取，并逐项比对原始 payload。8/8 native。此为源码接口，未接正式路由、服务、缓存头和签署资源；下一步由权威地图owner接入实际物理分片与正式共享入口，测真实地形/建筑的冷/热加载、碰撞及网络成本。

第六增量 `xl-map-02-a-http.mjs`：独立 Request/Response GET-only /shadow-map/manifest?world=...&revision=...&manifestDigest=...[&districtId=...]、/shadow-map/shard?world=...&revision=...&manifestDigest=...&shardId=...&digest=...。必须注入候选授权判断；每次请求包括304重读均重新授权，拒权限/错误方法/重复参数/版本错/摘要错，不在错误响应公布候选摘要。按内容和精确源修订及作用域 ETag，private,no-cache,must-revalidate；拒绝跨修订同内容缓存命中。不挂正式 Worker 或用户资料，无真实认证凭据。真实 Node loopback HTTP 临时服务在 tests 内运行清理，296区 shard 全数实际 fetch 并与原 payload 逐一比对，授权变动后条件请求拒绝。
 
`archiveShadowCandidate({base,candidate,plan,expectedBase,requestId,maxArchiveBytes})` / `restoreShadowCandidate(serialized,{base,expectedBase,maxArchiveBytes,storeLimits})`：有界影子JSON归档、SHA完整性、原底图独立输入与重新校验、原 requestId 去重。临时文件写入及真正独立 Node 进程恢复同一候选/receipt/对象数，并逐区确认读回；破坏归档/伪造重算摘要/错误源底图/超限均拒绝。归档哈希为完整性检查非签名或正式备份，不保证恶意合法候选的审批。原业务权限、正式主机与地图资源仍未接入，全部激活标志 false。10/10 本地 native 含真实loopback HTTP和独立进程；不是官网或生产性能验收。

第七增量：归档恢复必须额外传 `expectedArchiveDigest`（由 `shadowArchivePin(serialized)` 对精确文件UTF-8字节取SHA-256，留在独立审核记录，不能只信归档内自述摘要）。测试篡改、篡改后重算内部哈希、缺外部pin 均拒；即使外部记录被替换仍重核全部manifest/plan。此不是数字签名/生产权限。
 
`xl-map-02-a-objects.mjs` 复用现有 districtSites/byDoor/developmentEntrance、原地图 expand 及原 districtAtKm，不生成新ID、不扫虚构地块。注入原 map holder 和精确 ownerPin；仅返回同ID唯一真实 map lot+同门停点、原停止盒/入口/街块和同城行政区影子摘要。实际 R850 252 个现有建设用地/废弃厂房原ID全数读回，覆盖63市63个映射行政区；其余区及其他类型对象明确未覆盖，不把预留地当已建成、更不推断正式产权、容量、地址登记。compareMapObjectRevisions 区分同源几何/用途、不同或缺ID；所有结果仍需持有方核验实际权利。错修订、旧owner pin、未知地块/缺实际门点拒绝；不清除或重编号旧地址。
 
真实本地 Node loopback 冷/条件请求对照：同296区、8并发，每轮296次授权检查；完整体4,510,196 B→304响应体0 B（不含HTTP头），单次采样 wall 293.36→160.12ms，P50 5.47→3.55ms，P95 11.26→6.11ms。该采样是在同一个本地服务上的首次无缓存标签与条件请求，不是冷启动、不含互联网、Cloudflare/D1、物理地图渲染或实际并发玩家；无正式性能承诺。12/12 Node native 实跑。未触生产或共享入口。

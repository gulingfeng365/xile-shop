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

第八增量：独立 GET /shadow-map/object?world=...&revision=...&manifestDigest=...&id=road-...，仅注入已有公共建设地块 resolver；ID 必须合法公开地块形式，不接受私人房号/家庭/坐标查询。授权 `authorize(request,{kind:'object',objectId,districtId:null,phase:'before-read',scope})` 先于实体读取；根据原 owner 返回的行政区以及 exact shadow shard digest 进行白名单投影后，以 phase:'after-read' 和确切 districtId 二次授权，任何304同样重新读验及授权。未注入 resolver 时404。B/C/D 可注入兼容的只读公共对象 reader，但只允许明确 development-site、source-map-development-site-only 和原 map owner pin、原世界入口/stopBox/tileKey、区/市/摘要与几何摘要匹配；禁止把住宅私有房号等转成公开对象，其他类型需原 owner 另审。返回固定字段，无透传私人/权属/登记/容量；所有正式权利字段强制 null。真实 loopback 验证公共地块返回原对象投影、禁权/非法房号零 resolver 查询、错版本零查询、同ETag需二次授权、撤销后不出304/ETag、恶意额外私有字段不泄露。13/13 Node native，未挂正式路由/数据。

第九增量：`xl-map-02-a-artifact.mjs` 复用 #1250 `inspectWorld63Artifact/reviewWorld63ArtifactPreservation`，要求发布持有方独立提供原实际 code-only 母版和候选、母版 main SHA、reviewedDelta、签署66原 raw/gzip SHA pins，资产路径严格等于现有R850公开proof清单。任何签署raw/GZIP差异（即使原#1250显式差异允许）均拒；原守卫移除拒绝/摘要校验保持。缺真实制品直接 blocked，不从源码重建冒充。R850正式回执 #32 8159582926 的实际main 884241e8…/43模块267assets，66签署保持，已有 hash-only proof 在 tools/fixtures/r849-prestatic-nine-pr-proof.json。当前实际账户只读GET部署返回404（指定Worker不在可访问账户），停止请求；未取得现行母版/候选 code-only 内容，故真实生产制品比较未知。对65个直接存在的签署名称对应site源码与df9f7d64 Git底图逐字比对全未改；1个名称 city2d-engine.mjs 无直接对应site文件（未核构建产物），原记录 serving raw SHA仅29个与当前直接源码一致，不能将此等同真实制品不一致或源候选已发布。全部A文件独立开发前缀。合成原公开名称/字节夹具验证签署改动及无关模块删除拒绝，独立tests 16/16 与原#1250 guard 9/9，合计25/25。无部署、生产数据或正式签署操作。

第十增量：`createCandidateBoundaryLocator(manifest)` 以同修订实际影子行政多边形与原地面单位（24,000单位/公里）独立校验入口和stopBox四角/中心样点。无需重造原 districtAtKm；原owner归属必须同时通过当前候选的唯一命中，边界点、多区重叠、外部、未申明区拒；允许调用者列多个申明区作样点验证，不把样点解释为完整跨地块拓扑。252个原建设地块全部通过同一当前底图的样点一致性；隔离把原区边界平移或制造重叠多边形，证明旧地图owner不应直接赋予新候选归属。原公共 HTTP object 同步重核候选样点，不只相信注入值。返回 candidateMembership:'sampled-points-consistent'、fullFootprintVerified:false；完整轮廓交叉、道路/碰撞、水域、权利与物理重划仍由原几何owner专项验证。A 17/17 + 原#1250 9/9 = 26/26 native，此为真实原图及隔离变化，不涉及正式地图编辑、产权、签署或部署。

第十一增量 `createCandidateBoundaryLocator(...).checkRectangle({rectangle:[x,y,w,h],declaredDistricts:[...]})`：原世界单位实矩形stopBox，不以贴图/楼层/占用量推算。候选各行政多边形按矩形裁切（扣洞）计算m²交集份额、边界段触碰及内部入侵；严格单区包含必须声明完全匹配、仅一个区有面积、交集和等于矩形面积且无任何候选行政边界穿入或接触。跨区分别提供交面积份额及边界状态，不以交面积之和证明完全覆盖或排除重叠/缺口，crossDistrictUnionVerified=false。已有252/252原spatial stopBox（63市）严格包含，与原样点证明并行；实际一条共有行政边跨区测试报两区及正交集、错误申明拒。隔离多边形洞/凹口侵入矩形内部但六个样点仍同区时，完整矩形新检查失败；切线边界面积相等也拒严格包含。HTTP及原对象resolver均重算该候选矩形检查并校验stopBoxAreaM2，fullFootprintVerified仍为false（矩形是原停止盒、不是整栋建筑或合法用地真实轮廓）。C/D 可直接使用矩形交面积和声明依赖，不推断合法建造、道路、水域、产权或真实容量；任意复杂非矩形建筑、全跨区联合拓扑与正式授权仍待原权威提供。A19/19 + 原#1250 9/9=28/28 native，未触正式数据及生产。

第十二增量 `xl-map-02-a-object-delta.mjs` 真实可暂存/归档恢复的影子物理与视觉增量索引。注入本组外原候选owner verifier和精确A manifest pin；稳定原ID、完整区和依赖shard digest、旧/新object/geometry/appearance digest、操作类型独立。replace-physical-geometry保留既有ID/appearance；新物理ID必须由原owner提供并验证（未授权新ID拒）；owner-footprint-polygon接受C/D原world单位多边形及原门点，保守完整bbox单区验证，拓扑/权属/道路仍不证明。视觉 add/replace/remove仅作用独立候选视觉ID，replace拒源几何/依赖变化；禁止物理删除/重编号。按两层独立摘要给出精确受影响区、未经声明/额外区、重复ID、旧base、旧object digest、错owner/依赖、同请求异单及容量限制均拒，失败零部分stage。读指定快照object/district、全快照及精确rollback引用；归档外部SHA pin+内容校验后重放原请求，独立Node进程临时文件实证全296区+252原对象回退读回。
 
实际原R850 252个既有建设地块作为影子 base，并消费F组 ee509917 的原生成器给出的两个精确小fixture（原A pin/shard、候选ID/原块160502353、geometryDigest不变、pavingColor #2a9d8f→#517d65、layerDigest变化）。隔离物理1单位编辑与真实F视觉增加共同仅改变2个区，另外294原样，物理/视觉分列；实际F改色/移除仅一个区视觉摘要变，全部物理摘要完全不变，移除回到原base摘要。物理移动为测试夹具不是正式原owner批准。真实D组025961ae已有杏花旧坊小学 road-964043736 原地块/门点/footprint 152.75㎡，D拷贝的候选footprint245㎡与其requestDigest用于单独影子替换；原map逐项核验原门/lot/footprint，D明确road/rights unavailable，不能把该shape当已批准建设。仅原区物理摘要变、295区原样，rollback原几何可读。两份F及一份D小fixture均是另一组同版输出，不复制其生成器/不硬依赖未合PR。A24/24 + 原#1250 9/9 = 33/33 native；索引目前隔离内存全量重算用于候选完整性，不是正式库增量性能证明；真实owner合法施工、权属、交通及实际制品仍需统一授权，activation false。不动正式地图和资产，不部署。

第十三增量：`xl-map-02-a-object-editor.mjs` 提供独立本地候选编辑 Request/Response。只接显式原object store、候选授权 callback 和同步读取当前候选base digest callback，无共享 /open-world/ 或Worker改动。POST /shadow-object/plan、/validate、/stage 依次返回planId、validationDigest、暂存receipt；请求严格JSON、有界流式读取、拒绝额外激活键；首次尚未解析body先核编辑权限、解析后查声明区/owner输入；暂存前再查授权和current base pin，最后同步查pin+stage无await以免本地并发穿插。计划/验证不写store，阶段必须带原plan和validation pin；同ID并发只留一个候选，旧base、计划/验证错、同ID异计划、拒绝scope及超限都不部分暂存。GET /shadow-object/object、/district（exact snapshotDigest）及 /rollback-reference、/archive（exact stageId）先鉴权，再按真实依赖/影响区二次鉴权，回退只返回原引用，current base改变时旧快照仍可明确读；禁正式activate，no-store编辑读与原public HTTP ETag路径分离。
 
实际 Node loopback 连续POST→GET和并发同号两请求比对原真实252+F视觉+隔离物理候选，plan/validate零stage，授权阶段被撤、最后base flip拒且零stage；两并发stage同receipt、仅1stage/requests，归档回读恢复精确，旧快照仍在、撤销归档区权限拒绝、Body/错误声明/同ID异计划拒绝。A26/26 + #1250 guard9/9=35/35 native。本地候选编辑权是测试注入，不是正式站长授权、真实地图施工权或生产接口；无部署、数据库、签署和实际激活。

第十四增量：`openShadowObjectJournal`（xl-map-02-a-object-journal.mjs）只允许调用者已建立的 /tmp/xl-map-02-a-journal-* 真实临时目录、固定 candidate-journal.sqlite，SQLite Native FULL sync、BEGIN IMMEDIATE 原子插入候选档案/比较更新head CAS；精确object base和独立初始/当前journal SHA pin，逐条archive pin+收据+hash chain重核原影子owner/store。已有请求同ID同内容返回原receipt、异内容拒；旧pin新请求无修改。每次变更重核实际已提交链，读仅从已验证内存pin快照取旧/新版本，探测journal head变化后拒绝继续读，需重新以独立pin打开。未得到commit响应且外部只持前一pin时，仅允许最后一笔、完全相同已知request重演恢复；其他未知变化仍拒，不信任任意本地新头。
 
实际临时SQLite 4/4新用例：双连接及两个独立进程屏障后并发同请求仅1行/同receipt；插入后head前故障注入及真实独立子进程退出，重启0行；实际SQLite只读连接写拒绝不污染；原子commit后独立子进程退出（响应遗失），凭上一外部pin与完全同请求恢复原receipt、旧对象仍可读；篡改档案字符串即使原外部head pin正确仍链校验拒绝。整个候选目录测试完成清理。A30/30 + 原#1250 9/9=39/39 Native。没有挂正式存储/路由，没有生产数据库操作。此为临时隔离候选持久性验证，不冒称正式D1、迁移、备份、权利签发或服务可用性。

第十五增量 `createPublicMapRegistry({manifest,catalogues,verifyCatalogue})` 在真实原行政ID及各组稳定公开样本ID上建立按区、kind/ID、源几何版本、owner claim索引。仅公共白名单几何，不读/透房号、住户、租约、个人资料、正式权利、实际容量或运营状态。相同kind/ID同几何和区证据可保留多个owner claim，歧义冲突留记录但不返回几何；跨类别同源ID（如楼栋和入口）须显式kind，不重造ID、不从坐标发新号。几何修改变geometryRevision但不换原ID，原候选仍可读；新目录缺ID只报告missing-from-new-source-coverage，formalRemoval=false。独立 GET /shadow-registry/summary、/district（kind分页）、/object（kind/id）、/inspect-id（仅类型与区）严格world/revision/manifestDigest/registryDigest pin，权限前查/实际区再核、304亦重查，旧pin拒，no-store错误，不挂正式Worker。
 
现源实际全国415个road目录原polyline ID（空间格网只引用为load dependency、非路网运营通达）；原21,019个stop来源记录/21,019个不同source cell检查，实际marker=21,615，其中公交站牌19,632、地铁门1,953、铁路门10、机场门20；1,387个来源cell没有相符marker，未伪造（marker数和来源cell分母不同）；不证明实际班次或公交到站。A已有252原development-site止步盒另列，不算已建成建筑。
 
独立 opt-in 跨组源码联验用临时源码树从精确远端取得 C #1448 2865343b5efd98702bf9d436c2cba540958e7bec publicResidentialBuildingDirectory/collectResidentialSurveyRecords、D #1449 025961aeeabdd789c3e0b16f415252e9f1035378 surveyNonresidential、B #1447 9c1d5e1ff7685e0d3f44a3f0d31f9aa52f3bc278 districtAccessInventory/readTransferEndpoints，不复制几何。C11,898+D12,262=24,160唯一公开建筑source geometry、24,160唯一公开入口，另713 B同源入口claim（不是额外入口），全296区都有楼栋样本/12州63市；0 owner冲突，2条原B surveyed curb ID及上述公开marker，另252原development-site。registryDigest 947c128988c4e61c1e7a5c786d220a63bd31f2cb5c6ae21a2db2e7c44989f8d9；每目录/区/ID逐条读回，源几何字段与正式权利null，家庭/房号不入库。全类型/程序化所有楼栋与运营/权利并未验证。执行命令见 `xl-map-02-a-public-registry.integration.mjs` 的 XL_MAP_C_DIRECTORY/XL_MAP_C_NATIONAL_SOURCE/XL_MAP_C_COMMIT/XL_MAP_D_SURVEY/XL_MAP_D_COMMIT/XL_MAP_B_ACCESS/XL_MAP_B_TRANSFER/XL_MAP_B_COMMIT env 路径与commit，实际1/1，普通registry3/3（真实HTTP权限/304/版本/歧义、缺覆盖不删除）。不改C/D/B或共享site文件。

A本轮全套Native 33/33 + 原#1250守卫9/9=42/42（串行），另上述跨组精确1/1。

第十六增量：公共目录版本失效与原owner候选读取依赖。recordDigest 仅包含公开几何、所属区、owner证据种类与语义（不包含整库source commit/revision），完整registryDigest仍绑定精确版本及全部原claim，冲突记录独立语义digest。readDistrictPin提供整个区的公开记录内容索引摘要，不再随无关区或只换来源版本全域变化；所有HTTP仍必须带完整当前pin，旧revision/registry pin与新pin下不匹配的expectedRecordDigest/expectedDistrictDigest拒绝409，不受影响区的新pin+旧内容digest可继续核验，304仍需授权，旧etag不得跨版直接304。comparePublicRegistryRevisions 给出确切对象及局部改变区/未改变区，证据变化不偷换稳定ID，缺目录不是正式拆除。

pinPublicRegistryDependencies/validatePublicRegistryDependencies 对显式原kind/id与其全部声明区、额外所需区生成精确pin；对象语义变化与所在区内容变化分别报告。即使依赖内容没有变，完整版本变化仍须重新获取pin。createRegistryBoundReader 注入原owner reader及当前registry获取器，调用前、异步完成后校验，跨版在途结果丢弃；不代替原owner权限或查询约束，不把C档案内的私有房号变成公开数据。

原精确C2865343、D025961ae、B9c1d5e1 同一临时联验树，实际C原楼栋road-947021813候选档案读取、D原杏花旧坊小学road-964043736按区摘要加载一次非住宅unplaced-alternative图纸和B跨界原路T0149依赖读取均通过。仅测试隔离克隆C一个原公开楼栋矩形横移1世界单位，不实际改任一owner底图；准确改变1对象/1区，295区内容摘要保持，原C/B各一次、D档案一次，版本变化后三个旧bound reader均拒且不新增owner读取。另真实HTTP旧标签和旧版本拒409、错对象/区内容摘要拒、无关区新pin+旧内容摘要可读；在途旧owner读取完成后结果丢弃。新版实际全国源目录registryDigest b7fcf4e3cba1a32f53f05d32b3e64679fc8b2d7da5808760b6c7c1817708e0a6。扩展精确联验环境需上述原8变量，另 XL_MAP_C_ARCHIVE、XL_MAP_D_ARCHIVE、XL_MAP_D_READER、XL_MAP_B_ADMIN_ROAD 指向同一精确组源码模块，独立1/1真实候选模块联验通过；源权属/覆盖/运营/正式服务仍未验证，无实际编辑及部署。

A全套 Native 34/34 + #1250 9/9=43/43，增加在途异步隔离后同一registry套4/4复验，另上述跨组1/1。

第十七增量：全国候选控制台独立 JSON-line CLI / 可注入界面控制器 `xl-map-02-a-console.mjs` + `xl-map-02-a-console-cli.mjs`，只接受白名单动作，不接受URL、自定义operations/建楼、授权字段或activate。运行 `node development/map-versioning/xl-map-02-a-console-cli.mjs <明确本地provider.mjs>`，provider需返回 createLocalCandidateProviders() 所需配置（明确版本、现行版本、对应 HTTP call、原owner授权/list/load回调、可选close）。逐行输入 JSON，如 {"action":"versions"}、{"action":"selectVersion","key":"current"}、{"action":"districts"}、{"action":"selectDistrict","districtId":"YD-QL-01-D01"}、{"action":"objects","kind":"development-site","offset":0}、{"action":"selectObject","kind":"development-site","id":"已有公开ID"}、{"action":"candidates"}、{"action":"choose","candidateId":"已核owner候选ID","requestId":"本次唯一请求"}、{"action":"validate"}、{"action":"stage"}、{"action":"retry"}、{"action":"archive"}、{"action":"rollback"}、{"action":"cancel"}。当前/历史精确版本对应A全国296区影子清单及public registry；历史只读，不可写，缺版本拒绝不回落。选中区/类别/原ID需当前区摘要校验，原B/C/D/F候选列表及具体proposal必须由注入原owner和权限提供，控制台不自行创建几何/房号/权利。plan→validate→stage经现有原HTTP实施，stage使用journalEditorStore适配本地SQLite journal与显式外部CAS pin，绝不隐式追新头。取消仅清控制台计划/显示引用（不删暂存记录、非正式撤销，提交响应未定时应同请求retry），提交中不允许切换。回退仅引用原快照。

本地真实Node HTTP + JSON-line输入+临时SQLite一条完整测试通过：全国296区列表，原252建设地块的kind/district/id选择，独立构建的历史候选版本全296区真实读取与只读、未知版本409、原F真实fixture候选，撤销计划零写、owner权限拒零读取、plan/validate零条、stage撤权403零条、真实HTTP提交后响应被断开但SQLite已提交1条，同请求重新stage恢复原receipt且仍1条，归档与原回退引用、撤权禁止归档、禁activate、关闭重启原receipt精确重读。测试通过后临时目录清除。仅F实际候选在该控制台测试，不冒称C/D/B控制台UI已装配；其真实原owner读取与精确版本栅栏已见第十六增量。无正式游戏页面、浏览器玩家体验、业务和生产数据库、签署或站点部署。

可直接运行的明确隔离provider：`XL_MAP_A_CONSOLE_LOCAL=1 CITY_NATIONAL=1 node development/map-versioning/xl-map-02-a-console-cli.mjs development/map-versioning/xl-map-02-a-console-demo.mjs`，使用现有R850公开原252地块+F原fixture（本地候选仅青岚YD-QL-01-D01的F视觉对象；全国索引不等于全国所有原owner候选）。无需正式网站或账户。实际独立CLI进程输入selectDistrict/candidates/choose/validate/stage/rollback六条命令成功，stageId 728413a57c9677900074b612cbb933981aff17bbfdc01623e6657b2e4d383783，activate命令拒，退出清理临时SQLite。额外snapshotDistrict/snapshotObject（显式digest）、archiveById/rollbackById（显式原stageId）只读以现有授权读取旧/新对象，不进行实际回退。A35/35 + 原#1250守卫9/9=44/44，最终控制台目标原套1/1复验。

第十八增量：全国本机候选网页 `xl-map-02-a-console-web.mjs` + HTML/client，唯一后端是第十七增量CLI controller + 原HTTP/SQLite journal，不另造地图/编辑账本。启动 `XL_MAP_A_CONSOLE_LOCAL=1 CITY_NATIONAL=1 node development/map-versioning/xl-map-02-a-console-web.mjs development/map-versioning/xl-map-02-a-console-demo.mjs`，仅绑定127.0.0.1随机端口，启动打印独立随机会话token，页面手动输入（不放URL/cookie/localStorage）；只接同Host/Origin，所有API命令需token及注入本地授权，stage/retry再要求显式确认，严格命令白名单/16KiB请求上限、CSP同源/禁止frame、错误不暴露owner内部异常。网页仅通过候选命令选择版本、296区ID过滤、公开对象kind/id和源几何、owner候选ID与证据摘要、计划/验证差异、确认暂存、精确旧新快照/归档及原回退引用。刷新后重新输入token恢复服务内已确认receipt只读；未自动提交、无正式activate、正式权限或站点部署。当前demo仅实际R850原252公开建设地块与F视觉候选，其他B/C/D仍由原owner注入；完整全国registry非正式全建筑证明。

真实HTTP API + Chromium Playwright DOM 2/2：错误token、跨源、未确认拒；页面同296区检索、原公开ID、真实F候选、plan/validate、未勾确认拒、明确确认暂存、回退/快照、刷新恢复stageId与候选snapshot digest、归档同receipt、无JS错误。默认环境系统Chromium缺失、官方Playwright CDN403；另在/tmp临时npm @sparticuz/chromium解压实际独立浏览器，CHROMIUM_PATH=/tmp/chromium，不增加repo依赖。可复现命令 `CHROMIUM_PATH=/tmp/chromium CITY_NATIONAL=1 node --test development/map-versioning/xl-map-02-a-console-web.test.mjs`；没有实际浏览器的环境明确skip该浏览器测试，不冒称通过。

配套原公开目录可复用 `buildNationalPublicRegistry({manifest,map,sourceCommits:{B,C,D},residentialDirectory,nonresidentialSurvey,accessInventory,transferEndpoints,verifyOwnerSource})`，仅接受原owner公开投影及明确独立校验函数，不读取C私有房号、重算C/D/B几何或自发原ID。此为从第十五、十六精确整合测试提取的同一组合，不另建全国registry。使用共享builder的原精确C2865343/D025961ae/B9c1d5e1真实联验1/1，24,160楼栋及原依赖证据、registryDigest b7fcf4e3…完全同上，已供F等原候选consumer使用。

最终响应式真实DOM复验：1100/390/320px 三档均完成完整候选操作、刷新恢复及归档，页面无JS错误且scrollWidth不超viewport，另真实HTTP安全测试1/1，合计4/4；全页临时截图 `/tmp/ho-map-a-web-1100.png`（1100×2046）、`/tmp/ho-map-a-web-390.png`（390×2993）、`/tmp/ho-map-a-web-320.png`（320×3021）。仅截图本机候选页面，token输入黑点遮蔽，不上传repo。实际Chromium 158.0.8127.0；合法临时安装命令（不写repo依赖） `mkdir -p /tmp/xl-map-browser/npmcache; npm_config_cache=/tmp/xl-map-browser/npmcache npm install --prefix /tmp/xl-map-browser --no-audit --no-fund --ignore-scripts @sparticuz/chromium@158.0.1`，再从该临时目录 `node --input-type=module -e 'import chromium from "@sparticuz/chromium"; console.log(await chromium.executablePath())'`，原npm registry公开包，解压 `/tmp/chromium`，实际binary SHA256 78af8b346e62fd075f14f898754c867a217302095cac0efb5560f9307aff3121。系统Chromium未安装，未绕过正式站点授权；与官网运行环境无关。`XL_MAP_A_WEB_SCREENSHOTS=1 CHROMIUM_PATH=/tmp/chromium CITY_NATIONAL=1 node --test development/map-versioning/xl-map-02-a-console-web.test.mjs`。原全套A37/37+旧guard9/9=46/46（两浏览器用例初版），最终响应式套4/4已另行复验。

第十九增量：A全国网页新增原owner只读证据入口（`ownerReviews`/ `ownerReview` command + `createOwnerReviewSource`）。B原 transit dependencies（按当前选区，若选原道路ID则精确physicalId缩小）显示原lineId/physicalId、path/station digest、原区/接缝pin、所在区transition与unknown，正式运营/票价/座位均null；不将路线可能受影响等同已中断。E既有 planning dashboard handler的原五个pin由原owner提供，选区只读原聚合模型、地图下界、候选、正式unknown分栏，A不重新计算指标；链接仅为原证据摘要ID，不填任意URL或外部凭证，未注入owner时UI禁用。完整公开registry pin、原选区及原kind/id记录摘要、296区map index、B原shard/seam、E原五pins在读取前后校验并重复授权；任何原scope/版本变化不返回旧证据，无正式地图/数据库/产权/交通运营操作。

实际 opt-in `xl-map-02-a-owner-reviews.integration.mjs` 在独立源码树精确 B ce88ef325d3fc041bc03b31f152333aa177b7f1b、E 2a5a010291481a9db9f1a8ce1fa2c6e5549a7ceb、D d99d4bcdbc29fa9af97efcc914a4a0e23dd8ad6b、C 07b85999d51ae3f498fbf6e51d827923d4c9d0fe 与原owner提供公开聚合fixture（XL_MAP_A_OWNER_REVIEW_FIXTURES含proof/dDir/cExport及expectedC/D/Base独立pins，不随提交复制实际档案）。真实B 199原目录（不等于开通）、E原296区专项/住宅聚合复核；实际390px Chromium从A选区YD-BC-01-D01显示B原T0149依赖、E原容量四分栏，两次原E reader调用，模型数值与原reader同值，正式null；拒无权、错E摘要旧链接、B旧版本和撤权。真实独立1/1，无横向溢出。A源registry在此联验只注入全国原415道路及一项原D公开学校fixture，完整全国原公开building registry此前已另行精确联验，不重复创建或误称本轮所有对象均验。

A19最终全套A39/39+原#1250守卫9/9=48/48（含真实Chromium三档），另B/E精确联验1/1。

第二十增量：`exportPublicRegistryArchive({directory,registry})` / `openPublicRegistryArchive({directory,expectedArchiveDigest,maxCachedBlobs,maxCachedBytes})`，明确只允许真实 /tmp/xl-map-02-a-registry-* 候选目录、外部独立archive SHA pin、immutable JSON content blobs。原全量registry构建一次，逐区原顺序/总count/完整districtDigest复核，按200条固定原ref页与kind页内容寻址（不含全局版本字段），另按原ID hash前两位的256个公开对象bucket保存确切完整原record/owner provenance、同ID跨类inspect与冲突；不通过坐标造ID，不含房号/住户/权益/人员。写入仅临时目录内容寻址文件，已存在字节须匹配；读取端不import world/map、只装外部pin manifest、元数据与有限LRU（默认8页/8MiB，可明确4MiB），每个新读blob真实SHA/字节数/严格白名单与scope校验，O_NOFOLLOW及固定长度读取防异常，错误fail closed。readDistrictPin直接外部pin的精确元数据，高频读取零payload I/O；readDistrict支持原offset/limit/kind/expectedDistrictDigest及原顺序，readObject/inspectId同原public registry接口，现有HTTP授权/304/版本机制原样复用；对完整registry pin的历史查询严格一致，非正式库/服务。新全局版本不破坏未变区页内容；原对象bucket含完整来源commit/revision，原全局来源更新可产生新bucket字节，不能偷换source provenance。旧archive仍按其独立外部pin读。

G同量基准：独立 `CITY_NATIONAL=1 node development/map-versioning/xl-map-02-a-registry-archive-build.mjs /tmp/xl-map-02-a-registry-...` 从原R850 admin/road/transit/development实际公开目录建22,654对象、25,404区refs，全部296区、每对象原结果和inspect、各种分页/类别读回等于原全量registry。archiveDigest 9bd6bb1a383479c894a6aaf40a421d0751d1a66aa1d579272534d27d27bd21a8；registryDigest 5d571e97f8be01eaeb47d3271e33f8349a329a18df356fbd52a444fa39b4f0d7；manifest384,374 B，共2390候选文件/29,577,262 B实际字节。原全量/独立归档进程同359页、25,404 refs、6,005,789 B响应、SHA3d17d9ca63aeec9e944cfd29e47e7528f25f7aca8b4197ce03f2945430f61c55。两次干净独立进程测量：原RSS536,125,440/549,875,712 B，归档53,784,576/62,259,200 B；本地扫描wall 135.34→101.85ms、95.80→116.00ms；不同采样有差异，不能承诺延迟提升，没有正式玩家负载或生产网络。缓存8页≤4MiB，首次全量359次读blob，无失配。复现 `CITY_NATIONAL=1 node development/map-versioning/xl-map-02-a-registry-archive-scan.mjs --source` 对比同脚本目录+独立archiveDigest；第二个进程不加载原地图。真实原HTTP同一页200/304再撤权403、同payload；无缩减候选。保留一份明确临时归档供G同量接口联验，不入repo/生产。

独立隔离源地块矩形横移1世界单位，A同原ID source candidate新版本（不是正式建设）：仅1区digest及页refs变化，295区全部页refs完全相同，旧/新各有精确archive digest，旧pin查新版拒、精确未变区保持；篡改已归档页及对象bucket fail closed、错误外部pin拒。实际独立C2865343/D025961ae/B9c1d5e1扩展组合 `XL_MAP_A_FULL_ARCHIVE_CHECK=1` 同此前A原owner联验：70,976原公开对象、73,726区refs，611页/17,630,309 B响应SHA38c14680bf984b082bb384edb88f3acd9f5fba0b453d7fa0e3c88719cb22edc2完全一致，完整manifest517,912 B、独立只读进程RSS80,330,752 B。源组合测试进程含原地图/档案验证RSS826,494,976 B，不混作同量独立G基线；全国公开样本仍非完整正式物理世界。所有独立归档/测试数据从真实源目录生成，测试清理临时目录，不上传模拟容量/正式记录，不改变正式资产与站点。

A20最终全套A41/41 + 原#1250守卫9/9=50/50（含实际Chromium三档），扩展精确B/C/D组合1/1。最终独立同量RSS 550,883,328→62,078,976 B、wall106.38→114.23ms、P95 0.79→0.86ms，原完整page SHA/数量保持。目标区/对象归档篡改负例拒绝。

A20补充同量一次性构建独立成本：原R850 22,654对象归档，单独新进程 import916.83ms、原registry构建4003.85ms、archive写1386.97ms、总6307.65ms，process.resourceUsage().maxRSS 623,083,520 B，实际内容29,577,262 B/2390文件/manifest384,374 B，archiveDigest与此前完全一致。该成本不是请求进程运行RSS或延迟。

第二十一增量：`verifyPublicRegistryArchive` 为切换前独立完整源校验（所有原对象bucket逐字SHA、公开schema与semantic recordDigest，全部296区原顺序页+完整districtDigest，各kind分页与原全区过滤逐条一致、所有对象/区交叉引用精确且完整）。独立候选版本生命周期 `openPublicRegistryLifecycle({directory,initialArchiveDigest,expectedLifecyclePin,recoveryRequest?})`，同A原SQLite对象journal的FULL synchronous/BEGIN IMMEDIATE/外部独立pin/CAS原则，固定临时candidate-registry-lifecycle.sqlite，不是正式发布服务。初始化原完整archive验证，`switchCandidate({requestId,expectedLifecyclePin,candidateArchiveDigest})` 先验新完整archive，锁内再次验证精确外部manifest、当前world/原版本、原指针及request，事务插入不可变引用链及原子CAS head；旧pin/同号异单/错archive/坏页拒绝。所有历史archive引用永久留存（仅隔离候选目录），同请求重放返回原receipt及当前观察指针，不能假称旧回执仍是当前；重启当前pin不匹配拒，失去提交响应仅上一外部pin+完全相同最后requestId与archiveDigest可恢复原receipt。绝无正式激活入口。

`acquireCurrentReader` / `acquireHistoricalReader` 独立lease绑定原archive精确pin，旧已获reader无须追新head，旧实例发新lease须重开当前独立pin；release只记lease结束、不删快照。进程异常退出的未释放lease保守留存，不自动过期或猜测无人使用。`dryRunCleanup({protectedArchiveDigests})` 只在明确临时目录计算保留当前/全部历史/原回退引用/活跃或异常未释放lease/明确调用者保护的草稿archive及其全部内容寻址文件，列未引用digest和字节数，deletedCount恒0，无任何实际删除或正式存储操作。外部文件恶意改变仍由内容SHA读拒绝；候选导出永不覆盖原有内容寻址字节。

实际同量22,654原公开源候选，隔离1个原对象矩形横移候选新版本，原296区中仅1区page manifest变化、295区原页digest及磁盘文件mtime完全不变；原物理owner未被改写。实际独立子进程在SQLite insert后commit前直接退出：原pointer seq0、旧page仍读；另真实事务屏障时旧reader连续10次读取原页，切换后旧页与新页各自精确pin，再让独立新reader进程保持lease与原进程旧reader同时10次旧读，互不混版。独立新reader异常退出保留lease；实际SQLite只读写拒、候选页篡改拒，当前seq仍1。真实HTTP旧页200/304、将旧pin请求新版本409、撤权403；第二次切换后提交子进程直接退出无响应，凭上一外部pin和同请求恢复seq2，异请求拒，同请求幂等，旧回退原页可精确重读。dry-run保留3档历史/活跃与调用者保护草稿，孤立测试blob仅列规划零删除，原正式存储不访问。测试清理整个隔离目录（不含G正在用的另一公开archive）。未触正式数据、签署或部署。

A21全套Native A42/42+原#1250守卫9/9=51/51（含实际Chromium三档），最终候选生命周期目标1/1，真实子进程并发旧新读20次及故障恢复。

第二十二增量：`createCandidateRegistryEditorBridge({directory,lifecycle,journal,resolveOwnerArchive,verifyOwnerArchive,authorize,ownerReviewSource?})` 把原对象stage与全国公共source archive精确候选引用关联。明确两独立SQLite：先有原object journal完整stage/原archive SHA/receipt SHA，再由原owner明确注入完整候选公共archive外部SHA及每个物理对象原kind/id的旧/新recordDigest映射；不复制C/D建筑生成器，不推断施工权。所有实际物理变化区必须等于原stage物理变更集合、视觉区独立不进入公共物理registry；所有声明区都有页，变化区的原全量public refs差异必须恰好等于原物理对象映射（拒绝同区额外对象/未声明区），原source-stop-box几何与原旧快照及实际候选record逐字对照，非stop-box原owner另验。完整候选archive全部区/对象bucket再次独立核验，原owner证据与明确临时权限读前/范围/写前重核。prepare仅写immutable绑定证明（含stage/原对象archive/旧新公开archive/原owner摘要/声明区与变化区/旧新registry pin），未绑定状态可见，无当前指针变化。commit用绑定SHA作为生命周期 requestId 的不可变链前缀、旧外部CAS pin与原证据回检；一次candidate pointer事务仅在全部准备成功后绑定。双库不是一笔物理事务：失败时原对象stage作为未绑定候选历史保留（绝不删除或假称当前），不出现部分区成为当前；提交后响应遗失同原bindingDigest恢复原receipt、不重复推进。生命周期dry-run保留已绑定证据文件及旧archive历史，明确临时范围。

CLI/本机Web新增原候选准备公共引用、明确勾选确认推进候选引用、同摘要重试/历史只读绑定、原/新精确区页、原owner B/E证据目录/读取（精确原registry version）、原回退引用（只读，不执行）。原stage journal、公开候选archive、绑定proof与生命周期链各自有独立pin，刷新恢复原已确认引用，不改正式版本。候选新版若原owner B/E尚未输出同版本证据，拒旧证据而非自动重签旧报告；历史原版本仍可按原owner明确注入读取。没有正式激活、生产发布或正式地图入口。

真实Chromium390px，原A R850两个不同区已有公开建设用地矩形隔离1单位改动+F真实视觉第三不同区，原stage3区/公开物理仅2区变化（不是证明单栋跨区施工）；不完整archive拒、未绑定无法读为当前、未确认/撤权拒、实际SQLite head前故障当前seq0，原stage始终1条；commit后模拟响应失踪当前seq1，同bindingDigest再次明确确认恢复原receipt且仍seq1。绑定SHA 175155262c5fb8d1ac7ac22058a274b991d139794f4d6eb6ea0a9752ffa0a4a0，真实原/新页、原回退、刷新恢复、独立新进程凭精确生命周期pin读绑定receipt与新版原区摘要、dry-run保护绑定文件零删。测试1/1（候选fixture非正式owner审批）。精确B ce88ef325d3fc041bc03b31f152333aa177b7f1b、E 2a5a010291481a9db9f1a8ce1fa2c6e5549a7ceb、D d99d4bcdbc29fa9af97efcc914a4a0e23dd8ad6b、C 07b85999d51ae3f498fbf6e51d827923d4c9d0fe 的原聚合真实fixture另实际Chromium1/1：绑定后原档案YD-BC-01-D01复读B原T0149与E容量原聚合（E1次、B5次、199线路），正式null；切新版后原证据拒且原owner读计数不增加。原证据版本没有偷换，未取得同新版owner输出则未知。所有临时目录测试后清除，非官网/正式数据。

最终精确B/E opt-in 实跑1/1含同bindingDigest响应失踪恢复及journal/lifecycle两个库实际关闭、凭独立外部pins重启后原绑定receipt与原对象回退snapshot精确再读。曾在同时运行三个重载任务时一个单独test进程无断言诊断退出；后串行原套及精确组合复验，不将中断计为通过。

A22最终串行全套Native A43/43+原#1250守卫9/9=52/52（含真实Chromium三档、实际候选绑定与恢复、全量归档），另原B/E精确实际DOM组合1/1。

第二十三增量：统一候选正式发布前交接报告 `createMapActivationHandoff({journal,lifecycle,registryBinding,readArchivePin,classifyPhysicalOwner,readAuthorityReceipts,verifyAuthorityReceipt,readPriorOwnerEvidence,readArtifactEvidence,verifyArtifactAuthority,readIntegrationBaseline,authorize})`。完全只读，不实现正式activate、publish、证书签发或权限升级。复用已验原对象stage、archive SHA/receipt SHA及重算原plan、当前候选生命周期指针/父候选/新公开archive精确pin、原对象kind/ID/geometry/appearance before/after digest、原owner证据、完整受影响区与剩余区计数。物理候选必须精准绑定当前公共archive，否则明确blocked；视觉only原物理不变时公共archive pin保持原样，不错误要求B/C/D/E或施工权。原权威要求：视觉only map-owner、F、H、publisher；物理另B道路入口导航碰撞、C住宅地址/布局/资产兼容或D非住宅功能空间（原owner分类必须独立，未知显式blocked）、E人口住宅/jobs/服务容量影响、原权利holder。H与publisher仍必需。原候选研究证据与正式原权威验收分列。

原owner receipt envelope仅本地传递结构（非签名）：authority、requirementId、精确scopePinDigest、所覆盖原区/对象、evidenceDigest、result、原receiptDigest，独立原owner verifier必须确认。同虚构/过期/不同原stage/区/对象/候选pin/重复收据不采纳，见到accepted文字不等于formal acceptance；candidate-evidence-verified仅研究，blocked-original-owner证据列原报告/原item/原stage/原因摘要；所有正式收据与实际制品均待真实持有方。原#1250/66签署守卫仅用明确publisher-reviewed-code-only当期真实parent/candidate制品、独立当前worker SHA、release revision与scope pin才运行，当前缺实际制品及worker，明确blocked；R850源码/历史hash-only签署proof不冒称R853当期证据。R853 eee6f19bf8a16f931fc4ad9c571b18ef0f576e02（本轮协调方实际integration查看、地图源几何方向未变）与本候选原R850 df9f7d64源pin明确分列，当前正式worker pin未知、正式当期artifact未知，candidate source与当前integration差异硬block等待原持有方当期复核，不擅rebase/签发。报告摘要为完整本地报告hash，不是发布授权；旧报告hash与重算变化明确previousReviewMatches=false。CLI/网页添加只读候选阶段/生命周期/原权威回执报告和真实JSON下载，导出前重新核对同一stage/当前版本/原回执，撤回或输入改动拒旧报告导出；无正式激活按钮。

实际原F视觉paving及D杏花旧坊小学原152.75㎡→未放置245㎡候选，原D物理/真实F混合stage复现E原snapshot2f6af8bf2b7b3ec9006864a3ff78616be3b3c915340033f861e34d3f5e72f447。精确E b91c831ae9c4e869e2c4800164f7ad7d9e3f5803/C853faa2d01393691db007b894f40de9cc9d834b7原报告 `XL_MAP_E_REVIEW_FIXTURE` 注入实际公开D/B候选与C原未置地块（不把其他C对象混入D stage），原owner source reportDigest 937661bf5d829021f1a8e1bd71594d667e34375495d2e75fecac487623e3fb13、readinessEvidenceDigest 6121deb6ad64a31d53d014377d2393c2ac115f166c2c837c43500973786a65a3 精确读取。仅同D物体、同snapshot时原B cross-tile-owner-unknown、E设施容量未知→owner-blocked，D geometry→candidate-evidence-only；D-only原另一snapshot4bf6b055…虽同objectDigest及ownerReferenceDigest，原E报告仅列priorCandidateEvidence (currentAcceptance=false)，绝不冒称当前验收。原C新建未置地块没加入D stage，不混入权利/新增地址。实际Chromium390px真实核对、阻塞、撤回、旧报告导出拒、更新报告JSON真实下载，所有正式/真实owner审批仍缺而blocked。精确额外组合目标1/1，reportDigest 09ff7d249ec527643e999d937f58e3278accebc7a37a26ba86edc5af90abb505（以实测实际输出为准）；正式签署、制品、上线均未知/未执行。候选仍从原R850无风险source工作，不将R853正式制品从历史源码重建冒充。

A23提交后完整串行Native A44/44+原#1250 guard9/9=53/53，无skip/fail；精确原E/C实际DOM额外1/1。

第二十四增量：`createHandoffPackageArchive({directory,handoff,authorize})` 只在明确真实临时候选registry目录保存不可变候选交接包 JSON（不签署、不正式发布）。create必须给精确最新reportDigest、原stage及原生命周期pin/binding pin，并重跑原handoff/原权威证据，撤回/过期/变化时拒以旧报告创建。有明确外部SHA packageDigest；原候选报告内部reportDigest、外部完整包bytes digest及所有原stage/父新候选/区/对象/回执摘要分别保留，read/export/compare再核权限与实际包SHA，历史只读不等于当前审批。签署清单仅复用现有#1250历史R850公开66路径名称，逐项标为当期publisher pin待提供、raw/gzip SHA=null（非R853当期签署记录）；当前正式integration R853 eee6…、候选source R850 df9…、当期实际worker SHA未知，所需当期实际代码母版/候选制品、独立reviewed delta、66 raw/gzip pins及原发布方真实回执列在包中。原实际artifact guard成功时新增reviewedDeltaDigest和signedAssetPinsDigest（只摘要，不签署）；当前R853真实包缺仍blocked。每原owner要求明确scopePinDigest/区/对象/所缺原回执；candidate-only/owner-blocked/正式独立回执严格分开，package localPackageNotSignature=true，activationEligible/formalPublishAuthorized恒false。

本机管理器新增可读状态表、明确当前版本与worker/制品缺项、历史66路径详情、全部未正式验收/仅候选/正式原回执/旧研究筛选（总数保持）、新旧包对照与明确历史包JSON下载。撤回原回执后旧report不能作为当前新包创建；原包仍保留可读；同stage对照显示回执状态与证据摘要变化，异stage原/新候选archive版本与scope分开。原生命周期dry-run可由调用者明确保护package内容SHA，重新核字节、只规划零删除，未改变任何正式存储。

真实Chromium390px普通目标F+D候选、异stage视觉旧archive vs混合新archive、同stage回执撤回、未正式验收/仅候选/正式回执空列表筛选、历史66逐项缺当期pin、实际JSON下载后重算packageDigest完全一致；显式保护3包dry-run零删除，篡改历史包字节读拒。普通目标与原#1250 guard新增摘要回归4/4（合成守卫测试只证算法，非真实publisher制品）。精确E/C原ready-evidence组合另真实DOM验证（同stageB/E阻塞、D候选only；正式回执仍0），旧R850 source不冒R853正式artifact。候选文件全部在隔离临时目录，测试清理，不上传真实正式记录，不实现激活或本地签名。

A24精确原E/C真实DOM终版1/1：异stage旧视觉包5498b2b599711af05c725d5364347a6c38e0f060766597293a5b12656ceb04d3、新混合包45d45804b7f4a23b77d0ef64d322653ae52d5db328e7b7ca0ac1d95451591b50、同stage撤回后包8b05b7b60a20da6b5eebc809009e997607c822d0f40bde690eb2c9dfc75f9c0f；4原回执状态变化、正式回执0、历史签署路径66、实际下载SHA复核。原R850源与R853正式当前integration分列。

A24最终完整串行Native A44/44+原guard9/9=53/53，无fail/skip（真实原E/C额外1/1）。

第二十五增量：全国原source空间审查 `createSpatialReviewSource({readRegistry,readMapManifest,readMapShard,authorize,readIntegrationBaseline})` + 现有独立候选控制台SVG。复用原A轻量全国manifest和按需原shard、原公开档案reader，不建另一套全国地图/不读取C私房号/产权，也不改正式 renderer。全296原区、63市、12州唯一索引、原registry district pin复核，不先加载全国payload；所选区必须完整核map源revision/manifest/shardDigest/原行政geometryRevision、原public registry pin与districtDigest、按kind/页最多100原ref及每原对象recordDigest/geometryRevision，严格当前pin，旧查询/坏shard拒。读前、区范围、每对象原ID与实际所有相关区、响应前重核授权，撤权图形清空；原kind未知/冲突几何不猜、不渲染。按XL-KM-SE-1原行政km、24,000世界单位/km转换原Point/Rectangle/LineString/Polygon/MultiPolygon，只用于显示；原几何保持，不裁剪/推断真实路权、通达和运营，行政候选面积调用A现有measurePolygon，原rectangle面积仅公开样本（development-site为stop-box绝非法定地块面积，building为原矩形占地而非整栋楼面/真实可用面积）。单页geometry数字超预算明确拒并要求小页，不丢对象/伪造形状。独立控制台可按原区/原类别/原分页显示行政边界、原公开对象SVG；原ID选择（键盘/点击）、选中对象放大/缩小及返回全区，标记仅供选取不等占地，视域缩放不改原几何；候选物理前后叠层另后续，不把R850图当正式现状。

实际两组全国真实source验证：原22,654对象archive（原开发地块仅63区有source样本）296区全部实际shard+空间投影；原完整A/C/D/B 70,976对象archive 外部SHA b8ee59400a2d5b645c80cd063875d3d1edb604e50049d5b9eb01beaaa5308c59，296区全部实际shard+building原geometry投影且每区有至少原样本（非程序化所有楼栋），实际杏花旧坊小学road-964043736 / YD-XL-XLC-YX 原矩形152.75㎡及原road polyline，精确原公开object digest/单位换算。真实Chromium158.0.8127.0 1100/390/320px三档浏览器选择、原ID读、精确缩放与回到全区、三档无横向溢出/JS错；错public pin、坏原shard、授权拒/撤权DOM清空。原源还是R850 df9f7d64，当前正式integration协调方实际核R856 e65369f831ff8a6812c13ef70aa47361d025926c（无原静态图源/A接口改动），图明确不是正式R856；上一R853交接包为当时历史，A候选handoff当前integration显示亦更新R856，当前正式worker/实际签署与制品未获仍blocked。

真实本机截图例 `/tmp/ho-map-a-spatial-building-zoom-390.png`（原学校公开矩形与同页周边原楼栋、橙色当前选中），`/tmp/ho-map-a-spatial-road-390.png`（原行政区界与route polyline源证据），另1100/320档及原区全图；已肉眼检查390两张，不是官网或普通玩家正式地图，截图与临时archive不入repo。复现 `CHROMIUM_PATH=/tmp/chromium CITY_NATIONAL=1 XL_MAP_A_SPATIAL_SCREENSHOTS=1 node --test development/map-versioning/xl-map-02-a-spatial-review.test.mjs`；额外 `XL_MAP_A_SPATIAL_ARCHIVE='{"directory":"/tmp/xl-map-02-a-registry-...","archiveDigest":"b8ee..."}'` 指向真实原owner完整公开archive（只读，不改G共享临时文件）。所有普通测试隔离目录清除，无正式写/签署/发布。

A25最终普通空间图与R856交接回归2/2，完整70,976原公开archive额外真实三档1/1。原地图坐标、样本与正式未知分开。

A25最终完整Native A45/45+原guard9/9=54/54，无skip/fail（完整70976源档额外1/1）。

第二十六增量：`createSpatialComparisonSource` 复用原A空间边界读取及公开对象archive、已验证的object-stage→public archive binding。选择原kind/id与精确bindingDigest，对照原/新public recordDigest及geometryRevision、精确原/新archive pin、受影响区完整296元数据逐区核对（变化区必须等于原binding physical changes），原行政边界同manifest digest时仅复用原验证shard，不给不同版伪造行政几何；不同manifest需实际新shard证据。授权前/实际对象全部相关区/返回前重复核验，历史binding明示历史只读，候选不更改正式导航/道路/权利。原D真实原地图杏花旧坊小学road-964043736 原152.75㎡→候选245㎡（差92.25㎡，原E public impact确认unplaced-alternative、实际权利/正式容量未知），仅原区YD-XL-XLC-YX变化、295区原样。实际390px Chromium原/新几何切换、叠层、撤回显示（不删原stage、不回滚正式资产）、精确pin与授权拒；截图 `/tmp/ho-map-a-overlay-d-390.png` 实际看过，蓝原矩形/橙虚线未置候选。

可选原C/D公开未置候选接口 `readOwnerDistrictSummary` / `listOwnerCandidates` / `readOwnerCandidate` + 独立原owner verify。严格白名单仅原公开source kind/ID/district及原recordDigest/geometryRevision、原owner commit/候选引用digest、公开原门点和原owner明确给出的外廓或组件；无几何保持null，不由设计面积造轮廓，不读取/输出旧房号或私室。C23实际原deficit export 58383f95563c7934a5bf93cd5f4598e980ba8fa299f8d42067815e9daaa473af（原C4f163b32），原verifyDeficientAreaExport复核与真实296区缺口摘要、25,698原冲突层，公开聚合不透旧编号/住户/权益，面积为候选原栋分项、不认为地块并集。C24精确35ec6c8dfa3bd6626ea1d552d3f1a6481e866a33 原公开最终报告与readDeficientAlternativeDistrictPage逐区digest原验，296区10,549原候选引用全部可审；真实唯一原无观察冲突正交备选YD-FY-05-D01 road-1529179957（原Rect[8696222,13214078,235,228]、原门[8696339.5,13214336]，同原A完整公开archive building/public-entrance逐字匹配），使用C原5个正交矩形组件逐个以MultiPolygon组件显示（绝不以chosen.envelope外接矩形替代、也不冒完整合法并集），owner供应面积133.0034722222222㎡，原门保留、候选未放置，ownerReviewBlockedReason multi-component-topology-and-land-owner-review-required，实际地权/新拓扑/运营容量未知。真实390px DOM绘制5组件/原门标记、可独立选择/撤回，截图 `/tmp/ho-map-a-overlay-c-390.png` 已查看；原R850 archive中C286原geometry和C35新候选来源分别保留。目标普通D fixture1/1（无原placement证据时明确unknown），真实原D impact/C23/C24联合1/1。测试实际档案只读，不把公开样本说正式全国所有建筑，不新增正式地址/产权/房号/导航/上线。

当前协调已核正式integration先R857 1af5830718807ece7b927c8dfc44aecc8501b5a0（读取PROJECT_RULES§7/7.1，显示日历与累计模拟时间分离，回调不撤销真实权益、确定性重演），后R858 8932b1c4d2c1262f0ced25bbff9442037e2c5046（原source静态图未变）；A只依赖明确source/snapshot/archive/receipt pin，不读取显示时钟或借时钟重签/恢复审批。原候选仍R850 df9f7d64，当前R858明确另列。仅记录上游R856公开生产回执（部署ID7c800672-ca7f-47d4-9539-b7274d029c71，100%，43模块77绑定、66签署资源保留，worker缩写cbaaab0e），非当前R858完整worker SHA/实际制品/本候选正式审批；当前正式worker完整SHA未知，artifact gate硬blocked。

A26最终串行普通原D叠层/全国空间审查/R858交接目标3/3，精确原C23/C24+D联合实际DOM1/1；实际旧/新D与C24五组件截图均已查看。原R850读者不被日历标签或正式R858版本改变而隐式点亮、正式导航仍未写。

第二十七增量：E旧dashboard同revision原owner绑定严格迁移（E #1452 f22217bc5d8f12bfa54670a7516bfda20ac7b87d）。A `createOwnerReviewSource` 现在必须注入 `verifyCapacityBinding(e,{districtId,pin})`，不能只信E response的原五个全局pin；必须有原 `sourceBindings.baseAndSpecialized` 与 `sourceBindings.residential`、原区/源revision/原baseProof/专项manifest/C export exact pin、两独立bindingDigest真核，再由原E projection/residential bound读回与原owner verify函数逐一验证。A不重建E指标或C/D档案验证，不接受旧未绑定JSON。原E组合 `refreshBound({source,expectedManifestDigest})`，旧raw读取仅供原兼容函数，当前普通dashboard handler注入 readBoundDistrict/readBoundResidential/verifyDistrictBinding/verifyResidentialBinding 复用原owner。E返回公开聚合sourceBindings可读，原正式容量仍null。

真实精确Bce88ef3/Ef22217bc/Dd99d4bc/C07b859联合2/2：原296区聚合绑定、A真实Chromium原T0149/E容量和已绑定D候选原历史owner证据复读；原普通旧无bound handler返回503，A收到同revision原真实JSON删binding拒绝、重算伪造binding hash但原owner实际读回不一致拒；旧五pin/旧B版本、撤权拒，原E完整真实值可按原当前pin读。切换候选新版仍不读旧owner数据（计数保持）；未重签原E凭据、未改变正式服务/生产入口。原R850候选证据不冒当前R858正式工件或权利。

### A28 全国共同多组件几何及原子跨分片候选
- `createCandidateComponentTopology(manifest).checkComponents` 接C/D原owner组件（世界单位矩形、稳定源ID、完整声明区、明确独立或连通）、原门与原外廓。复用原296区/405行政缝：跨界时核每条裁切边的原共享缝、按边交点做精确开单元分区及逐点唯一行政归属，拒绝未知边/缝、缝隙、重叠、漏声明、精度不明。边连接须共享正长度边，接角不算。面积仅组件内部不重叠之和，边界权属无结论；几何相邻不等于B正式通行，C房间/旧号映射、D建筑/服务容量、产权、结构、消防及正式建设全部各owner另外核实。无任何正式激活。
- 真实R850原BC州相邻区 YD-BC-01-D01/D02 共享斜缝实际生成隔离20m×20m跨界候选和另一相邻组件（候选测试ID不是正式ID），旧A object store 原子 plan/validate/stage；组件集合严格共同重叠检查，同批2区变化、294其余区原引用不变、旧252对象与全国快照完整回读/归档恢复。错摘要/漏声明/重叠/计划错、原门移动、未知源拒绝。新增 `owner-rectilinear-components` 只接受明确原owner候选证明；旧类型原兼容，公开archive实体转换与正式产权/导航仍不得自行认定。
- 实际C25五正交组件原对象 road-1529179957：133.0034722222222㎡、原足迹与原门均保留，行政几何证据正确；B24独立双原frame真实747地面样本54原步道冲突，两原tile，0车体测试/紧急交通未核，仍明确阻塞。A不把原C24单frame历史“未观察冲突”写成当前清除。原A26公开叠层另外核B真实 request/receipt、精确组件/原门/原footprint、C28当前共同layerDigest与原owner verifier；5组件照旧、附4条独立冲突条带、当前B阻塞UI及其余10548条未复核。原C24历史仍原值。实际B owner 6b33b1286fa2da7ba494ce8d33c88c5aafe5fc33、B receipt `4624fc37d6f2899bd772e3be699c37c38263d1355cbcfc8a41e2b6a434a7d32e`、C当前layer `b937d1286cd9aa66b6e02c0b6eb570fb9bd3015def58e84b0356dbf4fab0492d`。实际另外C/B有限备选不能覆盖此不可变历史候选。
- 复现：`CITY_NATIONAL=1 XL_MAP_A_B_RECTILINEAR_FIXTURE=/tmp/xlmap-b-rectilinear-evidence-original.json node --test development/map-versioning/xl-map-02-a-component-topology.test.mjs`，实际3/3（B临时公开证据SHA256 503d90295085b1486a2f14c60fb1d6bd9b1d331e859943137ebda394ace76400）。真实Chromium隔离390屏 C24/D/E公开源叠层联合1/1，原C23 296区/25,698层、C24 10,549候选；旧overlay配置另增 `bEvidence` 为上述实际B文件及 `bLayer` 为 `/tmp/ho-c-current-b-road-layer-exact.json`，仅原owner公开证据，非生产地图。当前integration候选796ee8091acfdf5155c280e1c8a1bf53da82e815，R850固定地图源到已知R858/此最新integration原静态地图无变化；新正式工件/签署/发布仍未由本组取得，不称正式上线。

### A29 同量公开空间页内部按bucket批读取（H实际15线场景）
- 仅内部 archive `readObjects({ ...pin,references:[{kind,id,expectedRecordDigest}...] })`，最多100项目、完整精确原记录pin、拒重复/缺失/坏blob，直接完整全选或null；未增加HTTP批量入口或公开字段。空间页先逐对象全部完成权限before-read，再一次迭代已授权原页；归档请求局部按bucket分组、已驻留bucket优先，避免本页冷读提前驱逐尚需热bucket；每对象仍逐一复核记录/geometry/district和after-read，最后district与registry当前pin复核。原返回字段、原序和全量原图完全相同，不加全局缓存、不增加8blob/8MiB预算。仅内部stats新增batch计数。
- 使用H原22654对象/25404区refs的同archive pin 9bd6bb1a…、同YD-BC-01-D01实际T0149在内15原路线、同9页（1冷8热），原144次blob/9,449,361字节→88次/5,497,593字节，56 cache hits，每135对象完整；每个前后权限检查135次，前拒绝0新batch、后拒绝无响应，错pin/重复/错摘要/单坏bucket/撤回拒绝。旧/新空间源码响应逐次深等价，直接响应SHA f665a4e290055aa5aea62d1b827d43e63c734de7b910a3db82f2d2377ea1863f。本机同Node路径单次观测225.0→128.2ms（不推广到正式服务器或浏览器帧率）。真实原296区及Chromium1100/390/320同隔离原图操作通过；H可独立同源GUI重跑。针对性2/2；完整A suite待整洁树复验。仍不触及生产源、正式数据或授权。

### A30 精确owner组件公共候选绑定 + 独立B26当前阻塞
- 复用A28真实共同斜缝组件、原stage journal与原public archive lifecycle pointer CAS。新增候选claim `candidate-owner-component-geometry`，MultiPolygon仅逐原矩形组件绘制（共享边保留、非正式GeoJSON union/地籍/道路拓扑），`candidateComponentPublicGeometry` 仅映射owner给出的组件；A bridge必须原stage组件集合证明、同实际地图版/manifest、原对象ID、原声明区与精确component geometry等价，旧矩形或旧组件原门/原足迹保持，原owner独立校验另必需。错bbox填补原凹口即使测试owner提供肯定也拒，未绑定stage历史保留、无半当前。新增原A canonical `shadowObjectValueDigest(value)` 供F等兼容原object digest，不改变已有canonical、区或archive hash算法。
- 原22654公开源，真实YD-BC-01-D01↔D02斜缝的隔离候选2对象3组件原子绑定，2区变、294原区摘要逐一相同，原L形441.6667㎡（矩形外接600㎡不得替代）及100㎡另一候选，旧指针回读/撤回及实际390px Chromium历史叠层均通过，不写正式。独立原全国252 development-site源目录测试，实际稳定ID road-962793970同ID并保原门、原69.59375㎡候选72.3229167㎡，1区变295保持；只隔离测试组件，非原业主审批。首轮额外第三全registry+Chrome同进程runner未返回子结果失败，分离进程保留原22654完整场景、独立真实252类别场景后3/3通过，不能以首次失败当验收。
- 独立C30新组件 `cdd6c93b619ce24dade4b05336730c03d0deb5aa3b61b4aadfa65a0c9e427400` 与旧C24/B24 digest 不同；`createRectilinearRoadEvidenceReview` 用实际原完整public archive b8ee5940…、原building/door record digest、原shard和request/receipt逐字摘要，A几何5组件131.513889㎡、保原足迹/旧门，但B26 owner cfa603f4f37878c37ddefbf2bd7a68be81ccebc9 680地面0路/步道/水、4775原合法静态公交姿态失33、假设安全外缘失43，仍明确 blocked、mayStagePhysical:false、真实交通/应急未知、无正式激活。旧B24/C24 54/747原冲突历史不改。B26原公开临时q/receipt SHA256365ed272158c98047f9fd00f43bcdbdc9a92f5f2ca8cae4e572b0801f23fd9c7，reviewDigest62bdcd8540d65770bff02b1beb3535bfc3a25c8ecc0d066d1bf5125d196720fa。无返回C私室或旧明文房号。
- 真实复现 `CITY_NATIONAL=1 CHROMIUM_PATH=/tmp/chromium XL_MAP_A_B26_FIXTURE=/tmp/xlmap-b-c30-margin-evidence.json XL_MAP_A_FULL_REGISTRY='{"directory":"/tmp/xl-map-02-a-registry-g-full-WQONFe","archiveDigest":"b8ee59400a2d5b645c80cd063875d3d1edb604e50049d5b9eb01beaaa5308c59"}' node --test --test-concurrency=1 development/map-versioning/xl-map-02-a-component-binding.test.mjs development/map-versioning/xl-map-02-a-component-replacement.test.mjs`，3/3，24.28s。A29前一整洁tree0398d68实际整套50/50 native/Chrome与B24 fixture成功，H独立同量3进程真GUI同原pin/SVG、4/15图形和14请求，15线blob144→88、字节42%减少；A25→A29旧raw JSON SHA差来自字段序与原㎡算式14e-15量级，不是少源图形，A29同代码内部批读前后完全深等价。A30完整回归下一整洁树另跑，不称现网验收。

### A31 原D supplemental晴日商场真实公开目录补口（非新建）
- B27现场原D1417原source校园审阅发现旧A b8ee 1416原source exact、一真实原商场原图存在但原公开目录缺；D exact65f1579ae5b2addbfc5ae16e099cdc49ab55e9fd 已核 D original supplemental owner archive `a37c5247ab681b67b2514dd159dc8b85521a04ccc4581e5cbadb06fa9d1926cd`、原YD-XL-XLC-YX区档 `1b199e120447e3c8626f5eb976c10fd23ddebf7b865abbf7ec903fa7147c000d`，D原plan reader/floorplan/survey/programme 四文件原远端blob与实际读取逐一精确核对（47820ccd/906c1a2a/10588cd5/3086db0f）。`adaptOriginalSunnyMallPublicSource` 仅取原 supplemental source ID/矩形/门/区/tile，另原sunnyMallId、sunnyMallFloor、map.at原lot/marker及A行政原多边形严格复核，拒错geometry/无owner，不取D楼层方案、租户、权益、产能或新建候选。`road-965959729` 原source district YD-XL-XLC-YX，tile241489932，原rect [7841903,8346972,274,158]，门[7842040,8347160]，原A public building/entrance 两kind仅原有对象补目录，源码原图从未少建筑。新building digest e51281628fa759445f5804606c20695d9ecc7e8885deac05d2040cdbc7b27a12，entrance 7fcec2115f233ffee5a54d52681bd44d9a5f71f1768bd9dc42e9c9324d388518，owner source投影receipt 2642a8dfa275e070fa46001636f110681f859eff3752df3292ca2100d08e744e；实际容量/权益仍null。
- `extendPublicRegistryArchive` 用原archive验证/read/put/page helpers补两条原owner source，只允许全知旧源对象与无冲突assigned的完整within-scope archive，原逻辑registryDigest全70,976逐原记录重算一致，严格新空目录，原owner明确校验。原 b8ee5940…70,976对象/73,726区refs 原所有文件不改，复制不可变原内容（非硬link），新 exact archive 7219b57a3feeedb36b7204480e771646fc5ac04bd4fe47d8527bad3de6215088，registry b2efafb216c224df95bfcfc7956b97dc326dffb901339c38fd11754e3da8e61f，70,978 objects/73,728refs、1区变295 metadata逐字相同、1 bucket变旧行逐字同仅增2、受影响区10新页/12复用、其余kind页完全同。新/旧完整archive逐一verify，未推进候选或生产pointer，不写正式资源，旧A/B/G/H pin仅历史读取；新全局pin须新owner复核，同样未变的依赖记录0 stale，但受影响区dependency stale、其它区需fresh pin而内容摘要保持。
- 真实HTTP旧原ID404、新请求旧pin409、新200/ETag304/撤权403；真实Chromium 390原公共空间区/页定位原真实商场并按原矩形显示75.159722㎡、正式权益null。实际1/1 11.76s。复现 `CITY_NATIONAL=1 CHROMIUM_PATH=/tmp/chromium XL_MAP_A_D_SUPPLEMENTAL_FIXTURE='{"sourceDirectory":"/tmp/xl-map-02-a-registry-g-full-WQONFe","expectedArchiveDigest":"b8ee59400a2d5b645c80cd063875d3d1edb604e50049d5b9eb01beaaa5308c59","dManifest":"/tmp/ho-d-specialized-sidecar-t7CA/manifest.json","dDistrict":"/tmp/ho-d-specialized-sidecar-t7CA/YD-XL-XLC-YX.json","dReader":"<exact D65f source reader path>","outputDirectory":"<new empty /tmp/xl-map-02-a-registry-...>"}' node --test development/map-versioning/xl-map-02-a-registry-supplemental.test.mjs`；实际共享只读新路径 /tmp/xl-map-02-a-registry-sunnyMall-vqG1NO 不入repo、不删除；原 b8ee 不动。A30 exact remote f66a48b8 tree0109d6c5整洁全套53/53，0skip、164.77s，包含真实B24/B26与不同源对象两条组件验收。

### A32 原B编译线路关联真实站点公共目录14个补口（不新建线路/站点，不声称运营）
- B28 exact `1d53c1578c9e32cff2453512fd179b1eae1521b2` 原public marker catalogue 远端blob `30f8e1fa8b8ddc78ff69d947cd98f52b42620a25` 与实际本机文件相同，SHA7e219637f502f8d345e38b77fadbdf57162148e388d5164edf48d01fd7db22dd；全161 digest47e993c1c4228bb6255257485ff9e389c3b0ad4080b0e0d42bdf07a88c37d324，14缺口255368ab6ca9d42a62492e38847e332612442609f84f0b1c6e3571dc9d01da21。实际原B summary SHA55d26d61f9e0833b55eef68d98fa6252b0d95da68da7ebf69b3a88ea5514b19a，原历史B route review pin b7fc…，63城87线路其全部原routeReviewDigest/174原端点/161去重源marker关联复验。原B仅76线路双端旧A pin，无正式运营、票价/实时车辆/座位或推荐；新A目录不重贴旧B路线结果。
- `adaptOriginalLocalBusMarkerSource` 逐一真实原map tile.key / tile.stops原点 / A唯一行政区核全国161原marker，147原A31公开record digest、geometry、district和历史B证据逐一同，14旧缺原记录确实已存在原图，不是新站不存在/静态站缺。原marker catalogue sourceCommit/sourceRevision 都为R850原源码，B原编译证据commit独立；receipt dbfb6468b231d74c738a47ce2988e266a64ea2b751683e749a818ab8ee187717。复用 A31 同一content archive增量函数，多区/multi-bucket 严格原 `bus-stop/source-map-marker` 类型、owner明确验证、现有ID拒覆盖，无新HTTP bulk入口、未读运营权限不推断。
- 原b8ee70,976与A31 7219b57a…70,978两历史archive均不改；新isolated archive `99613386ee742d8094fa3558c6e755792e4258933e85a37be793e3b2b9409772` registry `baf6128e58af88093a407b9948e7b3b1cd4a6fa31915c3ab5369bb6b5cc260fa` = 70,992对象/73,742区refs，原商场双kind逐字保持、147原bus marker同、14 buckets每个仅原记录+1且原行逐一同，4区（YD-BC-04-D01 2、YD-JH-03-D01 2、YD-XL-XLC-YX 8、YD-YL-04-D01 2）变，292区原metadata逐一深等，4受影响25新页/54复用，非bus/all页全同。新/旧完整archive均验证，原B路线历史证据明确需fresh owner re-read，禁止将14补目录说正式运作。
- 实际1/1 14.76s：原owner拒/坏proof/错类型不输出；真实HTTP历史缺404、新错旧pin409、new200/304/撤权限403；真实390Chromium原公开点显示与缩放，首次密集原站marker重叠鼠标强制点击实测命中邻点（不是通过）；用原已有ARIA键盘focus+Enter精确原stop241385845成功。仍需A33真实触屏精确当前页列表/选择解决此缺陷，未伪造直接点击成功，未减少几何。
- `CITY_NATIONAL=1 CHROMIUM_PATH=/tmp/chromium XL_MAP_A_B_MARKER_FIXTURE='{"sourceDirectory":"/tmp/xl-map-02-a-registry-sunnyMall-vqG1NO","expectedArchiveDigest":"7219b57a3feeedb36b7204480e771646fc5ac04bd4fe47d8527bad3de6215088","catalogues":"/tmp/xlmap-b/development/map-versioning/xl-map-02-b-full-local-bus-marker-catalogues.json","summary":"/tmp/xlmap-b-full-local-bus-source/summary.json","outputDirectory":"<new empty /tmp/xl-map-02-a-registry-...>"}' node --test development/map-versioning/xl-map-02-a-registry-bus-supplemental.test.mjs`；实际共享只读新目录 /tmp/xl-map-02-a-registry-bus14-DGQz8c。A31 D exact四源文件回归重跑1/1 12.33s，新泛化函数重复生成 A31 archive SHA7219b57a… 与原registry b2efafb2…完全同，原A31输出不受变。仅候选原source目录补齐，未正式登记/迁移/发布。

### A33 真实密集站点触屏本页精确ID选择（零新增查询）
- A32首次实际390px原点图 glyph重叠误点邻站。新增原全国候选空间图 `spatialFilter/spatialChoice/spatialChoose`（原page本地已授权源几何List，非全国猜ID、无额外HTTP/批量或私读），完整/部分ID筛选不删或隐藏任何原SVG图形。明确本页读第几条/总数，未读页面未知，实际下一页加载；已读原ID坐标未知则仅显示未知、禁止推测/缩放；精确完整ID优先，选中List与原SVG frame、原recordDigest、原geometry、zoom联动。原SVG点击和键盘Enter/Space仍保持，选中aria-pressed独立，高密度图不靠碰撞点。更换区/版本/kind、刷新、权限拒绝或in-flight旧kind结果清除当前页缓存和选择。
- 使用A32实际完整archive99613386ee… = 70,992原公开对象，原喜乐城区 YD-XL-XLC-YX bus-stop目录实际320，第1页100不存在目标，第2页100含原新补stop241385845 与原邻stop241469164。原两个点坐标不同，真实全区SVG glyph确实重叠；穷查新archive全部Point同kind/区未发现完全相同原坐标，不伪称同坐标。真实Chromium hasTouch/isMobile 390与320双档：实际tap输入、精确选中按钮tap、原对象原摘要/coordinates与原SVG选中一致、实际zoom；本页100原图形全部保持，筛选/选中/缩放0额外命令，实际next 1命令。真实原stop1/stop120前缀不误选；原键盘Enter同步；未读页不能缩放、不自动读取；权限撤回清空；旧in-flight kind结果不复显。两窄屏无横向溢出/JS错误，实际截图 /tmp/ho-map-a-exact-touch-picker-390.png、/tmp/ho-map-a-exact-touch-picker-320.png 及相应zoom截图（本地可审，不入repo，390选择界面与zoom肉眼检查）。
- `CITY_NATIONAL=1 CHROMIUM_PATH=/tmp/chromium XL_MAP_A_EXACT_TOUCH_SCREENSHOTS=1 XL_MAP_A_EXACT_PAGE_TOUCH_FIXTURE='{"directory":"/tmp/xl-map-02-a-registry-bus14-DGQz8c","archiveDigest":"99613386ee742d8094fa3558c6e755792e4258933e85a37be793e3b2b9409772"}' node --test --test-concurrency=1 development/map-versioning/xl-map-02-a-console-web.test.mjs development/map-versioning/xl-map-02-a-spatial-review.test.mjs development/map-versioning/xl-map-02-a-spatial-exact-touch.test.mjs`：最终6/6 26.75s，原1100/390/320全流程与全国296源空间页真实回归。地图原shape/pin/页数/HTTP返回字段不改，未改任何正式站点、路线、权益、产能或运营。

### A34 跨C/D公共楼层面积参考契约（实际原占地、源楼层未知、候选/空洞/净面积分列）
- createPublicBuildingAreaReview 原A32实际源目录（24161唯一public building/24161区引用）+完整296行政索引；新增内部readDistrictKindPin使用已核原archive分片kind count，原接口和archive schema/数据不改，全国轻量索引0 payload blob读取。D原专项候选archive metadata 296区，C35单栋proof仅1区，其余295 C scope未知而非0；artifact引用数不是完整正式建筑/可用面积，不合并C/D/E经济模型。原public pin与C/D实际owner sourceRevision/commit/archive/district/building digest分列，历史public pin即使原record不变也不能复用当前摘要，原building ID/footprint/door record双向检查，缺原owner明确unknown，权限与exact floor digest复核。
- measurePublicFloorOutline 复用原measurePolygon面积算式，先限定源frame与简单polygon外圈/洞口、拒自交/洞出界/洞重叠/多part重叠或共享边（此类需既有A component证据，不能把外接bbox/多栋campus当一个楼层并集）。门/原占地仅地图source，原物理楼层分类upper bound不算实际gross。公共楼层reference metrics限定gross/exterior/void、private envelope/clear、functional room、common/equipment、交通subset、core subset、未分配及原矩形上界；公共交通/垂直subset不另重复相加，合法实际使用/产权均null。不知道的metric用null，已供小计单列；只在原owner明确完整候选reference inventory才有完整候选总数，并非实际楼层覆盖；D缺完整reference owner callback仅partial，仍可读已供小计。严格payload白名单拒额外旧房号/私room/owner详情。
- 实际C35 ca9c57d773003dfd70041400e2ac2dbce6d0f016 原公开proof SHA6c65ad29c621d04b0f9965e76553cf848c77fe56dd43e81873be1f72507677be / proofDigest8f9815b913886c4bc82af39a2b5577b6f83782198a1bd5721c095bdd3773914a，原 road-1529179957 原map footprint93.0208333㎡、原2层仅矩形上界（真实gross/usable未知），新roof两实际退台Polygon each双空洞1.777778㎡，72.951389与61.868056㎡参考slab，合134.819444㎡（非原楼面），净私clear14.625/层=29.25参考、0合格新住且不修复旧不足，真实可用/承载/屋权未知。原D65f1579专项a37c… district1b199e… exact archive road-964043736 原占地152.75㎡、existing plan无楼层（未知），独立实际D专项完整候选programme reference273×2=546㎡，功能房参考359㎡/设备36㎡/公共subset单列（与之前D baseline245×2不同owner候选，不能混合），合法净可用未知。仅选中原owner公开floor大纲，不复制C/D户型生成、旧房号或E经济容量。
- 新local read-only GET /shadow-building-area/{index,building,floor}（无生产挂载）与同原A candidate console index/summary/lazy floor 按需命令，精确version/publicPin/owner floor digests；HTTP200/ETag304、撤权403、旧错误pin409、POST405。实际390px Chromium选C原两未知层和屋顶两候选（点楼层前owner floor reader 0次，点单层才1次、真实SVG洞口、非矩形退台原面积），D校原占地/功能参考546㎡，权限撤回/版本切换清空。实际owner+polygon负例/HTTP/DOM以及既有三档候选控制台与A33真触屏回归7/7 20.55s。A33整洁单次全套55通过+1 Chromium Target crashed，原崩溃用例独立重跑1/1，H亦独立同A33真实触屏通过；不冒称单次56/56。
- 复现 CITY_NATIONAL=1 CHROMIUM_PATH=/tmp/chromium XL_MAP_A_PUBLIC_AREA_FIXTURE='{"directory":"/tmp/xl-map-02-a-registry-bus14-DGQz8c","archiveDigest":"99613386ee742d8094fa3558c6e755792e4258933e85a37be793e3b2b9409772","historicalDirectory":"/tmp/xl-map-02-a-registry-sunnyMall-vqG1NO","historicalArchiveDigest":"7219b57a3feeedb36b7204480e771646fc5ac04bd4fe47d8527bad3de6215088","cProof":"/tmp/ho-c35-public-floor-proof-exact.json","dManifest":"/tmp/ho-d-specialized-sidecar-t7CA/manifest.json","dDistrict":"/tmp/ho-d-specialized-sidecar-t7CA/YD-XL-XLC-YX.json","dReader":"<D65f exact root>/development/map-versioning/xl-map-02-d-plan-archive.mjs","dFloorValidator":"<D65f exact root>/development/map-versioning/xl-map-02-d-floorplan.mjs"}' node --test development/map-versioning/xl-map-02-a-building-area-review.test.mjs。A32/A31/b8ee源archive进程均只读，不增正式数据，不启用真实楼层/地籍/营业/容量。

### A35 同一D原校园单栋/低层/叠层独立候选面积视图
- 复用A34公共摘要与exact read-only HTTP/owner floor lazy，允许同一原building由D多个**不同owner archive**证据分别返回，按archive/ownerBuildingDigest/variant ID区分，不把同owner来源强行合并；全国296区D专项/低层/叠层三artifact索引各自标签、原public building数不增长、0新增payload；D完整候选覆盖必须原owner明确提供candidate building/level inventory。新增adaptDOriginalCampusPublicArea 只消费已有D owner archive原候选局部栋/层ID与数字、原source rect/door及原owner validator，不生成任何房间、道路或E经济容量。各栋local ground、原owner每层gross/common/functional/equipment与traffic/core subset、屋顶reference独立；实际land/placement/竖向电梯楼梯可用均null。拒候选栋重复、跨栋floor ID复用、局部ground重叠、面积不守恒、屋顶当增加层、错误原低/叠owner link。按同一已验证D低层manifest/candidate digest与原叠层artifact绑定，缺低层明确比较未知，不自动用其它低层。
- 实际D原杏花旧坊小学 road-964043736 YD-XL-XLC-YX 原地图占地152.75㎡/门不动，原D专项a37c…未放置单栋546㎡；现有D低层archive fc3571f0205b6b971929074c1d7714818f34f091db21767cac1e9c65fba3c777，district ab17583b07d034e5581ad0de550d06ab1d1bf98abb5e1d6120f9c957c81de8c5，candidate1fc4c4a1c46b0cf85d0dbde8375df0fe5477cf6b9f7be78acbac944657952e0d，2原候选栋各1层共496㎡参考楼面；建筑ground496、校园局部envelope1452、内部access283.2、未分配672.8㎡，非建造正式土地。实际D叠层archive ad7bc86d174f35447acfa46a51ecfa85e819e5328beaa786ac15ae3e5c1405d7，district30c02afd24a5092059502ea34ae2fefed35f8b023680bb15470f6454f1c4faac，candidate5651ad026a4d9cf687e09698a1a1e8c0bed88bd6a79aacc1736d036708e16e66，2栋各2层共588㎡参考楼面，ground294、envelope976、内部access211.2、未分配470.8㎡；屋顶reference共294㎡**不计新增楼面**，各方案功能房359㎡、设备36㎡参考守恒，实际可用不核。叠层与低层exact linked delta +92楼面/-202 ground/-476 envelope，不与单栋或其他替代相加，不作为E capacity。原D644db1914ab7b46ee35dcc13d63ce86d5318434e owner源6文件exact远端验证15166f86/bcdcfbb2/906c1a2a/3086db0f/47820ccd/10588cd5。
- 真实read-only GET HTTP exact building多artifact+floor block pin、200/304/403/409，真实390 Chromium三独立候选卡和8个有效参考层选项（不把屋顶加入），实际selected block和floorId、层geom与原owner摘要对照、点详情前floor reader0，历史A31 vs A32 same original record但不同摘要pin拒。原形状/正式体系未变。实际A35+C/D A34回归3/3 7.20s，既有控制台/Touch实际5/5 15.51s。C37A efd7e4f79f63548a7b30040256881ed0e41fe98b 原C verifyPublicRoofFloorProof（远端blobc6f52153ad2eeb9e49169cbd1c3e996c778c2889）已实际回归直接注入，原C35 source proof8f9815b…完全相同，不另造C owner验证系统。
- 复现 CITY_NATIONAL=1 CHROMIUM_PATH=/tmp/chromium XL_MAP_A_CAMPUS_AREA_FIXTURE='{"directory":"/tmp/xl-map-02-a-registry-bus14-DGQz8c","archiveDigest":"99613386ee742d8094fa3558c6e755792e4258933e85a37be793e3b2b9409772","historicalDirectory":"/tmp/xl-map-02-a-registry-sunnyMall-vqG1NO","historicalArchiveDigest":"7219b57a3feeedb36b7204480e771646fc5ac04bd4fe47d8527bad3de6215088","lowDirectory":"/tmp/ho-d-campus-boundary-exact","stackedDirectory":"/tmp/ho-d-stacked-campus-exact","campusReader":"<D644 exact root>/development/map-versioning/xl-map-02-d-multiparcel-campus.mjs","dReader":"<D644 exact root>/development/map-versioning/xl-map-02-d-plan-archive.mjs","dFloorValidator":"<D644 exact root>/development/map-versioning/xl-map-02-d-floorplan.mjs","dManifest":"/tmp/ho-d-specialized-sidecar-t7CA/manifest.json","dDistrict":"/tmp/ho-d-specialized-sidecar-t7CA/YD-XL-XLC-YX.json"}' node --test development/map-versioning/xl-map-02-a-building-campus-area.test.mjs。真实390截图 /tmp/ho-map-a-campus-area-reference-390.png（原公开候选卡肉眼检查；本地不入repo）。A32旧archive只读，正式地块/楼层/资产/营业/权利/发布全部无写。

### A36 全国实际D校园原source与候选楼层公共面积契约（非单城试点）
- 原A35公共area契约接D原644db1914ab7b46ee35dcc13d63ce86d5318434e exact六源文件/low fc3571f0205b6b971929074c1d7714818f34f091db21767cac1e9c65fba3c777 + stack ad7bc86d174f35447acfa46a51ecfa85e819e5328beaa786ac15ae3e5c1405d7 全国artifact，新增createOriginalCampusAreaArchiveSource，只读原D owner manifest+按区lazy原档案验证、原public A32 building/entrance每stable source ID exact、单区cache≤2MiB/单source公开bundle，不复制D房间/设计/E容量，原owner授权回调与独立pin必需。全国296完整两artifact index，原public 12州63市24161 building refs，index 0 payload blob，区原owner candidateCount/notApplicableReferenceCount分列不相加。
- 实际全296原D区档逐一读取（含空区，不把空owner候选说原区无真实建筑），实际63有源区1417原public source building+door证据、low1417 source / 2835候选栋/2835层，stack1261 source / 2523候选栋/5550层(2019双层、504三层)；全部8385逐层A public lazy floor read/原owner floor digest/原block stable IDs/原楼面outline geometry面积实际复核，原低/叠digest互斥link精确，未把不同替代楼面总和或屋顶/通道计楼面。156 D原notApplicable record reason均no-original-functional-group-spans-multiple-levels，原低层source pin连接exact；adaptDOriginalCampusNotApplicable输出明确不适用/实际未知，叠层无可读floor，禁止补0/造候选，实际390原source UI仅低层卡与楼层，不适用原因可读。
- 实际全国auditDigest c04934305fd8fa3a2b1e00d6c38df514773c3a2c6c24df975579b285db9236ff（两次独立相同），296 district Loads/592原archive reads，53,672,447实际JSON原字节，peak同区双archive raw912,811B（上限2MiB，非整个进程RSS或服务器负载），1417 source bundle builds/8385 floorReads、cached district1/bundle≤1（最后空区为0）。同区并发重复查询只load1区/2档，权限拒绝前不读取；第一轮8385全过但错误测试断言最后空区bundle要求1失败，改正确≤1并加并发/撤权负例，后续全国1/1 20.60s、A34原C37 helper+D及A35代表+全国A36最终4/4 27.94s。全国源接口测量段17.62s本机，不是生产性能。
- 复现 CITY_NATIONAL=1 CHROMIUM_PATH=/tmp/chromium XL_MAP_A_NATIONAL_CAMPUS_FIXTURE='{"directory":"/tmp/xl-map-02-a-registry-bus14-DGQz8c","archiveDigest":"99613386ee742d8094fa3558c6e755792e4258933e85a37be793e3b2b9409772","lowDirectory":"/tmp/ho-d-campus-boundary-exact","stackedDirectory":"/tmp/ho-d-stacked-campus-exact","campusReader":"<D644 exact root>/development/map-versioning/xl-map-02-d-multiparcel-campus.mjs","dFloorValidator":"<D644 exact root>/development/map-versioning/xl-map-02-d-floorplan.mjs"}' node --test development/map-versioning/xl-map-02-a-building-campus-national.test.mjs。无正式土地、建设、容量、旧存档、资产、签署/线上发布写入；A原已知registry/both owner artifact保持只读且原历史证据不改。

### A37 — dirty overlay indices, exact old snapshot contract

The shadow object store now builds the candidate district index from the immutable
parent snapshot. Only the previous/new dependency districts and affected
physical/visual layers are updated; untouched references and their digests are
reused. The global canonical metadata digest is still recomputed, and initial
base/archive recovery still validates the complete source. No public plan,
receipt, snapshot or archive field changes. Diagnostic counters are separate
from the versioned data. An omitted old loading dependency fails closed.

The independent H benchmark (original 252 development sources, 296 districts,
actual F visual overlay and two isolated geometry exercises, five repetitions
per case) returned identical source, candidate, rollback and archive hashes
against the old full rebuild and the full independent oracle. Dirty districts:
1/1/2; unchanged districts: 295/295/294. Candidate snapshots respectively
`3e0f47b9bf17e9462b0a36e6ef98c990cf76cbf6b404054ded11f8de2a672426`,
`36787e5795b179b93c06cd71de52be622a97943b4ff62345123559242ca00097`,
`73f8e10d501099d63e90166f5b17e2da0fcde2b7e7f7af4852cfe2c6dc43a068`;
archive digests respectively `49e308364bf98b7a1487e3532d7c75ae3e6681c2fcbf8b91001b8b6cb0ad694f`,
`4a0705196fd1a17120bad95995a41fbaa62c00c3bfad2467999169368ea26eab`,
`c4d9b1f651f43c7891a5a491e46ab66a787ccd51981a7f8d7fca399c36dbccd3`.
Local median plan times were 8.93→4.23, 11.60→5.25, 9.59→4.21 ms;
stage 11.41→5.62, 10.85→5.25, 10.11→3.25 ms. This is a bounded local
metadata benchmark, not a production throughput or whole-world geometry claim.

Targeted object/dirty/component tests: 10/10, including real C/B historical
conflict evidence and removal of an old dependency. Actual editor/journal/
registry binding and Chromium 1100/390/320 regressions: 11/11, including
two independent processes, disk denial, lost response and rollback. Source
and visual/physical separation are unchanged. No live activation.

### A38 — exact administrative incidence reuse

The verified national manifest now retains the reverse tile-to-district
incidence already built during full validation. Candidate plans look up each
declared district's old and new tile holders rather than scanning all other
districts again. Exact administrative seam references remain unchanged. The
bounded shadow stage store privately copies and validates its immutable base
once; every externally supplied candidate is copied and fully verified on
every stage, including same-request replay. Public stateless planning and
validation still verify both supplied manifests. No caller-owned hash cache.

Original shared tile `0/12`, isolated removal of its original YD-YJ-03-D02
holder (YD-YJ-03-D05 retained), exercises both old and new incidence paths.
Two shards changed, 294 untouched. The old A37 implementation and this one
produced exactly identical plan and receipt digests: single declared district
`424d2828e5c87bf9430bac9c12c595fcea4e7da00e3cd40aeaac9afed4ed47df`
and `4a6a633c766f260fa19172fe30949f731fe382b62fdfb40afb57437ffaa260ce`,
all 296 declared districts
`67c2453df311fbeb2b1ee9e0581c15821e295921185178726e85483ff9a07bc2`
and `a4937610011befea62f822a441b825acfd1bb7df09c5729860ff7495d8c6481c`.
Dependency scope respectively 5 and 296. Five local stage repetitions
observed median 109.1→102.9 ms and 154.4→74.4 ms, not production throughput.
The regression verifies a freshly re-hashed but inconsistent shared tile,
non-dirty shard tampering and post-construction external-base mutation.
No activation, legal boundary change, road topology or formal writes.

Targeted original national manifest, actual loopback HTTP/archive (296 cold and
296 conditional reads) and independent SQLite journal regression: 16/16.

### A39 — pinned on-demand candidate client

`createPinnedShardClient` consumes the existing isolated manifest/shard GET
routes with an injected current source pin and authorization headers. It has
no official route or persistence. A caller may bind existing candidate
page controls with `bindPinnedShardSelection`; changing selection or clearing
the controls aborts in-flight loads and removes the old displayed scope.
No automatic official-version discovery or navigation is introduced.

The lightweight national index is verified against its 296 ordered digest
references; it is not itself accepted as geometric authority. Each selected
district and optional destination district expands only its direct original
tile/seam load dependencies. Exact shard bytes must match their SHA-256,
and their actual tile rows and seam edges independently cross-check the
index incidence. Thus a forged index cannot hide an original neighbour
while retaining a valid national digest. Geometric adjacency is not a road
or destination-access proof: navigation and formal topology remain unknown.

A bounded private cache (default 24 entries / 4 MiB) retains exact strong
ETags by source version. Every reused response is independently authorized
and conditionally requested; no cached/offline fallback on denial, unknown
scope, altered source pin, missing ETag or invalid source. Capture a
caller-provided owner access epoch when available and invalidate if it
changes during loading; owners must call `clear()` on explicit external
authorization/session changes. Source switching, including identical
bytes with another source revision, drops old cache entries. Complete
selection is published only after all dependencies and the current pin
have been rechecked.

Real loopback selected source YD-YJ-03-D02 plus destination YD-XL-XLC-YX:
17 exact dependency shards, 18 source requests, cold 594,673 response
body bytes, hot 18 exact 304 / zero body bytes; owner pin probes separate
(20 callback reads in the browser fixture). Source-only geometry, not
real route service. The complete original 296 district scope exercise
read 2,394 dependency shards plus 296 indexes, 2,690 GETs (2,023
conditional), cumulative 10,576,281 body bytes, peak cached 720,896
bytes (not process RSS). Original source 12 states/63 cities, no sampling
reduction or production inference. Actual Chromium at 390 and 320
clears displayed rows after version switch/denial/control change, with
same pinned geometry and exact ETag revalidation.

Current client suite 6/6 (10.43s); preceding full original manifest/HTTP
and client regression 16/16 before the two additional nationwide/epoch cases.

### A40 — existing candidate web console uses the pinned shard client

The existing loopback candidate console now optionally injects
`readMapHttp(versionKey, request)` for its original map owner. No new formal
entry point. The existing selected version and already selected administrative
district remain the sole source of the read scope. An optional explicit
destination expands the exact original dependency set using the shared A39
index calculation, server-side and client-side. The same scope is reused on
a repeated load after fresh owner authorization; selection/version change,
explicit clear, or cancellation withdraws the scope. All map requests use
the same local console token/origin checks and separately recheck original
owner scope before/after each read. Only exact shard IDs/digests in the
selected scope and the selected original map source pin may reach the owner.
The browser console token is not forwarded to the original owner; only the
strong conditional tag is forwarded with the constrained GET. A changed
scope before response publication fails closed. All existing candidate
actions, spatial/area review, CLI and temporary journal remain available.

Actual original A32 public archive
`99613386ee742d8094fa3558c6e755792e4258933e85a37be793e3b2b9409772`
and isolated A38 actual two-shard administrative candidate archive
`15528e5ab04ddeecd8bbc09b5ac8e6b445b3b64a22e8c22f8920f0b62c91dc20`
(294 unchanged, recovered through the original archive lifecycle) were
selected through the existing console at Chromium 390 and 320px. Original
YX source plus YJ destination loaded 17 exact dependencies; repeat 18
source GETs all 304 with zero body. Existing original spatial page rendered
ten public building features and original school area reference 152.75 m²
(no D floor owner evidence injected in this test, hence no actual floor
area claim) in the same original selection. Switching to the isolated
archive clears those old panes and old source cache, loads only the new
source, and rejects original-school area evidence against the other version.
The fixture's isolated registry is administrative-only, not a new national
building catalogue or formal version. Original valid-but-out-of-scope IDs,
old version pins, local web denial, original map permission denial, owner
scope withdrawal and explicit server-side scope clear are tested. No
navigation, formal authority, publication or live writes.

Final A40 actual original console/CLI/Chromium and independent national shard client suite: 12/12, 31.0s.

### A41 — bounded concurrent source reads and exact-scope cancellation

The existing isolated console admits at most eight simultaneous source
GETs by default (configurable 1–32). No queue, bypass for 304 requests,
or change to the command/journal path. Disconnection and local console
close propagate cancellation to the owner Request.signal. A selected
scope owns a distinct abort controller; changing the selected source
version, district, destination, authorization rejection or explicit
scope clear aborts that scope. The original read handler checks its
signal before/after authorization and before any returned content;
an owner function that ignores cancellation can still occupy its slot
until it returns. We do not infer real owner execution has stopped
from an abort signal. An old result is rejected, including its ETag.

Each selected scope receives a monotonically distinct local access
epoch; the UI explicitly clears only its exact previous epoch, never
a newer scope opened by another tab. Same-origin tabs of one local
console share one server-side selection. An invalidation-only
BroadcastChannel message carries no credential, pin, geometry or
owner data and clears the other tab's old display/cache. Independent
operator sessions require independent console instances. A subsequent
request also verifies the tab's exact source scope, so the broadcast
is not an authorization mechanism.

Actual loopback pressure: 12 simultaneous authorized source reads,
eight entered the original provider, four received 429 with no geometry,
peak eight, all slots released. A disconnected client, changed scope and
revoked owner delivered three observed cancellation signals. The
deliberately uncooperative owner retained one slot until released, with
old response/ETag withheld. Two real Chromium tabs at 390 px cleared
both already rendered old scope and an in-flight load when the other
tab selected a new district; the now-stale tab's clear did not revoke
the new scope. The original map handler also rejects a read cancelled
during delayed authorization before source-object lookup. Candidate-only
performance/safety, no production throughput or runtime claim.

Final A41 actual cancellation/console/HTTP/Chromium/national shard client regression: 17/17 in 34.9s.

### A42 — selected source layers and independent candidate pointer

The existing console scope now pins selected source revision/manifest,
public registry digest and optional exact registry archive digest,
original object base snapshot, independent staged candidate receipt,
selected binding reference and observed temporary lifecycle pointer
as distinct fields. These produce an explicit combined layer digest.
An injected lifecycle must be accompanied by an independent selected
archive/registry/object-pin verifier; an archive label mismatched to
the original registry or object base is rejected before a source read.
Without those providers, verification/pointer fields remain explicitly
unknown, never treated as formal authority. The selected archived
source remains readable historically when the separately observed pointer
moves; a current-candidate edit cannot be initiated against a mismatched
archive. Pointer/owner verification and exact layer digest are rechecked
for each selected source request; stage, bind, reselect and cancel
withdraw old source scopes. No automatic pointer switch or active map.

Actual original A31 archive
`7219b57a3feeedb36b7204480e771646fc5ac04bd4fe47d8527bad3de6215088`
and A32 archive
`99613386ee742d8094fa3558c6e755792e4258933e85a37be793e3b2b9409772`
have identical original administrative manifest
`f3650edd84f62293298d85b7b6a5efb2d315c417bad084a09e5a6995775d5044`
and different registry digests b2efafb2…/baf6128e…. The test uses their
original content-addressed public bytes in a disposable directory, real
SQLite candidate pointer CAS, and independently pinned current/archive
readers. At actual Chromium 390px an unchanged shard and map digest
could not return cached content after the registry pointer advanced;
explicit old historical read revalidated, current A32 selected separately.
An actual F original visual-only stage in the existing SQLite object
journal produced snapshot
`3e0f47b9bf17e9462b0a36e6ef98c990cf76cbf6b404054ded11f8de2a672426`
with zero physical district changes and unchanged public registry pointer;
the new combined scope was not treated as the old cache. Fixed-request
combined pins:
old `8020fd5a39d3269ceb876e223577555d5959630d934b7f58ab897f418f8b797b`,
current `d1d6eb31fc970bc0a671a36fbb0175bfbffe217041a1a3639c32fad792038337`,
staged visual `67991ceec8c186fbded8e03c0a1101e39c7e43b7c966aa3962d99ef4bb070a2d`.
Explicit cancel restores only the selected source view, preserving original
visual receipt. A32 pointer, archive and original base remain intact.

Actual combined original console/Chromium/CLI suite 9/9, final
scope-cancellation plus layer test 3/3; fixed-request actual layer test
1/1. The next owner integration can consume this exact combined pin.
No actual legal property, traffic, capacity, construction or publication.

### A43 — original B37 footway evidence in the existing A source console

Optional `readFootwayHttp(versionKey, request)` consumes the original
B37 read-only owner HTTP (exact B commit
`828fc5c650c92d7bf040e2a670cea7b6924cf26e`, tree
`30038097d8d9c836150b24e9d9fc396fcbfdb71e`). It requires independent
verified A selected archive/registry/object source pins, the selected
district's original shard digest and the exact current combined layer
digest/access epoch. The same local console authorization, bounded
source concurrency and cancellation apply. Door requests must resolve
the existing public original building and entrance in that selected
district before the B owner is called; B's point receipt must name both
exact A original record digests. No B geometry or pathfinding algorithm
is duplicated. An original owner response is checked for static-only
state, does not accept any top-level route, actual permission, arrival,
time, recommendation, construction or activation. A preserves original
B response bytes but wraps the strong original ETag in A's exact layer
and access epoch. No previous-layer 304 reuse. The local browser keeps
a bounded transient 8-entry / 512-KiB B evidence cache with original
authorization revalidation; selection, layer change and cancellation
clear displayed evidence. The same existing spatial page must select an
original public entrance, not a visual marker or guessed door.

Real Chromium 390 and 320 (separate processes, final independent pass
each) used original A32 and historical A31 archives, exact B37 source
modules and original B31/B32 point/continuity artifacts. In the existing
YX spatial public-entrance catalogue, the actual original source door
on its third page was selected by exact ID. B's original vertical
[504,528] evidence shows a static point but unknown complete run and
blocked candidate markings. Independent original surviving [512,528]
run evidence is displayed separately without claiming the old complete
run, actual movement or route. Both point/run proof digests stay original,
visual review remains blocked/non-navigation. The district sample status,
authorized 304, A/B permission denial, wrong/unknown public door and
district, forged top-level route, old access epoch and historical
A31 incompatible original B owner pin all fail closed. No formal
traffic or site endpoint. Initial concurrent-resource browser crash was
not counted as a pass; both final widths passed separately.

Final original candidate console/CLI/cancellation regression 8/8. Final exact B37 actual 390 and 320 separately 1/1 each.

### A44 — locally verified original mounted public-use source coverage

An independent local adapter checks the exact B41 owner aggregate
(receipt source commit 84c195db90a75c53f8937eacb52de220a132ceb4) and
separately pinned D original source archive (owner commit
93e45ff465741f946180938c1bdaafe6c4ad4b5e). Detailed input is **not
included here or in the repository** and has no publication approval.
The adapter requires externally pinned, locally authorized inputs and
verifies the source catalogue/summary digest against the safe owner
headers. Every admitted original map-only public-use record is
independently checked against original R850 mounted settlement source,
exact original frame, lot, footprint, marker, original facing and
collision rectangle, strict actual administrative containment, absent
stable ID in A32, and the original D measurement/archive source
projection. No private residential IDs, new address, floor/functional
plan, actual capacity, land right, access permission or construction
claim is admitted.

The existing content-addressed registry append code now has a bounded
explicit **local-only** batch mode for exact matched original building
+ entrance pairs. It keeps the old single-pair and bus-marker modes
unchanged. Requires a new temporary directory, exact original owner
verification and explicit publicationApproved:false. It verifies the
complete old archive, normalizes with the existing A registry, retains
all original records, writes candidate content addresses and fully
verifies before returning; no lifecycle pointer advance or publication.
Detailed records return only as local candidate data; do not upload
them, the archive or the original detailed review input. The test
requires an independent, explicitly supplied local fixture.

Actual local result, independently audited by H in aggregate-only mode:
1,328 exact original source pairs in 166 districts, original rectangle
area 78,020 m² (not floor area). All prior 70,992 serialized source
records unchanged; local archive 73,648 source records / 76,398
district references, exactly 2,656 added records, 130 unaffected
district metadata sets unchanged and unaffected category pages unchanged.
Original A32 external archive
`99613386ee742d8094fa3558c6e755792e4258933e85a37be793e3b2b9409772`
retained. New local review archive digest
`bfd48bc667a551a46fe0673d44745afdea3296c58a12bb78505f1357ccccfee9`,
registry digest
`c1c590448531f443f6012614b060ef37eb46003ca8ba94933d2329de484c3c2e`,
local original source verification aggregate receipt
`cf13617b773014a43ba3e67fa871cd908bdd463560825bdf9a36c7faab5168b2`.
H independent added-record-set digest
`c824de72f74d20579df9c98c76bdce785d6e9445af7be93aabc02e195abac81b`,
all expected local geometry/claim records checked. Actual local test
includes full archive verification, exact original record preservation,
rehashed wrong original geometry and wrong D proof rejection,
incomplete pair and missing owner approval rejection, original/current
HTTP version mismatch and conditional authorization (1/1, 36.77 s).
Old single building/entrance D source append and real browser regression
1/1 with the same old exact archive digest. No external disclosure approval.

Existing original 14 bus-marker append and true browser regression 1/1; A32 exact archive digest unchanged.

### A45 — complementary original source review, separate infill/capital claims

The remaining B42 source cohort is verified locally against the exact
historical original A32 owner pin and current isolated A44 archive pin;
the old B owner evidence is **not** relabelled to the newer registry.
The B41 target and complementary 130 districts are checked disjoint
against the safe national source index. Actual original map verification
covers all 603 complementary mounted settlement frames and 567
capital-neighborhood frames. Three original legacy core alias frames
are independently recognized from the actual original core frame and
original key/coordinates, not re-keyed or assigned new objects. None
of those alias frames contributes a missing pair in this cohort.
The shared A44 original geometry/infill check is reused; its original
source aggregate receipt is byte-identical after refactoring.
Capital-neighborhood original source is distinct from map-only
settlement, with no inferred map-only property status.

Exact B42 original source owner c293b175c21b86186be27a343a7d30a9ab08718f,
D separate original source archives owner
947c7a7b35e687f973aa82447c98a52801b6596b. Locally supplied detailed
source files are externally pinned and **not** included in repository,
output or external upload. Every original public-use source pair is
independently checked in the original procedural map, original B/D
source geometry/marker, strict district and D source classifier;
original A32 and A44 absence is checked separately. The independent
D archive's 29 unknown capital existing envelopes remain unknown;
the original marker is not moved or given a false interior. No
residential original ID, private address, legal rights, capacity,
actual service/traffic, construction, placement or publication.

Actual local original-source counts: 536 mounted infill and 1,263
capital-neighborhood pairs (67 and 63 districts), original rectangle
area respectively 31,490 and 77,182.100694 m², not actual floor area.
Exact prior A44 external archive
`bfd48bc667a551a46fe0673d44745afdea3296c58a12bb78505f1357ccccfee9`
all 73,648 original serialized records preserved; additional 3,598
building/entrance records in explicit temporary local review, 130
districts changed and 166 prior A44 district indexes unchanged.
New local (not authorized for disclosure or serving) review archive
`c2449d9522f46ba90b49b90725982c75f669096619eb78c620e4482b0823fa22`,
registry digest
`077cb995ad09cabde7cf31e45e286b6d7af74e1a22b46dfc760dd05a0fdab007`,
77,246 records / 79,996 district references, aggregate original
source verification receipt
`3c280b1acb52627203d00aeac551f8a2e829551fdb0da3c62593b8ff063474cc`.
Actual full immutable append/old record verification and original vs
new HTTP ETag/permission tests 1/1 (51.23s); A44 shared source-only
recheck 1/1 exact previous receipt. No external detailed data, raw
security-review denial respected; no formal publication or activation.

H independent complete aggregate-only archive audit matched all 3,598 expected additions
and 73,648 preserved source records; added-record-set digest
`e81122708694a8c97b3a601ea1f9653eaeeb72bcd741695e1961d85ec4f00e3d`.

### A46 — independent local-review disclosure policy

A44/A45 immutable archive contents and exact digests are unchanged. A
separate content-addressed aggregate-only local policy receipt binds the
exact parent/new archive and registry pins, independently verified source
receipt and addition-set digests, source counts and old/new object
counts. It accepts only an explicit original local review
(`localOnly:true`, `publicationApproved:false`,
`externalDisclosureApproved:false`); it cannot issue an approval.
The local sidecar store uses a distinct temporary real directory,
external receipt and byte digests, no symlinks, exclusive writes and
private file mode. A missing/altered policy, forged positive approval
even with its recomputed digest, or wrong archive/registry pin fails
closed. Historical local aggregate review is explicitly distinguished
from a candidate pointer's current archive. No raw source data or
detailed record references are stored by this policy.

The existing console optionally reads this independently pinned
policy and exposes only a read-only aggregate preflight for local
review, external disclosure and formal release. External disclosure
and formal release remain blocked regardless of requested action or
candidate rollback. Handoff without disclosure policy is also
explicitly blocked for external review; a supplied local/unknown
policy is checked on both parent and candidate archives and included
in the candidate scope digest before original receipts, then checked
again before report completion. A policy-bound handoff's local
download/package export is aggregate only, excluding original stage
edits and object identifiers. Legacy local source download remains a
local-only review, not an external send or publication. There is no
new external-export/publish endpoint: explicit user and original
owner disclosure approval, independent safety review of the exact
disclosure, and separate publisher review would be another process.

Actual aggregate A44 policy digest
`97252b881e46a4273fe5b5f99aed66634401d75b780e065aa7ebcc257e4fea9d`
(sidecar bytes `7615fee2c2877dc7f3a7200e581a2c5443255490e3c8a5b9b95af3ead70667d8`),
A45 policy digest
`30d01362a9ad05b57685a731d4d2d37f992ce365e93013c68ae122a82bae7804`
(sidecar bytes `5999ed062dd18cdcf80c73d0896d96ad3c31117bd409bc74e68d26b87af818fb`).
Both retain the H-verified exact addition-set digest and all prior
archive contents. Actual disposable A44→A45→A44 candidate lifecycle
CAS with original F visual journal and 390px console tested current
and historical policies, denied forged approval/wrong pin, and
verified aggregate-only local handoff download, with no external
authorization. Actual policy suite 2/2 (12.79s), existing original
D/F handoff, browser 1100/390/320, local package and CLI regression
6/6. No original archive byte change, no external detailed data,
no formal release or rights.

### A47: locally restricted finite candidate comparison

The existing comparison console can optionally bind exact D finite unplaced
owner evidence to the independently checked selected layer, original source
records and current disclosure policy. Existing owner overlays without this
provider retain their contract. The new provider replays original finite
ground/hull owner helpers and validates the original owner candidate; it is
not a substitute for independent current B owner review. All 5,347 source
alternatives remain blocked. Two local comparative candidates preserve
their original doors; aggregate reference area 287.5 square metres, 1,316
ground observations, 5,646 valid original hull poses and 10,712 painted-pose
tests. These counts establish neither clearance nor actual rights, capacity,
traffic, emergency access or safety. Both remain unplaced, no stage or formal
authority, and explicit local-only/no external disclosure. Actual local owner
replay, current/historical layer checks, policy denial and 390px DOM 1/1
(7.50s); existing CLI and real 1100/390/320px browser and original comparison
regression 6/6 (11.06s). Local private source details are not included.

### A48: bounded exact-reference locality hints

The local archive reader now offers an optional scheduling hint for up to
4,096 distinct caller-supplied exact public reference triples, yielding
batches of at most 100. It neither reads archive blobs nor proves membership,
authorizes access or returns any object payload. Callers retain the original
owner checks and must still execute the unchanged exact digest-checked
readObjects operation at the current source pin. No new HTTP route or
archive byte changes. Actual common national original housing reference
set (3,780 building/entrance records): exact complete response-content
digest equal before/after. Shared reference preparation 718 page reads,
11.63MB, 380ms. In one process, naïve 38 batches 1,928 object blob reads,
414.23MB, 9.05s; locality 42 batches 256 reads, 54.62MB, 1.07s plus 20ms
planning. Sampled process RSS 330/337MB; not a separate-process memory
improvement or production benchmark. Malformed, duplicate, overbound or
wrong-pin requests are rejected; a well-formed wrong expected digest is
not endorsed by the scheduler and fails the original exact read. Actual
targeted national test 1/1 in 10.83s.

# 静态地图变化后的正式运动证明（默认关闭候选）

范围：#29 / #1206 的40处真实道路侧新增住房几何前置。R797 现役 version 261978f8-07f0-49a1-a25f-e3ca23f9e348，部署 be13a05e-4138-4693-bbb7-be38f0532580（active/latest 100%前后一致，36模块）。现役真实源码中，scene `pop-formal-local-scene-runtime.mjs` SHA 5715b38922dab82f2e61c9579ccdab21ec47c655aea6134021692647fea93748 的 j2/w0 与 motion `pop-formal-motion-encounter-runtime.mjs` SHA 4746f1ff240592f00a2d818ad584ca44727923d908251f1bd464fd3b0cd0962f 的 readAtomicTopologyFence/sameScope 均不含静态地图摘要。正式停车 71a80339b8b09545f008c654c85b8f800f2f0aa7f1187fd96ad0000170a665aa 也使用该消费接口。现有触发器续步不允许改变 topology_hash，apply 冲突更新亦未更新该列。只换摘要会使旧head永久卡住，不能上线。

## 唯一静态摘要 / 方法选择

第10组地图证据 [#1206](https://github.com/gulingfeng365/xile-shop/pull/1206) 确认同一静态地图闭包66对路径/解压字节 SHA256（包含动态分片目录所绑定的44个分片），`staticMapRevision = SHA256(UTF8 JSON.stringify(["world63-static-map-v1", sortedPairs]))`，R797旧摘要 a02a62d0f473275e79e419c174964cffbde1b755cc30ab21e37b527dff2b7b1a，40处候选 39c81bb241a8f8b56fddb70d152ba66f514e33b3cb52af97ab1c8e064ff1297c。摘要必须来自服务器实际构建/现行发布制品，绝非浏览器参数。该组实包前后公开探针 YD-BC-01-D02 road-653135384：[13561084,5643502] 旧合法新建筑阻挡；[13561084,5643628] 门和[13561084,5643640] 接驳两版合法。以下 native 测试是与这三个公开探针对照的合成地图，调用现有真实几何谓词/正式运动Owner/停车Owner，不能代替#1206实包。

- A：按区域静态版本拒旧，需要旧证明有可信区域版本、跨边界扫掠、目标道路/停车门/动态建筑/共同地图上下文等全链凭证。旧全局hash无上述信息。按“没有改动的区域”猜测旧轨迹会产生跨界许可，且需重构交通/停车消费者，不适合作为首个最小交付。
- B：全局静态摘要+原动态摘要、按需原地重锚（本候选）。`formal-motion-topology-v2` 的稳定JSON顺序：["formal-motion-topology-v2",staticMapRevision,epochId,epochAt,works,development,fronts.sort(firm)]，递归对象键排序，前12 hex派生只读拓扑版本。旧 v1 仅作为已有历史类别，不作为新碰撞许可。原地坐标、同角色UID/CID/代际、原head与不可变receipt、当前动态范围CAS、真实新几何合法步行点、非驾驶/铁路/羁押/失能、严格时间、有效新revision均须同时满足。只追加一次同点hold和不可变intent，原receipt/历史不改，不假装走路，不扣钱。失败保持原状态，可在满足实际前置后重试。

源候选只增加私有能力模块，没有启用生产入口。安装候选DDL无激活时旧合法路径不变；激活后 D1 新插入即须当前静态拓扑+真实动态geometry，旧Worker旧hash也失败。原guard唯一较窄例外 `hold` 且 `source_receipt='static-reanchor-v2:'||request_id` 必须同时通过独立不可变 intent、当前head、旧收据、新激活范围、当前角色状态的独立触发器；不把普通hold/步行、任意重放或伪造标识放宽。新apply唯一赋值改变 topology_hash，且旧普通路径hash本来相同。旧head不自动改，拒无权重新定位。激活记录和intent只在隔离用例写，默认关闭，不能直接调用正式数据库。

## 必要集成（本 PR 未做，不能单独部署新地图）

1. 统一发布者核实 #1206 所有服务器几何挂载/客户端缓存闭包同一 digest，保留真实旧版本。现有 sceneMap 缓存 raw 应把静态摘要放入键，canonicalMapHash、motion readAtomicTopologyFence 使用同一 v2 helper，context 由已核服务器构建绑定生成 `formal-motion-context-v2`（staticMapRevision + canonical topologyHash）。现有 current scene/observer/encounter consumers 必须从该 guard取得有效新hash，普通只读模型不授实际在场。不能把兼容源资格当线上真实接口。
2. 实际正式 schema 的 guard/apply 和所有 motion/encounter/head 保护必须精确读取、摘要核对、隔离复验；下面的摘要来自当前Git native D1 fixture，不冒称正式 schema相同。必要的两张独立证据表及触发器仅在单独授权和有恢复点时安装；任何已有生产表不可猜测重写。迁移前保全现行Worker完整版本、DDL、motion head/receipt/encounter原数据与相关停车/轨道历史的私有授权备份。聚合核查规模、不返回UID/CID/位置/车牌。
3. 先发布保留旧地图的兼容代码、原门禁和现有接口不扩大；待全部候选真实通过且统一发布锁持有后，关闭/等待旧进行中的新证明操作，核当时权威geometry，单独批准激活版本。旧Worker已发请求必须在D1门禁拒旧，不可回写旧hash；新Worker未见激活不得授新运动许可。新旧代码与新地图只有统一整合方能协调发布。
4. 首次激活当前动态v1作为已核历史类别，其他未知旧hash不猜；按需由真实Owner恢复当前合法同点。已在途列车/车辆保留真实原历史、等待实际到站/停车并由对应Owner核新点，不能把空中/车厢/驾驶点改成步行。正式停车 local footHead 的拓扑校验仍属停车Owner，当前旧footStep拒新、原arrival和车资产不改；须另一个明确授权的同点停车恢复/新入口适配才可宣称完全闭环。历史查询只读，不授权新提车、碰撞、移动。已存在 generated-NPC 正式head也拒旧；本模块仅玩家重锚，不扩展generated-NPC权限。按现役包文字与调用边界核验，另32模块不引用formal motion表/哈希，#992真实generated routine Owner仍未启用；普通全国活动和公开模型不应等同于物理位置，不能保证所有NPC均可恢复。
5. 激活前无任何两表记录时可独占窗口精确恢复两个旧trigger并撤空候选表；激活后禁止再移除防线/删除历史。故障回退应作为新的可核静态revision（旧地图的 v2 兼容Worker + 同一真实旧地图摘要），保持不可变链；按需在合法位置重锚当前或尚未迁移的旧证据，已有收据与位置不删、不改。动态 geometry 改变时需既有几何Owner提供新审批确证，否则新写入安全暂停，绝不伪造当期证据。

## 合成 native 证据

`CITY_NATIONAL=1 node --test development/society/world63-static-motion-reanchor-native.test.mjs` 2/2 通过。真实旧函数在新几何仍可读取旧hash正式presence；native Workerd D1 的旧动态hash与新静态hash分离、无激活保持原普通hold、激活后旧Worker写和旧NPC邻接拒绝、直接新hold/伪造marker拒绝、新几何阻挡点不能重锚，正常同点重锚精确seq再读/重放、重复intent拒绝、原当前hold与实际walk通过。动态几何竞态、事务中驾驶状态变化均原子拒绝二写，原head不变并能重新验证；在途角色不重锚而真实合成arrival历史仍可读；调用现有parkingOwner验证旧footStep拒绝且停车状态、历史arrivalUsed逐字保留。回退前逆回原trigger，回退后新增revision使现役和未迁旧head合法同点恢复；原arrival/encounter收据未删除，正式写入0、无业务结算。
实际 fixture 原guard SHA ef8b7b069a011133400c347e80f9cc62ef6c7f57accacce8a24a908d89553013；原apply 04beec1bde3915ffe82d62aae522c1224102cc2a69b7b8fad1699945b381ce2b；候选guard d78890aee3f89eb30875dccd41d30af306173d0086f35f35391795f19a9a0a40；候选apply d8d4afd1c66c9cc03d343eda92f709160ef3e2508d7a6a3ce2e6bbe821337500；13项DDL JSON SHA 920e4cc141e7bff5bccacd1a9630bd80eb646b996ace8de9abc21f93fd6ac7f5；激活前逆还SQL JSON SHA 81db173324801c730590f116063cee1ec4e5130ed05e0922b628c765cb6a93c7。仅隔离测试真实SQL，正式需单独查看确切schema和回退点。
`tools/world63-static-motion-impact-cf-inner.js` 为给统一发布者的纯只读CF inner（R797绑定/版本首尾限定），本地合成 SQLite 验证正常分组、在途与停车统计、缺head表返回未知；**未运行实际D1查询**。不返回任何私人值，只返回聚合计数、摘要匹配类别及版本/表证据布尔。若版本、绑定、权威公开geometry范围或表不可核，只报未知，不能把未知当0。
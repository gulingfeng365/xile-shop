# 原剩余148地块/149院商完整候选与复放（静态，不是正式地图）

依 #29/#32，在 #2443 原128上限后未找到的148原block（149机构）做**独立续作**。原22含车站/terminal block交站点原owner，不擅自改。原签图306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27，现役全国24u/m。所有4,936,772原实体、原候选块、原正式位置权属不变；不写正式数据、不签图、不发布、不运行游戏官网。

## 实际原源与地块搜索
- 原 #2443 148/148均 searched128且capped。初始报告真实 SHA9ce4db52…；原 #2453 V2工作稿inventory348fa7e…，逐个296 review/287 changed-district raw SHA、464现选医院商场真实ID/用途/新块坐标全部核对；原地块均保留。学校1822项与111双用途改址，实际现选坐标逐项与物化基线相符。
- V3 school bdff4923… / joint b83ccc17… 与最新V4 school46f5b4c5… / joint f864636a… 实际两独立文件逐条所有district rows完全相等；分别只变顶层geometryGitRef与originalProofDigests。静态全域搜索实际使用V3同坐标，V4头换后不重复无效搜索；源V2强制现两份V4头和全district rows相等。
- 原真实签图所有296区读取，原779次地铁次级出口 geometry全部读取，并按全域rect/point/shaft/path保留；额外精确原签图各目标区原footways roads/bridges、metro links、站口/终端路径等实际保护。原 #2444 af62c91真实源码（blob772fa215…）以原机场owner静态计算20个原机场原地上规划包络与支路、双侧停车/四周服务预留全部保留。规划包络是保守排除区，不表示实际机场土地权益已获。
- 真原source landIndex/siteConstraints/nationalIndex、实际原settlement polygon、行政边界、land cells、原路线/水域；原全国家庭/产业地块不腾空、不推测空地；原全部已签block及固定464/1822均同时留着；不使用额外非原settlement建设扩张地。
- 搜索基于**整块所有现有/co-lot/原bay能真实native再布局**，在原同settlement所有合法几何候选中撤128 cap；先原单block ≤4×4，后同一原近邻连通两native块，每个≤4×4，用真实原readBlock/auditBlock测量，保持单原生成序号范围，原角色/门/房号/原bay ordinal 及地块ID原样。逐未选目标确定性选择几何位移最近，之前选中位置保持，并非全局最优权利配置。88,289,750为实际原land.sites返回的 shape/target列表计数（含重复、不是这么多独立空地），不是实际面积或正式土地。

## 实际静态结果
Node24.24.0真实静态全量搜索exit0，148/148原block、149/149机构（104医院+45商场），27区都有真实原候选，118单block、30双block原native raw block共178，不把双块谎称一个超4×4块。原907 lot/门、3,164个既有停车编号逐一映射保全，新增1,912几何bay不分配任何权利。原设计床/顾客位一律保持；真正原总楼面1,165,139.47㎡ → 候选3,246,589.64㎡。实际候选搬址情景约102.6–5,528.3m（均2,474.5m），不是已到场/已到岗或原合法路线，需实际交通公平审查。880条现地精确signed dependency locator保留，完整全国跨区路网、实际产权/租约/车辆/人物存档迁移、原正式签章、已运营容量仍未知。任何候选均mayActivate=false。

## 完整报告与可恢复交接
`remaining-institution-site-reservations-v1.json` ref ee582a67… SHA88ed3777… 是先行占地清单，含完整union划分，其他原开发不得与其重复占地。`remaining-institution-site-reports-v2/manifest.json` 固定27个JSON分片 raw SHA/byte count/Git blob；完整148地块、149expanded measuredSpec、907原/新地址完整坐标及3,164原bay的逐一signed几何映射全部真实Node重放（同原raw candidate SHA/原候选映射digest）成功，不需要再次搜索。原候选报告sha e1e02c42… 。每区 `{district,sourceDigest,plans[]}`：

- 118单block使用原料候选 materializeInstitutionalDistrict 的 `status=same-settlement-whole-block-relocation-review / candidateBlock / candidateRowSplit / parentRowSplit / expanded / prospectiveAddressAndParking / signedDependencies.localSignedRefs`。
- 30双block使用 `status=two-native-block-campus-review / candidateBlock:null / candidateRowSplit:null`，另外明确 `candidateUnion, candidateRawBlocks, candidateComponents[{candidateBlock,candidateRowSplit,first,rawBlock}], originalRawBlock,originalRawBlockDigest`。先按原target measuredSpec重新intern共享district spec，保同一个原compact序列边界；不可向旧单块materializer冒充单块，必须原双块变更审查。追加spec索引仅适用原district父，不能覆盖已物化464的spec/index及原block。root合成时只替换148原unresolved，保原464已选/1822学校原候选，22站owner独立。
- `tools/audit-remaining-institutional-sites.mjs` 用exact原Git的native源checkout及已固定父manifest、上述5份原/V3/物化报告、V4两份报告、#2444原source文本流式复算，stdout仅静态报告，无启动游戏或写数据。实际运行用相同源body，只改import指向云电脑真实原Git checkout，args固定。之后 `tools/replay-remaining-institution-sites.mjs` 逐区核对静态候选raw/地址原hash与signed refs，生成上述完整字段。实际27区全148复放均exit0，银杏37项按每9项分批再合并保序，以免云端只读here-doc长度限制。两个旧source helper按原文复制，未更改共享land/services。
- 撤回仅候选源码/报告，不改现役。完整实际正式道路、土地权属及双块新增原block目录、原状态迁移、全国新地图签章与官网验收未执行，不能把本地静态几何当实际合法或上线资格。

### V3 复放边界补强
CLI 在 JSON.parse 之前对原始字节 SHA256 核验，仅接受原 stdout 无换行 e1e02c42… 或 Git 保存的唯一追加 LF 版本 c32b0ac0…。直接传 districtPlan 的 API 仅能复放原签图父、地块/编号、几何及局部定位器；不具备搜索原始性、全域土地或保护区域核验能力。调用方必须独立认证完整原compact记录，不能以自行重算的 addressSHA 冒充真实搜索。原27分片不变。

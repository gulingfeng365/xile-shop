# 全国地图的 #32 发布交接

本次发布由站长另行授权接入地图资源和独立行程表，不改原绑定。接入方式、原角色读取和版本核验见 [官网实现](official/README.md)。下文无外部授权的命令仍只做本地交接检查。该检查与实际 Cloudflare 发布分别记录。

本文件说明离线制品、核验程序和原持有人可调用的接口。**本地核验通过不能启用官网。** 本次线上接入使用官网原服务、受保护的版本化地址和原库内的新增行程表。独立的 [发布回执](review/evidence/official-release.json) 记录了发布时的版本和读回结果。`review/evidence/gate.json` 仅记录未提供官网持有人的离线检查。

## 已核实的入口与边界

- 候选地图的来源提交是 `dcf5642eff4f8f3c0ed7d1c6c9c78e564a242533`。该提交标记 R895，随后并入的 [R896 模型活动](../../society/WORLD63_CURRENT_MODEL_SEGMENT_R896.md) 与 [全国初始模型的 R2 读取器](../../society/current-opening-r2/README.md) 记录了多次限时授权及资源变化。模型人口不证明实际位置、户籍或产权。历史版本号、模块数、绑定数和定时器清单均不能证明当前官网头。实际版本、完整制品和回退点由 `xile-world63-official` 的 #32 发布持有人读取。
- 原 `/open-world` 仍由 `world63OwnerEntry` 和 `world63AuthEntry` 鉴权。原 `/world63-assets/` 解析器从路径去掉前缀后读 gzip 资源。新资源只新增 `/national/<revision>/` 下的键。旧键、原页面、签名资源和未改模块保留。签名集合中涉及 junction、residential-units、streets、traffic 的新版源码也只走新版路径。
- 地图分片继续使用精确候选字节。审批记录在原发布方，不能把 manifest 的 candidate 改成 approved。游戏接收服务端绑定的 `mode="approved"` 和 `reviewedManifestDigest`。它必须等于同一 pin 的 manifestDigest。绑定值公开可读，权限仍由服务端逐次核对。
- `preview.mjs`、内存版 `scene-host.mjs`、测试身份及试算时钟均不进入 Worker。现有 `xl-map-02-a-activation-handoff.mjs` 的候选评审结论仍只用于候选。原持有人必须另有经验证的正式资格、披露范围、身份、位置、交通和存档能力。

## 新地图正式切换的位置连续性门槛（2027-01-02 源码候选）

新增 `readPositionContinuity(ownerScope)` 在正式新地图的 inspect 只读观察及 activate 的两次观察中调用；不增加普通保存、移动、自动同步或已确认回退的门槛。`ownerScope` 为原有 scope、完整 before/after、两份制品及完整 rights inventory 的组合；`scopeDigest=artifact.hash(ownerScope)`。原始认证位置持有人在同一权利/恢复游标下核查全部存档，而非仅活跃位置头、公开几何或样本。不得把这些位置明细传给 Git、公共地图、浏览器或发布日志。

`release-gate-position-continuity.mjs` 约定回执 `world63-position-continuity-v1`。`counts.source/verified/coordinatesExact/sceneFloorAnchorExact/stateExact` 均须等于 `inventory.counts.poses.source`；`compatibleGeometry+safeDeferredGeometry` 同样等于总数，后者大于零须提供原持有人已核实、实际保留原几何及通行条件的 `deferredGeometryEvidenceDigest`。`relocated/reprojected/rejectedSaves/frozenMovement/manualRecovery/unverified/pending` 均须为零。真实原 owner 的完成、认证和非阻塞保存回执须齐，`ownerEvidenceDigest` 由该持有人独立核实，不由本库或游戏客户端生成。空库存仅在原持有人核实完整时可成立。缺项阻断新图切换而非玩家保存；调整建筑或延后冲突几何，不能移动人物来使数字通过。

原 #32 `verifyReview` 继续独立验证原正式批准范围；必须同时返回 `positionContinuityFenceVerified: true` 和 `positionContinuityDigest=artifact.hash(scope.positionContinuity)`。原 `compareAndSwap` 须在同一原子提交中验证该原始位置库存 fence，并在已确认回执返回相同两项；不能仅复制入参。缺失、不同或不确认按原 ambiguous-outcome 流程处理，不自动重发。当前未取得新签图、原完整位置回执、真实 owner 适配及正式验收；新增纯聚合契约检查只证明源码形状及拒绝条件，不等正式上线。历史隔离回归不构成当前官网验收。

## 生成并复核同一制品

在仓库根目录用 Node 24、Python 3，在环境中指定 `SOURCE` 全国原包、`PIN` 已独立核准的 pin 文件、`OUT` 尚不存在的目录，以及同一版本完整 `verify-bundle.mjs --pin` 和 `compatibility-audit.mjs --pin` 输出的 `GEOMETRY`、`COMPAT`。交接摘要 `DIGEST` 由持有人从准备输出中独立固定，后续验证不能改用待验目录自报的值。

```sh
export CITY_NATIONAL=1
BASE=development/map-versioning/rebuild
node "$BASE/worker-bundle.mjs" prepare "$SOURCE" "$PIN" "$OUT"
node "$BASE/worker-bundle.mjs" verify "$OUT" "$PIN" "$DIGEST"
node "$BASE/release-gate.mjs" "$OUT" "$PIN" "$DIGEST" "$GEOMETRY" "$COMPAT" "$REGIONAL_BASE"
```

涉及城乡线路的版本须提供区域线路量测时冻结的完整 `REGIONAL_BASE` 目录，并在生成全量几何报告时传入 `--base "$REGIONAL_BASE"`。两份报告均要使用候选版本的 `--pin "$PIN"`。量测基准的独立 pin 对应 `regional-ledger.json` 的 `basePin`。以 `node "$BASE/compat-ledger.mjs" "$REGIONAL_BASE" "$SOURCE" "$PIN"` 预先复核全部楼块和车位。交接工具也会对 `OUT/map` 重做这一步。两版共用量测基准时，仍须分别使用各版本封存的线路账本，逐行核对原始需求、两端实测地块、埋深、站名顺序和区片记录。原无城乡线路的包可省略此参数。

第三条只读命令不接收发布者或可执行插件。无官网持有人时应返回 `live-head-unconfirmed`、`attempted=false` 和退出码 2。更早失败表示包、独立 pin 或全量报告仍有缺项。该命令没有跳过核验的选项。

- `map/` 包含原始 pin、manifest、目录和 296 区。只有 manifest、目录与区片这 298 个对象可以按 `/world63-map/<revision>/` 下的白名单读取。生产资产持有人须独立准备同源对象存放和可回退路径，不能把整套地图塞进 Worker 的内联资源。新增绑定或扩权须另行审查。此交接只接受原绑定摘要与数量均未变化的情形。
- `owner-assets.json` 从原 `tools/build-city2d-worker.py --world63-owner-rollout --world63-motion-pilot-assets` 生成。构建器及版本号沿用项目值。只在新版副本中重定向绝对资源引用，相对导入保持原样。工具在独立线程用 Node 模块链接器验证静态导入和导出，不执行模块，并核对动态引用、样式、Three.js 与乡村索引中的逐件摘要。
- `handoff.json` 最后生成。其原始字节 SHA-256 是 bundleDigest，锁定目录、分片、启动链接、原始资源及 gzip 摘要。仅把审核通过的交接目录和独立摘要交给发布持有人。源代码、构建器或地图修改后重新 prepare 和审核，禁止覆盖旧目录或复用旧授权。已分配的版本化资源目录不能再追加另一批同名资源。
- `verifyWorkerBundle({root:OUT,expected,bundleDigest})` 返回复核后的交接描述。把 `expected` 设为从独立 pin 文件解析的对象。地图 pin 与 bundleDigest 要一起锁定，地图未变也可能出现脚本变化。

## 原发布方的合成与 HTTP 接口

1. 在原发布方的私有进程中，对完整代码模块调用 `tools/world63-artifact-preservation.mjs` 的 `inspectWorld63Artifact(entries)`。保留独立父制品 manifestSha256。模块参数需为名称、精确字节的成对数组或 Map。只传代码，禁止传账号、生产设置值、Cookie 或签名密钥。
2. `worker-bundle-artifact.mjs` 的 `appendVersionedAssets({root:OUT,bundle,bundleDigest,entries,expectedParentDigest})` 在副本中追加新键。其返回的 `entries` 和 `proposedDelta` 仅供合成和审查。此步不安装主入口、不更改旧 Worker。新入口与服务端可执行代码须由原持有人接入并重新做最终差异审查，不能把自动生成的差异直接当作批准。
3. 原持有人在最终 Worker 使用 `worker-bundle-map.mjs` 的 `createReviewedMapAssets({bundle,bundleDigest,origin,readActive,authorize,readAsset,scene})`。它不访问远端。传入固定 HTTPS 官网 origin、原 `authorizeWorld63(request,env)`、只读 `readAsset(已核准路径,env)` 和原持有人的正式 `scene(request,env,context)`。readAsset 返回原始 ArrayBuffer 或 Uint8Array。scene 收到 user、action、pin、bundleDigest 和 releaseDigest，必须用正式角色、代际、权限、时钟、序列和实际路径校验后再提交。仅账号已登录不能证明可进屋、乘车或使用车位。
4. `readActive(env)` 必须由发布持有人核验当前生效记录，返回 `{status:'verified-active',pin,bundleDigest,releaseDigest}`。releaseDigest 是核实过的当前激活记录摘要。已确认未启用返回 null，取证失败抛错。调用 `map(request,env)` 若返回 null 则沿原 Worker 流程。把原授权入口的响应交给 `page(request,response,env)`，它只为成功的正式页面切换三个启动链接、注入绑定，并只给原 CSP 追加本版同源地图路径。原登录重定向和个性化标记保留。原页面或 CSP 结构不符将阻断。地图路径和四项 scene 请求不能通过 URL 另选制品。
5. 复核最终所有模块及原始、压缩资源，测实际 Worker 体积、既有路由、浏览器、回退与授权。原 #1250 和 `reviewShadowMapArtifact` 校验原签名 66 项。缺少任何原件、任一旧资源改写、部分区披露、与审核范围不符的模块变动或新绑定都不能在这条路径发布。

## 原角色持有人提供的场景接口

向 `createReviewedMapAssets` 传入 `scene = createOwnerScene({view, original, openActor, index})`。实现位于 `owner-scene.mjs`。使用经核准且绑定到同一份地图的 `view`、原街景能力 `original` 与公共门牌检索能力 `index`。门牌简称检索只返回经本版重新定位的公开条目。原持有人在私有环境实现 `openActor(env, context)`，不可用隔离预览的用户或时钟替代。

1. 每次请求从原系统取一次一致的角色、世代、世界时刻、权利及位置快照。会话经原 HTTP 入口鉴权，`context` 固定本次用户、动作、地图 pin、制品摘要和激活摘要。核对成功后提供 `verified`、同名用户和摘要、角色 `subject`、不可跨用户使用的 `scope`、`clock`、`version` 与 `record`。首次建档使用版本 0 和经核实的 `initialDoor`，不得用客户端坐标为旧存档重新选址。
2. 若是旧存档首次载入，由原系统提供已经核对的 `migration` 投影。缺少证明时原系统须拒绝作为新角色建档。`visibleUnits(lot)` 只列本角色获准访问的房号。服务端再与每层真实住房位置逐项求交，旧号备注和其他房号不得进入响应。`GET pose` 同次返回位置和 `journey`。无权、旅程未核清或读不到匹配版本时，保留旧档。
3. 既有公交、轨道、车位等系统交回落脚点时，浏览器只能请求 `handoff` 和提交当前序号、版本及空点列。由 `readArrival(ground)` 读取原系统回执，核对角色、作用域、地图、出发序号和实际到达时刻。无凭证、既有行程尚未结束、时钟暂停或回执过期均不接收落点。读取回执本身不消耗凭证。
4. `finish({context,scope,subject,version,tick,record,arrival})` 在同一事务中复核原角色、时钟、权利、版本、激活状态和回执。只在核对成功时按版本条件保存地面、引导和在途记录，并在该提交点处理对应回执。只读请求的 `record` 可为空。返回 true 才能向客户端确认。并发冲突返回 409，读取可重新观察一次，写命令不自动重发。

本地 `owner-scene.test.mjs` 使用临时 SQLite，覆盖重启、竞争、原门房号、在途恢复、既有交通到达和不完整授权。它不产生官网服务端接入资格。

## 一次切换与回退

`createReleaseGate({root:OUT,expected,bundleDigest,geometry,compatibility,regionalBase,owner})` 接收两个原始报告 Buffer 和发布持有人的可信进程内接口。禁止接收普通用户请求作为 owner、审批或权利结果。工具没有默认线上实现。下列回调投影现有 #32 资料，不能以本地填表、布尔开关或测试报告代替原始凭证。

| 原持有人回调 | 必须核验的输入和结果 |
|---|---|
| `readOfficial(scope)` | 实查脚本名、唯一 100% 生效版本和 worker。worker 提供 version、modules、modulesDigest、bindings、bindingsDigest、routesDigest、assetTreeDigest、signedAssets、signedAssetsDigest、signedAssetsVerified、bundleDigest、pin。旧无绑定地图最后两项均为 null。modulesDigest 取实际制品 manifestSha256，assetTreeDigest 取本项目 `artifact.hash(manifest.assets)`，生产绑定只传原发布系统核对后的全量数量和摘要。 |
| `readTargets(scope)` | 从原发布方取 rollback、candidate 两套 worker 和可恢复点。核准原版本可回退、候选已独立暂存、同源路由、正式 scene、未改代码和权属恢复。返回 rollbackRestorable、candidateStaged、sameOriginRoutesVerified、sceneOwnerVerified、untouchedCodeVerified、authoritativeSaveRecoveryVerified、sceneOwnerDigest、recoveryDigest。启用前从暂存服务逐件读回 298 个对象，stagedAssets 提供每件的完整同源 path、实际 bytes 和 digest，禁止照抄清单期望值。codeOnly 含 parentEntries、candidateEntries、reviewedDelta、expectedParentMainSha、signedAssetPins，来自原独立审核和实际代码。 |
| `readRights(scope)` | 以同一 epochId、epochAt、worldVersion、worldMs、geometryDigest 对账全部 296 区，绑定 direction、pin、sourceRevision 和 districtIds。原持有人验证 complete、allPrivateSavesVerified、proceduralReferencesVerified，missingBuildings、unresolved、conflicts 必须全为零。sourceInventoryDigest 和 recoveryInventoryDigest 必须可回查。counts 对 poses、addresses、families、titles、leases、parking 分别给出 inventoryDigest 和相等的 source、verified、mapped、recoverable 数量。仅返回摘要和计数。 |
| `verifyReview(evidence)` | 使用原审查、授权与 #32 排他发布槽核验此方向和精确 `artifact.hash(evidence)`。只接受 formal-acceptance-verified、queue 32、相符的 direction、scopePinDigest、全部 districtIds、原 map-owner、B、C、D、E、F、rights-holder、H、publisher 的 authorities、有效的 slotDigest 和 receiptDigest。exclusiveSlot、specialReviewVerified、browserAcceptanceVerified、publicationScopeVerified 由各原始记录证明。 |
| `compareAndSwap({evidence,proof,expected,destination,operationId})` | 仅由现有发布持有人执行。提交点须原子核对当前版本、完整制品、排他槽、权利版本、可恢复点与本方向授权，使用 operationId 持久去重。只切换已批准版本和同一地图，禁止顺带写数据、账户、时钟、生产绑定或票务。返回已核实的 confirmed、operationId、version 后，再由 readOfficial 实查。 |

在 `readOfficial` 及 `readTargets` 返回的每个 worker 中，原持有人须同时提供 `activeResourcesVerified=true` 和 `resourcesDigest`。该摘要覆盖实际生效的绑定、调度、限时控制和对应有效授权范围，由原资源持有人在私有环境核验后按同一规则计算。空调度也需要核实。只传摘要，不能传凭据、原始绑定或授权内容。启用与回退均须在两次观察、原 `compareAndSwap` 提交点和事后复查时确认资源仍有效，三份摘要必须一致。授权过期、当前调度变化、仅能拿到最后上传设置或旧回退版本会恢复过期控制时都须阻断。由原持有人按当前资源重新审查恢复点，不得自动恢复历史计时器、调整绑定或续期授权。

若 `scope.regional.retiredParking` 大于零，原停车权利持有人在同一权利快照下核实消失的每个旧车位。可在私有进程中向 `reviewRegionalIdentity({baseRoot,root,expected,onRetiredParking})` 提供回调取得排序后的公共车位键列表。仅向 `readRights` 的结果增加 `retiredParking` 摘要。其中 `basePin`、`bayDigest`、`verified` 分别对应原基准、`scope.regional.retiredParkingDigest` 和实际退役数，`inventoryDigest` 与 `counts.parking.inventoryDigest` 相同，`verificationDigest` 可独立追溯，`occupied`、`held`、`unresolved` 均为零。存在占用或权利冲突必须修改方案再审。所有原车位均保留时仍按全国停车权利总帐核实，无需额外的空置证明。

先执行 `inspect()` 取得只读结果。只有原持有人持有相应授权且审核无误时才调用 `activate()`。两次观察之间的记录变化直接阻断。网络回执丢失、未确认或事后官网头不符均为 `outcome-unconfirmed`，不得自动重发或盲目回退。发布方先按原 operationId 和官网实际版本核清结果。

回退使用 `inspectRollback()` 和 `rollback()`，需核对当前持有的权利恢复能力和独立回退授权。相同进程可用已确认的原精确回退点。重启后需重验同一制品并由 `readConfirmedActivation` 读取已确认的原发布回执，含 `status='verified-confirmed-activation'`、service、bundleDigest、原 operationId 和 pairDigest。pairDigest 由 `artifact.hash({before,after,reviewedDeltaDigest,sceneOwnerDigest,recoveryDigest})` 计算。恢复旧 Worker 后再次实查，存档数据修复须另行获准，禁止恢复整库代替回退。

## 冻结门牌后的补录

已分配永久门牌后，不能用 `build({extraAddresses})` 重排原区。即使所有线路端点都能找到，地块、用途、户型和车位也可能已变动。首次量测使用尚未签发的 `--survey-base`。已签发范围只接受保持原主键、地块和车位的补录，或经原持有人另行审查的修订。

1. 在持有人私有进程用 `openCoverageCatalogue(root,expectedPin,migrationReviewAuthority)` 读封版目录。用 `reviewHolderMigration` 核对原人物、家庭、权证、租约、车辆及存档。独立的 `reviewAddressCoverage` 也可接收完整地址流。两者只对实际提供的源记录负责，`allPrivateSavesVerified` 恒为 false。缺少旧程序门牌时会给出 `supplement-required`，原存档继续保留。
2. 将该进程内原结果作为 `coverage`，调用 `compat-aliases.mjs` 的 `reviewSupplementalAliases({catalogue,coverage,scope,authorizeRead,readBatch,readVacancy,locate,streetClear},migrationReviewAuthority)`。沿用相同世界版本、时间、几何摘要和地图 pin。原持有人在 `readBatch(scope,pin)` 提供 `{scope,pin,complete,inventoryDigest,proposalDigest,bindings:[{door,buildingId}]}`。其中 door 为旧程序门，buildingId 是同区已测量的 xlb 楼栋。不得依据距离、名称或空白字段自动选楼。
3. `readVacancy(query)` 必须从完整权利与车位来源独立核对原门、目标门、两份几何及库存摘要。返回与 query 各字段一致的有据记录，含 complete、exclusiveVacancyVerified、vacancyDigest、楼内 units 数、原 bays 数和 claims。claims 的 residents、families、titles、leases、registrations、holds、parking、vehicles、aliases、saves、operations、pending 必须齐全且均为零。住宅还需 requiredBedsPerUnit，含已核全户需求。旧层号、房号和户位逐项复核，额外楼层没有对应旧钥匙。非住宅需提供原 sourceCapacity 的 unit 和 amount，匹配同一业务用途、可达楼层和容量。缺材料、同批重复目标、已有登记、在途业务或两次观察不一致都阻断整批。
4. 通过后调用 `withSupplementalAliases(catalogue,report,migrationReviewAuthority)`，将返回目录交回 `reviewHolderMigration` 再核对。旧地址和产权 ID 保留，建筑和落位用原 xlb 主键。进入室内仍需原角色、生命周期和门钥匙授权。未授权的角色只到公共门口。原车位继续走原停车持有人的独立核验，别名不分配停车位。原目录与候选文件不变，放弃暂存目录即可撤销未提交方案。已有别名由原持有人按原始提交证明保留，禁止再次声称目标空置。
5. `report.ownerPlan(migrationReviewAuthority)` 和持有人迁移的私有计划都留在原持有人侧。只读方案不能签发别名、冻结库存、提交迁移或产生授权。正式的逐条凭证、既有映射、排他约束与回退索引由原权利持有人在发布事务内复核。不得把房号、住户、车辆或单条关系发往公开地图、Worker 静态资源或发布日志。

## 全量签发核对

有城乡新线路时，`readRights` 同时给出 `supplements` 汇总。完整住址源须覆盖所有人群、原程序门、已保留别名、未公开与外部存档，去重后核算实际缺号楼栋。缺少来源应阻断。即使某个角色没有登记过权利，也不能用空白记录推断房屋可重新分配。

- `complete` 只在原持有人核完全部来源后为 true。`sourceInventoryDigest` 和 `recoveryInventoryDigest` 应与本次权利总帐相同。
- `unindexed` 为目录外涉及的唯一楼栋总数，等于保留数 `retained` 加新增数 `proposed`。`mapped`、`uniqueTargets`、`recoverable` 必须各自等于总数。`vacantVerified` 等于新增数。`reassigned`、`conflicts`、`unresolved` 必须全为零。回退时不得新增映射。
- `planDigest` 是原持有人复核的完整别名及回退计划摘要。总数为零时记 null，无需另出空置凭证。核查结果与本方向、官网头、地图 pin、全部 296 区、专项审批和原始恢复点一起进入 #32 授权范围。官网版本和受影响的实际操作仍须在授权发布之后单独验收。

## 离线回归

```sh
set -e
export WORKER_BUNDLE="$OUT" WORKER_PIN="$PIN" WORKER_DIGEST="$DIGEST"
export WORKER_GEOMETRY="$GEOMETRY" WORKER_COMPAT="$COMPAT"
export REGIONAL_BASE REGIONAL_TARGET="$SOURCE" REGIONAL_PIN="$PIN"
export REVISE_ROOT="$SOURCE" REVISE_PIN="$PIN" COVERAGE_BUNDLE="$SOURCE" DOOR_SEARCH_FULL=1
cmp "$PIN" "$SOURCE/pin.json"
CITY_NATIONAL=1 node --test --test-concurrency=1 \
  development/map-versioning/rebuild/compat-ledger.test.mjs \
  development/map-versioning/rebuild/compat-regional.test.mjs \
  development/map-versioning/rebuild/compat-passage.test.mjs \
  development/map-versioning/rebuild/compat-station.test.mjs \
  development/map-versioning/rebuild/door-search.test.mjs \
  development/map-versioning/rebuild/compat-coverage.test.mjs \
  development/map-versioning/rebuild/compat-holders.test.mjs
cmp "$PIN" "$SOURCE/pin.json"
CITY_NATIONAL=1 node --test --test-concurrency=1 \
  development/map-versioning/rebuild/worker-bundle.test.mjs \
  development/map-versioning/rebuild/release-gate.test.mjs
```

交接前的 `worker-bundle.test.mjs` 使用相同源码再次编译，逐项比对浏览器资源。仅地图版本和构建脚本相同不足以证明游戏代码相同。测试用 isolated-memory 和隔离数据。历史 signed66 文件只用于取得原路径集合，测试模块及其摘要全部本地生成，不制作或验证真实生产签名。未指定上述输入时只运行合成测试，不能据此认定已验证全国制品。

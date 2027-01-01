# 商业原法定登记读取接口（#1702 / #2426 后续；仅源码）
基线 #1702 `bce01b1ab869dcdd3a431eb36f2a9d0882392497`，独立承接已通过原商业场址只读、产权读取预留，不重做先前无源调查。当前网站没有可直接授出租赁权的真实商用原始产权主管；本项只是把其最短接续落成确定的原证据读取与最小源表候选，仍**禁止启用**。

## 可真实复用的正式原来源与不能跨域的授权
- 正式 R1256 现役72模块原 owner 读取核对：`formal-household-economy.mjs` SHA256 `a8661ac830fca47b806710d0b14f12779f106c72faa8248115b8e348ee55d244`，原 `personalResidence(p,tick)` 只按真实 homeTitle 序号或本人住宅 lease.until 判住宅合法权利；原正式 `player_homes(user_id,home_name,family_json,revision,updated_at)` 仅住宅资料，非商业法定产权。已合 #653 原本只读本人住宅、正式家庭与原生收支凭证；已合 #2005 是住房报价视图恢复，不能变成商业交易。#1873 正式玩家商品交易也明确不是租店。
- 实际 `world63-initial-housing-runtime.mjs` SHA256 `ed625dbe4eaacf6dec33c090948a3b7df226eb370594c57e0e334d50228d8fcb`，现役原 `readLegalDecision` 连接原 initial public occupancy 批次审批；其房源 projection 明确 `commercialRentQuote:null`。真实 `world63_initial_housing_batch_approval_v1` / `...revocation_v1` 正式表为 epoch/issuer/签名scope与原住房批次；不是法律商业出租决定。不能借初始公有住房审批重新分给商户。
- 实际 `world63-address-inventory-control.mjs` SHA256 `326a50b37df5eb2a5bf64999a736ef9082a934cabb60e19477a50d97b292265e`，原 `readTrustedIssuer(id,kind)` 只承认 address-inventory-scope/register，已核正式 `world63_address_inventory_approval_v1` 的 epoch、scope hash、签名、地址几何字段。原 `world63-address-inventory-runtime.mjs` / `owner-core.mjs` 不含商业产权或租赁接口。旧地址审批、正式门牌、无营业登记都不能赋予产权。真正当前地图 #1651/#1702 同头地址与零售建筑独立复用。
- 当前官网原 `society_world(singleton,version,body)`、原合法 `initial-national-world.formal.v1/v2` epoch receipt 和原 `society_receipts(actor,request_id,command,delta,version,world_ms)` 是可以实际复用的正式时钟/历史/CAS/原票据基础。读取上述实际源模块、表结构和静态真实命令；未读取私人住宅、持有人或账户记录，未新签、注册或发放任何权利。原政府审批的 Ed25519 验证签名/范围与撤销**方式**可复用，既有受限 issuer 的实际权限不可复用。

## 最小新增真实权源（未来专项授权，不是现役迁移）
原 #2426 四张事实投影表 `world63_commercial_right_v1/unit_v1/offer_v1/lease_v1` 已给出原合法标题、实际独占单元、合法公开报价和关联原租约/原金融回执。若直接把这些投影当成原法律来源，无法独立证明真实产权审批。V2 新增四张独立原权源表，固定在同一个原权威 D1 事务域：
1. `world63_commercial_legal_event_v1`，真实原法定主管可审的不可重用事件链。永久 legal_namespace + legal_building_id（跨地图/epoch）；legal_land_id/current_building_id/title_right_id/title_state，实际法定持有人类型/ID与原产权 sourceRef/digest/revision、原登记及本轮权利延续在签名 decision，精确原地块、权利、许可、地图与时钟证据。原正式 receipt_actor/request_id 对原现有 society_receipts，原 world version/body digest/epoch/elapsed authority anchor，无金融结算副本。事件类型、相邻 sequence、前后 revision/head digest、权威签名、单一事务。独立 current offer alias（无经批准真实挂牌时 null）；公开单元/报价与实际租额/押金只进入可核真空置、原有合法广告批准的签名 assertion。不得以新 unit ID、地图号或时间回拨逃脱旧权利。原有效 leaseState、stable lease ID、原实际合同接受/结束 receipt 必须保留，真实关闭必须存在经原 finance owner 核准的 matching receipt；未知不冒称无租约。
2. `world63_commercial_legal_head_v1`，原唯一真实法定 namespace 的不可重复当前头，指向完整原事件，不从请求回显或用户定义时间得到；追加只能接准确前一事件，旧头/事件不可删改，原合法 epoch 变更要真实权利延续而不是清库。普通世界时间推进不需修改法定头或强制结算。写入源和原权利投影/原 receipt 同一原世界 CAS，不能使用另一数据库假原子。
3. `world63_commercial_public_key_v1`，全历史全类型独立公开键（unit / offer / offer-revision），全局唯一和唯一 subject；实际来源确认独立不含私有标识，由同一合法事件分配并保持不可替换/删除。原公开选择与原内部产权/报价/身份/住户/批准号永不泄露。纯读候选不会分配任何键。**V2** 原公开键不仅是DB引用，必须真的来自原 `register-public-key` 事件的签名 payload、原typed legal receipt、同建筑及原主管实际分配确认。
4. `world63_commercial_legal_map_alias_v1`，原实际地图永久门/建筑ID与同一个稳定法定建筑、土地、第一次合法签图、真实原别名来源的不可改历史。必须是真正原 `register-map-alias` 签名事件和原回执分配，map ID全局唯一，不得通过改图/换建筑或新epoch重新分配旧法律身份。原同一土地或任一历史map alias与不同法定建筑冲突时，先保守不展示，待真实原主管证明产权独立或延续；第一版只支持整栋独占，不以旧地址猜测重新分割。
四张原投影 + 四张真实源候选是**完整未来迁移范围**；除此不迁移、重建或改既有账户、住宅、人口、时间、金融或地图数据，只引用原 receipt。建议真正主管严格备份后一起校验同原D1、外键、索引、append-only/REPLACE保护；未取得专门权威、实际数据文件及写方之前不得运行任何 DDL。12 个拟议不可变/单头 guards、6 个原源索引均未安装；原 D1 正式未变。

## 实际可接入 #2426 的原只读 sourceOwner 候选
`storefront-formal-registry-source.mjs` 私有 authority + 同原 db，`createCommercialRegistrySourceOwner` 严禁 HTTP/客户端直调。V2 projection reader 只接受 WeakMap 私有品牌的真 `createCommercialRegistrySourceOwner`，同实际DB、readScope函数及原mapOwner对象完全同一；冻结的仿冒回调也拒绝。真正原 host 提供：
- 当前真实不可回退的 legal namespace/sequence/revision/headDigest 同步 `readPublishedHead()`，原同头当前 `readScope()` 含真实 world raw digest、原 epoch/真实累计经过时长 anchor、当前 viewerScope/地图 pin。不是 per-Worker 任意陈旧缓存。D1 自己重新核原正式 world/epoch 及法定当前指针；#2426 已直接首尾核原正文 SHA256。
- 独立 `readOriginalElapsedAuthority(db,scope)` 真实原累计经过时间主管同DB原anchor字节/来源版本与已核当前scope；独立 `readTrustedLeaseIssuer(keyId,scope)` 原实际金融/合同主管按原typed signed acceptance/end回执真实授权（包括已历史签章当时授权和原真合同释放资格），不能借商业产权签名主管回显。
- **另行专项授权的** `readTrustedIssuer(keyId,exactLegalScope)`，原真实政府/法定产权主管必须对此商业专域、实际合法建筑及稳态映射、epoch延续、真实 decisionRef/digest、合法登记主体、实际租约回执、已核空置/挂牌来源、跨历史租约与公开键不混用等逐项确认。原地址/housing 签名 scope 不符合而拒绝。Ed25519 验原 canonical signed JSON 字节；签名、合法 event chain SHA256 和原正常事务 receipt 都必须齐备。签署法律源只读，不含私钥或签署方法，也未创造新的原法律行为。
- 本方案 V2 仅预留未来原 legal typed receipt JSON `commercial-property-registry.commit.v2`（真实原主管的0 delta状态回执，明确绑定event payload SHA、不可复用revision/headDigest、真实grant、actual actor/request/epoch/world/map/elapsed），以及现有原金融/合同主管以后实现的真实 typed signed合同接收/结束 receipt `commercial-lease.accept.v2` / `commercial-lease.end.v2`。这些不是现役命令；不得为使测试通过伪写回执。实际租金/押金/归还只走原账本及实际验收，不在本源模块另结账。
- `readHead`、`readEvidence`、`currentHead` 与原 #2426 41项完整证据字段、scope 9字段、法定head4字段 exact 对齐；每次读取最多128原引用，SQL 只读并使用稳定建筑和挂牌索引，仅最新同一法律建筑的真实事件有效。V2 历史 active lease 不被新 alias 覆盖；不再仅检查DB ended标志或普通command字符串。按原canonical building、legal land 和完整签署的 map aliases，分支索引先限513，组合按历史有界512，真实签名/回执事件逐一核验；任何历史缺/超限即未知。独立合同accept/end两个原 finance scope Ed25519签章及actual receipt payload/哈希/actor/request/epoch/time-map/原delta逐项绑定同一个法定合同ID与摘要、原租赁单元和企业，原accept哈希精确匹配且真实正式关闭条件/已释放原权益/原金融实际结清由原主管确认，原有active必须实证存在且后续唯一真实结束，不接受旧合同ID重新开启。另由 #2426 原投影独立校验全部历史 active lease。公开键三类型/subject/分配原事件建筑及真实register-public-key签章与原回执全核；别名亦按原register-map-alias签名事件与回执、原完整别名摘要核。原事件grant还必须精确绑定eventRevision/headDigest/signed payload SHA及actual typed receipt SHA、issuerGrantId/hash、实际map/epoch/原世界/经过时间anchor；旧epoch历史只认真实原historical grant及原receipt，不把当前标签当原合同时序。查询、签名及最后真正D1原head/原world body SHA/elapsed anchor再核，缺来源、署名、回执、原稳定映射或当前准入/合法 scope 时无结果，绝不自动授权。
- 私有游标只通过未来原 owner 非导出 AES-256-GCM 既有合法密钥，使用随机 nonce 和专域认证附加数据，绑定原 viewerScope、原世界/epoch/elapsed/map/legal head，stateless 密文，任何内容冲突拒绝，无新密钥生成/绑定/持久化，不公开内部原 sort key。当前未配置这一原密钥权限。
- 真实业务写方/授权还没有存在；要求同原法律登记主管与原正式企业/金融事务 owner 接续，保留 migration 前后精确回退点和现有权益。实际每个 lease 费率/产权/可出租性须由真正原批准与正式合同支持；本候选不是任何可出租目录。

## V2独立审查封闭事项

- 真源与projection同DB/readScope/mapOwner私有工厂品牌；原当前world正文SHA及原elapsed anchor确切字节首尾独立验证。未注册真实elapsed主管，不能回显请求或自行生成anchor。
- actual legal domain v2（原候选v1从未挂载）实际法律grant与原typed legal receipt、签章事件/物理map/epoch/原世界和当前法定head同一；旧历史由原historical grant核验。原finance接受/关闭真正独立签章scope和同一原合同；缺旧接受或真实关闭/资格/回执即不展示，绝不用closed列撒手。时间回拨不释放旧合同；同epoch按累计实际时间验证。
- 真公开键分配与原别名分配都复验真正原legal allocation事件、签章、原typed receipt。原同一法定土地/楼宇/历史map alias冲突保守阻断，显式完整原别名清单、原alias authority与实际不可换全局键表。不是空地确权，未作真实记录；别名和历史查询每索引分支先限513，页512则全拒超限，不能以漏查的历史给出租权。
- 所有当前挂牌行还需原已核完整历史、权利无冲突、真实批准且真空置、当前原map和原注册source，原财务回执只读不接资金。

## 精确静态检查
原 #2426 已存 DDL 草案有一处真实 SQLite 语法问题：表级 occupancy CHECK 后仍声明 state 列。仅搬动一个原 CHECK 到最后列之后，原列、约束及语义完全不变，未执行 DDL。实际 SQLite C API `sqlite3_prepare_v2` 仅编译、不调用 `sqlite3_step`；原 unit 报 near state syntax error，V2 修后原4张 + 新4张共8张全部 prepare 0。新索引/触发器/两 SELECT 在未安装任何表的空编译上下文仅报 expected no such table，不能冒称运行、查询计划或跨表约束验证已通过。
```json
{
  "node": "v24.24.0",
  "checks": [
    {
      "name": "source",
      "sha": "a7619efaea281c1231d1cd4bd217c35a50ee6f474dc4467a1762cdd6bd6e52eb",
      "syntax": 0,
      "stderr": ""
    },
    {
      "name": "projectionReader",
      "sha": "c01badb98a18d597bc80cea35b412ba21e3b0804661ef9624e7769a34dce2e99",
      "syntax": 0,
      "stderr": ""
    }
  ],
  "newSchemaSha": "b9b707e97ffbeb6049ab0aee09a3570cfe7136f3e0099e2fb72eebe6323f262a",
  "projectionSchemaSha": "e014154e095305ef5669396987e0cc9c4a2e95fba6a083f74f5411a96b8ea9d1",
  "candidateRuntimeExecuted": false,
  "DDLExecuted": false
}
```
静态SQL编译见：原错误1，原修正4/4，新权源4/4，其他24项未加载schema（全报 no such table 无其它语法错误），SQLite step 0，实际候选 SQL 0，候选DDL 0，正式数据/地图/账号/权利/交易/部署0。未启动隔离游戏或任何候选运行，不计官网验收。

## 唯一剩余真实批准和验收条件
站长/原政府法律主管须确认真实原商用产权资料（法定主体及权利、地块/建筑稳定ID、来源批准、历史租约和持续映射），另行批准该专域、真实签名 issuer 注册/撤销制度和受保护原 cursor key 配置，确定原真实受权写方与原 D1/CAS/receipt 原子方式及受影响范围。原住房、地址和场址审批不能省掉。待原数据及权限真实可核，再按专项迁移/正式新图玩家正常入口测试缺源拒绝、旧/异账号/epoch/回执、原租约防重及真实租约/收费（另行授权）；本项不创建假业主或假空置、不确认任何店可租。


## V3 independent review closure (source only; remains unmounted)
Actual current R1259 deployment version c7b6900d-c484-4d2e-99c6-6efce511e322, 100%. Authorized read-only original XILE_DB schema metadata returned society_world(singleton,version,body), society_receipts(actor,request_id,command,delta,version,world_ms), and restricted housing/address approval/revocation tables, **zero** commercial source or authority tables/views. No individual accounts, holdings, contracts or private legal records read. The exact original system epoch query (actor empty, original command, delta 0, canonical request-ID/version pair) returned national-initial-world.formal.v1 ordinal 1 and v2 ordinal 2; both actual world_ms=1802479753842. Displayed/calendar values cannot determine epoch ordering. Both authorized metadata queries had rows_written 0.

1. **Actual finance ordering.** Every acceptance and closure separately precedes the signed legal event: same real epoch, committed original receipt version strictly lower and cumulative elapsed nondecreasing. Equal version cannot prove order. Closure must strictly follow acceptance. Different epochs require the actual canonical original predecessor receipt chain (no missing v1, unknown/future or reverse epoch), and independent original lease issuer must explicitly verify exact predecessor and receipt/acceptance timing scope. Current/historical legal events and title registration also bind known actual epoch ordinals; original legal issuer confirms predecessor when needed. This is deliberately stricter when true source cannot demonstrate order.
2. **Append-only alias retention.** Each historical verified signed decision's complete alias inventory and every historical alias allocation must remain in the latest exact signed inventory and original immutable allocation rows, including aliases never used as historical current map building. Historic signed allocation must reference exact original event sequence, not merely later alias row. Missing/changed/re-allocated records refuse publication.
3. **Final real grant/permission revision fence.** Prospective factory requires independent original viewer authority and exact original DB-bound legal/finance grant revision proofs. After all async verifier calls, independently check actual raw world and elapsed anchor again, then ONE final fixed D1 read-only batch of current legal head/world body, actual system epoch receipts, every legal/finance grant revision used and actual original current viewer/epoch/elapsed/map scope. Final comparison is synchronous: exact raw world string verified by SHA, head/epoch, grant authorization/revocation revision and original row digest, duplicate/missing/denied rows, exact viewer authorization/revocation revision and scope. No async grant callback after batch. Permission to read historical proof must be explicitly certified by original authority, distinct from the right to rent. Cursor seal/resolve end with this real readHead fence. Existing assertion, scope and head interfaces unchanged; no write methods added.

### Missing original authority is a mandatory stop
The two prospective fixed SELECT authority views are **read contracts, not installed views or DDL in this PR**. Genuine separately authorized legal/finance/viewer authority owners must expose actual durable permission/revocation facts within same original D1 transaction domain:
- world63_commercial_original_authority_fence_v3: unique legal_namespace/domain/key_id/grant_id/grant_hash with actual authorization_revision, revocation_revision, authority_row_digest and read_allowed from original authority record. Same actual DB-bound original issuer must return these revisions/digest and verify historical receipt/current read eligibility. Restricted housing/address grant, local cache, constant or caller echo cannot qualify.
- world63_commercial_original_viewer_fence_v3: actual independent current viewer authorization, legal_namespace/viewer_scope/district, world_version/world_body_digest, epoch_id/epoch_at, elapsed_ms/elapsed_authority_anchor, map_revision/map_manifest_digest, authorization_revision/revocation_revision/authority_row_digest/read_allowed. Must be backed by original authorized permission and current world/elapsed source images, not copied request or runtime placeholder.

Both require separately authorized real authority source and governance; none exists on R1259. No fallback to caller-prepared statement, no DDL, provisioning, route, binding, new key/grant, tenant, transaction, lease, commercial price/rights migration. Existing D1 remains unchanged. Without actual source rows and exact original issuer/viewer capability, factory/read fail closed. Future install requires prior explicit authority/receipt/migration scope and official acceptance.

### Actual static verification
Exact registry source 7c13c006a0367621223a235ff6c5c91a183ffaa8, blob6731862c66e1720fb2ad540116abf2ee9001092b, SHA256 4eb15bb851e91f7718e6e65097d4a9dc7d04fd389e7dba62d58429043f9825c5, 62,366 UTF8 bytes, exact remote readback. Node24.24.0 syntax0 for complete registry and unchanged projection reader. 18 pure source helper **structural** checks using actual original system epoch metadata passed: exact/absent/unknown/reverse epoch, same-version/elapsed-order failure, historical alias omission/wrong or missing allocation, revoked/changed/missing/duplicated authority revisions. No game environment or candidate owner instantiated. SQLite C API prepare-only of new statements in schema-free context returned only expected missing society_receipts/prospective views; zero sqlite3_step, no DDL. Exact epoch metadata SELECT ran against official existing source; no future authority view queried in production. Official acceptance not begun.


## V4 projection final page-specific authority fence (source only)
The registry factory holds a per-factory private WeakMap keyed by the exact frozen evidence proof result. It stores the exact scope, source head, original map view, copied immutable requested references, rows and a private snapshot of the full page context/grant map. It has no new public token, identity, permission or persistent write. The reference snapshot is captured before any async evidence work. Empty pages also receive a real proof containing the original head and viewer grants. The one-use verifyEvidenceFence capability consumes the exact proof before any asynchronous work and rejects a forged copy, another factory, repeated use, altered source/scope/map view or requested references. It runs the existing V3 final actual D1 batch with all original legal, historical, finance, alias and public-key allocation grants in the preserved page context, not a new head-only proof.

The projection now always obtains that original proof, retains its object identity privately, and after every site, map geometry, cursor and final raw header await invokes verifyEvidenceFence as the absolute last await. It then only synchronously checks the still-current original scope/map/head and returns the already-built sanitized page. Failure denies without listings. The previous final readHead alone no longer acts as a page-wide authorization check. Cursor and ordinary source read guards remain unchanged.

Exact V4 source commit 35a6b3c93d1555141a3363ec58c6e445e7343eb3, registry blob 67611cc77d8c11c2f2d6e53402eb57a4622761e8 SHA256 047faf1f78da7ae1c846146968f4f760755b1a66c04c78e89233749321e48daa (64,393 UTF8 bytes), projection blob 6b2d5fa1d7357d7ca280d55870e3f4cb1d8b6e17 SHA256 a56add3eb2ee99e36239c0e826c8daecebb12b19dc8bb4d7fa04a576d1b507f7 (22,525 bytes), both exact Git readback. Node syntax0 for both. 13 pure capability and source-order structural checks passed: copied/foreign/unconsumed proof rejection, full private grant snapshot preserved, one-use, wrong viewer/map/request, empty proof, and final fence ordering after actual source-site/map/header/cursor await. No candidate original owner or game runtime was instantiated; no SQL, DDL, credential, registration, rights, asset, deployment, or official acceptance operation. R1259 still lacks the genuine original commercial authority views/typed receipts, so V4 remains unmounted and fails closed.

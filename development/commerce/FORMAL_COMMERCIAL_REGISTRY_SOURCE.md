# 商业原法定登记读取接口（#1702 / #2426 后续；仅源码）
基线 #1702 `bce01b1ab869dcdd3a431eb36f2a9d0882392497`，独立承接已通过原商业场址只读、产权读取预留，不重做先前无源调查。当前网站没有可直接授出租赁权的真实商用原始产权主管；本项只是把其最短接续落成确定的原证据读取与最小源表候选，仍**禁止启用**。

## 可真实复用的正式原来源与不能跨域的授权
- 正式 R1256 现役72模块原 owner 读取核对：`formal-household-economy.mjs` SHA256 `a8661ac830fca47b806710d0b14f12779f106c72faa8248115b8e348ee55d244`，原 `personalResidence(p,tick)` 只按真实 homeTitle 序号或本人住宅 lease.until 判住宅合法权利；原正式 `player_homes(user_id,home_name,family_json,revision,updated_at)` 仅住宅资料，非商业法定产权。已合 #653 原本只读本人住宅、正式家庭与原生收支凭证；已合 #2005 是住房报价视图恢复，不能变成商业交易。#1873 正式玩家商品交易也明确不是租店。
- 实际 `world63-initial-housing-runtime.mjs` SHA256 `ed625dbe4eaacf6dec33c090948a3b7df226eb370594c57e0e334d50228d8fcb`，现役原 `readLegalDecision` 连接原 initial public occupancy 批次审批；其房源 projection 明确 `commercialRentQuote:null`。真实 `world63_initial_housing_batch_approval_v1` / `...revocation_v1` 正式表为 epoch/issuer/签名scope与原住房批次；不是法律商业出租决定。不能借初始公有住房审批重新分给商户。
- 实际 `world63-address-inventory-control.mjs` SHA256 `326a50b37df5eb2a5bf64999a736ef9082a934cabb60e19477a50d97b292265e`，原 `readTrustedIssuer(id,kind)` 只承认 address-inventory-scope/register，已核正式 `world63_address_inventory_approval_v1` 的 epoch、scope hash、签名、地址几何字段。原 `world63-address-inventory-runtime.mjs` / `owner-core.mjs` 不含商业产权或租赁接口。旧地址审批、正式门牌、无营业登记都不能赋予产权。真正当前地图 #1651/#1702 同头地址与零售建筑独立复用。
- 当前官网原 `society_world(singleton,version,body)`、原合法 `initial-national-world.formal.v1/v2` epoch receipt 和原 `society_receipts(actor,request_id,command,delta,version,world_ms)` 是可以实际复用的正式时钟/历史/CAS/原票据基础。读取上述实际源模块、表结构和静态真实命令；未读取私人住宅、持有人或账户记录，未新签、注册或发放任何权利。原政府审批的 Ed25519 验证签名/范围与撤销**方式**可复用，既有受限 issuer 的实际权限不可复用。

## 最小新增真实权源（未来专项授权，不是现役迁移）
原 #2426 四张事实投影表 `world63_commercial_right_v1/unit_v1/offer_v1/lease_v1` 已给出原合法标题、实际独占单元、合法公开报价和关联原租约/原金融回执。若直接把这些投影当成原法律来源，无法独立证明真实产权审批。新增只需三张独立原权源表，固定在同一个原权威 D1 事务域：
1. `world63_commercial_legal_event_v1`，真实原法定主管可审的不可重用事件链。永久 legal_namespace + legal_building_id（跨地图/epoch）；legal_land_id/current_building_id/title_right_id/title_state，实际法定持有人类型/ID与原产权 sourceRef/digest/revision、原登记及本轮权利延续在签名 decision，精确原地块、权利、许可、地图与时钟证据。原正式 receipt_actor/request_id 对原现有 society_receipts，原 world version/body digest/epoch/elapsed authority anchor，无金融结算副本。事件类型、相邻 sequence、前后 revision/head digest、权威签名、单一事务。独立 current offer alias（无经批准真实挂牌时 null）；公开单元/报价与实际租额/押金只进入可核真空置、原有合法广告批准的签名 assertion。不得以新 unit ID、地图号或时间回拨逃脱旧权利。原有效 leaseState、stable lease ID、原实际合同接受/结束 receipt 必须保留，真实关闭必须存在经原 finance owner 核准的 matching receipt；未知不冒称无租约。
2. `world63_commercial_legal_head_v1`，原唯一真实法定 namespace 的不可重复当前头，指向完整原事件，不从请求回显或用户定义时间得到；追加只能接准确前一事件，旧头/事件不可删改，原合法 epoch 变更要真实权利延续而不是清库。普通世界时间推进不需修改法定头或强制结算。写入源和原权利投影/原 receipt 同一原世界 CAS，不能使用另一数据库假原子。
3. `world63_commercial_public_key_v1`，全历史全类型独立公开键（unit / offer / offer-revision），全局唯一和唯一 subject；实际来源确认独立不含私有标识，由同一合法事件分配并保持不可替换/删除。原公开选择与原内部产权/报价/身份/住户/批准号永不泄露。纯读候选不会分配任何键。
四张原投影 + 三张真实源候选是**完整未来迁移范围**；除此不迁移、重建或改既有账户、住宅、人口、时间、金融或地图数据，只引用原 receipt。建议真正主管严格备份后一起校验同原D1、外键、索引、append-only/REPLACE保护；未取得专门权威、实际数据文件及写方之前不得运行任何 DDL。9 个拟议不可变/单头 guards、4 个原源索引均未安装；原 D1 正式未变。

## 实际可接入 #2426 的原只读 sourceOwner 候选
`storefront-formal-registry-source.mjs` 私有 authority + 同原 db，`createCommercialRegistrySourceOwner` 严禁 HTTP/客户端直调。真正原 host 提供：
- 当前真实不可回退的 legal namespace/sequence/revision/headDigest 同步 `readPublishedHead()`，原同头当前 `readScope()` 含真实 world raw digest、原 epoch/真实累计经过时长 anchor、当前 viewerScope/地图 pin。不是 per-Worker 任意陈旧缓存。D1 自己重新核原正式 world/epoch 及法定当前指针；#2426 已直接首尾核原正文 SHA256。
- **另行专项授权的** `readTrustedIssuer(keyId,exactLegalScope)`，原真实政府/法定产权主管必须对此商业专域、实际合法建筑及稳态映射、epoch延续、真实 decisionRef/digest、合法登记主体、实际租约回执、已核空置/挂牌来源、跨历史租约与公开键不混用等逐项确认。原地址/housing 签名 scope 不符合而拒绝。Ed25519 验原 canonical signed JSON 字节；签名、合法 event chain SHA256 和原正常事务 receipt 都必须齐备。签署法律源只读，不含私钥或签署方法，也未创造新的原法律行为。
- 本方案仅预留未来原 legal commit receipt command `commercial-property-registry.commit.v1`（真实原主管的0 delta状态回执），以及现有原金融主管以后实现的真实合同接收/结束 command `commercial-lease.accept.v1` / `commercial-lease.end.v1`。这些不是现役命令；不得为使测试通过伪写回执。实际租金/押金/归还只走原账本及实际验收，不在本源模块另结账。
- `readHead`、`readEvidence`、`currentHead` 与原 #2426 41项完整证据字段、scope 9字段、法定head4字段 exact 对齐；每次读取最多128原引用，SQL 只读并使用稳定建筑和挂牌索引，仅最新同一法律建筑的真实事件有效。原历史 active lease 不被新 alias 覆盖，只有匹配后续正式结束 receipt 可关闭；另由 #2426 原投影独立校验全部历史 active lease。公开键全局类型/subject/分配原事件建筑都核同一真实稳定ID。查询、签名及最终原 head 再核，缺来源、署名、回执、原稳定映射或当前准入/合法 scope 时无结果，绝不自动授权。
- 私有游标只通过未来原 owner 非导出 AES-256-GCM 既有合法密钥，使用随机 nonce 和专域认证附加数据，绑定原 viewerScope、原世界/epoch/elapsed/map/legal head，stateless 密文，任何内容冲突拒绝，无新密钥生成/绑定/持久化，不公开内部原 sort key。当前未配置这一原密钥权限。
- 真实业务写方/授权还没有存在；要求同原法律登记主管与原正式企业/金融事务 owner 接续，保留 migration 前后精确回退点和现有权益。实际每个 lease 费率/产权/可出租性须由真正原批准与正式合同支持；本候选不是任何可出租目录。

## 精确静态检查
原 #2426 已存 DDL 草案有一处真实 SQLite 语法问题：表级 occupancy CHECK 后仍声明 state 列。仅搬动一个原 CHECK 到最后列之后，原列、约束及语义完全不变，未执行 DDL。实际 SQLite C API `sqlite3_prepare_v2` 仅编译、不调用 `sqlite3_step`；原 unit 报 near state syntax error，修后原4张 + 新3张共7张全部 prepare 0。新索引/触发器/两 SELECT 在未安装任何表的空编译上下文仅报 expected no such table，不能冒称运行、查询计划或跨表约束验证已通过。
```json
{
  "node": "v24.24.0",
  "sourceSha": "535bcd9a85100afb249a22a6f2a6e7dca10e9e01d4f9078230178dc5735189b2",
  "legalSchemaSha": "60863feb4072d03f50a5bdc7065957cfb676ce36d3e1796a7427b41de53a7096",
  "projectionSyntaxFixSha": "e014154e095305ef5669396987e0cc9c4a2e95fba6a083f74f5411a96b8ea9d1",
  "sourceSyntax": 0,
  "sqlDDLExecuted": false,
  "gameRuntimeExecuted": false,
  "productionWrites": 0
}
```
静态SQL编译见：原错误1，原修正4/4，新权源3/3，其他15项未加载schema（全报 no such table 无其它语法错误），SQLite step 0，实际候选 SQL 0，候选DDL 0，正式数据/地图/账号/权利/交易/部署0。未启动隔离游戏或任何候选运行，不计官网验收。

## 唯一剩余真实批准和验收条件
站长/原政府法律主管须确认真实原商用产权资料（法定主体及权利、地块/建筑稳定ID、来源批准、历史租约和持续映射），另行批准该专域、真实签名 issuer 注册/撤销制度和受保护原 cursor key 配置，确定原真实受权写方与原 D1/CAS/receipt 原子方式及受影响范围。原住房、地址和场址审批不能省掉。待原数据及权限真实可核，再按专项迁移/正式新图玩家正常入口测试缺源拒绝、旧/异账号/epoch/回执、原租约防重及真实租约/收费（另行授权）；本项不创建假业主或假空置、不确认任何店可租。

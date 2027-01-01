# 正式商用产权与空铺目录前置 / #1702 #2405 #1678 #1689 #1695 #1000

## 现役证据（R1254，只读核对，不是功能验收）

- 现役现代入口 `world63-map296-entry.mjs` SHA256 `d099ed7ae54a5b9cb6d249f73eac88ce38618ef01382f53ef353829955e697e1`，实际 72 模块。现役 `city2d-society.js` SHA256 `cd018590464e18c4083ff7cc06104d7d39af9b6f5678f5b6e2669003afa976fe`，原企业、商品比较和住宅租赁仍然存在；在实际模块和相关解包模块中未发现 commercial title/lease/storefront formal owner。新图是原签名图，不使用旧图。
- 已通过正式 Cloudflare D1 只读 `sqlite_master`、表字段 PRAGMA、`society_entities` kind 集合与有限字段形状核对；只输出结构/名称，不读取玩家资产、私有轨迹或合同。当前正式主库中没有 commercial/title/storefront property 表，`player_homes` 是住宅，`world63_address_inventory_current_geometry_v1` 是地址及建筑范围资料，现有 region/cell/pop scheduler lease 是时限任务租约（epoch、fence、现实毫秒到期等），不是房屋产权。形式实体 kind 只有 firms/npcs/people/projects；企业 sites 和 world development/enterprises 仅是经营位置/许可使用，经营暂停不释放产权。原 `society_receipts` 实际有复合主键 actor/request_id，保留原账本，不创建第二份金融账。
- 此证据只证明所核当前正式来源没有可直接挂接的商用合法出租人/独占单位/挂牌报价权威，不宣称审过所有未来、非接入数据。原 #1702/#2405 只读经营登记候选仍未正式挂载；没有产权证据的建筑即使没人营业也只能显示未知。#1000 的旧合成隔离行为不计正式证据；#1678/#1689/#1695 的合成隔离租售不计正式租约。
- 基于 #1702 head `1390096753bc2e3f8a44ae58b088433fbf7945b3`（已经含 #2405 安全读修订），不占共享集成分支。原 map-contract Git 6c9d434a…与 R1254 packed SHA256 0821aae9…有其它44字符差异；所复用 requirePin、sameRevision、buildingSpace 三个完整函数逐字一致。#1678 directory Git blob 5aca6633…；#2405 exact formal source blob 2ea5e7b4…直接 import，不另写不可信空铺分类器。

## 本次独立候选源码

1. `storefront-formal-property-schema-candidate.sql` **只放 development/commerce，非 migration runner**；四个候选表，零种子、零迁移。明确真实法定产权源、土地/地块与建筑编号(不得拿规划面积当产权)、法定个人/法人/公共机构的稳定原身份、有效出租权与真实来源 proof。当前只允许一整个已签名的实际零售建筑为独占单位；不能根据楼层或面积推断多个可租单位。以后划分须另有明确合法非重叠产权单位和真实户室/几何证据。
2. `storefront-formal-property-owner.mjs` 只读。按真实 district 及服务端内部稳定 ASCII offer ID 设置分页索引，公共翻页只能通过原权源同快照/同权限的无持久写入、不可读认证加密 token（不是原始ID，也不是base64公开编码），最多129条(输出最多128条)；不全国轮询/扫描，不查询原银行、员工、他人租客ID。必须同时满足授权原 sourceOwner 的稳定法律产权登记、明确法定出租人和证据、明确空置(不是无人经营)、现行广告批准及实际版本报价、原有效期间(真实累计模拟时长而非显示年份)、所有历史及退休单位（跨原地图、跨 epoch 的同一真实法定建筑身份）无现行独占租约、无重复有效产权与独占单位冲突、#2405 同头当前原登记没有已核经营、真实当前 pin 下的确切零售建筑和面积。地址或企业登记仅用于核对；没有合适原 sourceOwner 则拒绝。sourceOwner 不接 HTTP/客户端回显；readEvidence 只收 ID，必须返回原已授权凭证。
3. 原权属和挂牌读快照必须同一 original world CAS、真实 elapsed anchor/显示时间的原头、原 mapOwner immutable view、原 sourceOwner revision 一致；每次 await 后验证，结束前最后原权属头、最后 D1 world头再回读，同时验证同步原 currentRevision/readScope/map view，变化则整页弃旧。原正式 world epoch/epochAt 使用现役同一 `society_receipts` initial-national-world 固定合法 v1/v2 来源；`society_world` 本体仅有版本、正文和显示时间，正文原始字节 SHA256 在两次 D1 原头读后 independently 比对。另须同一直接原经过时长主管的真实 elapsedAuthorityAnchor digest、原授权 viewerScope、原不可复用 source namespace/sequence/revision/headDigest。真实源 revision 绝不能从显示日期或 scope 回显构造。未来任何权属/报价/占用写入都必须通过真正主管原事务将 world CAS 和法律源 revision 原子推进（不因CAS强制结算真实游戏时长）。
4. 原 #1678 directory 再过滤并仅输出公开门址、用途面积、合法公开报价/有效期、权源已明确批准的独立、无身份含义的 publicOfferId/publicOfferRevision/publicUnitId，均须本地证据与原主管独立一致、非原内部键，索引唯一，不公开法定持有人、内部产权证明、审批记录、租客、资金。即使有真实挂牌，尚无正式覆盖普查时也 complete:false、verifiedVacantCount:null、minimum:null，不声称区/全国最低价。不提供签约按钮、不授新权、不自动下单。

## 原法定登记接口要件 / 正式仍需的批准和数据

- 站长/原政府土地与建筑产权 domain 确定：谁是现有合法权利人（个人/企业/公共机构）、哪一个真实稳定 land/title/building/unit 原编号、合法依据与审批签名、是否能出租、有效经过时间、产权变更/撤销及地图更新规则。需要真正原登记/审批来源，**不得默认所有新图空白土地为国家或创建企业之人所有**。若尚无合法权源，继续保持 unknown。
- 原产权登记主管的 server-only `sourceOwner`: `readHead(scope)`、`currentHead()`（真实非用户/缓存回显的当前原权源不可复用 namespace/sequence/revision/headDigest）、`readEvidence([{rightId,unitId,offerId,occupancyRevision}],scope,source)`、`sealCursor/resolveCursor`（无持久写入、认证加密的同权限/同原提交头，原内部排序键不出服务器）。原主管持有的稳定 legal namespace、legal land ID 和法定 legal building ID 必须覆盖全部旧 map revision、旧 unit ID 与旧 epoch，明确原登记 epoch 与本轮 attested epoch/epochAt，凭真正连续权利证明 ref/digest；不能重新编码一个新 unit/title 即摆脱旧租约。原 sourceOwner 必须验证所有历史映射、合法延续和无重复产权/既有活跃租约，不能信新记录自称。真实原经过时长源与其核验 anchor 仍未部署到本候选，保持 fail closed。实际 response 由原权源核验同一 scope、单位的权利状态、持有人、显式空置及无已登记租约、正式广告审批与实际报价。如原登记权威/授权尚缺，不得实现为返回输入/自造权利的函数。当前没有正式挂载者。产权授予及 D1 正式迁移均需单独专项真实确认。
- 原产权权威的正式租约/挂牌写操作与资金必须经现有企业、金融/押金托管、权限、CAS及原 society_receipts 原子交易；候选租约仅链接原 receipt_actor/request_id，不另立账本。活跃独占租约即使日期期限已过也不自动空置，正式退租/期满须原owner合法处理；活跃产权/独占单位/报价/租约唯一索引覆盖稳定法定建筑，不限当前unit或epoch，退休历史单位保持原证据；原 map ID 同时有互斥索引。此仍只是底线，不替代事务和合法权源。
- 待实际授权/来源后，先正式只读接入，验证真实当前 map pin/户址、0写、正确拒绝缺产权/旧pin/混合版本/已有租约/闭业经营者/无审批广告，然后才考虑独立正式发布及官网验收。未挂载前不得称任何房源可租、开店或官方合同。

## V2 独立审查修订

- 现役原 source 中可确认初始 epoch `society_receipts` 精确合法查询，原 D1 schema 实际 `society_world(singleton,version,body)`，body 无 epoch、epochAt 或累计 elapsed 字段；不凭显示日期编造新的真实时钟锚。读取固定初始化receipt元信息不查询任何玩家的收付款、租客或账户。两次正式原头读 SHA256 对比只在 server 内使用正文，绝不回传或存储原 body。真正 elapsedAuthorityAnchor 仍须原时间主管提供。
- 每一合法挂牌读同时要求原不可重复 source head 和所有 scope 字段，原始正文/epoch 在首尾完整检查；所有 await 后重核同步可信原头，权源回包在等待前复制成不可变标量。真实已授权公开键与加密游标均必须由正式权源提供，无此能力即拒绝，不能用内部 ID 代替。原合法交易接口仍未接，不授权任何实际租约。

## V3 公开标识隐私加固

- 原主管必须证明 `publicKeyNamespaceDisjoint===true`：全登记历史跨类型公开选择键相互排斥，且不等于任何内部权利、挂牌、单元、身份、地图建筑、占用修订或来源/审批/连续性凭证与摘要。候选同时对完整原始分页（包括未获批准的候选）做集合交叉判重与内部等值拒绝，无证据则不展示。正式验收必查跨页、跨类型、跨 epoch 不得重复；单列 UNIQUE 不能替代全局原权源约束。
- 原签名公开建筑及门地址仍作为独立合法地理字段保留，不可挪用为选择键。认证加密游标也不得等于任一当页内部键、证据或公开选择键。没有新路由、产权写入或迁移。

## 静态预检与交付边界

```json
{
  "node": "v24.24.0",
  "readerSha": "cbff2b8294d4775aea01da77f23a7a0645026d9d8a269b3d81e00e35ae74bc85",
  "schemaSha": "06c3d83fd2b0f2d600af08e1de412075c4104a22f1da887d3986948ef13c8730",
  "readerSyntax": 0,
  "ddlTables": [
    "world63_commercial_right_v1",
    "world63_commercial_unit_v1",
    "world63_commercial_offer_v1",
    "world63_commercial_lease_v1"
  ],
  "ddlIndices": [
    "world63_commercial_one_title_v1",
    "world63_commercial_one_map_title_v1",
    "world63_commercial_whole_active_v1",
    "world63_commercial_map_whole_active_v1",
    "world63_commercial_historic_units_legal_v1",
    "world63_commercial_historic_units_map_v1",
    "world63_commercial_unit_district_v1",
    "world63_commercial_one_offer_v1",
    "world63_commercial_offer_page_v1",
    "world63_commercial_one_active_lease_v1",
    "world63_commercial_historic_lease_units_v1"
  ],
  "sqlExecuted": false,
  "gameRuntimeExecuted": false
}
```

只做 Node 源语法、字段/SQL语句类型、表和索引静态边界核对；未将候选DDL或读查询安装/执行于正式或隔离数据库，未启动任何游戏环境。实际查询计划/数据/权源/官网交互待合法接入，不能把静态资料当验收。无正式付款、租约、权限、账号、迁移、数据或发布操作。

### 后续原法定权源候选

本节 V3 指纹与 Node/SQL词法检查是 #2426 原存档版本。后续 [真正原法定登记读取接口](FORMAL_COMMERCIAL_REGISTRY_SOURCE.md) 仅将原 unit 的表级 occupancy CHECK 移到最后列之后，修复 SQLite prepare-only 证实的 `near state` 草案语法问题；列、约束与含义不变。新 SQL 指纹和 7 张候选表的静态 prepare 证据在后续文档；原权源/原实际审批仍未启用、未执行迁移。

后续原登记 V2 在本只读 reader 增加真实 `createCommercialRegistrySourceOwner` 私有品牌要求：同一个 DB、readScope 原函数和 mapOwner 原对象，不能借任意冻结的回调冒充正式法律来源。原 #2426 V3 证据仍为历史版本；后续 reader 新哈希、原法律事件/原合同签名/历史别名完整性及当前原世界和累计时间核验见上述源文档。当前没有真实授权sourceOwner，既有网站与游戏功能未挂载或变动。

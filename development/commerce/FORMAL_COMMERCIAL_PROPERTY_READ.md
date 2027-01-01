# 正式商用产权与空铺目录前置 / #1702 #2405 #1678 #1689 #1695 #1000

## 现役证据（R1254，只读核对，不是功能验收）

- 现役现代入口 `world63-map296-entry.mjs` SHA256 `d099ed7ae54a5b9cb6d249f73eac88ce38618ef01382f53ef353829955e697e1`，实际 72 模块。现役 `city2d-society.js` SHA256 `cd018590464e18c4083ff7cc06104d7d39af9b6f5678f5b6e2669003afa976fe`，原企业、商品比较和住宅租赁仍然存在；在实际模块和相关解包模块中未发现 commercial title/lease/storefront formal owner。新图是原签名图，不使用旧图。
- 已通过正式 Cloudflare D1 只读 `sqlite_master`、表字段 PRAGMA、`society_entities` kind 集合与有限字段形状核对；只输出结构/名称，不读取玩家资产、私有轨迹或合同。当前正式主库中没有 commercial/title/storefront property 表，`player_homes` 是住宅，`world63_address_inventory_current_geometry_v1` 是地址及建筑范围资料，现有 region/cell/pop scheduler lease 是时限任务租约（epoch、fence、现实毫秒到期等），不是房屋产权。形式实体 kind 只有 firms/npcs/people/projects；企业 sites 和 world development/enterprises 仅是经营位置/许可使用，经营暂停不释放产权。原 `society_receipts` 实际有复合主键 actor/request_id，保留原账本，不创建第二份金融账。
- 此证据只证明所核当前正式来源没有可直接挂接的商用合法出租人/独占单位/挂牌报价权威，不宣称审过所有未来、非接入数据。原 #1702/#2405 只读经营登记候选仍未正式挂载；没有产权证据的建筑即使没人营业也只能显示未知。#1000 的旧合成隔离行为不计正式证据；#1678/#1689/#1695 的合成隔离租售不计正式租约。
- 基于 #1702 head `1390096753bc2e3f8a44ae58b088433fbf7945b3`（已经含 #2405 安全读修订），不占共享集成分支。原 map-contract Git 6c9d434a…与 R1254 packed SHA256 0821aae9…有其它44字符差异；所复用 requirePin、sameRevision、buildingSpace 三个完整函数逐字一致。#1678 directory Git blob 5aca6633…；#2405 exact formal source blob 2ea5e7b4…直接 import，不另写不可信空铺分类器。

## 本次独立候选源码

1. `storefront-formal-property-schema-candidate.sql` **只放 development/commerce，非 migration runner**；四个候选表，零种子、零迁移。明确真实法定产权源、土地/地块与建筑编号(不得拿规划面积当产权)、法定个人/法人/公共机构的稳定原身份、有效出租权与真实来源 proof。当前只允许一整个已签名的实际零售建筑为独占单位；不能根据楼层或面积推断多个可租单位。以后划分须另有明确合法非重叠产权单位和真实户室/几何证据。
2. `storefront-formal-property-owner.mjs` 只读。按真实 district 及稳定 ASCII offer ID 设置分页索引，最多129条(输出最多128条)；不全国轮询/扫描，不查询原银行、员工、他人租客ID。必须同时满足授权原 sourceOwner 的稳定法律产权登记、明确法定出租人和证据、明确空置(不是无人经营)、现行广告批准及实际版本报价、原有效期间(真实累计模拟时长而非显示年份)、无现行独占租约及互斥冲突、#2405 同头当前原登记没有已核经营、真实当前 pin 下的确切零售建筑和面积。地址或企业登记仅用于核对；没有合适原 sourceOwner 则拒绝。sourceOwner 不接 HTTP/客户端回显；readEvidence 只收 ID，必须返回原已授权凭证。
3. 原权属和挂牌读快照必须同一 original world CAS、真实 elapsed anchor/显示时间的原头、原 mapOwner immutable view、原 sourceOwner revision 一致；每次 await 后验证，结束前最后原权属头、最后 D1 world头再回读，同时验证同步原 currentRevision/readScope/map view，变化则整页弃旧。未来任何权属/报价/占用写入都必须通过真正主管原事务将 world CAS 和法律源 revision 原子推进（不因CAS强制结算真实游戏时长）。
4. 原 #1678 directory 再过滤并仅输出公开门址、用途面积、合法公开报价/有效期、单位/报价选择编号，不公开法定持有人、内部产权证明、审批记录、租客、资金。即使有真实挂牌，尚无正式覆盖普查时也 complete:false、verifiedVacantCount:null、minimum:null，不声称区/全国最低价。不提供签约按钮、不授新权、不自动下单。

## 原法定登记接口要件 / 正式仍需的批准和数据

- 站长/原政府土地与建筑产权 domain 确定：谁是现有合法权利人（个人/企业/公共机构）、哪一个真实稳定 land/title/building/unit 原编号、合法依据与审批签名、是否能出租、有效经过时间、产权变更/撤销及地图更新规则。需要真正原登记/审批来源，**不得默认所有新图空白土地为国家或创建企业之人所有**。若尚无合法权源，继续保持 unknown。
- 原产权登记主管的 server-only `sourceOwner`: `readHead(scope)`、`currentRevision()`（真实非用户/缓存回显的当前原权源修订）、`readEvidence([{rightId,unitId,offerId,occupancyRevision}],scope,revision)`。实际 response 由原权源核验同一 scope、单位的权利状态、持有人、显式空置及无已登记租约、正式广告审批与实际报价。如原登记权威/授权尚缺，不得实现为返回输入/自造权利的函数。当前没有正式挂载者。产权授予及 D1 正式迁移均需单独专项真实确认。
- 原产权权威的正式租约/挂牌写操作与资金必须经现有企业、金融/押金托管、权限、CAS及原 society_receipts 原子交易；候选租约仅链接原 receipt_actor/request_id，不另立账本。活跃独占租约即使日期期限已过也不自动空置，正式退租/期满须原owner合法处理；活跃单位/报价/租约唯一索引只是底线，不替代事务和合法权源。
- 待实际授权/来源后，先正式只读接入，验证真实当前 map pin/户址、0写、正确拒绝缺产权/旧pin/混合版本/已有租约/闭业经营者/无审批广告，然后才考虑独立正式发布及官网验收。未挂载前不得称任何房源可租、开店或官方合同。

## 静态预检与交付边界

```json
{
  "node": "v24.24.0",
  "readerSha": "8c8efa59a276cc99e9ed6313b62a30ac6c96c52c1818ba807807f7b9de65efc0",
  "schemaSha": "a4a0ffb83c2c3080c555fc4b4a822cabd593f27c1a9f34c63428217046ea3bf2",
  "readerSyntax": 0,
  "selectOnly": 2,
  "ddlTables": [
    "world63_commercial_right_v1",
    "world63_commercial_unit_v1",
    "world63_commercial_offer_v1",
    "world63_commercial_lease_v1"
  ],
  "ddlIndices": [
    "world63_commercial_whole_active_v1",
    "world63_commercial_unit_district_v1",
    "world63_commercial_one_offer_v1",
    "world63_commercial_offer_page_v1",
    "world63_commercial_one_active_lease_v1"
  ],
  "sqlExecuted": false,
  "gameRuntimeExecuted": false
}
```

只做 Node 源语法、字段/SQL语句类型、表和索引静态边界核对；未将候选DDL或读查询安装/执行于正式或隔离数据库，未启动任何游戏环境。实际查询计划/数据/权源/官网交互待合法接入，不能把静态资料当验收。无正式付款、租约、权限、账号、迁移、数据或发布操作。

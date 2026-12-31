# 正式家庭采购的现行数据约束适配（#1084 / #1102）

原 #1084 `3672fdf6af77ca7086140d11e82eaef43b63c42a` 的 `household-shopping.mjs` 完整按原源保存；原 #1102 `23229d767d0709bf99d201cbadc606d7d5442d10` 的商业网点属于规划，不作为营业或库存证明，不生成建筑/企业。当前 R829 `661c2274-19ae-4721-b5b0-0e11055a42cb` 100%，部署 `82d00748-5e47-48c1-877d-87912e7db2a2`，main SHA256 `cdff8c7fca2911eb3649af20a6c34879955958f945dee2f53181a18c3489eff0`。实际 formal-household-economy module `987ac33203a36c4f565040280ae9eb808f8a3ec94fe782f0b74853d6679b768b` 仍显示 registry-not-proven、最近交易仅本人账户，不是全户预算。R828 实际正式 player household 0，不能推断玩家全户预算/共有货品。

实际原始 D1 聚合（不读取个人记录）已有 sector6 84单位，83有库存且开门，实际正式 Worker 的报价函数 `(owner?27:18)+(freight||received?3:0)+(stock<3?6:stock>=14&&cash>6200?-3:0)` 与 canonical `model.mjs::quote` 精确相同；按原公式原生单位当前挂牌范围18–27联邦币（不是每个单位可抵达证明）。1个已登记食品经营记录，当前0个有已知正库存且合法报价的开门记录。原始 firm row 不存 `price` 属性；禁止将缺属性当0或直接从静态目录补价。现役 `city2d-enterprise.js` SHA256 `94ebc9562a48d4fae2781301d0dcfaaea24d837605874724dc4866842f662125` 的 `shopDoorNotice` 与 canonical 同函数逐字符相同。

内部 `createOfficialHouseholdPurchaseReader(owners,authority)` 复用 #1253 正式当前私有家庭事件/代际/首户回执/未撤销 manifest 稀疏读取；对外无 API。必须由已授权正式各 owner 提供同一 worldVersion/worldMs/epoch/household/manifest、成员摘要、成人实际采购角色的已核回执：
- `formal-household-discretionary-budget-v1` 完整可支配预算和可购额度（账户存款、价格、模型收入均不代替）。
- `formal-current-household-housing-right-v1` 当前有权居住的正式门牌（自有、租用或公租），不是资料联系人/模型住房。
- `formal-household-meal-stock-v1` 全户可转移餐份真实库存；不能从个人背包、仅当场恢复体力的企业简餐推成家庭库存。
- `formal-current-actor-origin-v1` 当前步行者、同代际实际运动回执及源门点，非车辆或伪造预览。
- `formal-map-door-route-v1` 现役实体门牌、实际可步行合法入口及同版路线。当前已到正门才可用现存开门状态；未来抵达必须有同门牌 `formal-store-hours-v1` 的时间窗口，拒绝未知或过窗。门点证明读取真实 `society_entities` 或当前 world 的 `development/enterprises` 精确原行，再由原 `shopDoorNotice` / `enterpriseFoodOffer` 原登记和同版价格、库存、实际售卖资格核对；规划网点、展柜、开业缺货、跨店报价均不补成营业。单行一份，原独立简餐只能本人可选购买建议，不替代家庭可转移餐份。
- 所有现行 signed owner evidence、当前成员/报价行再次核对；只返回私人建议，没有下单、预留、资金、移动、操作权限或全商业网络覆盖。成人2/儿童1份每游戏日仅规划假设，明确标注；料品营养与家庭持有量未知则拒绝。无正式 owner 的输入保持未知，禁止通过客户端或测试合成实数替换。

目前真实接口尚无上述全部 owner 回执；保留 #1084/#1102 原任务，等待正式家庭预算、共有餐份、住房/到店运动、确切未来营业时窗共同来源。不能从已有 83 家库存数字直接声称全部可购；也不自动生成26,457处规划商店。

运行 `node --test development/commerce/formal-household-purchase-read-core.test.mjs`：真实 Node24 SQLite :memory: 5/5，真实候选 SQL，原规划函数与实际 quote/门点函数体，隔离实际景物/成员/预算/时窗 owner fixtures。含未知预算、假角色、缺库存、错门、无未来营业、错误门点、未开规划店、同版变化、正规柜台价格、一份建议、无交易。非 Workerd、非官网、非当前正式 owner dry run，无生产交易或部署。
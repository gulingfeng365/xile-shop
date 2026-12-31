# 全国收入分层（波兰参照）独立只读候选
- 正式域：冻结C38全国25,000,000身份/13,227,834源家庭，批准地区分配SHA59e4ab46…；历史政治目录SHA1cd1c893…含incomeBaseline（模型字段，不是联邦币账本）。新城乡整户配额#778；逐户排序仅作游戏初始分配，不把原投票区当新住所。
- OECD修正等价尺度：第一位14岁及以上成员1，后续同龄成员0.5，14岁以下0.3；无14岁以上成员的特殊户首位1、其余0.3（不推定亲缘）。所有成员获得相同家庭等价收入作统计，人加权Gini和S80/S20。单人户尺度1，保留单人/多人户，收入组按全国中位0.6/0.8/1.2/1.6/2.5倍切分；贫困率<0.6中位。
- 站长选择波兰2025参数 Gini 0.249、S80/S20 3.63，政策来源 Eurostat: https://ec.europa.eu/eurostat/en/web/products-eurostat-news/w/ddn-20261023-2 ；欧委会 Poland Country Report 2026 p123: https://economy-finance.ec.europa.eu/document/download/258ee941-e3ed-48f6-b6e8-f1290379d41d_en?filename=PL_SWD_2026_221_1_EN_autre_document_travail_service_part1_v4.pdf#page=123 。不把波兰绝对收入兑换为联邦币，不强制 future Gini。
- 用户尚未指定货币总体水平，模型暂取中位528联邦币/游戏月（最低正式岗位12/4小时×假设22天每天双班）；不等同实际班次/净工资，不暗设税率、福利、财富。可参数化。住房可负担上限按模型家庭总月收入0.30，不允许据模型通过正式租售或发钱。
- 排序使用源incomeBaseline家庭总额/等价单位；历史值分桶后按新增区的城乡方案不同档（城市1.10、乡村0.82），确定性微分桶打破平局。完整家庭按批准整户size quota顺序分配城乡类别，仅游戏初始分配，绝不写房屋/地址。
- 校准对人权重的Lorenz及真实分位收入积分，用单调指数立方quantile函数拟合Gini和S80/S20，四舍五入到分币。6档不强制等份。政策可调，不会写工资、资产、银行、物品或正式户籍。
- 真实正式收入覆盖：只读实际主库version4098，4095旧NPC仅funds；14个正式player行；现有非零society receipts主要商品销售和消费；welcome/purchase不是月可支配收入。完整家庭成员、期间和已结算合法收入记录未覆盖，实际工资、失业和家庭收入/财富分布均未知；历史就业标记只能作模型。read-only callback只有完整期间真实已验证owner receipts才计算actual household period，未覆盖返回null，模型始终独立，拒绝重复或不合法正负号。
- Reproduce: authorized exact private catalog module via C38_CATALOG_FILE, gzip b64 quota file via WORLD63_URBAN_QUOTA_FILE, repository root `node tools/world63-c38-income-distribution-audit.mjs`. 不导出PN/CID、个人收入、生日、票内容，仅汇总；`node development/society/world63-c38-income-distribution.test.mjs`. 
- Scope: source/test/proof only. No main Worker integration, no route, no D1 migrations/ledger writes. Root owns signed actual source deployment. 

# 新工资政策签署材料候选（P0-PLN-0418 / major-v1）
#29；仅方案、未批准、未签发、未安装、未实测。旧工资标准已由站长废止，不得将本材料当作任何正式工资、空缺或资金授权。

## 确定的规则与原引用
- [主规则](../PROJECT_RULES.md) 2027-01-02 04:18：废止每四小时12/14/16/18/20及其他旧固定数值作为新增设计标准；旧合同、托管、应付和历史回执继续原账，不重写、不追溯、不重复结算。
- [P0-PLN原任务书](https://github.com/gulingfeng365/xile-shop/blob/6ba9808638980c0008b0d4795fc233674342131d/development/xl5-specs/macro.md)、[#1410固定输入](https://github.com/gulingfeng365/xile-shop/blob/1c28eabcf4dcc7f8d8d93c6ab32f75ebcb770c5f/development/xl5/macro/fixtures/poland.json)：固定2026参照税前全职最低月薪4806、同年6月中位7574.76，购买力目标1联邦币约1 PLN；44×4小时=176小时仅模型标准月，实际结算按原有效工时。具体来源为原已记录的[GUS 2026年6月工资分布](https://publikacje.new.stat.gov.pl/portal-publikacje/rozklad-wynagrodzen-w-gospodarce-narodowej-w-czerwcu-2026-r)及[2026最低工资公告](https://www.dziennikustaw.gov.pl/D2025000124201.pdf)。不是当前2027年波兰法律、不是原耽国的正式新报价。
- 原规则的历史模型(#1410)分币cent-v2仅为测算精度，现有原账major-v1只接受整联邦币；不得乘100改资产；本次只准备major-v1批准，待原银行与生产专项审批才考虑cent-v2迁移。税率、代扣和社会保险沿用实际原已批准机制，不把#1410模拟简化20%当正式税率。
- [#2414](https://github.com/gulingfeng365/xile-shop/pull/2414)现有私有模型参考有60基础历史角色映射，144扩展未核价。地区、行业、工资、合同和正式实付不得混同；无真实现役签图地区crosswalk与实际岗位证明时留空；禁止按职业排列顺序赋价。

## 整联邦币示例与首次政策范围（仅站长私有审阅）
4806/44=109.2272727，整币同一满班最低推荐向上取整110（44班4840；109×44=4796低于参考）；7574.76/44=172.1536364，近似172（44班7568；全国中位为参考而非定额）。8小时两班。若同一合同的合法原有效工时允许不满4小时结算，累计实际工时的整数差额按 `floor(原合同每4小时整数额 × 累计有效毫秒 / 14400000) − 已结整数额` 示意，尾数接续同一合同/原结算游标，不能每次独立舍掉。实际采用原合法结算的整数/尾数规则并核对回执，不因日历显示或政策更新替人发薪。正整数满班金额，原有真实应付和支付守卫优先。

#2428最窄原业务为firm18（源代码城市索引1、sector6商业零售、base:0店员，原系统面包房）；历史原城市ID YD-XL-02 云埠市，城市中位7379.20仅模型。以下为#2414固定公开地理输入 (commit 0523f66c4c7d7b49d6604ff8b61d81350c189adb; design/world/regions.json blob 55c96853…) 、原60角色/行业维度及 anchor 824047.7142857143 的静态复算，**不是当前地图对应、现役店面资格或正式报价**。金额列为私有计划参考，不能向普通客户端公开，也不得直接用此表生成正式岗。

历史区 | 原base:0服务业模型税前月参考 | 平均每4h | 建议单点整数政策额（待批准）
---|---:|---:|---:
YD-XL-02-D01 | 6325.03 | 143.7507 | 144
YD-XL-02-D02 | 6099.43 | 138.6234 | 139
YD-XL-02-D03 | 5975.90 | 135.8159 | 136
YD-XL-02-D04 | 5889.35 | 133.8489 | 134
YD-XL-02-D05 | 5839.23 | 132.7098 | 133

建议先批准**经真正当前原签图地区crosswalk及原worksite核验后的一个准确地区/原岗位**的单点额度（floor=ceiling=本行建议整数；可由站长改为明确上下限；额度不即报价）。只取真实匹配行，不预填虚构的现役区。历史地名相同也不能替代原owner验证。未核准实际crosswalk，因此当下可签发率表为空，不能伪造 `approvedRateRows`。不要自动扩展到其他雇主的实际招聘；正式政策行本身按地区/行业/角色，不限单个企业，实际雇主权限另行核对。全国基础全覆盖若未来真的具备原数据，296×60=17760个潜在地区角色键，现有v2 policy每份最多200行，必须经过明确原策略分批和冲突/最新政策一致性审核后逐份生效；144扩展仍未核价。不得以一个全局缺省工资取代。

## 真实 typed 合同与签署材料
[#2422 V3](https://github.com/gulingfeng365/xile-shop/pull/2422) 原nativeWageOwner的 policyRates：每行严格 `{city,districtId,sector,roleKey,floor,ceiling}`；city整数0..62、districtId真实非空、sector整数0..11、roleKey=base:0..4、floor>=1、ceiling>=floor且<=10000000，组合键唯一，1..200行。原业务建议额通过静态整数和边界核对，**正式地区字段须待真实源验证**。
原调用只能传私有 `{request,kind:'policy'}`，真实原审批提供原操作字段签名：actor（实际站长）、approved=true, kind='policy', request，approvalKind='explicit-station-owner-scope'、approvalId、真实epochId/epochAt/worldVersion/worldMs/exactWorldBody、expiresRealMs、unit='major-v1'、rule='P0-PLN-0418'、approvedRateRows、expiresWorldMs；原源 `original-explicit-wage-owner-approval-v2` 与 verified=true、signedPayload、payloadHash(SHA256 canonical payload) 独立复核。浏览器输入、候选文档、源代码或人工标注均不能充当原签名/authority。真实原站长签署入口尚缺。

真实执行者将来才可在原事务中生成 `original-approved-wage-policy-v1` 的零delta原receipt，字段 source、approved、request、rule、unit、epochId、epochAt、effectiveVersion=原head+1、effectiveWorldMs=实际累计头时间、expiresWorldMs、approvedRateRows、originalApprovalId/Hash/ExpiresRealMs及完整canonical payloadHash；不创建第二账本、不给任何人发币、不任命雇主、不改变时间/已完成合同。签署请求及哈希应由原真实owner当时生成，禁止预填真实签名、旧时点或授权ID。原 revocation 走原typed receipt，留历史和已结算权益。R1256研究时尚无实际正式新工资政策/来源启动证据；不将Stage A schema批准或机构制度选择当作本次签署授权。

## 待站长决策（最少）
1. 是否同意 major-v1 首期单点金额规则：满班110最低参考向上取整、原#1410区域角色模型参考取最近整数且不低于110，以当前经签图/原岗位核实的一行作为首期政策；有调整则明确该行floor/ceiling（若真需要统一全国最低规则，由实际原政策owner另处理，不能靠本行宣称全国覆盖）。
2. 政策有效的**累计模拟时长**：建议30个游戏日（2592000000 ms，从真实当前head计算，非显示日历跳转）；原签署令牌建议真实10分钟短期（600000 ms，从原签发实际时钟计算）。实际到期时点由原主管绑定，不能用日历标签强制结算。
3. 同意上述仅为制度政策，不等于实际企业/个人资金批准；具体机构slot和真实原授权签名、独立雇主例行报价（金额、实际worksite/role/shift）以及预算上限必须有另行真实权威的批准。05:35选择机构代理制度本身已确定，不重复询问是否用机构代理；预算、实际资格、岗位、付款另行核实，不凭现有账面余额臆造。若独立原签署服务缺失先开发，不冒充站长签名。

## 禁止自动产生招聘/工资
依[#2428 V3](https://github.com/gulingfeng365/xile-shop/pull/2428)机构logical principal不是用户、NPC、银行账户。真实授权与原账历史全epoch单次限制、实际原签名、当前合法工位和工作时间、原真实需求/消费、正式空缺、adult/current generation/qualification、真实hold和三权威、独立资金守恒、实际到岗回执和原支付owner都必须满足。Quote不锁资、post只计增量义务、existing hold转换零增量（不重复扣款）、实工资仅原支付所有者发放实际在岗有效时长的整数额。未获具体批准的税、女性/男性/职业/资历差异不凭排序造值。军警等专项一律按实际合法岗位和资格授权，不使用此店员政策。

## 静态复核
对区域模型公式采用#2414已公开地理输入的纯静态整数运算；5个历史区均满足原金额型范围，未读取任何角色、企业余额/私有记录、未运行任何游戏，没有创建正式 rows、签名、DDL、部署、结算或接受任何工资。此文档仅用于后续审阅。

# 指标和计量登记

## 三类数据的边界

读表时先检查下列来源、范围、期点和修订，随后使用字段表。空值表示不可核实，金额 0 只用于确有零值的记录或已声明的情景假设。在线统计中的业务日只认原服务的已提交时间。离线月结采用游戏 UTC+8 的自然月，2026 年 1 月为价格基期。任何时钟加速只影响等待时间。

|来源及快照|期间和地域|覆盖及分母|修订与缺失|
|---|---|---|---|
|R849 的 `world63-statistics-v1` 已核验聚合|全国，`asOf.version/worldMs`|原报表各自的领薪账户、在职人、申请人和企业样本|站长只读，与宿主时点不一致时放弃扩展，保留原报表|
|R849 的 `economy.model` 统计估算|全国开局|C38 固定档位居民和全国家庭，独立于实领账户|只有原标记 `model` 且相应分母可用才读，缺源留空|
|`statistics.settlements` 月度已结算汇总契约|世界、代次、月、范围，296 区生产地或居住地单归属|实际活动 activity、固定编号 registered、获准模型 approved-model 分三列，后者是估算。默认无正式输入|原事件号和修订序列，撤回保留版本。所有引用重读，缺失和旧版本不补零|
|波兰参照 [价格和工资](fixtures/poland.json)、[扣缴](fixtures/pl-household.json)|GUS 2025 年家庭调查、2026 年最低薪和 6 月工资中位、9 月城市挂牌及表内零售快照|每人月均支出 2,015 PLN，食品、非能源住居、能源、家居用品、交通、通信共 631‰。映射至 63 个游戏城市的报价是估算|按来源日期和包规锁定，余下 369‰ 不填造。挂牌与实际成交分开。税前、到手、家庭等价收入不可相互替换|
|#26 `0523f66c` 和 [校准输入](src/calibration.mjs) 的情景|2026 至 2035 年，296 区经 63 市、12 州汇总为全国|每区四行业各一家代表企业，1,184 家。期初人口 2,500 万，在职 11,791,445 人，非正式任职。原负例按原取整另多 167 个岗位|结果锁定 [试验摘要](evidence/comparison.json) 中的输入、程序、种子与方案。缺凭证中止，已证实上期退出才可计停产。极端压力单列 24 个月|
|全国生活分支 #1316 的家庭日账|每 30 个模型日一月，按实际模型家庭核对|独立 13,227,834 户。未授权关联 C38 个人或正式账户|本组没有将其并入自然月或改价。日账变化和固定人群估计可各自偏离参照|

## 站长读模型

`point.observed` 的 `paidCents` 是近七游戏日实领总额，`recipients` 为账户数。期末在职人数和近七日申请后未任职人数是 `appointed/recentApplicants`。原报表没有完整劳动力，`unemploymentRate` 固定不可用。`enterpriseLifetimeProfitCents` 是已核验企业 `verifiedFirms` 的累计盈亏。上述金额由旧整数元精确转成整数分。`point.estimate` 的 `people/households/modelEmployed` 是开局人数、户数、在职数，`equivalizedMedianCents` 按人加权。

月表的 `period/cohort/revision/worldMs/base/kind/currency` 确定口径。叶子只汇总一次。全国人口迁入与迁出相等，区间调货必须有相同单号的双边回执。跨月期初须对上同范围上月底。缺区显示已报样本和 `coverage.reported/expected`。

|月表字段|单位、分母和计算|
|---|---|
|residents, employed, labourForce, seekers, employmentChange|月末人数。就业变动取相邻可比期之差。jobSearchShare 为求职人数除以明确劳动力，分母不全或为零则留空|
|paidWorkers, payroll|月内领薪人数与月内工资总额分，人数不等同月末就业。工资按来源提供的实发口径|
|firms, entries, closures, insolvent|期末在营家数及月内开业、停业和其中破产家数。期初加开业减停业等于期末|
|volumes, sales, refunds, netSales|按商品原单位记本月销量、期末库存、每单位成交分价和上报区数。货款、退款、净销售额为分。跨期冲回以原月已付金额为限，价格按原成交额计算|
|weight, baseWeight, index, indexChange|固定基期支出权重，指数为 100 乘基期加权价格相对数。缺权重时全篮子等权，缺价剔除并标样本。权重、覆盖、范围或月份断点暂停环比。环比为本期除上期减一|
|output, intermediate, valueAdded, productTax, productSubsidy, gdp|生产地当月分。产出减中间消耗为增加值，加产品税减产品补贴为市场价 GDP。仅完整活动范围给出 GDP，缺任一投入或税补不由销售额代填|

## 隔离模拟及报表

全国 `series`、`shock-gaps`、`comparison` 货币为各自方案的元。四级明细、城市、家庭和行业表为分，比例用 1 表示 100%，指数基期 100。旧引擎六位小数单列。收入、销售、利润、产出、迁入迁出等流量按月求和，期初和期末保留时点值。先汇总分子分母再求比率。

|字段及凭证|口径、单位和分母|
|---|---|
|people, openingPeople, personDays2, averagePeople|月均人口用期初、期末均值。年均人口为两倍人日除以当年天数的两倍。人均现价和不变价分别除以同期间平均人口|
|employed, openingEmployed, hires, losses, wageShifts, payroll|企业在岗、净增岗、净减岗按人记。模拟全职 44 个带薪班、每班 4 小时，共 176 小时。每月薪档乘当期岗位数。R849 班薪按实际班次，#26 的 12 是测试月薪。两者均不二次乘 44|
|active, openingActive, firms, settledFirms, exits, silent, districts|在营及登记企业家数、结算家次、退出家数、末月期初全停产区数和区数。年内退出当期仍保留生产。silent 按末月期初是否存在在营企业判断|
|capacity, output, sales, opening, loss, stock, estateStock|行业表用各行业产品当量。月产量不能超过产能和人数乘生产率的较小值。利用率为产量除可用产能。库存等于期初加生产减销量、损耗和退出转存。跨行业不相加件数|
|gross, inputs, basic, agriculture, manufacturing, construction, services|新产量乘当期单价为产出，原料为中间投入，行业贡献为两者之差。旧库存销售不会形成新增产出。产量也可由销量、损耗、库存变动和退出转存复算|
|nominal, baseGross, baseInputs, real, tax, subsidy|现价为增加值加产品税减产品补贴，情景无单独来源，税补假设均为零。实际量用基期单价和基期单位材料成本双缩减。平减指数为现价除不变价乘 100。公司所得税不加回 GDP|
|sales, profit, corporateTax, fixed, interest, drawn, liquidated|地区货款及企业当期税后利润，利润含按材料成本计的存货价值变化，扣材料、工资、固定费用、债息、公司税。固定费用为固定资产每月 2‰，债息按原年率除 12。drawn 为分配，liquidated 为退出现金转存。全国 series.tax 单指企业税|
|cash, debt, equity, stock, gap, creditGap|时点企业现金、债务、权益与库存账面价值。短缺为融资前现金低于零的差额，月报汇总缺口流量，不能当作贷款余额|
|wageShare, netMarginPerProducedUnit, grossMarginPerProducedUnit|工资除增加值，行业税后利润或增加值除本月产量。分母无效时留空|
|consumption, producerIndex, tradeIndex, priceIndex, priceCoverage|家庭实际采购支出、引擎报价信号、按基期有成交产值权重的成交指数、家庭六类代表价格样本指数和调查覆盖千分数。换基或覆盖变化不跨断点判断周期|
|wageBaskets, gini, s80s20, phase|按就业人数加权月薪中位数除五项食品总价。收入分布基于固定 C38 人群的情景敏感性。最高与最低 20% 的等价收入合计相比。最近三个月与前三个月不变价总量变化超过 ±1% 且就业同向才判扩张或收缩|
|gross, net, rent, utilities, food, commute, goods, broadband, essentials, remaining|家庭表按同月同城的五类在职家庭分别核算。基准到手为情景扣除 20% 后工资，必要支出为后六项成本之和，结余为到手减必要支出，负数保留。房租和必要支出负担分母为净工资。波兰社保、税及 800+ 资格另表，未加入结算|
|sent, received, housing, rent|#26 没有逐笔区际货运来源，两列保留为情景无独立调拨的零假设，不能视为实际跨区贸易。原住房引擎按月，R849 七日挂牌按实际月天数折算，房屋资产和合同不从租金倍数推算|

购买力按同规格比较。1 联邦币约为 1 PLN 是日常定价目标。最低薪 4,806 和中位 7,574.76 是个人税前月额，C38 中位 528 是旧制家庭等价收入参照。银行余额、历史报表、合同和现有资产不以工资倍数重定价。

## 接续经营、实际出勤与居住估计

- [接续经营](evidence/operating/README.md)按自然月核算四行业代表企业。基准与冲击各自从同一组开局输入运行，十年工资份额按预测的 44 班税前工资计。以目录内的月表、年表、回执与年度比较为一组，保留上层目录的早期联合方案作历史对照。跨情景相同月份不得相加。
- [逐人隔离回执](evidence/payroll.md#税后经营方案连续三个月逐人入账)按连续三段 30 个游戏日核算 296 区和 63 市。原银行每期记录企业实扣、个人实收和代扣，金额以分计。原考勤的当月有薪人数与期末岗位人数不能互换。季度收入按家庭净薪、养老金、补助求和，按家庭等价规模调整，再按人加权。期初现金、同住人员的余额与未分配利润均不算作本人收入。
- [住房](evidence/tenure.md)以同一季度 13,227,834 户的 2,500 万人为分母。按城市、收入档、家庭结构汇总 882 组，分列市场价、低租、免租和自有。市场租份额与合并组采用[波兰 EU-SILC 2025](fixtures/poland-silc.json)分层估计。合并组的付租份额及租价折扣为单独假设。付租按人计，缺口为各户预算重算后加权涉及的人数，不能视作实际欠租。撤回输入或换分组版本后，需从原工资回执和预算重新生成，不能拼接不同季度。

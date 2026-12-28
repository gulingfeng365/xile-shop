# #29 家庭车辆需求候选 v3

## 数据与口径

- 复用 world63-c38-income-distribution.mjs、world63-c38-income-projection-proof.json 和 world63-c38-income-distribution-handoff.md。全国 25,000,000 人、13,227,834 户，六档、城乡及单人/多人户。校准前核对人数、户数、投影摘要、中位数、Gini 0.249 和 S80/S20 3.63。
- [波兰统计局 GUS《2024 年家庭预算调查结果》图 13，samochód osobowy](https://publikacje.new.stat.gov.pl/file/113296/download?token=GYFAA88H) 给出有乘用车的家庭占比，城市 69.4%，乡村 86.3%。直接按家庭数拟合第一辆车的概率，取代 v1 从乘用车总量假设家庭份额。
- [Eurostat ilc_enevt_03，PL 2025](https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/ilc_enevt_03?geo=PL&lang=en) 取 yn_arope=TOTAL、hhcomp=TOTAL、n_vehicl=GE2。居住在可私人使用两辆及以上汽车家庭中的**人口**占比，城市 DEG1 为 28.9%，乡村 DEG3 为 59.5%。该口径包含租赁及可私用的单位车。按人数拟合已有一辆后再需要一辆的条件概率，不据此登记或授权。游戏只有城乡两类，城市用 DEG1 参照，未合并郊区 DEG2。两来源年份和调查范围不同，不能视为同一张交叉表。

先运行一次 calibrateDemand(proof)。城乡分别由六档各自平均月收入、单人户及多人户平均人数计算两个截距。以云雀报价、城市 0.70 和乡村 0.25 可达度为参考情景。收入、规模、交通、车价系数为游戏假设。全国参考情景约 353.71 万无车户、614.05 万一车户、355.03 万多车户。多车按两辆折算，约 1,324.10 万辆为未应用驾驶员和车位上限的情景期望。**不分配车辆，不等于实际人口批次、登记量或地图量。**

## 逐户调用

由服务端传入 offset、原家庭 ID、当期完整成员、initialIncomeForScore 的结果、实际期间凭证和当期报价。收入按原模型等价尺度计算，完整已核实期间优先。交通可达度取 0 至 1，spaces 为有权使用的车位总数，owned 为登记实数。持有量未核实使用 familyVehicleTarget，仅输出需求，gap 与 intent 保留 null。税险及报价跟随原车行，每年预留一次保养与保险，monthlyParking、monthlyEssentials、cashReserve 为调用方提供的停车支出、必要生活费、储蓄保留额。免费停车或没有需保留的储蓄要显式提供零。已有车辆还需提供 monthlyFleetCost 以计入原车的持续开销。缺少费用或储蓄时保留数量预测，有缺口只标记 budget-unknown，不推断有能力购买或租用。二手候选需原库存、有效唯一实车号、原牌、车行停车记录且无贷款或处置限制。实际过户仍需 #997 和 #1027 核验现场及车位。

相同家庭分位稳定，搬家、成员和收入变化时重算；需求下降不自动处置任何车辆。上限两辆只约束需求，现有产权可超出。无账户、牌照、库存、借款、购车或产权写入。运行 `node development/society/world63-family-mobility-demand.test.mjs` 复验。回退只撤回本 PR 新增文件。

## 贷款需求

readVehicleLoanQuote 只接受可信宿主通过已核验玩家本人的 GET /api/loan 得到的报价。沿用原耽银行 20 至 1,000 联邦币的额度、12% 年利率及 4、8、12 周期限。冻结、已有贷款、差额超限、资料缺失或重放别户报价时不建议贷款。按实际分期在 31 天内的最高还款额与游戏月收入 20% 和扣支后余额较低值比较，这是一项保守的预算测试。银行账期用现实日期，游戏收入用原 C38 游戏月，未换算或调整世界时钟。银行若放款将进入钱包，购车使用存款，本模块不会替玩家借款、转存或成交。NPC 不借用玩家信贷。

原生 SQLite 隔离回归通过原站 Worker GET /api/loan。12 周本金 600 时总还款 609，预留 255，贷款表、存款和钱包均无变化。储蓄或保留额改变后要重新报价。完整需求测试 10/10。

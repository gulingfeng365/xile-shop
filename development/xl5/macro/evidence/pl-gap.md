# 波兰生产率和人均增加值对照

[来源快照](../fixtures/poland-na.json) 保留 Eurostat 2023 至 2025 年波兰国民账户、更新日和下载摘要。取 2025 年这个完整年度作参照。数据来自 [年度 GDP](https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/nama_10_gdp?geo=PL&unit=CP_MNAC&sinceTimePeriod=2023&lang=EN)、[国民账户人口和就业](https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/nama_10_pe?geo=PL&unit=THS_PER&sinceTimePeriod=2023&lang=EN)、[分行业产出](https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/nama_10_a64?geo=PL&unit=CP_MNAC&sinceTimePeriod=2023&lang=EN)、[就业人数](https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/nama_10_a64_e?geo=PL&unit=THS_PER&sinceTimePeriod=2023&lang=EN) 和 [工作小时](https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/nama_10_a64_e?geo=PL&unit=THS_HW&sinceTimePeriod=2023&lang=EN)。保留原表对工时按千小时取整产生的 2,000 小时差异。采用同套账户的年均人口 POP_NC 及境内就业 EMP_DC。后者包含 3,345,000 名自雇者。游戏就业中没有已识别的自雇者，不能将波兰雇员工资与全体就业者的收入等同。

## 同口径差距

波兰全年现价总产出 7.700739 万亿兹罗提，扣除中间投入 4.250574 万亿，得到基本价格增加值 3.450165 万亿。再加产品税 4,745.49 亿，减产品补贴 93.20 亿，得到市场价 GDP 3.915394 万亿。支出法再用居民及非营利机构消费、政府消费、资本形成、出口减进口核对一次。游戏的企业所得税不能充当产品税。当前分期模型没有产品税补记录，该项为零，不能直接加上波兰差额。

| 指标 | 波兰 2025 统计 | 分期组 2026 预测 | 分期组 2035 预测 |
|---|---:|---:|---:|
| 年均人口 | 37,367,400 | 24,962,012 | 23,996,029 |
| 境内就业占总人口 | 46.72% | 43.41% | 49.14% |
| 年增加值 / 就业者 | 197,637 | 152,559 | 136,984 |
| 年增加值 / 居民 | 92,331 | 66,225 | 67,315 |
| 年产品净税 / 居民 | 12,450 | 0 | 0 |
| 现价 GDP / 居民 | 104,781 | 66,225 | 67,315 |

金额分别用 PLN 与联邦币，按日常购买力设计参照比较，未作汇率换算或跨年通胀平移。游戏人口按月初及月末均值乘自然月天数加权。模型没有退出的年份才能用月末在职人数代表全月劳动投入。首年人均现价差额 38,556.51 中，产品净税贡献 12,450.13。对增加值的两个乘数做对称分解，就业占比之差乘两边平均每名就业者产出，得到 5,792.61。每名就业者产出之差乘两边平均就业占比，得到 20,313.77。到 2035 年，模型就业占比已高于现实参照，每名就业者现价产出仍低 30.69%。实际人均增加值从 68,872 升至 78,235，现价和不变价分开看。[逐年结果](pl-gap.json) 同列全额投资组。

## 生产和消费口径

按 NACE A、B 至 E、F、G 至 U 对应模型农业、工业、建筑和服务。工业包括能源等企业，服务包括公共服务、金融和房地产。保留原四类代表企业。中间投入占总产出的比例分别为 57.71%、69.70%、67.56% 和 44.09%。波兰住户最终消费包括推算租金等，不能把与游戏已付款的差额直接当成漏单。不能把年度增加值除以某个目标人数反推游戏参数。

在本目录运行 `node fixtures/eurostat.mjs urls` 列出下载地址。将五份公开响应按键名保存为同一前缀加键名和 .json，运行 `node fixtures/eurostat.mjs "$PREFIX"` 提取。新修订或质量标志需重新核实。离线运行 `node fixtures/pl-gap.mjs` 重算对照，`node --test --test-isolation=none test/pl-national.test.mjs` 校验。

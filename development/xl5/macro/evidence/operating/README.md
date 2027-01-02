# 全国经营情景

采用 [#26](https://github.com/gulingfeng365/xile-shop/pull/26) 原调度和检查点，波兰 2025 行业统计用于初始生产率与投入比例。开局 2,500 万人。1,184 家代表企业以实际订单、存货、产能、岗位限额和上期利润排产。金额以联邦币计，城市和行业原表以分计。固定月薪按标准 44 班估计。这里的就业、工资与基尼没有使用 90 天逐人入账数据。

- [63 市十年生产核算](GDP.md) 由 [296 区逐月表](decade-months.csv.gz) 和 [分级年度表](decade-years.csv.gz) 汇总。月表 44,640 行，年表 3,720 行。四组共 384 期另存[来源和闭合资金明细](periods.jsonl.gz)，仅含汇总。
- [全部情景](comparison.json) 记录种子、参数、时长、内存、重试和归档摘要。[逐月指标](series.csv.gz)、[逐月差异](shock-gaps.csv.gz)、[分行业量价和毛利](industries.csv.gz)、[分城市分年](cities.csv.gz)、[基准五类家庭预算](households.csv.gz) 可分别复核。
- [开局资本订单](../pl-gap.md)、[消费与投资分类](../income-uses.md)、[原始故障、面额和早期实体方案](../comparison.md) 单独核对。历史对照有不同生产技术与资金来源，不与本表拼接。

## 四个试验

|情景|冲击|首年实际增加值（亿）|第六月实际产出相对基准|末期在职|末期营业|执行秒数|峰值 KiB|
|---|---|---:|---:|---:|---:|---:|---:|
|基准 120 月|无|23,730.19|0|11,792,899|1,184|478.310|3,093,520|
|需求 120 月|第 4 至 8 月家庭与资本订单下降 28%|22,259.34|−14.85%|11,793,127|1,184|537.735|3,056,352|
|供给 120 月|第 4 至 8 月农业和工业产能降至 63%，材料涨 26%|22,147.06|−11.26%|11,792,313|1,184|508.320|3,062,480|
|严重 24 月|第 2 至 19 月需求降至 18%，上述产能降至 55%，材料涨 52%|13921.29|-47.35%|6,603,691|428|41.482|808,700|

首月年化 23,733.41 亿为当月现价乘十二。首年现价 23,691.82 亿独立汇总。第六月需求与供给试验的消费样本指数较基准分别低 2.18 点、高 3.86 点。两类短期冲击的就业和实际产出在第十年接近基准，价格和名义产出仍有差距。严重情景中 756 家退出，不将缺失报价当作零价。原引擎不自动重建已清算行业。

全国基准年末样本支出指数从 98.63 降至 93.41，覆盖波兰住户调查支出的 63.1%。实际人均增加值受人口下降影响。期末固定 C38 分组估计的基尼 0.2490，S80/S20 为 3.63。正式世界缺独立产品税补、经核验的企业分配、资产购置和完整价格项目时，不将本表用作正式统计。国内分区采购未有逐笔流向证明。生产按所在地汇总，匿名买方资金在全国核对，不推算城市间贸易。缺项不按人口摊派。

## 复算

在宏观组目录执行，沿用 [环境和 Git 对象要求](../../REPLAY.md)。每个名称对应新建的系统临时子目录。生成的数据保留同一轮的多个情景，不能混用旧文件。

```sh
export CITY_NATIONAL=1
key=xl5_macro_operating_$$
node src/simulation.mjs operating baseline 120 "${key}_base"
node src/simulation.mjs operating baseline 120 "${key}_resume" "${key}_base"
node src/verify.mjs operating baseline 120 "${key}_base" "${key}_resume"
node src/simulation.mjs operating demand 120 "${key}_demand"
node src/simulation.mjs operating supply 120 "${key}_supply"
node src/simulation.mjs operating distress 24 "${key}_stress"
node src/operating-report.mjs "${key}_out" "${key}_base" "${key}_resume" "${key}_demand" "${key}_supply" "${key}_stress"
node --test --test-concurrency=1 test/operating-report.test.mjs
```

Node v24.22.3 共享容器实测，时长含临时文件读写、原月结和指定重复执行。第 6 月跨进程恢复到第 120 月用时 486.329 秒，峰值 2,939,828 KiB。后续 114 期 42,408 行地区数据、35,910 条家庭样本和全部年度结果相同。长期模拟只适合隔离离线执行。

# XL5-MACRO 交付记录

G4 宏观经济周期 · Codex（本对话唯一执行者） · v1.0.0 · `feat/xl5-macro`

## 2026-12-28 · 登记与去重

- 规格依次核对 `56b46a3`、`71c7077`、`6ba9808638980c0008b0d4795fc233674342131d`，以 P0-PLN 为先。实作从 [R849](https://github.com/gulingfeng365/xile-shop/commit/0abfc853401852de72573c7d3e76a9830b92e421) 的 `integration/xl-63-single-signup-cutover` 切出。[统一发布记录](https://github.com/gulingfeng365/xile-shop/issues/32#issuecomment-8146649400) 仅用于确认基线。已查 #29、#32、仓库规则、远端分支和开放与关闭 PR，未发现同号实现、原 STATUS 或 PR。首次登记，首个可运行增量开一个草稿。
- #17 `1998307b` 的政区、产业和国家月结已由 #26 `0523f66c4c7d7b49d6604ff8b61d81350c189adb` 扩充。其 development/macro 树与 #1101 `0c320970` 均为 `c03b2a38830bedacc51c2a5523a7e83dd5c2b64b`。唯一模拟源选 #26，隔离挂入其候选区表、住房、月结、分块和恢复功能，绝不全量合并历史分支。
- R849 的 `development/freedom/macro` 提供样本压力信号，`development/society/world63-statistics-economy.mjs` 提供横截面，`archive.mjs` 提供城市存量，`world63-formal-economic-pressure-runtime.mjs` 仅供规划。统计局二期 #1315 `8870a968` 的历史投影由原组负责。统计估算和情景不可充当结算回执。
- 改动限 `development/xl5/macro/`。不动正式资产、账户、定价、税率、入口、绑定和生产库。开关默认关闭。尚无运行接线，移除候选即可回退。
- 已在 Node 24.22.3 开始原测试。下一步在原 296 区月结复现 2026 年 12 期失衡，追踪银杏、鹭浦、日港破产和缺行。

## P0-1 · 隔离复现已通过

- 登记提交 `6eef223a`。Node v24.22.3，#26 源树 `node --test --test-concurrency=1 development/macro/*.test.mjs development/macro/test/*.test.mjs` 189/189，另跑 `development/macro/territories/*.test.mjs` 两个文件通过。R849 原有 `CITY_NATIONAL=1 node --test --test-concurrency=1 development/freedom/macro/*.test.mjs development/society/{world63-statistics-economy,archive,world63-c38-income-distribution,world63-formal-pop-economic-pressure}.test.mjs` 6 个文件通过。首次稀疏工作区缺 freedom/shark 等依赖，原样补齐后重跑，未修改旧测试。
- 仓库根先取 `git fetch origin team/macro-v1`，需本地有上述 #26 固定提交及其宏观树与 design/world 下 territories、population、population-structure、regions 四份 JSON。执行 `node development/xl5/macro/src/original.mjs` 生成 [12 期回执与四行业逐企追踪](evidence/original.json)。`node --test --test-concurrency=1 development/xl5/macro/test/*.test.mjs` 3/3，含 6 月末原检查点恢复结果逐字段一致、每月重复结算和下述负例。缺固定源时只运行可独立的断言，不算整链通过。
- 2026-01 起，UTC+8 月末、xile-63-gdp，无外加交易或冲击。每人月满产 1.1 单位，扣 45% 材料后仅余 0.605，工资按月扣 12，另有固定成本及利息。仅支付工资的下限 21.82 单位，单改生产率仍会被产能截断。每企同给一千万，银杏区单企用工 288,321，人均现金仅 34.68。
- 首月 7,133,905.90、全年 103,986,027.47 联邦币。银杏第 5 月、鹭浦和日港第 10 月末权益转负，结算月仍有产出，原在营就业行当月消失，下月无企业更新 lastPeriodKey，地区增加值行才缺失。保留 null 和原因。第 12 月全部 1,184 家模型代表企业退出。旧工资汇总仅含期末存续企业，实际支付需按累计工资的差分计算。
- 下一步为 P0-2/PLN 的分币、实际带薪班、存量保护和同规格消费核验。尚未接入正式统计页。

## P0-2 · 分币与既有存量

- 在 #1410 接续 `5b2fd5e9`。本组目录 `node --test --test-isolation=none test/money.test.mjs` 4/4。金额只接收十进制定点字符串或安全整数，乘除用 BigInt，正半分进一，退款对原实付累计逆记。全月税前 480600 分、757476 分按实际出勤累计分配余分，44 班尾差为零。
- 同业务号重复换算无副作用，同号金额冲突拒绝。旧整元、分币分开，10 倍和 100 倍面额实验只读演示。无损写回旧格式必须整除，含零头的存档拒绝交给旧客户端。资产负债、价格、工资、税额与门槛、合同、报价和报表同步换算，数量、股数、费率与天数保持原值。未执行迁移。
- 下一步核对 R849 原结账代码、波兰同规格篮子、城市住房与家庭负担。

## P0-PLN · 对照原收银与家庭支出权重

- 接续 `408d586e`，本组 `node --test --test-isolation=none test/checkout.test.mjs` 2/2。以 R849 原 `site/_worker.js` 的 `/api/checkout` 和原表结构的带前缀内存副本验证。五种食品各一包订单与钱包扣款均为 106 元，无独立加税行。错报 43.34 拒单，重试不重复扣款。清洁日用九折政策激活后六卷纸 20→18，五项食品仍为 106。住区与对练区分店有别，不代表地图 `market.mjs` 摊位、实时促销或线上成交。
- [波兰分来源底表](fixtures/poland.json) 的 Wise 五项取值与任务书一致。按规格取整 3.49、6.36、26.50、1.85、5.14，合计 43.34。旧食品比值 2.446，月薪 704 对 7574.76 倍数方向相反。未识别的东北粳米品种溢价与鸡蛋等级未擅自定价。四层卷纸按波兰零售 8 卷 19.49 折算六卷 14.62，单卷纸长及促销未对齐。
- GUS 2025 家庭预算调查图 7，人均月支出 2015 PLN。食品 25.1%、住房非能源 8.5%、能源 10.9%、家居用品 5%、交通 9.8%、通信 3.8%。固定参照数量 = 2015 × 类别权重 ÷ 参照单价，分项只用代表品。覆盖类别权重 63.1%（非逐项覆盖率），其余 36.9% 包含衣着、医疗、文教和餐旅等。能源从住房 19.4% 中拆出，宽带与 85 m² 水电暖为参照规格。不构造全口径官方 CPI，不将跨月资料合称同月观测。
- 后续为城市参数、家庭购买力和面额影响试验。无正式数据变更。

## P0-PLN · 城市与家庭压力

- 接续 `f5a284b1`。本组 `node src/impact-report.mjs > evidence/impact.json` 和 `node src/impact-report.mjs table > evidence/burden.md` 生成 [逐城试算](evidence/burden.md) 和 [计算明细](evidence/impact.json)。`node --test --test-isolation=none test/burden.test.mjs` 4/4。
- 复用 63 份 XL-GEO 档案中的 12 个行政中心、296 区实有人口规划、城乡比与 11,791,445 名开局在职配额。原四个代表行业独立分配现有职数，保留空缺。按原五档班薪相对梯度、城市与行业差异，开局一次校准全职人数加权中位 7574.76，最低档 4806。C38 的 528 仍是等价可支配收入原中位数，25,000,000 人加权 Gini 0.2490001，S80/S20 为 3.630006。没有把税前工资当作家庭可支配收入。
- 固定样本全国人口加权价格比 0.99128。与全国参照差异超过 25% 的租金逐城列原因。房租用面积未定的挂牌样本作相对梯度，一居和三居各用对应城外价格，乡村三居参照取 65%。房价另算 45 m² 城外单价情景并给出年收入倍数与租金收益率，缺签约与成交回执。R849 示例原七日租约 54，按一月 31 天折 239.14。公交按批准报价计费，缺原成交不得用价目上限替代。
- 五类家庭到手取税前八成，无推定救济。孩子食品预算取成人的七成。乡村按 45 升汽油，城市按通勤人数计月票，公用费按面积折算。低收入带孩家庭在喜乐城每月缺 788.61 元，其余样本余额见表。这是压力情景，未覆盖全部支出。另列五类合成资产负债表，检查存储分币、十倍与百倍面额可逆。
- 下一步在原月结加入受限生产、收入驱动的订单和可对账的分区产销存。

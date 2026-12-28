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

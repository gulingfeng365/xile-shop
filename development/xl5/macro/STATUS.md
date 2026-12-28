# XL5-MACRO 交付记录

G4 宏观经济周期 · Codex（本对话唯一执行者） · v1.0.0 · `feat/xl5-macro`

## 2026-12-28 · 登记与去重

- 规格依次核对 `56b46a3`、`71c7077`、`6ba9808638980c0008b0d4795fc233674342131d`，以 P0-PLN 为先。实作从 [R849](https://github.com/gulingfeng365/xile-shop/commit/0abfc853401852de72573c7d3e76a9830b92e421) 的 `integration/xl-63-single-signup-cutover` 切出。[统一发布记录](https://github.com/gulingfeng365/xile-shop/issues/32#issuecomment-8146649400) 仅用于确认基线。已查 #29、#32、仓库规则、远端分支和开放与关闭 PR，未发现同号实现、原 STATUS 或 PR。首次登记，首个可运行增量开一个草稿。
- #17 `1998307b` 的政区、产业和国家月结已由 #26 `0523f66c4c7d7b49d6604ff8b61d81350c189adb` 扩充。其 development/macro 树与 #1101 `0c320970` 均为 `c03b2a38830bedacc51c2a5523a7e83dd5c2b64b`。唯一模拟源选 #26，隔离挂入其候选区表、住房、月结、分块和恢复功能，绝不全量合并历史分支。
- R849 的 `development/freedom/macro` 提供样本压力信号，`development/society/world63-statistics-economy.mjs` 提供横截面，`archive.mjs` 提供城市存量，`world63-formal-economic-pressure-runtime.mjs` 仅供规划。统计局二期 #1315 `8870a968` 的历史投影由原组负责。统计估算和情景不可充当结算回执。
- 改动限 `development/xl5/macro/`。不动正式资产、账户、定价、税率、入口、绑定和生产库。开关默认关闭。尚无运行接线，移除候选即可回退。
- 已在 Node 24.22.3 开始原测试。下一步在原 296 区月结复现 2026 年 12 期失衡，追踪银杏、鹭浦、日港破产和缺行。

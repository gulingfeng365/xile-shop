# #29 · 网店七日汇总读预算：未接线候选
沿用最高管理员专用服务端入口的方案及七日 UTC 半开窗。未接网站、未迁移、未登录、未查询任何生产数据，未更改或生成任何交易。

- `r119-retail-gross-budget.sql` 以日期前导索引在同一 SQLite 语句中物化“订单上限 + 1”，先判预算，再从零个或合规数量的订单进入凭证/明细汇总。即使超出的订单本身没有可匹配凭证，也要整份拒绝，因为上限针对读入的订单，不是针对最终报表。恰等于上限时正常显示；空窗口独立标为正常但无可核实交易。
- `r119-retail-gross-selector.mjs` 固定绑定近七日、服务端预算（候选默认 1000，不是已批准线上参数）、半开边界和审核过的查询。只采用 SQL 状态，超限丢弃全部行；管理区处理器只返回 HTTP 422 `report-over-budget`，不返回金额、销量、部分 SKU 或近似估算。建议页面提示「订单数超过读取上限，本次未生成报表」，先清空之前结果，不能显示资源故障或误显示零销售。
- SQL 明确要求名为 `retail_report_orders_created_id` 且字段为 `orders(created_at,id)` 的已批准索引；缺少索引直接报错，服务端按暂不可用处理，绝不回退扫描。仓库当前未有此正式索引。本包只在**内存测试**创建该索引，不能作为生产已存在的证据。另需正式同绑定核对实际发布链、索引定义、SQLite 计划和可接受工作量，再在确认后接线；不要重复定时扫账。已审核查询装配到 selector，不能用旧无上限 SELECT 作为默认替代。
- 钱包、借记和信用各依现有凭证唯一键点查；订单明细仍依赖 `order_items(order_id)` 与 checkout 单订单最多 20 种商品的约束。此候选对订单数设硬门，不声称已验证损坏历史明细的任意最坏成本。报表依旧只认毛额和销量，不报企业利润。

本地复验：`python3 development/society/r119-retail-gross-budget.py`、`node --test development/society/r119-retail-owner-view.test.mjs development/society/r119-retail-gross-selector.test.mjs`。内存 fixture 校验缺索引拒绝、带索引计划、正常和恰好达到预算、超预算无任何 SKU、空窗口及缺失付款订单仍计预算；服务端验权、隐私、超限 DTO 使用合成读取依赖。

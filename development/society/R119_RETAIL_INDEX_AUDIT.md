# #29 · R119 网店毛额查询：索引与读取预算
基准 `b86268fc0ee3933c2a8a430eba71d56f42dca69a` 及其自带 SQL。读取源码及在本地 SQLite 内存执行 `EXPLAIN QUERY PLAN`，未访问真实数据库，未部署、未创建正式索引或定时任务。

## 现有索引与查询计划（SQLite 3.55.0）
- `database/schema.sql:31–39`：订单主键 ID，唯一键 (user_id, request_id)，`orders_user_id(user_id, created_at DESC)`。本报表跨用户，只限 created_at 上下界，前导 user_id 未绑定。Git 中未找到全站订单日期前导索引；不能假定线上还有另一个索引，或依赖数据分布触发 skip-scan。
- 钱包购买唯一键 `wallet_ledger(user_id,kind,reference_id)`、借记 `bank_debit_purchases(order_id)` 主键、信用 `bank_credit_events(user_id,kind,event_key)` 主键、`order_items(order_id)` 均支持已知单个订单的点查。
- 把仓库原 schema、原银行／信用／借记迁移与现有毛额 SQL 放入空的内存实例，原始计划确实出现 `SCAN orders`、`SCAN w`（钱包账本）、`SCAN c`（信用事件）。有行计划走订单 ID 索引反找订单，不代表日期范围受索引限制。此结果不是云端数据库的实际运行计划。
- 仅在一个**独立内存实例**附加假设索引 `orders(created_at,id)` 后重做解析，三路付款看到 `SEARCH orders … (created_at>? AND created_at<?)` 并用上述凭证键查找；明细继续走 `order_items_order_id`，尚有中间结果和聚合临时树。这个对照不是迁移提案实施，不解除发布阻碍。

## 发布前最小约束
1. 维持服务端固定近 7 日的半开 UTC 窗口，不接受任意日期、用户或 SKU 过滤。确认正式绑定和部署版本具备日期前导索引，并在授权的只读条件下验证正式引擎计划；没有合适索引时保持报表未接线，不默认使用全表扫描，也不添加定时查询。
2. 日期窗约束范围不等于硬预算。确定业务可接受的最大订单数，在同一快照里以日期索引从 `(created_at,id)` 取最多上限 + 1 个订单；超限应直接告知「时段已超过报表读取上限」，不显示空值或截取金额冒充完整七日毛额。未超限时凭 ID 和付款键查询，保持 checkout 最多 20 个不同商品行的输入边界并检查异常历史；不要让日期格式转换包裹索引列。
3. 只在已确认最高管理员点击时查询；禁止页面自动加载、定时轮询或通过历史期间进行无限回扫；不暴露个人明细。正式资源预算和损益仍分别验收，不把索引可用等同于数据完整。

复查：`python3 development/society/r119-retail-index-audit.py` 打印两轮内存计划，供人工比较；不同 SQLite 版本的具体计划可能变化。脚本不接连接字符串或外部库。

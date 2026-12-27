# 普通街坊交互：快速真实回执与增量权威刷新（草稿，禁止启用）

## 实际缺口
只读核验实际正式 D1：society_world、society_entities、society_receipts 是现有正式表；正式 world JSON 没有独立 durable lifetime/instance marker。真实 v1/version1 与 v2/version2 开局收据 world_ms 均为 1802479753842。现有 society_guard 只验证本世界普通事务的 next-version 与原金融事务条件，不能证明同起始时刻重置的唯一生命周期。现有 world63VisualReturnScope 也不能单独作为防同时间重置证明。**生产无法独立核实唯一 lifecycle，所以 fast lane 继续关闭。** 不将时间戳、普通版本、客户端随机 nonce 或静态 scope 硬改为实际生命周期证据。

实际 current active successor Worker main SHA e20c987205d3f11ded7ce589e940eb84a7678393c248c4655a36a4a03eeee16e（仅只读观察），已有正式街坊交互 introduce，命令字段仅 type、resident、request，对应普通打招呼。原处理检查 resident 当前存在、没有已结识关系，然后调用原关系和记录更新。未核实其它门口交互同一安全契约，**此候选只允许这一项**。不纳入购买、租售、钱包、职业、位置、装备、权限、世界时钟等任何其他业务。#1006 已发布的未发出重复读延后机制保持不动，不能认为已经授权并发。

## 源原型
- 独立挂接于 #1002 draft head 84eb81860e1f1ef7b606d11d9aea101a99fcf75c，复用原 buildActionFence，未复制其文件、未接入任何共享入口。
- createGenericInteractionReceiptHost 必须由可信服务端传入实际授权读取、**独立已核实且同时间重置也唯一的长期 world incarnation**、既有角色 scope 提供器。无任一证据都拒绝 fast path。需要实际开局/重置拥有者以后提供真实可核实 incarnation；不能自动创建 nonce 当作正式 epoch。当前正式库没有这一机制。
- open 验证当前 UID/CID/generation、角色 revision、服务端实际 world version 和 processedMs、既有权威 scope、实际角色有效、时钟不暂停、当前权限。客户端 expected 仅参与严格对比，不授予权限。原 j7 仍独占执行真实命令、CAS、nonce、防重和资产事务。finish 只在原 CAS 明确新提交且原 receipt 的 request、序列化命令、actor、version、实际 delta0、精确角色 revision 和 world incarnation 同时核验后提供 compact receipt-only；未产生新的提交，不回溯伪造旧 replay 角色归属。旧 replay/不明结果回原流程。任何新接线必须在实际原 CAS 成功且角色/权限保留下复验，不能把本候选原型视为现成生产接线。
- 快速回执不是权威全量 snapshot；不据此前置角色、地图、余额或其它状态。原新的 GET 版本必须≥确认回执、角色 revision 不倒退、相同唯一 incarnation。条件式 unchanged 只在完整确认 worldVersion/actorRevision/lifetime/旧 scope/权限均相同才给无更改的小回执，不替换完整状态。已有读不提交过期数据、同会话401/403撤销，身份换代/切换/恢复需重新鉴权。单写槽；已有待确认/不明状态不发新命令；恢复本地 pending nonce 记录不得自动重发原命令，退出/重载仅保守隔离，须用原正式回执核验程序。测试 fixture sessionStorage 仅证实同标签 reload，未承诺跨设备持久化。
- 仅已独立证实为普通只读 GET 的请求可与这一特定普通动作独立进行，在途 GET 不能因为旧响应覆盖新动作确认，不能跳过权限/时钟/同角色世代。当前共享原 sync 在途 GET 自身还包括许多前端状态 side effects；不得直接复制这个模型到线上或取消现有读。

## 实测及停止决策
复用 #1002 原 Node contract 与原生 SQLite witness；真实 Workerd D1 fixture + 同源真实 Chromium、实际浏览器鼠标、显式人工900ms读/800ms完整动作投影延迟。第一轮延迟相对阈值通过，但最后未完成响应断开计数测试；第二轮实际 baseline 点击→POST113ms、回执1328ms、状态1328ms；候选2ms、982ms、1988ms。虽然更快发送且提前得到确认，但全量状态收敛更慢，不能宣称普遍有效。浏览器初始自动读剩余时间变化，不能择优汇报。

第三轮安全测试实际 PASS 2/2（总144.813s，native D1+真实 Chromium 131.165s，原 #1002 contract/SQLite witness 0.100s）：baseline 点击→POST607ms、回执2552ms、全状态2552ms；候选18ms、2822ms、4037ms。候选更快发出请求，但真实回执慢270ms、全状态收敛慢1485ms。真实碰到部分响应截断后正式 fixture CAS 已仅提交一条回执；同标签重载恢复 uncertain nonce，未自动重复请求，原资产不变；同起始时间重置、角色版本、权限、暂停和 delta0 限制全部通过。第三轮安全通过但不能证明性能收益。

此原型不具备真实生产生命周期证明，也尚未证明稳定收敛收益。保持草稿，**不建议正式部署/开启并发**，无需为它执行生产数据库迁移或新增绑定。继续使用已发 #1006 的已证明安全优化；新原型仅保留独立可复验的权限/角色/回执/过期读/恢复安全合同。任何后续真实优化须先证明生命周期及真实官网普通互动端到端收益。没有生产数据写入、发布、真实浏览器网站验收或合成延迟冒充实际网站速度。

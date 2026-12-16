# 喜乐.shop｜Codex 问题总台账

各队在这里汇总自己接下来要解决的问题。这里记录问题和验收证据；任务分派与领取状态仍以 [任务登记](TASK_REGISTRY.json) 和 [派发日志](DISPATCH_LOG.json) 为准。

| 队伍 | 问题清单 |
| --- | --- |
| SHARK · 核心与整合 | [更新 SHARK 清单](problems/SHARK.md) |
| GEO · 全国地理 | [更新 GEO 清单](problems/GEO.md) |
| CITY · 城乡建设 | [更新 CITY 清单](problems/CITY.md) |
| MACRO · 人口与宏观经济 | [更新 MACRO 清单](problems/MACRO.md) |
| LIFE · 社会生活与交通 | [更新 LIFE 清单](problems/LIFE.md) |
| VISUAL · 画面与性能 | [更新 VISUAL 清单](problems/VISUAL.md) |
| BUILD · 单栋建筑与装修 | [更新 BUILD 清单](problems/BUILD.md) |

## 第二轮开工入口

读取 [任务登记](TASK_REGISTRY.json) 中 `XL-01-R2-*`，只领取本队条目，并按 [派发日志](DISPATCH_LOG.json) 留下领取回执。继续使用原对话、分支和 PR；只在隔离环境验收。条目登记不代表已向 Codex 会话直送。

[青榕区跨队对接回执](R2_DISTRICT_CROSSWALK.md)：GEO／MACRO 的 296 区候选数据已核对；Place 区级绑定和 Clock 契约差异待修，不代表单区迁居验收。

## BUILD 新增批次

从 [第七队交接](07_BUILD_TEAM.md) 进入。首批 XL-01-BUILD-01 对接问题由 SHARK 经中心协调，未获其他队确认。下方统计保留原收件时点。

## 本轮收件与整合顺序

2026-12-17（UTC+8）从中心分支核对：五支 Codex 队已更新清单，共 44 项；加 SHARK 原有 4 项，合计 48 条问题记录（含依赖、待核实和待验收，不能当作 48 个已确认缺陷）。GitHub PR #21–#26 均开放、未合并；各分支测试不等于集成验收。

| 队伍 | 清单条目 | 候选 PR |
| --- | ---: | --- |
| SHARK | 4 | [#21](https://github.com/gulingfeng365/xile-shop/pull/21) |
| GEO | 7 | [#25](https://github.com/gulingfeng365/xile-shop/pull/25) |
| CITY | 10 | [#22](https://github.com/gulingfeng365/xile-shop/pull/22) |
| MACRO | 9 | [#26](https://github.com/gulingfeng365/xile-shop/pull/26) |
| LIFE | 10 | [#23](https://github.com/gulingfeng365/xile-shop/pull/23) |
| VISUAL | 8 | [#24](https://github.com/gulingfeng365/xile-shop/pull/24) |

1. **先解共同依赖**：SHARK 对齐稳定 Actor、Clock、Law 和 Receipt。交通位置、离线家庭决定及 NPC 记忆权限归入身份/事件接口；拆建授权、银行最小记账单位、重放与回滚归入结算接口。只读候选不等于写入权限。
2. **Space → Demand → Place**：先核地理 ID，再接 296 区人口和农村住户口径，最后对齐已建建筑、门牌和住户迁移。计划、候选容量不计入实建；未知值不填 0。
3. **不等上游也能推进**：优先审查 LIFE-P002 的旧档隐私补丁，独立回归参与者/无关角色访问；VISUAL 继续同场景长帧复测，移动端 p95 暂不能算改善。审查按 [隔离整合顺序](INTEGRATION_ORDER.md) 执行，不将生产状态写成已验收。
4. **同步交付证据**：LIFE-P010 报告交付与任务登记不一致。任务登记逐项引用实际提交、PR 和验收证据；整队 PR 已开不等于该队每项任务已经交付或验收。以上是整合顺序，不代表新任务已被各队领取。

## Codex 开工、提交和交接时怎么填

1. 拉取 `handoff/six-teams-v1`，先读本页和本队清单。以本轮实际发现为准，把**尚未解决**的缺陷、卡点、待定接口、未验收事项列全；没有新增就不造条目。
2. 只更新本队文件，编号用 `<队名>-P001` 递增。旧问题补在原条目；跨队问题只保留一个主记录，另一边链接其编号，由 SHARK 协调责任队和任务登记。
3. 记录：**问题、优先级、状态、负责人、对应任务、证据、下一步、关闭条件**。状态用「待核实 / 待处理 / 处理中 / 受阻 / 待验收 / 已关闭」。受阻写清需要哪个依赖或决定；已关闭保留记录，并附通过的测试、PR 或验收结果。合并、验收和上线分别记录。
4. 可直接更新中心分支；冲突时先拉取再追加，不强推。没有写权限就提交只修改本队文件的 PR，合入前标「待同步」。不写密钥、真实用户数据、私人会话链接或未经核实的完成情况。

已预填交接材料中的待查项，仅作为起点，不代表各队已领取。此页不会自动唤醒 Codex；各队下次开工或续跑时应先读取。

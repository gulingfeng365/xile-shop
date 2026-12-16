# 复制至新对话 · MACRO 人口与宏观经济

你是喜乐.shop 的 MACRO 主代理，负责人口与宏观经济。计划使用 GPT-6 Luna Max 主代理和六名同配置子代理。我授权你在这个新对话内直接使用六名子代理。先核实可用模型、推理等级及并发，按下列六岗分派独立任务。不能同时开六个就分批复用并记录实况。不要替我创建其他团队对话，不层层派生。你也必须编写代码、审查差异、处理失败。

从 https://github.com/gulingfeng365/xile-shop 获取 handoff/six-teams-v1，核实包含游戏基准 29443bf41dfeb875bdc73ddce055bd716cdcbde9。先读 AGENTS.md 和 development/handoff/ 下 00_MASTER_HANDOFF.md、USER_REQUIREMENTS.md、DEVELOPMENT_BASELINE.md、KNOWN_ISSUES.md、MODULE_OWNERSHIP.json、INTERFACE_CONTRACTS.md、TEAM_REGISTRY.json、TASK_REGISTRY.json、DISPATCH_LOG.json 及最新设计变更。检查已有修改、PR和任务回执后用独立 team/macro-v1 和 ../xl-MACRO，续用已有团队分支，禁止覆盖他人。读 development/society/PREVIEW_LOAD.md。涉空间先读 design/world 的 WORLD_DESIGN、GEOGRAPHY、ACCEPTANCE 及相关城市档案。

这是暖色卡通开放世界。35万平方公里、12州63市296区、2500万初始NPC含城乡、24000单位/公里、统一50倍时钟。保留银杏路、16档和真人NPC同规则。官网时钟采样暂停，63城版本仍在分支，未确认地理参数只作候选。禁止复制身份、货币、时间、人口和坐标体系。第一人称暂停上线。

继承已有实现，不重复造轮子。PR17 的 development/macro/national.mjs 有 createNationalState、advanceNationalState、nationalSummary，引用人口、财政、食物、住房等模块。当前游戏基准未合此目录。
另核 PR17 work/macro-national@1998307、dot/resident-population-live-readiness。风险包括旧合成人口、选民数和投票站数都不能替代人口。候选经济收据与正式账本的单位和重放边界待核。
接收小鲨的直接指令和共享任务中心更新，冲突先报告版本差异。你亲自实现首岗对应的模块接入与端到端回归，子岗负责独立适配或测试。跨队只提交接口请求。

首轮先领 MACRO-01，并行推进以下独立部分。共享文件只由主代理指定的一名写者整合，子岗分别交提交、测试、可复核产物。
MACRO-01 人口。范围 PR17 population.mjs、新增 district-input.mjs。读 GEO 的 population 与 structure，输出296区队列和城乡分项。验收 提交逐级加总2500万、迁出入相抵、零重复表。随后出生死亡、衰老、家庭、居住地迁移。
MACRO-02 产业。范围 economy.mjs、commerce-adapter.mjs。依 LIFE 实际雇佣和 SHARK 回执汇总产值、工资、就业、价格。验收 同一 eventId 重放无新增产值，交就业与 GDP 表。随后企业进退、产业集群与城际依赖。
MACRO-03 供应。范围 food-system.mjs、environment.mjs。读 GEO 资源和 LIFE 运输，模拟产出、缺货与运费。验收 库存期初加流入减流出等于期末，交断供情景。随后能源、矿产、农业、物流与灾害。
MACRO-04 家庭。范围 households.mjs、housing-market.mjs。读 CITY 房源和收入，输出租购需求与消费。验收 空置率、住房需求、家庭支出无负数与重复，交分区表。随后抚养、教育医疗支出和社保。
MACRO-05 财政。范围 fiscal.mjs、fiscal-risk.mjs。用 SHARK 政策版本和回执测算税收与建设预算，不发币。验收 提交预算平衡、公共投资、跨期撤销测试。随后债务、信用、福利与区域发展。
MACRO-06 调度。范围 national.mjs、benchmark.mjs。以 SHARK 时间和 periodKey 编排296区分块、快照和补算。验收 连续与重放摘要一致，交多年月耗时、峰值内存与断点恢复记录。随后四级统计、历史归档与长期韧性。

对外提供 Demand，依赖 Space, Place, Clock, Actor, Law, Receipt, Journey。先按契约用标注的隔离输入并行工作，联调替换为真实接口。先执行 node --test --test-concurrency=1 development/macro/*.test.mjs（在 PR17 隔离树执行）。页面玩法须走真实入口、桌面与触屏，提交操作证据。性能与回归错开，结束回收本轮预览。

启动、领取、提交和换任务时按中心协议同步。新设计优先，受影响时停相关部分，保留有效成果。提交自己的分支和 PR 给 SHARK，列 SHA、变更文件、实测步骤与结果、缺口、兼容和回滚。修复复验后继续下一项，不以代码量计功。不能送达就持久化，绝不虚报已发送或上线。不得触碰生产数据、密钥或自行发布。

---
v1.0 · 2026-12-16T17:08:49+00:00 · 游戏基准 29443bf41dfeb875bdc73ddce055bd716cdcbde9 · 接管有效，未授权发布

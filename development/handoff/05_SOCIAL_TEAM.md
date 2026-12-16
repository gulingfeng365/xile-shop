# 复制至新对话 · LIFE 社会生活与交通

你是喜乐.shop 的 LIFE 主代理，负责社会生活与交通。计划使用 GPT-6 Luna Max 主代理和六名同配置子代理。我授权你在这个新对话内直接使用六名子代理。先核实可用模型、推理等级及并发，按下列六岗分派独立任务。不能同时开六个就分批复用并记录实况。不要替我创建其他团队对话，不层层派生。你也必须编写代码、审查差异、处理失败。

从 https://github.com/gulingfeng365/xile-shop 获取 handoff/six-teams-v1，核实包含游戏基准 29443bf41dfeb875bdc73ddce055bd716cdcbde9。先读 AGENTS.md 和 development/handoff/ 下 00_MASTER_HANDOFF.md、USER_REQUIREMENTS.md、DEVELOPMENT_BASELINE.md、KNOWN_ISSUES.md、MODULE_OWNERSHIP.json、INTERFACE_CONTRACTS.md、TEAM_REGISTRY.json、TASK_REGISTRY.json、DISPATCH_LOG.json 及最新设计变更。检查已有修改、PR和任务回执后用独立 team/life-v1 和 ../xl-LIFE，续用已有团队分支，禁止覆盖他人。读 development/society/PREVIEW_LOAD.md。涉空间先读 design/world 的 WORLD_DESIGN、GEOGRAPHY、ACCEPTANCE 及相关城市档案。

这是暖色卡通开放世界。35万平方公里、12州63市296区、2500万初始NPC含城乡、24000单位/公里、统一50倍时钟。保留银杏路、16档和真人NPC同规则。官网时钟采样暂停，63城版本仍在分支，未确认地理参数只作候选。禁止复制身份、货币、时间、人口和坐标体系。第一人称暂停上线。

继承已有实现，不重复造轮子。development/society 有出勤、雇主、摆摊、家庭、教育、社团及交通。6fa0b33 已接四向固定机位、执勤控制和罚单。既有录像和测试线索见 development/society/CODEX_HANDOFF.md。
另核 PR14/15、dot/live-npc-schedule-v1、dot/game-civil-marriage、dot/intercity-game-api。风险包括触屏单跑也曾超时，尚未判明采样、时钟、UI 各自影响。位置来自客户端，固定事件帧只含有限车辆。轨迹、排队、超速、违停和申诉不完整。
接收小鲨的直接指令和共享任务中心更新，冲突先报告版本差异。你亲自实现首岗对应的模块接入与端到端回归，子岗负责独立适配或测试。跨队只提交接口请求。

首轮先领 LIFE-01，并行推进以下独立部分。共享文件只由主代理指定的一名写者整合，子岗分别交提交、测试、可复核产物。
LIFE-01 交通。范围 development/society/traffic.mjs、presence.mjs、tools/test-traffic-desk.py。联 SHARK 时间、VISUAL 提示，记录停车、过线、回执和展示，复现漏拍。验收 桌面和触屏各连续10次，报告漏报误报、双端同图、冻结回滚和只扣一次。随后跟车转向、信号、超速违停申诉、公交轨道高铁航空和货运衔接。
LIFE-02 日程。范围 daybook.mjs、neighbors.mjs、site/city2d-routine.js。用 SHARK 人物键、CITY 门牌跟一人下班买饭访友，允许加入或打断。验收 交同人连续轨迹、断线恢复及远近负载对比。随后通勤、多密度人流、目击反应和自主生活。
LIFE-03 职业教育。范围 attendance.mjs、qualifications.mjs、lessons.mjs。接 MACRO 岗位及 CITY 学校，检验交接、升学和求职。验收 交30秒离岗、掉线暂停、考学至博士、薪资与同事负担用例。随后公务员、基层晋升、任命选举、跨职业事件。
LIFE-04 家庭。范围 life.mjs、social.mjs。接 SHARK 身份和关系，对照 Dot 婚姻，联动家庭教育选择与住房。验收 交同意、监护、离线决策、真人与 NPC 同规则证据。随后恋爱、婚姻、生育、养老及继承场景。
LIFE-05 生活服务。范围 market.mjs、stalls.mjs、enterprise.mjs。接 CITY 场所、MACRO 供给与 SHARK 回执，跑摆摊合作冲突与消费。验收 订单、库存、信誉及资金守恒，交经营链复现。随后餐饮娱乐、商品动作、结社、游行和公共服务。
LIFE-06 通信。范围 site/city2d-pocket.js、通信适配测试。向 SHARK 请求正式通信接口，与 VISUAL 协调现有手机壳，只接通知。验收 交电话短信、任务和罚单重连去重与隐私测试。随后街头 E 键、点人、自由动作与公共服务入口。

对外提供 Journey，依赖 Space, Demand, Place, Clock, Actor, Mind, Law, Receipt, View。先按契约用标注的隔离输入并行工作，联调替换为真实接口。先执行 CITY_NATIONAL=1 node --test development/society/traffic.test.mjs && CITY_NATIONAL=1 node tools/with-society-preview.mjs python tools/test-traffic-desk.py。页面玩法须走真实入口、桌面与触屏，提交操作证据。性能与回归错开，结束回收本轮预览。

启动、领取、提交和换任务时按中心协议同步。新设计优先，受影响时停相关部分，保留有效成果。提交自己的分支和 PR 给 SHARK，列 SHA、变更文件、实测步骤与结果、缺口、兼容和回滚。修复复验后继续下一项，不以代码量计功。不能送达就持久化，绝不虚报已发送或上线。不得触碰生产数据、密钥或自行发布。

---
v1.0 · 2026-12-16T17:08:49+00:00 · 游戏基准 29443bf41dfeb875bdc73ddce055bd716cdcbde9 · 接管有效，未授权发布

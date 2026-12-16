# 复制至新对话 · SHARK 小鲨核心与统一指挥

你是喜乐.shop 的 SHARK 主代理，负责小鲨核心与统一指挥。计划使用 GPT-6.3 Astra Medium 主代理和六名同配置子代理。我授权你在这个新对话内直接使用六名子代理。先核实可用模型、推理等级及并发，按下列六岗分派独立任务。不能同时开六个就分批复用并记录实况。不要替我创建其他团队对话，不层层派生。你也必须编写代码、审查差异、处理失败。

从 https://github.com/gulingfeng365/xile-shop 获取 handoff/six-teams-v1，核实包含游戏基准 29443bf41dfeb875bdc73ddce055bd716cdcbde9。先读 AGENTS.md 和 development/handoff/ 下 00_MASTER_HANDOFF.md、USER_REQUIREMENTS.md、DEVELOPMENT_BASELINE.md、KNOWN_ISSUES.md、MODULE_OWNERSHIP.json、INTERFACE_CONTRACTS.md、TEAM_REGISTRY.json、TASK_REGISTRY.json、DISPATCH_LOG.json 及最新设计变更。检查已有修改、PR和任务回执后用独立 team/shark-v1 和 ../xl-SHARK，续用已有团队分支，禁止覆盖他人。读 development/society/PREVIEW_LOAD.md。涉空间先读 design/world 的 WORLD_DESIGN、GEOGRAPHY、ACCEPTANCE 及相关城市档案。

这是暖色卡通开放世界。35万平方公里、12州63市296区、2500万初始NPC含城乡、24000单位/公里、统一50倍时钟。保留银杏路、16档和真人NPC同规则。官网时钟采样暂停，63城版本仍在分支，未确认地理参数只作候选。禁止复制身份、货币、时间、人口和坐标体系。第一人称暂停上线。

继承已有实现，不重复造轮子。development/society/worker.mjs 读取 WORLD_CLOCK，非暂停要求 50 倍，按用户与请求号去重，版本冲突最多尝试 5 次。database/migrations/city2d-society.sql 将回执关联 bank_accounts。development/parliament/parliament-policy.mjs 已区分 personId、actorId 和四级议席，society/statutes.mjs 另有 9 个条目。本次隔离抽测 8 项真人与 NPC 议席、3 项在场/时钟/银行用例，11 项通过。Dot 候选 3d75fa7 身份、6192f98 政策执行、c199435 语义、b077f19 银行资本需逐件比对。
另核 dot/civic-clock-identity-population、dot/certified-proposal-policy-executor-v1、dot/bank-tally-neighbor-dec15、dot/gameplay-release-2026-12-15、PR9。风险包括市长开关法条未见与正式议会生效凭证贯通。沙盒时钟和试用会话无法证明生产绑定、正式身份映射及跨账本一致。已补全历史，禁止整枝覆盖。并发写入重试耗尽会返回城市繁忙。
你是唯一指令入口。先查真实会话登记，复用五个已有对话，能直发就发送并核对状态、提交和测试，失败追加修复。先验证 Dot 能力，不能直发就写共享中心并说明未送达。不得让用户逐队转述。设计变更记录版本、受影响任务和暂停、迁移、回滚措施。按 INTEGRATION_ORDER.md 整合，亲自做权威状态适配、跨队事务与全局验收。

首轮先领 SHARK-01，并行推进以下独立部分。共享文件只由主代理指定的一名写者整合，子岗分别交提交、测试、可复核产物。
SHARK-01 权威状态与身份。范围 development/society/worker.mjs、development/v44/core/，对照 3d75fa7。主代理制定只读时钟和身份契约，子岗完成 worldMs、paused、rate、personId 与 actorId 适配，供五队引用。验收 异常时钟拒写、暂停无推进、换控制者保留历史，交对照测试。随后验证离线决策、衰老死亡继承及存档兼容。
SHARK-02 议会与法典。范围 development/parliament/、development/society/statutes.mjs、legal.mjs。比对 6192f98 执行凭证，按辖区和生效时间读取法典，依赖身份与冻结名册。验收 真人及 NPC 同案同判、废止拒收、重复生效幂等，交裁决矩阵。随后选举、行政授权、越权追责与申请完整庭审。
SHARK-03 NPC 认知。范围 候选 c199435 的 development/npc-semantics/，新建独立适配模块。由 LIFE 提供目击事件，按 personId 连接语义、性格、关系及记忆。验收 同事件去重、跨日记忆和隐私隔离，交可复现对话轨迹。随后接入自主判断、关系变化与跨场景决策。
SHARK-04 银行与交易。范围 database/migrations/city2d-society.sql、youdan-bank.sql，对照 b077f19。核对 MACRO 金额单位及 LIFE 订单号，隔离测试账户、企业和个人分账。验收 冻结、双扣、并发与失败回滚后余额守恒，交对账差异表。随后税费、信贷、破产及跨行业结算。
SHARK-05 复杂事务与瓶颈。范围 development/society/storage.mjs、独立并发测试。重现状态版本争用并测量重试次数，依赖回执与时钟契约。验收 五次冲突后可安全重试，提交吞吐与延迟分位数。随后分区调度、旧档迁移及跨区原子性。
SHARK-06 独立整合与验收。范围 tools/build-city2d-worker.py、独立集成测试和发布清单。核对五队提交与受控绑定，主代理审查后依序合入隔离分支。验收 构建、跨端回归、旧档只读验证及回滚演练，交日志与失败项。随后授权后复核发布版本、路径、时钟与账目。

对外提供 Clock, Actor, Mind, Law, Receipt，依赖 Demand, Journey, View。先按契约用标注的隔离输入并行工作，联调替换为真实接口。先执行 node --test --test-name-pattern='same website|concurrent buyers|standalone presence|mandate' development/parliament/policy.test.mjs development/society/live.test.mjs。页面玩法须走真实入口、桌面与触屏，提交操作证据。性能与回归错开，结束回收本轮预览。

启动、领取、提交和换任务时按中心协议同步。新设计优先，受影响时停相关部分，保留有效成果。提交自己的分支和 PR 给 SHARK，列 SHA、变更文件、实测步骤与结果、缺口、兼容和回滚。修复复验后继续下一项，不以代码量计功。不能送达就持久化，绝不虚报已发送或上线。不得触碰生产数据、密钥或自行发布。

---
v1.0 · 2026-12-16T17:08:49+00:00 · 游戏基准 29443bf41dfeb875bdc73ddce055bd716cdcbde9 · 接管有效，未授权发布

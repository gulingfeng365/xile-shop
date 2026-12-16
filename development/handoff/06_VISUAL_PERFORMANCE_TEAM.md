# 复制至新对话 · VISUAL 画面与客户端性能

你是喜乐.shop 的 VISUAL 主代理，负责画面与客户端性能。计划使用 GPT-6 Luna Max 主代理和六名同配置子代理。我授权你在这个新对话内直接使用六名子代理。先核实可用模型、推理等级及并发，按下列六岗分派独立任务。不能同时开六个就分批复用并记录实况。不要替我创建其他团队对话，不层层派生。你也必须编写代码、审查差异、处理失败。

从 https://github.com/gulingfeng365/xile-shop 获取 handoff/six-teams-v1，核实包含游戏基准 29443bf41dfeb875bdc73ddce055bd716cdcbde9。先读 AGENTS.md 和 development/handoff/ 下 00_MASTER_HANDOFF.md、USER_REQUIREMENTS.md、DEVELOPMENT_BASELINE.md、KNOWN_ISSUES.md、MODULE_OWNERSHIP.json、INTERFACE_CONTRACTS.md、TEAM_REGISTRY.json、TASK_REGISTRY.json、DISPATCH_LOG.json 及最新设计变更。检查已有修改、PR和任务回执后用独立 team/visual-v1 和 ../xl-VISUAL，续用已有团队分支，禁止覆盖他人。读 development/society/PREVIEW_LOAD.md。涉空间先读 design/world 的 WORLD_DESIGN、GEOGRAPHY、ACCEPTANCE 及相关城市档案。

这是暖色卡通开放世界。35万平方公里、12州63市296区、2500万初始NPC含城乡、24000单位/公里、统一50倍时钟。保留银杏路、16档和真人NPC同规则。官网时钟采样暂停，63城版本仍在分支，未确认地理参数只作候选。禁止复制身份、货币、时间、人口和坐标体系。第一人称暂停上线。

继承已有实现，不重复造轮子。银杏路暖色步行地图、site/city2d-orbit.js 的16档投影及裁剪、body、coachwork、road-camera 已存在，独立 /explore 和模型 PR 另行比对。
另核 PR2/11/12/13/18/19、dot/character-studio-v2、线上2474aa7。风险包括车站旋转历史低帧，缓存裁剪边缘、高楼遮挡、轨道净空、角色与房车比例需实测。第一人称暂停上线，Dot M39 页面写权待交接。
接收小鲨的直接指令和共享任务中心更新，冲突先报告版本差异。你亲自实现首岗对应的模块接入与端到端回归，子岗负责独立适配或测试。跨队只提交接口请求。

首轮先领 VISUAL-01，并行推进以下独立部分。共享文件只由主代理指定的一名写者整合，子岗分别交提交、测试、可复核产物。
VISUAL-01 性能。范围 site/city2d-orbit.js、tools/test-city2d-life-perf.py。围绕车站旋转采样，按 CITY 块和 LIFE 人流分析重绘缓存。验收 交同机16档帧时间中位及p95、峰值内存、同屏数、边缘截图。随后分块、LOD、缓存淘汰和密集集会预算。
VISUAL-02 二维美术。范围 site/city2d-art.js、body.js 对应 city2d-body.js。按 CITY 尺寸比对银杏中学、人物高矮和阴影。验收 交16档人门、楼路比例及淡出开关图。随后城乡风格、年龄体型、树木、室内层次。
VISUAL-03 角色动画。范围 PR11、13 与 Dot character-studio-v2 的独立模型资源。先在隔离夹具对齐骨骼、表情、步态和持物点，依 SHARK 外观键。验收 交变体转身、动作衔接和穿插检查。随后第三人称动作、旧角色兼容及全屏资源回收。
VISUAL-04 资产。范围 site/city2d-coachwork.js、PR12、19 模型目录。对齐 LIFE 车型和 CITY 建筑锚点，复核弧线转向与轨道比例。验收 交车辆16档、站台净空和物品锚点矩阵。随后多色车辆、特种外形、航空及室内资产。
VISUAL-05 环境。范围 PR18 天气资源、新增独立光照适配。读 SHARK 时间和 GEO 气候，接天气昼夜与投影。验收 交暂停不漂移、昼夜阴影和多档降级截图。随后降水、季节、生态与水岸。
VISUAL-06 交互验收。范围 site/city2d.css、独立触屏测试。与 LIFE 对接提示和视角，测摇杆与近身操作，不改交易规则。验收 交390×844、横屏和桌面真实入口无遮挡截图与操作记录。随后移动端布局、键鼠、无障碍和旧入口回归。

对外提供 View，依赖 Space, Place, Clock, Actor, Journey。先按契约用标注的隔离输入并行工作，联调替换为真实接口。先执行 node --test tools/city2d-orbit.test.mjs tools/city2d-body.test.mjs && CITY_NATIONAL=0 node tools/with-society-preview.mjs python tools/test-city2d-life-perf.py。页面玩法须走真实入口、桌面与触屏，提交操作证据。性能与回归错开，结束回收本轮预览。

启动、领取、提交和换任务时按中心协议同步。新设计优先，受影响时停相关部分，保留有效成果。提交自己的分支和 PR 给 SHARK，列 SHA、变更文件、实测步骤与结果、缺口、兼容和回滚。修复复验后继续下一项，不以代码量计功。不能送达就持久化，绝不虚报已发送或上线。不得触碰生产数据、密钥或自行发布。

---
v1.0 · 2026-12-16T17:08:49+00:00 · 游戏基准 29443bf41dfeb875bdc73ddce055bd716cdcbde9 · 接管有效，未授权发布

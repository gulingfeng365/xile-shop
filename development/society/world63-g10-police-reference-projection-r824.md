# #1129：本人案卷及公开警员子投影的合法既有引用校验（R824）

历史 #1129 仅独立未挂载 helper（本不应整包上线）。R824 实际 `uh` 已有旧本人警员子投影，会剥除 raw vitals/私有对象但仍直接接纳未知字符串 `raw.id`、外层 `leadId`，且数组无界、坐标可不完整。实际公开 `armoryView(s)` 的警员子数组又直接接纳 raw id、raw 状态及角色值，故只修“本人”会留下另一条泄露路径。已在原函数用合成数据重新出现旧问题：畸形字段或其它角色的引用、raw health对象和角色字符串进入两个输出。本改动不是新增案卷或行为，限定这两个只读 child projections。

## 合同

- 原正式代码 `ensurePoliceUnits(s,p,actor,spot)` 只生成与该实际 owner key 及数组原 index 对应的 `police-<owner>-<slot>`；lead 使用实际 owner 的 `police-lead-<owner>`。现有地图依赖这些已合法公开的引用来保持显示/交互连续性。本人 view 只从原已经登录的 view 调用的 UID 传入判断（不是客户端传来的 UID 或 case 字段）；公开 view 仅使用原服务端 `people` 条目拥有者，不信 child 自称或 raw id。
- 确切适配原现有引用及真实原 index。外来、畸形、重复错slot、缺 owner、缺一坐标、超128数组或异常 child 被过滤；不把 raw identity、proof、任意 status/role 或私有对象退回。外层可见 leadId 只保留已经存在且符合自己真实 owner 的原值；旧 lead 合法 outer 引用而 child 尚无 id 时维持旧本人不新增 id、旧公开 fallback 完全同值。
- 公开状态沿用原只读 combatSnapshot，但只接收原公开 health/shield/injury/down/恢复摘要的有界数字和枚举；异常值不作为 raw 对象传出，合法原值不变。公开场景 room 必须是现有有效格式的字符串、车型标记双坐标有效。本人和公开 view 相同严格引用校验，原有合法角色 enum、引用、场景与原样值保留。
- 这**不是匿名标识工程**：现有合法公开业务/显示引用本来含 owner key；不新增标记、不扩大角色权限、不替换查找或 gameplay 目标，不声称已经消除所有公开身份关联。#1114/#1137 的独立匿名显示标识、事件身份前置和其他案卷外层隐私仍需另行设计核对。只动两个现有输出，原本人案卷其他字段和业务状态保留。
- 没有正式案件/角色、位置、记录、实物装备、权限、资产、时钟、数据库结构或动作写入。没有访问任何真实单角色或真实案件数据。

## 实际 R824 精确制品

active 0385bca5-bcde-443d-92c6-abc492d0754f，deployment 562b0d38-aa62-422d-92a1-38691ac95832，原 main 8b29916355a325790730dd9fb6e7c9dcbfac0e20ba7fdff25e85e7a6a6142337。只读内存候选 main a3e539b9ced4079cca0325dfca8781e1437ee115f827f53de1365680595d356f：3个唯一精确锚（原 `uh`、其同会话调用、公开投影循环），其余36模块、全部267个 gzip public asset 值不动，整包逆回逐字。源变更仅候选 helper 与两个共享文件的精确源码适配工具，不直接编辑团队共享 model/armory.js。当前Git model/armory原 blob 和源码候选SHA见 proof；实包与源码都做严格正逆。

## 实际测试 / 待验证

Node原生 SQLite + 原R824精确packed view函数 + 当前真实 sceneCondition/inCustody 源与**纯合成**角色/SQLite。5/5 PASS：正例合法本人和他人公开引用、旧 lead fallback 逐字段等于旧源；负例旧两个视图确实显示了合成外来引用/任意值，候选均拒，保留合法正常 slot，私有 marker 不入两个子视图；畸形/超限/缺 caller/坐标/room 等检查；原世界存档逐字相同；原 model/armory Git blob 适配后的源码与实包输出一致，原新源码 native语法通过2/2。正式写入0，未做官网或实际正式私有数据读取。

复现：仅临时工作目录，复制 packed 工具为 compose.mjs、source 工具为 compose-source.mjs、helper 为 helper.mjs、native fixture 为 native.test.mjs；从精确原Git blobs拷贝 model-original.mjs、armory-original.mjs、scene.mjs (player-scene-condition.mjs) 和 law.mjs (site/city2d-law.js)。运行 `node --test native.test.mjs`；只在本地生成 model-candidate.mjs/armory-candidate.mjs，再 `node --check` 两候选。测试没有生产凭据或数据；现有正式 source 共享文件必须统一负责人精确新 pin 后处理，不能直接整包覆盖。

正式发布由统一队列，实际父 main 若变化须再核唯一锚、全部资源和逆回。官网验收仅普通专用角色合法已有案卷读取/正常界面，不制造新正式案件或攻击。#1129 剩余新匿名显示标识等设计前置不因本修复而宣称完成，历史源关闭需另行判断。

# R894 独立原目标 QA2 原子复核门禁候选

站长北京时间 2026-12-29 13:02 明确专项批准。#29/#32 仅原已批准专号、原角色/代际、原同点NPC。R893 官网实测 403 已确认是 L1 原动作格式门禁缺失新原子操作；L2 真实 owner 已在当前 R894 保留。

只修改既有 `xlrt-qa-formal-write-gate.mjs` 单模块：保留原 origin、POST、map、身份、非管理员、角色状态、CID、代际、epoch、最新 topology 检查；新增仅 `reverify-npc`，精确4字段/UUID、原 scope ordinal、expectedSeq 必须数字18、新原子原地复核既有 flag 必须开启，正式现有原 scope 文本 SHA256 必须匹配；未来改 scope/其他人、目标、序列均不得沿用此新入口。旧起点/走路/居民加入/问候等动作在 L1 保持原授权语义。L2 原 2秒、实际同点、当前角色/成员、C38、原真实时间、不可变回执及三语句原子提交的全部守卫逐字保留；不新增路由/绑定/表/写权限、不改变原迁移、不假造到场、也不把旧问候作为新操作成功。相同请求已提交后只允许原 owner 读回；新请求不能再次迁移已复核 NPC。

只读 `composeR894OriginalAtomicGate` 固定现役版本和 62模块各SHA、271资产、85绑定完整结构哈希、原 scope/flag；只有门禁模块由4faf515b…变为92d83bc6…，可逆检查，主包和 L2 完全不改，不在 composer 内部署。源文件 `original-gate.mjs.txt` 是非执行归档。生产 scope 不包含在仓库。

实际 Native Node24.24.0 + SQLite :memory: 34/34 通过：原门禁真实403、新 gate→原原子 L2 实际三语句、角色18→19/NPC0→1、坐标不变、同请求重放0写、换requestId不重复、24类输入/身份/授权拒绝，旧动作等价、同外路由 neutral、2100ms延迟和成员竞争全部回滚、实际当前seq变更拒绝。复用 #1605 原始 DDL fixture/未变 L2/owner，测试使用合成角色/地点/批准，不进行任何正式写操作。

运行：`node development/release-envelopes/r894-qa2-original-atomic-gate/test.mjs`。所需旧 #1605 已归档同目录层。

仍需主代理按统一发布队列、实际范围/回退点、正式版本验证及仅该 QA2 原目标官网正常按钮验收。发布后只允许这一次原操作。成功必须从正式 D1 核对原 player 18→19/NPC0→1、原点坐标不变、原真实2s内 hold 和意图/回执；无正式验收不可报成功。若拒绝或 scope/序列变化，停止，不再重复提交，不改其他守卫或数据。

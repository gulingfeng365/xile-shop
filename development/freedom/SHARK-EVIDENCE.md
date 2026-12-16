# XL-FREEDOM-01 · 第一批 SHARK 隔离实现

只在 `SOCIETY=sandbox` 并显式设置 `SOCIETY_WORLD_EVENTS=isolated` 时采集，现有请求仍使用同一登录与账本。购买、入职、离职在已提交的同一状态/回执事务内产生私人事件；查询不会把演员 UID 或内部回执来源泄露给其他人。事件序号、因果深度、反重放和回滚已测。中继暂限 512 条，直到有可靠归档才可扩容：满载拒绝而不是删除历史，不把它当作长期账本或公开新闻。无生产接线。

关系使用原 Mind 回执，增加单向熟悉、好感、信任、尊重、可靠性，维持旧交情值；原授权边界不变，当前只接明确对话。宏观就业信号只读已观测规模足够的同期间群体，仅输出区间；候选值不冒充观察，不披露个人信息、人数或工资。生产 LIFE 观测源尚未贯通。

实际验收：`node --test development/freedom/{shark,macro,mind}/*.test.mjs development/npc-semantics/mind.test.mjs development/society/live.test.mjs development/parliament/policy.test.mjs` 共 43/43，含合成会话调用真实 HTTP Worker 购买入口；集成 JS 构建并语法检查通过。未测试实体移动端，也未启用任何正式功能。回退隔离分支即可，无需迁移生产数据。

# 正式泳资课程：发布前私有配置档（目前 HOLD）

这是离线审查资料，不是站点开关、发布工作流、课程授权或真实签发机制。当前 `world63-swim-predeploy.hold.json` 的课程、签发人授权、正式位置/事务来源全部为 `null`。项目方补齐真实游戏内课的登记与签发许可后，**草稿仍不等于批准**。不要将登录密钥、账号资料、会话或部署令牌填进文件。

- `world63-swim-predeploy.schema.json` 严格限制字段：b15 已核的湖岸图幅、R139 已归档可回退产物、真实玩家游戏内课程、同审批引用的签发授权、单事务/私读/撤销/现场位置证据。调换 runtime tile 与全国地块编号会被拒，未知字段（包括任何新站点开关）被拒；测试或隔离来源也被拒。
- `world63-swim-predeploy-check.mjs` 从同一 schema 检查结构。只填元数据不能让本机或生产开启；无现场时钟和独立项目审批核验时为 `HOLD`。接口支持由另一个已授权的私有审核流程核实审批、课程、签发权、现场、原子事务和回退；即使核对齐全，结果最多是 `REVIEW_READY`。任何输出都不授予发证权。
- 关闭/回退是**私有的离线动作草稿**。关闭命令输出一份去掉发证授权与现场/事务引用的新 HOLD 档；不覆盖原文件、不调用站点。回退命令返回 R139 已核的回退制品、先撤销课程登记再由授权发布负责人复核当前生产版本/互斥队列的次序，只恢复制品，不回滚玩家档案、资产、课程记录或账本。没有站点按钮或部署命令；真正停止和回退仍走现有授权，不由该脚本执行。

    node development/society/world63-swim-predeploy-check.mjs --check development/society/world63-swim-predeploy.hold.json
    node development/society/world63-swim-predeploy-check.mjs --close /path/to/review-draft.json
    node development/society/world63-swim-predeploy-check.mjs --rollback-plan /path/to/review-draft.json
    node --test development/society/world63-swim-predeploy-check.test.mjs

正式仍缺项目方真实课程、合法签发人、正式当前位置来源与原子写入绑定。在提供并批准前，不注册、不发布、不操作生产。

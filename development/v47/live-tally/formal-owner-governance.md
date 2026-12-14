# 正式游戏选举的站长控制

本分支不部署生产、不创建正式场次，也不填入人为签名。现有议会与总统私有 Worker 新增 ownerAction；采用原站长 UID 及仍有效的站内会话，部署前先执行 formal-contest-owner-controls.sql，再显式设置 XILE_FORMAL_OWNER_CONTROLS=1。上游只允许同源站长 POST；请求体为 {kind, contestId, expectedRevision, action, nonce}，不得接受客户端提供的 ownerUid。

- 取消：保留场次及原始选票，禁止后续收票；公开返回 canceled、不给有效结果。
- 删除：公开查不到场次；保留底层投票、签名和操作追踪。可在未取消状态直接删除，或取消后再删除。
- 两个收票入口在 SQLite 事务内由触发器阻止竞争写入。真正的删除不等于归档，也不物理改写历史。
- formal-game-result-target.mjs 是只读试算；按已签选项、登记上限及真实玩家票计算需要配置的 NPC 票。结果配置尚未接入站长表单、持久化或认证结果发布；原票不应被覆盖。仍需在正式发布链使用服务器冻结的材料及明确结果来源。

SQLite 运行：python3 development/v47/live-tally/formal-contest-owner-controls.test.py。上线还要把两个私有 Operations 服务绑定到经过认证的 Assembly 站长页面，接好两种场次的发布服务与真实签名材料，再检查公开 canceled 显示及删除后详情 404。未验证端到端生产。

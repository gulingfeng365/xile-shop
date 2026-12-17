# 个人游戏案件与违规记录

正式地图 → 城市生活 → 我的 → 读取个人记录。本人可以核对最近十二条已写入角色存档的游戏违规和程序记录；例如记录了违例、现有行政处置、上一次法院复核是否维持原判。列表只是本人的记录摘要，不是通过普通事件自动推断的判决；没有声称召集警方、派车或新增处罚功能。仅当已有游戏历和共用时钟能换算时显示日期，缺少锚点只显示结果。

只读，复用现有会话和个人记录 GET。不给浏览器额外指定账号或人物的能力；不公开原始案卷、私人证人、位置、装备明细及内部标识。不创建角色、写回处置状态、结账、推进时钟或触发死亡。

定向验收：`CITY_NATIONAL=1 node --test development/society/world63-personal-journal.test.mjs development/society/world63-personal-journal-ui.test.mjs development/society/world63-official-pay-evidence.test.mjs`。正式形状 SQLite 的分片存档与旧内嵌存档均验证，另测相邻两账号、未登录、过期会话、任意 actor 参数、未知类别、缓存禁止、展示截止及本地前台读取消。回滚只需恢复同版本前后端代码，无迁移。

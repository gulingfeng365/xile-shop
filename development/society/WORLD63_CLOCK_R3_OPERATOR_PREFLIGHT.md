# 现役 R3 双相时钟既有控制预检（未接入生产）

仅针对现有专用 WORLD_CLOCK 服务和 D1 正规 append-only 控制。原公开 clock HTTP 入口只支持 GET；本候选没有 HTTP 写入口、没有管理员权限变更、没有自动触发和生产绑定。仅供已确认站长、明确操作授权后的原合法运维路径使用；不用于游戏内玩家或自动化模型。未获授权不得执行正式写。

## 步骤

1. 确认站长要的是整个正式双相时钟停止还是仅暂停结算。后者无需写本表；如果只是调整显示日历，也不使用本表。
2. 当前服务绑定、专用数据库和控制表与实际现役版本一致才继续。以只读 preflight 读取 exact revision、run_num、paused、world_twice、motion_ms、server_ms、原历史计数；不使用陈旧数据。确认 current rational=1 且预期动作和状态匹配。核对站长授权与 actor，不将任意请求的 UID 当作权限来源。
3. 在独立安全储存位置备份现役 clock 数据库控制表及历史，记录可验证的备份标识、实际修订号、原时钟样本、原历史计数和备份校验；不上传实际 actor_uid 或其他私有数据至仓库。备份失败则停止。将回退设计为新合法 append-only 反向转换，而不是覆盖已经存在的历史；确需灾难恢复时另行审查。
4. 若明确批准，原正规授权操作者使用 `r3TransitionSql` 与 `prepareR3TransitionParams`（exact revision、run_num、合法已验证 actor、唯一 request ID）以一个 D1 语句执行；它依赖现有 R3 触发器检查前态、双相真实经过时间及锚点。不由本模块执行写入。过期/不匹配零行视为失败；SQL 异常停止，不自动重试。任何不确定结果先按相同 request id 核实精确回执。
5. `readR3TransitionConfirmation` 验证原持久控制回执和当前公式；另用现有公开时钟 GET 独立复核相位、rate 与 paused 状态。若当前修订已再变化，只确认此前回执，不宣称当前已冻结。暂停时两相在后续独立读中应保持完全一致；恢复时两相从原暂停锚点续增，不计算暂停期间的真实经过。
6. 不修改显示日历映射、正式处理游标、已结算回执或钱包。正式结算暂停、相位暂停、日历回拨各属不同操作。暂停期间仍应遵守既有 actual activity 就绪守卫。

## 源码复核

确认回执时沿用原操作已核实的 actorUid、requestId、修订号、动作及速率。当前修订还须匹配服务端时间锚点。查询不返回操作者标识。缺项、身份不符或不可安全递增的修订号均停止。此版本只做静态检查，新增断言未执行，未操作正式时钟。

## 原提交 7013a51a 留存的历史证据

`MINIFLARE_PACKAGE=<miniflare dist entry> node --test development/society/world63-clock-r3-operator-preflight-native.test.mjs` 1/1通过（约11秒）。测试使用现役 R3 SQL schema 及依赖表、视图、8个 R3 守卫/保留触发器的隔离复制，合成身份/原点，真实 Workerd D1。实际原合法 activate → pause → resume，陈旧请求零写，错误锚点拒绝，旧时钟路径 fenced，原历史拒绝改删，暂停两相不动，恢复忽略冻结间隔且 rate 仍为1.5，历史前态回执存在但不会冒充当前状态。真实生产数据未复制、未备份/写入、未调用站长账号。正式现场备份与正式验证需实际执行后才能标已完成。

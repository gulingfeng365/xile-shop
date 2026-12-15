# 多运营商 SIM 后端候选

原生产 `identity.mjs` SHA256 `5626a87b1b895516aa2e4f0ec9cb634d0c6e3b803055da88a2f5447f8b313d56`（保留当期 SMS 同意费用保护），候选 `6ea4ca2aa7c14f76c3770527b597ab199088fe776e2fc82e51362f1fc55ff39c`。只向 Accounts D1 加 `multi-carrier-sim-registry.sql` 的新表、新视图及触发器，无旧事件改写或种子。原四绑定、精确路由和普通电信业务保持原样；迁移成功后比对生产源码仍在 baseline 再部署，需执行游客 401、原业务 401 和新表零操作校验。不要操作任何真实玩家。

SIM 请求必填 `carrierId`（federal/huacheng/xielian），身份证接口不变。一个玩家每运营商最多一张可重新启用的卡，多运营商同时使用登记状态；卡 ID 形如 SIM- 加 32 字节十六进制字符，号码和发卡归属一旦建立不更新。原活动 G-UID 在当前明确运营商选项存在时只登记到一个运营商，新账号的第一张沿用该号码。其他运营商的号码为 G-F-UID、G-H-UID、G-X-UID，标明暂不接旧通话/短信路由。旧号码无明确运营商时先由玩家通过营业厅确认；不凭空选运营商。registry 保留各卡历史，普通玩家只能读取自己的 simCards，站长可凭本人的账户会话逐运营商操作。只撤销选中的运营商，不能动其他号码或历史。只有本场受影响的旧 G-UID 投影影响既有通信；它不会静默转给另一运营商。

数据库跨模块：只读状态视图 `xile_telecom_sim_status(sim_id,user_id,carrier_id,phone_number,legacy_routing,assigned_at,source,active)`；既有 `xile_telecom_carrier_choice` 只是偏好，不可当作已发卡列表；多卡的实体余额、按所选号码入账及实际收发/通话为分别交付项。当前只有 legacy_routing=1 的**有效**卡可以走线上旧号码路由，严禁默认代发其他卡。在旧公开版 SIM 之前返回的新卡状态未多卡上屏，App 可从自身 telecom GET 的 simCards 使用此状态。

运行 `node multi-carrier-sim.test.mjs`（Node 24）。隔离真实 Worker 和 SQLite 执行 60+ 校验，包括 3 家同时有效、稳定号码和 SIM ID、分别取消与修复、原路由/记录、自己和普通管理员、发卡失败不误伤其他号码、费率保护片段原样。没有触发生产写入。

# 站长证件管理：独立发布候选

基于生产 `xile-civic-identity-program/identity.mjs` 29,752 字符完整源。先读取线上完整原模块并比较 baseline SHA-256；重新构建可能包含无关变更时停止，不覆盖。现有四绑定严格保留（XILE_CIVIC_IDENTITY_NUMBERS, XILE_DB, XILE_OWNER_UID, XILE_WORLD_DB）。不改现有注册、`/api/telecom`、运营商、账号工具或资产路由。

1. 执行 Accounts D1 的附加 SQL（先确认五项预存表：player_uids, users, telecom_profiles/sms/calls），逐条执行表、索引、视图和完整 trigger。没有种子和真实申请。迁移保留所有原表和数据。即时兼容现有运营商查询 sim_at 的实现。
2. 发布本目录 `identity.mjs` 至原 Worker，显式按线上设置恢复四绑定。正式的现存 Worker 路由只精确匹配 `/api/telecom`，**必须另外添加** `xn--fjqs1p.shop/api/telecom/admin-credentials` 至同一 Worker，不改 wildcard 或运营商路由。
3. 用匿名 GET、无会话 POST 或错误来源验证 405/401/403，正常 telecom/原登录依旧可读。不尝试真实玩家的任何签发/撤销。完成验证再启用站长邮箱入口。
4. 已有管理操作后，不可回滚至完全不识别凭证覆盖层的旧代码；停用新增路由或后台入口时保留凭证视图的游戏端使用门。禁止清除审计事件以回滚。

POST JSON: `{action:'issue'|'revoke',kind:'identity'|'sim',uid:'<decimal public UID>',reason:'...',requestId:'<UUID>'}`。操作对象使用公开 UID，允许站长操作本人证件，不改变登录或管理员资格。普通管理员和无会话均不能写。重复相同请求返回 `replayed:true`；不同操作复用请求 ID 返回 409。成功 `{ok:true,uid,kind,state:'issued'|'revoked',changed,replayed}` 的 state 是读回的当前状态。

身份证/手机卡独立；正常申领手机卡仍要求有效身份证，站长可单独强制签发；撤销身份证不连带停用手机卡。撤销 SIM 阻止新短信/拨号/接听，并正常结束仍未结束的通话；不会删消息、通话或身份记录。重新签发恢复同一手机号和已分配身份证号。自助入口不能解除站长撤销。每人身份编号、UID/CID、历史选票、钱包和邮箱均不改写。

隔离测试：`node telecom-admin-credentials.test.mjs`（Node 24）。置信边界：真实生产只有只读 Baseline、路由和表结构，无用户数据写入，无 live deploy。

Baseline SHA-256: `d32a957a177b13a7e32e3459901ebc4882467e3ca138dbd7882446d9eb93eeca`. Candidate SHA-256: `1208f47f08526de883cb78dda300a0c91db037583c71ab850f21d9d6712bd60c`.

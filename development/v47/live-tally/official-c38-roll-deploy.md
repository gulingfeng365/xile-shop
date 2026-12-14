# 全国公投正式名册：私有分片接入
这里没有公开 URL，也不会产生草案、选票、票箱或发布动作。只对站主已经授权的真实草案开放内部 RPC；缺正式世界起始回执、覆盖证明、获准画像或锁定种子的任一项均拒绝。不要拿静态目录、合成数据或空表代替。

## 绑定和部署
1. 取这一提交，使用与官网兼容版同源、已签名 C38 模块的 `site/_worker.js` 执行 `node development/v47/live-tally/official-c38-roll-build.mjs`。输出的 module SHA 和总包摘要用于校验版本。在正式选务 D1（不是 World、账户或 preview）仅迁移 `official-c38-roll-journal.sql`，保留现有正式草案、名册、选票。
2. 同一个构建产物分别部署为 `xile-private-c38-roll-preparation` 和 `xile-private-c38-roll-audit`。都关闭 workers.dev、preview URL 和外部路由；默认 HTTP 与每个命名入口的 HTTP 都拒绝。兼容部署从禁用默认配置开始。
3. 两端公共绑定：真实 `XILE_WORLD_DB`、真实 `XILE_ELECTION_DB`、`XILE_OWNER_DRAFT_READ`（owner drafts 工作者的 `C38DraftReader`）、`XILE_C38_WORLD_EXPORT`（正式 World export 私有默认入口）；`XILE_OWNER_UID`、`XILE_C38_CUSTODY_PINS`、`XILE_C38_TRUST_ROOT`、`XILE_C38_SNAPSHOT_PINS`、`XILE_C38_ORIGIN_KID`、`XILE_C38_ORIGIN_PUB`、`XILE_C38_UNIQUENESS_PUB` 从已批准生产配置填入，严禁共享角色公钥。不要挂账户 D1、审批私钥或计票密钥。
4. prep: `XILE_C38_ROLL_ROLE=prep`，仅它绑定 `XILE_C38_ENTROPY_VAULT_HEX`（与获准的实际 NPC 票箱工作流共用原 AES-256 密钥，不替换已锁种子），`XILE_C38_ROLL_AUDIT` 绑定 audit 的 `C38RollAudit` 命名入口。audit: `XILE_C38_ROLL_ROLE=audit`，仅它持有匹配审计公钥的 `XILE_C38_UNIQUENESS_ED25519_PKCS8`（Ed25519，48 字节 PKCS#8 hex，中间工具/日志不得获取）。两角色都有 `ENVIRONMENT=production`、`XILE_C38_ROLL_MODE=enabled` 才允许调用；CPU 和调用控制每次一片、租约最长两分钟、每片最多两次申请。不要批量并發为同一草案调用，不做隔离或压力实验。
5. 站主审批通过 `C38ReadOnlyRollEvidence.readPendingPackage(id)`、`readPrivatePackage(root)`、`readUniquenessCertificate(id,root)` 获取真实只读证据；计票服务只需绑定 `XILE_C38_ROLL_EVIDENCE` 到同一 named entrypoint，在其独立 sealed 访问门后读正式冻结包。读取入口无推进或签字能力。没有现存草案时，只可调用 `C38ReadOnlyRollEvidence.readiness()` 核对这六张 schema 和已验签 world 起始；不代表有正式名册，更不代表已开放投票。

## 受控流程
从真实草案 ID 调用 `C38RollPreparation.freeze(id)` 写入冻结边界及签名的覆盖证明。冻结后须另有从同一世界冻结点导出的正式双角色签名 NPC 画像和语义批准，画像签署不由这个模块自动代签；未就绪时停止。具备该签名后，同一私有驱动重复调 `advance(id)` 每次审一个 50,000 规模分片，租约失败只报告忙/停止，每片核验所有身份的严格数值顺序（含非选民），整套顺序、所有签名和总量完全验证后生成唯一性证明并正式封存名册包。固定的快照期限必须晚于草案预设关闭时点。资产、票箱、公投批准及发布不经过这些入口；获准辖区的分站矩阵仍由独立签名来源提供。

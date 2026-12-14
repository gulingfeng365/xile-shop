# V3 私有生产接线候选：正式新场、独立角色与实际封票

本提交无自动签发、无公开路由、无生产 D1 写入。它补齐候选接线和本地测试，不把任何历史投射审计、倒排时间或旧计划当作新的正式选举。未装真实 V3 角色和所有者扩展之前，方法失败关闭。

## 已核对实际生产来源

- `xile-private-c38-owner-drafts` 的私有 `C38DraftReader.readBoundDraft(id)` 是站长原表单产生的预备记录；绑定标题、真实 UTC、玩家名册和世界锚。它刻意要求 `civic_publications` 的隔离/登记行，并在正式封条 `xile_ref_publication_seal` 存在后不再返回预备阶段。保留此分离：本候选修正 V3 SQL 的预备条件为“有隔离行、无正式封条”，没有改任何 V1/V2 SQL 或 Worker。
- `xile-private-c38-roll-preparation` 的私有 `C38ReadOnlyRollEvidence` 提供 `readPendingPackage`、`readPrivatePackage`、`readUniquenessCertificate`。准备阶段核对全部三个指针；公告/关票后不再要求草案和 pending reader 仍有效，而读取内容摘要固定的同场包及独立唯一性签章。私有 D1 使用 `xile_ref_national_drafts`、`xile_ref_national_fences`、`xile_ref_national_packages`、`xile_ref_npc_v2_authority` 及原有公告和撤销记录。部署代码复验同场 ID、资格冻结根、签过的居民/玩家计数不允许复用为另一场。
- `createPrimaryOwnerGrantReaderV2` ＋ `createOfficialOwnerCustodyV2.readVerifiedRelease(id)` 用既有生产 D1 和目录内三个托管服务（`XILE_CUSTODY_CERTIFIER`、`XILE_CUSTODY_PLAYER`、`XILE_CUSTODY_POLITICAL_NPC`）核对确切站长授权。现有 `official-owner-vetted-source.mjs` 把 1,024 站 V2 policy 和 directoryRoot 签入 `approvalPin`；所以 **旧基础签章本身不是 V3 授权**。V3 模式扩展由同一个经过认证的站长发起动作签入：确切新 ID、基础 owner release digest、V3 目录根和交叉根、同场名册、UTC 开闭时间、独立角色域配置摘要和私有议题摘要。无需把旧签章改写成 V3，也无需决定用户还没指定的新场议题或时间。
- 正式公告来自原 C38 私有封条及私有选务行的同一场次、registry、commitment、人数与世界时钟锚。投票截止前使用真实 UTC 观察。既有 `xile_new_referendum.closed_by_ms` 只能证明游戏时钟上的确已关票；独立的 V3 `readV3WallClose(id)` 必须另行核验相同 registry/commitment/planDigest、绝对 UTC 开闭时间、线上关票根、NPC 参与根及 UTC 关票签章，两种时钟证据不能相互代用。

本轮 Cloudflare 只读检查：正式 D1 没有未来公投时窗；同时没有任何已获站主真实授权、具有完整同场签章名册并且尚未开放的 C38 候选。发现的是 `xile_station_v3_reference_part` 历史投射审计表，而非新场 V3 live evidence/owner mode 数据。没有读取、导出或打印任何真实密钥。

## 私有入口与精准绑定

- 候选 `official-c38-station-role-v3-worker.mjs` 的 `C38V3StationRole` 是独立内部 **binding entrypoint**，其 HTTP 始终返回 403。保留线上 `C38CrosswalkSigner` 原 V2 `attest(id)` 不变。V3 角色只接收单个真实新 ID：`attestCrosswalk(id)`、`attestStationPlan(id)`、`attestPartitions(id)`。不允许客户端递交待签字节、投影根、计划或身份；角色自己读合法链证、生成固定域消息、验回签名并重新核对未开票与未撤销。
- 现有 `xile-private-c38-station-directory` 与 `xile-private-c38-station-roll-witness` 各自握有自己的 `C38_CROSSWALK_PRIVATE_KEY`。若保留这两把独立密钥，显式配置新 `XILE_C38_V3_STATION_CONTROL=verified-owner-v3-live-release-only/1` 及 `XILE_C38_V3_STATION_ROLE_SCOPE`（两角色与已部署 V2 公钥/ID 匹配，同时各自的独立保管 ID、UTC 启用/过期、撤销时刻）；owner 扩展签署这个角色范围的摘要。只有所有这些核验通过才在原角色 Worker 内把既有 PKCS8 绑定导入为不可导出的 Ed25519 CryptoKey；不迁移密钥，不允许把两角色归给一个保管主体。
- 复用现有 `XILE_OWNER_DRAFT_READ` → `C38DraftReader`、`XILE_C38_ROLL_EVIDENCE` → `C38ReadOnlyRollEvidence` 与三路托管 bindings，以及已配置的公开信任 pin。候选新增以下服务器专用 bindings：
  - `XILE_C38_V3_OWNER_EXTENSION_READ.readOwnerV3Extension(id)`：`C38V3OwnerExtensionRead` 对 `official-c38-v3-owner-extension.sql` 的主库只读入口。没有新增授权记录时返回 null；写入只能由未来经过认证的实际站长流程。
  - `XILE_C38_V3_WALL_CLOSURE_READ.readV3WallClose(id)`：独立墙钟关票收据核验；不能由当前职责/时间或公开票数推导。
  - `XILE_C38_V3_ISSUE_POLICY_READ.readPrivateIssuePolicy(id,pin)`：私有议题/种子/选项来源，与站长扩展中摘要相符。公开前台不接这个 binding。
  - `XILE_C38_V3_INDEX_REVIEW.readIndependentlyVerifiedIndexCandidate(id,pin)`：每个独立角色审查新冻结计划，站登记和每站根已核对后才称 verified。
  - `XILE_C38_V3_PROJECTION_SELECTION.readCandidateRoot(binding)`：从私有新场服务取完整投影的候选根和同场 pin，不接受旧历史对照工具行。随后签名 Worker 本地再核对原始 500 分片各站证据。
- 候选没有接真实生产 signer 或 writer；后续须仅在新场已指定并获合法授权后装载这些 private bindings，再为该场按次序验证交叉、名册和分片三类签名。已发布和关票后必须使用独立读者，不重新启动资格投影或角色签名。

## 验证与回滚

5 组本地实际形状的 SQLite＋测试 Ed25519 用例通过：隔离行不是公开；真实墙钟封票证据不可伪造；不带 V3 扩展的基础 owner V2 release、历史 ID、错误角色授权和重复保管人一律拒绝；三种签名域互斥；不接受调用方字节；owner 扩展冻结后只读。另有 4 组现有 V3 签章和计票凭证测试按修正的隔离模型全部通过。Worker ES 模块语法已核查，未加载生产私钥。停用新 entrypoint/bindings 即回滚，不删除历史记录或旧路线。

# 私有选举服务上线路径

Assembly 保留原有八个绑定，新增服务绑定（拟用服务名不是生产既存 Worker）：
- XILE_CHAMBER_OPERATIONS → xile-private-chamber-election-operations / ChamberElectionOperations
- XILE_PRESIDENTIAL_OPERATIONS → xile-private-presidential-election-operations / PresidentialElectionOperations

两 Worker 都无公开路由，fetch 404。WORLD 绑定同一 World D1，XILE_OWNER_UID 与现有 Assembly OWNER_UID 一致；在对应授权凭据和已签制品验证完成后才启用 XILE_CHAMBER_ENABLED / XILE_PRESIDENTIAL_ENABLED；执行目录、提名、选票、总统、站点和本分支控制迁移后才启用 XILE_FORMAL_OWNER_CONTROLS。Wrangler 从各 main 的相对导入构建，不应上传只有入口文件的单模块。

议会必需：CHAMBER_PRINCIPALS 验证有效游戏会话和已验证 NPC 队列，CHAMBER_SIGNED_DATA 提供已审签名册、名册成员与政党归属、签名正式候选制品、发布 pin、固定提案、公共政区与投票站验证；CHAMBER_POLICY_JSON、CHAMBER_MAP_APPROVAL_KEYS_JSON、CHAMBER_SLATE_KEYS_JSON，彼此独立的 32 字节 CHAMBER_ACTOR_TAG_SECRET、CHAMBER_VOTING_TAG_SECRET、CHAMBER_MEMBER_TAG_SECRET。混合投票再需 CHAMBER_SIGNED_NPC_QUEUE 和 CHAMBER_NPC_PARTY_KEYS_JSON。站长审核是唯一人工判断；技术验签不可假装成另一位审查人。

总统必需：PRESIDENTIAL_PRINCIPALS、PRESIDENTIAL_SIGNED_DATA 提供有效游戏会话、逐成员验签和签名选票文件；PRESIDENTIAL_BALLOT_KEYS_JSON。混合投票再需 PRESIDENTIAL_SIGNED_NPC_QUEUE、PRESIDENTIAL_NPC_PARTY_KEYS_JSON。现有私人草案身份搜索 Worker 不提供这些 RPC；公开政区规划服务也不是签名发布服务。

apply: import addFormalOwnerLifecycle from the named export in patch-assembly-owner-lifecycle.mjs; pass the current exact production Assembly source. Patch compiles in owner lifecycle UI only and bumps only that asset version. POST reuses same-origin valid owner-session route; no direct public Worker exposure, no approval by proxy, no new fake election. Showing a draft or approved map does not make it an open contest.

Production observation at this branch: the Assembly worker had neither operations binding, and Workers listing contained no chamber/presidential operations Worker. Formal territory versions, signed candidate slates and sealed official contests must be independently confirmed before any launch.

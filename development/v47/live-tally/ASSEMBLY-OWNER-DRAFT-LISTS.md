# 站长 · 分级分区名单草案（不生效）

这是现行 `xile-assembly-structure` 已上线草案功能的窄更新；不新增页面或公共 API，不改 /elections、公投、已签发名册、正式候选、投票箱或任期。它在原联邦议会草案页面内增加“分级分区名单草案”：选定已有父草案后，按联邦/州/市/区与具体规划政区分别编辑、保存和追溯私有名单版本。草案不会变成正式提名。

- 政党严格限定民主联盟党、社会民主党、保守党；每级每区分别勾选并准备名单。独立候选名单另存。同一身份编号不能同时放在本区两类名单、重复出现或归入两个政党。
- 引用现有玩家填写公开游戏 UID（裸数字或 `UID:` 前缀）；后台核实准确存在的 Accounts UIDs，并注明“身份引用存在，参选资格未核验”。不支持凭姓名虚构人物、按人数造候选或从旧公投推定资格。只有连接了独立可信 NPC 身份核实服务，才可接受存在的 `PN` 引用；默认拒绝并不写入。仅可通过各级独立正式签发流程核验资格。
- 依照 `xile-published-territory-plan` 返回的实际公开规划版本和层级/父子关系选择政区。目录仍未生效，保存不构成生效或授权。若规划改版，已存版本保留且须选择当前版才能继续。
- 回执幂等，旧版本并发不覆盖。只有已登录站长账号可查看、保存，普通管理员和匿名照旧看不到私有名单控件。

## 启用步骤

1. 向同一 World D1 只应用 `assembly-owner-draft-lists.sql`。它依赖已部署 `assembly-owner-draft.sql` 的私有父草案表，不读写正式业务记录。
2. 将 `assembly-owner-draft-lists-edge.mjs` 上传为当前 `xile-assembly-structure` 的同一入口 `assembly.mjs`。保留四个原绑定 `ACCOUNTS`、`CHAMBER_DRAFTS`、`OWNER_UID`、`CHAMBER_DRAFT_ENABLED` 的现值；新增 `CHAMBER_DRAFT_TERRITORIES`（Workers service binding 到现有 `xile-published-territory-plan` 默认入口）和纯文本 `CHAMBER_DRAFT_LISTS_ENABLED=1`。不改变现有两条路由：`/assembly*` 与精确的 `/api/world/chamber-drafts`。
3. 可选 `CHAMBER_DRAFT_CANDIDATES` 只能绑定到核验政治 NPC 身份的私有 RPC；它的 `resolveDraftNpcs(references)` 必须返回实际签名快照的 `{reference,label,source:"signed-political-npc-identity",snapshotRevision}` 记录，不得回显未验证请求。现无该绑定，勿假造候选服务。无需该绑定即可按计划区建立空名单、政党名单或加入现有玩家身份引用。
4. 公网验收仍用游客访原议会页与原草案 API；无真实草案内容和候选写入。仅站长本人用已登录会话核验名单草案。停用 `CHAMBER_DRAFT_LISTS_ENABLED` 或退回既有同脚本版本可独立关闭名单制备；不删除私有版本，不改原草案。

## 验收

`node development/v47/live-tally/assembly-owner-draft-lists.test.mjs` 使用真实 Accounts 表结构与 World 迁移的 SQLite 测试，选民/账号/身份皆是隔离合成测试。覆盖三党限定、区划层级匹配、只接受真实存在的 UID 映射、NPC 未绑定拒绝、UID 不能重复、不同层级/政区的草案互不覆盖、幂等及版本不可改、正式表未创建。也用官方 `/api/world/territory-plan` 返回的 v0.2 实际目录重放同一测试。生产未部署、未写草案或正式选票。

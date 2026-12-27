# 正式旧角色的缺字段升级（候选，仅专项授权后执行）
基线：`integration/xl-63-single-signup-cutover` 5ecef34d36f86b234cb3b4c96b12c139a5429c79。
不挂载 HTTP、Cron、迁移标记或运行入口，不更改正式生产数据。仅由统一发布/数据负责人在已有正式 `XILE_DB` 原子 D1 batch、私有持久备份和专项授权边界内调用。

## 现有权威与范围
- `player-scene-condition.mjs::sceneVitals` 缺失 health 默认100；显式0、合法伤势、null/非法值都不能被自动治愈。自然护盾缺席是**随有效 fitness** 动态计算（无 fitness 时按现有50语义）；不得写入30或者擅自填 fitness，不改变防具或旧保护状态。
- `player-shape.mjs::newBlankPlayer` 是稀疏角色，且为既有全国初始世界/preprovision 精确形状验证所复用。`newRoleHealthShape()` 提供显式健康默认的新增角色辅助构造，仅供实际新创建端所有者协调后调用，未改旧空世界的精确模板与签名注册器。
- 当前正式 V2 注册器 `development/freedom/shark/single-signup-release/candidate.mjs` 的角色分支用服务端 UUIDv4、generation=1。仅旧角色两个 key **完全缺席**时复用这一规则；部分存在、null、旧角色已受伤/终止/状态不明绝不自行生成替代身份。账号 UID、公共 UID 序列及公民号码均不在此迁移。
- `society_entities` 仅选择真实 `users` 中的 `kind='people'` 精确实体。检查 existing formal members/legacy identity/C38 alias/typed economy、已有 NPC/player CID 碰撞。人口准入、生成 NPC 活动、NPC 经济槽不构成旧人类存档，另由其正式身份所有者处理。不造人、不删除、不重建，不改资产、岗位、会话、位置、账户、装备、历史、工资、时间、权限。
- `storage.mjs::writeState` 与已有 `society_guard` 同一 D1 transaction；审计 `society_receipts` 的 actor=''、delta=0，现行版本+1；不会触发余额写入。每批精确完整 JSON、行 revision、head body/revision、V2 epoch 原像在同一事务确认。若任何目标改变，整个批次失败。已确认原回执返回重放；传输丢响应需读回准确回执，无法确认则停止，不盲重试。
- 备份前后像是私有存档。不能将原像、账号/角色标识、密码或凭据写入 GitHub、公共日志或普通聊天；公开计划只含摘要、计数、版本和精确 planHash。审计保留不删除。

## 执行合同
服务端模块：`createFormalRoleShapeUpgrade({readApproval,backup})`，由可信 operator 引用内部 `formalRoleShapeUpgradeAuthority`，不能从请求/客户端取得。禁止默认开放 Worker 路由。必须接入**实际**批准的控制与备份所有者；测试中的合成 Map 并非正式备份，不可用作生产证据。

每次操作 `readApproval(env,{action,batchId,planHash})` 返回服务端独立校验、未到期的批准记录：
```js
{
 verified:true,source:'formal-role-shape-operator-review-v1',
 policy:'world63-player-role-missing-fields-v1',
 action:'inspect' /* 或 commit / rollback */,
 batchId,approvalId,kind:'health' /* 或 cid */,
 epochId:'national-initial-world.formal.v2',epochAt,worldVersion,worldMs,
 expiresRealMs,roles:[{uid,cid,generation}], // CID 首次迁移要求 cid:null,generation:null
 // commit / rollback 还要 planHash；CID commit / rollback 必须 firstIdentityMigrationApproved:true
 // CID rollback 还要 noDependentStateVerified:true
}
```
`env.SOCIETY==='enabled'`，`WORLD63_OWNER_ROLLOUT==='owner-approved-v1'`，已核实实际正式 `XILE_DB` 绑定。使用一次实际当前可信头、epoch 和 UID/CID/generation 普查，不从浏览器、匿名提交或构造测试表推断。

`backup.put(env,key,document)` 必须将文档保存到实际私有持久不可变备份（具有恢复操作权限、完整性和访问边界，禁止公开或短期内存）。`backup.get` 必须读回 `{private:true,durable:true,immutable:true,document}`，模块会重算 SHA256 并精确比较。若未验证则不写。请始终保留原回执和备份，不擅自删除。

1. `op.inspect(env,{batchId},authority)` 只读；最大32个明确已批准 UID。必须核对全部目标数量、eligible、blocked 分类、精确 planHash；若有异常，先专项厘清，不默认为成功。一份执行对象对应一个进程内真正审阅计划；不得复制/伪造其 JSON 后提交，不得重新生成 CID 替代已审阅计划。
2. 先为**已有完整正式 CID/generation 且缺 HP**的角色审批精确 planHash，`await op.commit(env,plan,authority)`。同一回执/计划重复执行不会写第二次。查询真实正式回执、角色数、版本、原历史/存档、账户、资产、HUD。若结果未知则停止、读回原回执及实际版本。
3. 独立确认首 CID 群，执行 CID 模式；仅首 CID/generation=1 两字段不同。已写字段、既有健康不变；查回真实持久 CID/代际、不同角色唯一。下一次再以新 CID/代际和新的正式版本审阅 HP 缺字段，不继承旧计划，不把已有健康重置。
4. 独立专项批准后，`op.rollback(env,{batchId,planHash},authority)` 才可执行精确逆操作。仅回退迁移时的 before-image，要求目标 revision/after-image 完全匹配；若有后续受伤、互动、存档修改则拒绝，保留后续状态。CID 回退还要求世界版本自该批次未变且所有已知正式下游身份/活动/运动记录未引用 CID；运营方必须额外核实全部下游依赖，未核实禁止回退。回退只添加零金额审计回执，保留历史。

## 可核验结果
`CITY_NATIONAL=1 node --test development/society/world63-role-shape-upgrade.test.mjs`：原生 SQLite，实际原 schema、CAS trigger、原 storage、原签名 Owner 端点。7/7 测试：原场景投影和动态护盾一致、显式健康及伤势保留、所有既有游戏/财务/身份资料不变、两批/独立回退/重放、缺真实备份与错误批准拒绝、并发后续变动失效、丢回复读回、防碰撞及依赖阻止回退、签名 Owner 实际 GET health/shield/角色/账户/背包保持一致。全部为合成数据，未连接或写入正式数据库，未做官网实测。

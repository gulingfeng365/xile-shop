# 第10组：结案历史的最小匿名留存（未激活）

任务：[XL-29-G10-PUBLIC-ORDER](https://github.com/gulingfeng365/xile-shop/issues/29#issuecomment-8121727356)，沿用 #1092 只读统计分支的政府读取能力。本候选仅新增模块、针对原 SQLite 事务的测试、接线说明；不修改 `legal.mjs`、`model.mjs`、`worker.mjs`、`storage.mjs`、地图、数据库结构、角色/账本和现行授权。**默认关闭，无正式数据写入、无需新表或绑定。** #1115 的政府读取候选仍需共享政府入口负责人审核，尚未接入本统计。

## 已核实的原数据与不足

基线 `6e0a0b237e848dc649aadfbe34c34ccf822a2bea`：

- `development/society/legal.mjs` 中 `policeCall` 只保存每角色最后一通报警。未完成的有效出警受到替换限制，但合法下一次报警会覆盖已完成记录。`dispatchHistory` 是同一次报警内最多五次派遣的历史，不是跨报警档案；`legalEvents` 是有限观察记录，`society_entities` 中的 `cases` 是另一套案件系统，不能按报警历史统计。
- `development/society/worker.mjs` 的 `processWorld` 在原 `act` 成功后，使用 `society_receipts(actor, request_id, command, delta, version, world_ms)` 与 `writeState` 同一个 `db.batch` 写入。原 `database/migrations/city2d-society.sql` 的 `society_guard` 强制下一版本，原请求主键防重，非零 `delta` 才触发银行结算。合法接警指令的原始回执 `command` 带动作/案号（首次 call 不带服务端生成的案号）、时间、操作账号，但没有足够的申报地域、原 CID/代际和完整对应关系。**不以其追溯补造旧案或全历史。**
- 当前可验证现场结束必须由同代申报者和既有正式警员、相同任务及真实到场记录支持。台内初核没有原审核人员 actorScope；中断、释放、过期、初核完成均不是已完成现场出警，本候选不计入历史。不计入当前缺正式 CID 或显式代次的旧角色。保留 #1061/#654/#1069 的原私有字段过滤。

## 采集边界、输入与去重

仅在既有正式世界信任标记 `env[existingWorld63]===true`、`env.SOCIETY==='enabled'`、将来另经专项审批的 `WORLD63_G10_FIELD_CLOSURE_HISTORY=owner-approved-receipt-cas-v1`、服务端专有 `publicSafetyClosureCommitAuthority` 及真实的没有暂停、未重放有效 `legal/resolveCall` 的情况下才尝试采集。同一案件必须：

1. 使用原 `readState` 返回的 `previous` 原始已提交角色 JSON（经当前角色/call/派遣字段核对），依据现行相同辖区、在职勤务、工作回链、同代/CID、正式地点及已到场时间证明；检查当前已装载的玩家记录最多512条，无人口查询。冲突案号或超限跳过，原玩法不受阻碍。
2. 根据既有正式世界初始化纪元，使用原真实、零金额的 call / dispatchCall / departCall / arriveCall 回执；通过双方现有主体、当前正式记录、严格按版本排序的时间和同案的派遣链匹配。重复、缺损、乱序回执或已提交过本派遣窗的 resolveCall 回执均跳过。沿用 actor 主键前缀，每方先做最多4,097条的限量计数，仅在各自不超过4,096条时查必要阶段的原回执；高频账号超限保持未知、不扫描全历史。若未来确需扩大覆盖，应由原数据负责人审核已有动作回执的受保护快速证据方案，不在本候选添加索引、账本或旁路。原纪元变化、旧角色没有显式CID/代际也不推断有效。
3. 原 `legalAction` 仍拥有最终动作授权；在正常 `act` 成功之后检查确实从未结束变成 `resolvedAt===now`、相同派遣、同代双方、同地点、旧任务回链已移除，以及原批次之后**马上要插入的同一回执**（精确 actor/request/command/delta=0/version/world_ms）。来自 `beginPublicSafetyClosure` 的内部 token 单次使用，不写入存档。
4. 只对同一即将提交版本在 `society_world` 的原 JSON 内累计一次。原 CAS 冲突、回执重复约束、批次失败或守卫失败时必须丢弃本次完整内存状态，包括累计结果；读取新的快照、按原工作流重新运行。已提交但丢失响应时原回执会阻止重新执行，已结案状态和本派遣窗历史回执也独立阻止重复采集。不添加额外 receipt、独立 SQL 写入、事务或银行变更。

**起始边界：** 不运行旧案扫描，不补填已结束来电。不要求首次采集前的有效接警已进入新采集器，但只有新实际结束、通过以上检查的现场响应才累计。初次累计版本及最后累计版本仅在内部存档保存；若开关停用、当前数据无法核验、遗漏或升级前未采集，覆盖率始终未知，不得将两版本间视作连续采集保证。保留此前合法累计，拒绝静默重置已损坏或不同纪元的数据。新纪元如需处理旧累计须由正式世界负责人另行审查。

## 宿主集成合同

须由原共享入口负责者在现有 `processWorld` 受信分支实现且单独审核，而非公开 API、独立任务、cron、临时写口。保持现有授权、动作校验、时间、存档、非致死规则、角色状态和原银行权威。以下为接线位置说明（不是当前已经修改的 Worker）：

```js
// 原 worker.mjs，确认 !receipt 并取得现有 walking presence 之后，act 前：
const capture = await beginPublicSafetyClosure({
 env,state:s,actor:user,command,previousVersion:row.version,previous:row.previous,
 spot:at,replay:false,paused
},publicSafetyClosureCommitAuthority);
// 原 act(...) 完全按既有参数和校验正常执行。失败仍由原路径处理。
// 在 existing db.batch 前，仅 posted 且 !replay 分支，复用实际将插入的回执内容：
const r={actor:user,request_id:command.request,command:JSON.stringify(command),
 delta,version,world_ms:now};
stagePublicSafetyClosure(s,capture,{pendingReceipt:r,posted:true,replay:false},
 publicSafetyClosureCommitAuthority);
// 原单次 receipt INSERT，原 writeState(db,s,version,row.previous)，同一 CAS batch。
// 不额外 INSERT/UPDATE，不移动原守卫；不把 staged 返回当作已提交。
// CAS 冲突：丢弃 s/token，重走正常 retry，不能复用上次 staging。
```

正式启用须审查后续 #1100、#1074 等变更对原派遣/终结语义、代际、回执/时钟及隐私的影响；按 #32 取得授权与发布权，核对回退版本、备份、原存档无关字段、前后真实版本证据。正式 D1 须实测高频账户已有回执、读取时间和读行消耗，不将隔离 SQLite 耗时当线上吞吐。不得将 `captured:true,staged:true` 当作正式提交凭据。应复用原成功/失败响应及由服务器提交后读取的历史聚合验证，不能将采集器本身返回新案编号、个案元数据或授权外公开信息。

## 存储、读取与影响

固定63市索引（只为实际出现的市建立数组），每市保存匿名现场完成人数、一组呼叫到到场时长直方图及一组派遣到到场时长直方图。每个桶5个**游戏分钟**，呼叫到到场 ≥60 分钟为尾桶；现行派遣租约限制派遣到到场 <30 分钟。无角色、案号、坐标、回执、证人、轨迹、法律定性、具体现场、时间戳序列或每案行；不会随人口或累计案件增加每案对象。历次累计是政府统计历史，不是逐案原始档案。

`readCapturedPublicSafetyClosures(db,{city},publicSafetyStatisticsAuthority)` 内部只读同一 SQLite 快照，不直接读/返回任何角色记录或原回执。接入时使用 #1115 政府既有在岗/同城权限及二次快照校验；普通玩家不能调用。字段仅为固定快照版本、`coverageUnknown:true`、计数宽五区间、两个响应时间的50百分位（最近秩法）所在5分钟桶，尾桶上限 null，少于5份的样本和响应指标均 null，满意度无经授权调查保持未知。不将它与 #1092 的当前保留来电数直接相加，不将其作为犯罪率、定罪率、覆盖总数、司法结案数或满意度。严禁按某人/案/位置/任意时期检索。政府页面仍默认不显示本历史。

停用未来开关即可停止新增累计，不影响原警务、存档、其他驻留字段或回执；候选回退仅撤销三个新增独立文件。已累计的匿名 JSON（如果以后真的激活）不得自行删除或重建。回滚涉及其历史数据需另行明确决定，不能恢复旧世界覆盖他组提交。

## 复跑与实测等级

```sh
CITY_NATIONAL=1 node --test --test-concurrency=1 \
 development/society/world63-g10-public-safety-closure-history.test.mjs \
 development/society/world63-g10-public-safety-statistics.test.mjs
```

使用本仓库原 `database/migrations/city2d-society.sql`（含实际 CAS / bank trigger）、原 `legalAction`、`readState` / `writeState`、Node 原生内存 SQLite，测试夹具模拟原 Worker 的已授权调用与批次边界。核验多次真实合成接警覆盖、两市分离、长延迟、开启边界、缺少及重复回执、回执高频账号限量、旧角色、代际变更、无合法结案、实际 CAS 抢占、原事务失败回滚、同请求重试与重放、防泄露、拒绝损坏摘要、无额外扣款、原世界无关字段不变。**不是 Cloudflare D1、实际 Worker HTTP、浏览器或官网验收；不发布、不修改任何真实玩家/NPC。**

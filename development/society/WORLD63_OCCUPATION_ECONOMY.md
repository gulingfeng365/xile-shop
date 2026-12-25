# 全国职业试点：单位、岗位与联邦币工资

基线为 #431 `7ea4dc5`，与人口、排班、通勤、官网代码分开审查。此文档只说明内部候选程序，不改变项目规则或发布权限。

## 已确认的旧路径，与尚未确认的事

| 来源 | 可以用 | 不可以推断 |
|--|--|--|
| `site/city2d-jobs.js` 的 12 产业及 `jobAt`，`model.mjs` 的 `apply/start/duty/backup/pay` | 正式旧角色核对当前雇主、岗位、任职者以及原工资表；现行工资在完成任务时留存企业现金，再走原银行流水 | 不能把旧角色槽、NPC 固定记录、上班表或候选工位合算成实际现员或实时在岗 |
| `firm.registry/market/number` 和原 `city2d-employment.js` 稳定编号 | 已落成、确有服务端记录的单位可以关联其登记辖区 | 不把生成的单位、模型岗位、街景门址当作可招聘正式单位；没有关联则辖区未知 |
| `worker.mjs`、`city2d-society.sql`、`world63-official-pay-evidence.mjs` | 原 D1 批处理一起校验世界版本、扣改银行并留 `society_receipts`；近 8 笔完整旧工资的员工私有凭据可核对既有流水 | 这些记录不是全单位工资总账，不覆盖所有历史提前结算、离职结清、NPC 工资或尚未批准的新制度，不得作为补发凭据 |
| `enterprise.mjs` 已记录销售收入、工资和运营成本 | 可复核已经有账的部分盈亏，旧缺项留空 | 已入账≠账目完整；中央财政或单位历史现金不等于可用于新就业的正式单位拨款 |

`readOfficialOccupationEmployerShadow(db,{firmId,expectedWorldVersion})` 是未挂路由的内部只读适配器。单 SQL 快照按复合索引查一个单位、至多五个人员链接及五条旧固定 NPC 记录；不会返回 UID、病历、钱包或原始凭据。按调用者具备单位财务访问权限使用，不能直连公开 UI。旧正式余额不变，不迁移格式 1；格式不符或现员对不上，就不显示为已验证。当前仍不开放新正式空缺、经费或在岗判断。

## 隔离交易

`openIsolatedOccupationEconomy(new DatabaseSync(...),{requestedScope:occupationEconomyScope,epoch,seed,plan,readAuthority,readClock})` 仅接受专用 Node SQLite。必须显式用 `formal:false` 隔离种子；拒绝混用正式数据库、旧试点数据库、重复种子或世界纪元不符。每单位有实际职位容量、既有已验证占用、新分配占用及实名绑定四层，不复制候选单位。

- `quote(employerId, roleKey)` 返回 #431 `cohort-transition` 口径、逐角色空缺和现时可负担的新岗位数。岗位、技能需求按旧角色目录；工资报价为当前单位明确批准的联邦币整数，而非 UI 标签。
- `transition({principal,requestId,authorityId,city,districtId,expectedGroupRevision,from,to,count,source,target})`。转出/转入为 `{employerId,roleKey,expectedRevision}` 或 `null`。实际就业流动同时锁群组及涉及的单位版本、已绑定身份、逐岗和全单位容量、前瞻一班薪资，并由 `readAuthority` 核实资格和原因。无论晋升、退休、跨产业转职都不移动任何钱；不移动无正式来源的跨区人员。外部 `materializedInSource` 只数不在本库的已经实体化名额；本库被绑定的 CID 另行核对。每个动作必须用新授权，故障重试复用原请求号；不能把同一授权改名重做。
- `attach/detach` 只绑定/解除已有隔离角色 CID、代际和原钱包，不生成另一个人口、不会因入职付款；未结清的实际班次不可直接解除。正式实名仍需权威 CID、资格和就业来源。数据库中的候选群组可以读，但不与另一个事务库同时写为真实就业。内部 `readAssignmentForPilot` 从同一快照读取当前绑定（稳定任用修订、现时单位/人口修订），不给钱包、权限或工资状态；已解除和过期记录不可投影。
- `reserveShift` 仅接受本世界同一稳定岗位、实际签到证明和获准的独立时钟，不认排班/预计通勤。预留只冻结部分单位用途，尚不扣出余额； `settleShift` 仅接受可信的封存工时记录（各连续区间匹配人/岗/班次，超过十分钟未观测或缺段一律拒付）。已付/已撤销的班次、重复凭证、跨世界/跨代或重叠工时不得重复支付。对按服务核验的岗位还须有本班匹配事件；接诊/授课/响应/值乘一次，单独不代表整班。成功才在同一 SQL 事务扣单位、增加原绑定隔离钱包、标记班次及存去重记录；任一步失败全部回滚。明确未工作撤班只释放预留。
- `proposeOccupationStaffing` 把公共服务覆盖、已服务/等待、实际单位拨款，与私企实际收入/工资/成本、已观测经营需求分开。产能或经费不足时提补员、缺口或缩编复核，不自动更改排班、解雇、动用总财政或写入正式账。这一层不填补历史未知值、不把静态市场模拟当作经营收据。

## 验收与后续

隔离命令：`CITY_NATIONAL=1 node --test development/society/world63-occupation-economy.test.mjs development/society/world63-official-pay-evidence.test.mjs`。

#431 人口/身份与 #433 实际服务只读回执可以共用，但必须先有正式单位岗位、单位拨款/账务、不可变的实际完整工时权威和兼容策略。当前接入边界不包括真实时长采集、正式企业账迁移、正式存档、生产活跃岗位、官网验收或发薪。项目还需在独立试点验证正式时钟/真实岗位、四类业务领域接合以及旧玩家无改账。未获专项批准不授权正式发布或资金操作；回退为不合入候选或撤销其独立代码，不动真实数据。

## Cloudflare 专用 D1 试点

- `world63-occupation-economy-d1.mjs` 没有 Node 运行时依赖。仅允许新试点的独立 `env.POP_PILOT_DB`；**不回退到正式绑定**。管理员单独批准后才允许在独立数据库运行 `world63-occupation-economy-pilot.sql`，必须先存在唯一共用 `pop_pilot_meta(pilot_id,epoch,mode)`，mode 为 `isolated-nonplayer-v1`，epoch 为可信 `synthetic.*`。发现任何正式社会、账号或银行表立即停止。
- `initializeD1OccupationPilot` 是独立一次性授权的合成种子装载器，不挂公共路由、不重复初始化。指定策略、CID、角色、保留金、拨款、班表、工位和桌面物理位置都由受信试点配置提供。只有数据确实匹配实际受信视图，才按一个 SQLite 事务原子占岗位并绑定一名合成角色；旧世界读源、真实玩家、原工资流水没写入。
- `createD1OccupationEconomy` 仅在根网关鉴权后用服务器固定 `serverPrincipal`、权威 `readAuthority`、权威 `readClock`。不得把客户端给的纪元、任用、CID、收款账户、金额或证据对象当作可信。 `careerSnapshot()` 给职业规划复用同版同步报价闭包； `applyTransition` 的可选 `named` 输入按 `pop_pilot_identity_employable` 当前行做 CAS，与 POP/企业同时写。 `readActionReceipt` 仅给内部请求重试，不透传公网；正确重放无须重复占岗/发钱。
- `readAssignmentForSubject` 从一个查询核对仍开放的单位、同代同版本身份证据、角色、具体单位及显式获准的工位/班表，返回 `economyRevision` 便于场景/签到 CAS。过去已核实的签到只能用作开工状态，不能充当当前出勤或全时段工作；完整版薪资仍依赖封存连续证据和需要的业务动作。
- [D1 官方批处理规范](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch) 明确事务内的更新零行不是 SQL 失败；本候选在同一批先写带 CAS 的唯一请求、再改一个小型试点状态、最后断言新收据和精确新状态确实共同存在。角色、资金、工时、请求号都受同一 guard；身份失配则两个写动作都不发生。 D1 驱动的变更元数据不等于业务写入行数：本机 Cloudflare workerd 已实际观察单一初始快照插入只存一行，元数据却报 changes=2。初始化按 RETURNING 核对，事务以同批末尾断言和持久精确收据确认，不按驱动计数判断。本布局限一个区、最多 12 家单位、32 个角色、256 班及 192KB 快照，不是正式全国架构。正式扩展须先设计分区权威和符合法规的账本/存档授权，不拆开工资两腿结算。
- 测试：`CITY_NATIONAL=1 node --test development/society/world63-occupation-economy{,-d1}.test.mjs`。D1 形状使用真正 SQLite 和真实事务；不是已建 Cloudflare 数据库或官网流量证据。

### 驻岗工时（另接场景试点）

生命周期明确区分候选人 → 实际物理通勤 → 已签到 → 工资预留 → 服务器逐步验证保持驻岗 → 已有实际业务事件 → 满班封存 → 隔离发薪。不应宣传为自然耗时或全国上岗。

- 独立 `world63-occupation-work-pilot.sql` 须在批准的专用 D1 一次性依次装好 identity、economy、duty、scene 之后才允许安装。它复用业务、身份、单位合同修订、物理到岗收据和实际签到记录，不写原场景记录、正式时钟或余额。逐段工作证据附明确 `synthetic-step` 标签；每次只推进指定的独立试点游戏时钟最多十分钟，保持实际位置且不挪 motion time。
- 内部 `createD1OccupationWorkOwner(db,{requestedScope:workD1Scope,pilotId,epoch,serverPrincipal,clockMode:'approved-isolated-test-clock',readStepPermit})`。根网关负责已获授权的 QA 登录/选择；可信回调才批准服务器确定的动作和步长。 `advanceWork({principal,localId,shiftId,requestId,authorityId})` 不用浏览器的时钟或位置。真实当前工位状态/来源记录、绑定、班次、身份、经济和场景版本必须在 SQL 中同批核对；步骤存档和试点时间原子提交，重试不推进第二次。
- `readCompletedWork({principal,localId,shiftId})` 只读取同一快照中已存的无缺口区间、既有的真实业务动作及原预留。业务动作必须是 duty 的 `service` 行及正确类型，并匹配同一物理角色、任用、单位合同版本与班次；教师还必须有独立课堂所有者持久的真实课程档案及逐一对应的师生、课堂位置与服务凭证，仅写一条 `lesson` 勤务备注无效。一次授课绝不是整班。返回的工时和服务证据只给 `settleShift` 内部授权签发，不把金额或证明原文交给浏览器。
- 可选课堂迁移顺序：专用库既有 identity/economy/duty/scene → 课堂 #460 的 schema → 本提交的基础工作 schema → `world63-occupation-work-academic-pilot.sql`。基础和可选迁移必须来自同一工作模块版本，均不增加种子、清空任用或动既有玩家；如已有旧工作 schema 不应重跑初始化。单独批准的试点学生由课堂源授权登记，而不是工资系统生成。
- 固定桌面试点不能用一楼静止证据覆盖真实去二楼授课。学生先独立到教室时，老师维持持续核对的一楼原岗；接着老师亲走楼梯，已有真实路径推进才记作 8 秒的职责内行走。空等、只到讲台、无原生课程或学生未真实到场都不能算上课。课堂开始后，教师在同一已验证教室才可推进工作钟，最长到本课、该班两个结束点的较早者；不回填缺失时段。晚到、离岗、教室转换未被独立覆盖、旧记录在未来/回拨、跨人/跨班或缺业务事件都拒绝封存/发薪。实际独立联测可以在明确合成时钟中逐段完成，不通过一次跳时伪造完整上班。初始测试一人在岗时才可逐段推进；同一轮给多名员工记录工时，须先有全员时钟步进编排，不共享一人的在岗记录。
- 测试：`CITY_NATIONAL=1 node --test development/society/world63-occupation-{work-d1,economy-d1,economy}.test.mjs`；工作区间持久、24 段、现场/版本冲突、回拨拒绝、缺事件拒绝和隔离结算。未在任何远程库执行迁移。

### 请求级试点适配器（未接官网）

可选 `world63-occupation-pilot-payroll.mjs` 把真实工作所有者与岗位/工资事务接成三种显式动作：`hold-shift`、`advance-work`、`settle-wage`。只接收 `action / selection / requestId`；时间、金额、资金、身份、排班与课程都来自内部。需要范围固定、唯一标记、独立 D1、根网关已验收选择和明确的逐动作授权，时钟仅 `approved-isolated-test-clock`。输出为脱敏状态/合成时长，钱包地址、身份、真实玩家数据、原始工时及凭证不出边界。反复请求复用已提交收据；刷新读当前已支付，不重发。仅支持一个真实已任用班次的私人合成试点，不接开班定时、正式工资或自动快进。

### 可重跑的原生 D1 兼容验收

`world63-occupation-native-d1-acceptance.test.mjs` 另测本机 Cloudflare Workerd 的实际 D1 binding，不使用常规 Node SQLite 接口仿冒 Cloudflare。须在拼好身份、场景、课室和试点 runtime 的候选工作树中运行；不给环境变量则明确跳过。可在项目外安装 `miniflare@5.20261217.1`，并将 `CITY_NATIONAL=1 XILE_POP_NATIVE_D1_MODULE=/绝对路径/miniflare/dist/src/index.js` 用于 `node --test development/society/world63-occupation-native-d1-acceptance.test.mjs`。测试只启动 localhost，禁用远程 binding 和遥测；真实创建两个独立本地 D1，验证拒绝混入正式表、真实师生路线/授课、完整合成班次和一次发薪。此证据不等同官网验收或自然经过四小时，不改项目应用依赖。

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

# 正式用工入口追加第二独立岗位（收银员），资格源默认关闭

## 真实当前状态（不是试验结果）
R639 站长已准许的仅汇总核验：三个正式 512 人区间共1536人，1166成年、370未成年，1人已正式物化并任职，1165成年人生活状态未核实；首区间1–512共390成年人，1人已正式任职、389生活未核实，已证实可用正式岗位0，资格已核实0。现有同城面包房 base:0 任命属其他团队。**这不是新岗位空缺证明，也不允许选择某一未核实人物。** 本候选未进行真实个体身份查询、签名、正式数据写入、部署、迁移、工资操作。

## 实际修改与边界
- 支持旧原隐式 sector6/base:0（店员，原签名 bytes 完全兼容）与明确独立签名字段 `roleIndex:1`（同一现有面包房的收银员，现有角色目录、14联邦币报价、既有工位 base-1）。未支持 role2/3/4、其他行业、私人单位、专业执照、工资/到岗/通勤。新增 roleIndex 必须参与原 Ed25519 scope 字节；原签名不能升级，未知角色拒绝。外部仍为同源站长原 route，#954/#957 sparse 一次批准/保留、正式身份当前核验、不确定不重试。
- 不是凭 model population 或招聘旗开岗。真实当前企业必须同城、正式原有系统运营单位、正常开门/招聘、无员工名册占用，现实游戏内对应具体可用独立工位、旧 NPC 班次窗口及 cover 无冲突、有效库存/实际预算可覆盖报价、已有预算保留无冲突，真实过去24游戏小时内玩家购买原 `society_receipts` 唯一正式合法消费记录、金额和订单完全匹配；新收银员不接受仅日记最后成交观察，不复用已有岗位已使用的需求回执。已有当前同工位选中任命，即便原班次结束而未解除，也不算空缺；原状态无法核验拒绝。原角色没有改变。依旧原 SQL CAS、真实用工岗位记录、主动模拟 NPC `candidate-selected` 选择和原成员/任命事件。
- 资格不能复用人类玩家证书、历史投票人物资料、假设学习经历、模型岗位权重。已有 `requirements(f,1,{})` 正式考试门槛（测试1分，按实际企业计算，不得降级至0）。新 `qualificationOwner` 是构建工厂内可信独立域 owner 的 server-only 注入（not HTTP, env, user input）；`read(q)` 返回同 epoch/CID/generation/ordinal/firm/role/sector/actual world version/time/requiredPass 等字段的受核验当前 `formal-current-role-qualification-owner-v1` 证明，`result='met'`、实际 immutable receipt；`verify(receipt,q)` 独立验证严格同域同字段和当前真实权威，不能仅返回调用方自己声称通过。默认 `null` （目前没有实际官方 provider）立即拒绝新岗位，在发布任何真实任命之前，必须完成该接口背后的正式资格域 owner，真实核验有效资格原始回执及当前有效性，并单独获得授权。回执贯穿资格、选择、CAS前复验、恢复路径；原 base0 同样只允许原零考试角色，不能用此新增能力扩大正式权限。没有额外数据库迁移：同一现有 sector6 actor/choice trigger；不改变资产、正式玩家或时钟。
- NPC 使用原 `runAutonomousNpcJobChoices` 持久模拟 actor 自身申请、选择，依据现存实际报价、独立资格、预算、工位和可申请状态运行，未将后台脚本声称的申请当真人同意；现有单候选角色是既定游戏控制策略，不声称来自历史人物的个人意愿。实际选择回执与任命独立，不直接写工资、位置、在岗或住房。
- `world63-pop-formal-eligibility-entry-intake` 已按精确 roleIndex/roleKey 验证旧原 signed tuple 和实际 post/selection/appointment，再配 #957 统一发布锁。新正式资格源到位后，原 employer 和 eligibility-intake 两个 runtime 必须**同时精确重建**并按最新 R639/后续主版本核验原模块/绑定、默认关闭及原 route 互斥。此前 #957 公布的旧制品不含收银员。
- 没有当前实际资格或当前真实独立消费/空缺时，无人应被选定或授权，保持旧角色独立能力；不要制造需求、清除原任命或更改真实账号/资产来创造条件。真实非本候选资格域与专业其他行业由后续专项授权实现。

## 测试证据
原实际 R602 schema fixtures Workerd 6/6通过（1个无关打包 helper 测试因未提供原 packed runtime 跳过）；原签名 byte tuple、独立真实消费凭证/资格及岗位冲突校验 native 3/3通过（角色0、其他单位、拒绝申请、本次同人不构成收银员占岗；缺失未知、当前仍任职拒绝，明确已离职/其他职位通过，错误 fail-closed）。完整隔离 Workerd source fixture 第一次运行到600秒超时，第二次 D1 初始化批次发生本地 undici socket 连接关闭（347秒），均未完成，不算原生完整闭环验收。改为本地 SQLite 事务适配器复用完整同一合成 fixture，真实原用工 owner + 1536先前资格、1组旧角色0、1组收银员角色1，3条稀疏保留、2 NPC member、2 life、2 appointment，2 owner run、10 inspect、21合成C38读取；没有钱包/企业现金、位置、到岗及住房写入。SQLite 1/1通过，测试122886ms，runner127973ms，不是 Workerd 或官网验收；最终提取的真实消费/资格只读函数原生3/3已独立验收，最终精确源码的完整 SQLite 合成闭环再次 PASS 1/1（136667.919074ms，runner 146570.751876ms），同样1536先前资格、3 sparse、2 member/life/appointment、2原owner run、10 inspect、21 archive reads、1 group read，角色0原合同未改；未增加现金、工资、实际到岗、位置、住房等记录。角色1合成资格证明来自独立测试签名 owner，仅合成测试，不作为实际正式资格。确切输出如下：

```json
{
  "actualNativeWorkerd": false,
  "sourceSQLiteOnly": true,
  "packedRuntime": false,
  "actualOriginalCanonicalEntryOwner": true,
  "syntheticSourceOnly": true,
  "priorEligibility1536": 1,
  "sparseDispatches": 3,
  "realCanonicalMember": 2,
  "lifeEvents": 2,
  "appointments": 2,
  "role1RealSyntheticQualificationOwnerProof": true,
  "originalRole0Unchanged": true,
  "actualAttendance": null,
  "actualPosition": null,
  "actualHousing": null,
  "walletAndFirmCashUnchanged": true,
  "ownerRunCalls": 2,
  "ownerInspections": 10,
  "archiveBatchReads": 21,
  "groupReads": 1,
  "productionWrites": 0
}
```

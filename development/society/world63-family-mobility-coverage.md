# 家庭用车与已提交人口分区核验

服务端只读候选，基线 802fceb64bdf64bdeb6764611cb94dbad6bcfee6。复用人口初始化控制器的 32,256 人原范围和 567,744 人新增范围，共 1,322 个分区。mobilityCapacity(true) 仅按全国名录测算 25,000,000 个位置的分片容量。该容量不代表正式准入、初始化、家庭户数、就业或产权。

1. 由授权任务持有方把原初始化 scope 与 C38 读取服务传入 openFamilyCoverage，并使用 familyCoverageAuthority。不要把选择范围、版本、时钟、户号或事实读取交给浏览器。读取器在同一任务复用，按 start、count、worldVersion、worldMs 读取每次最多三个连续分区，沿用原有核验与撤销检查。不能从未提交的分区推断人数或车辆。
2. 仅采用当前正式成员、初始家庭回执和未撤销的 C38 别名交集。modelOnlyPeople 保留为无家庭产权依据的模型人口，unresolvedPeople 记录已经覆盖但不满足完整家庭核验的人员。跨边界拆户只在完整窗口中计一次，不能加总重叠窗口、不同版本或未核齐的批次。拆并户需要当前名册权威重新确认。成员核验按需对本次户号在读取前后做实时人数分组，当前库缺少 household 表达式索引，大范围连续读取须先核实查询成本，不能在每帧调用。
3. 正式名册接入优先把 #1011 的 createFamilyRegistry 结果传给 readMobility，按 #990 的 familyVehicleTarget 在缺少产权凭据时只保留模型期望。另有直接持有完整权属事实的宿主可通过 familyMobilityObservation 组合 #990 和 #997。readFacts 为服务端可信回调，返回同一家庭、版本与时钟下的已核验成员绑定、市场输入及可选的地图实车实例集合。每个成员必须有精确 CID、代际、版本和状态摘要，已查无车显式传 caravan=null。缺少凭据时保留未知，不把企业、事业单位、公共交通、特种车当私家车。未接入车辆读取时仍可核对人口，车辆各项 vehicles 为 null。
4. demand、registered、visible 分开统计，租车单列，visible 按现场实例集合与已查车辆取交集。输出只供内部批次核对，不返回成员、地址、账号或存档，不开公开路线。模型意愿、隔离绑定和车库位置均不能触发正式购车。

## 分区汇总

- read 用于最多三个连续分区的一次性核对。完整作业逐个 start 调用 readOwned(env, {start, worldVersion, worldMs}, token)。只对真实家庭凭据中指明的其他成员，按同一地区、同一批准范围查找对应的初始化回执。必要时分批读取，每批不超过三条回执。不得依据邻近序号推断亲属。未覆盖成员保留待核验。
- 每个成员计入本人的分区，整户、租赁、车辆和模型按该户最小正式序号所在分区仅计一次。combineOwned(rows, token) 仅接受同一读取器的完整原始结果，检查作业人数、重复分区、公共分区摘要、同版本时钟和跨区重复车号。不同作业、序列化副本、普通窗口、被篡改的结果均不接受。汇总仅代表各次同版本核验结果，不授予任何资产或证明此后未发生新事件。
- 作业应在获准的稳定快照下执行，分区大小与范围沿用初始化持有方，不能为生成报表冻结真实世界。在线实际读取成本、分布式持久化与表达式索引仍需 #32 审核。

在仓库根目录运行

```sh
node development/society/world63-family-mobility-coverage.test.mjs
node --test --test-concurrency=1 development/society/world63-pop-initial-simulation-{control-plan,finish-group-sqlite}.test.mjs
# 合入 #990、#997 和 #1011 的工作树可再执行
FAMILY_MOBILITY_INTEGRATION=1 CITY_NATIONAL=1 node development/society/world63-family-mobility-coverage.test.mjs
```

独立 7/7，合跑 8/8。隔离 SQLite 最多使用五个各 512 人的原格式分区，复用原身份复核、准入、初始化和正式成员事件 SQL。家庭回执、别名与收入分数为测试输入。联合样本读取真实格式生成角色，没有开户或映射玩家。模型有结果，登记、租赁、可见数均保留未知。未写生产，不能据此声称正式 60 万进度或实际地图可见数量。回退撤回本 PR 新增文件，不改表。

## 对接已提交的首期活动

#1013 已提交活动的读取方可在同一受信快照上使用 `readCommitted(env, {start,worldVersion,worldMs,activity}, token)`。activity 由活动持有方提供同一任务的 activityApprovalId、sequence、fromWorldMs 和 throughWorldMs。不要从页面或最近一次可用记录猜测期次。每次请求限一个原分区。处理全部分区后，在同一读取器中调用 `combineOwned`。不能混用只有初始化凭证的结果。线上只读快照和批次执行由 #32 协调，不在一个公网请求内扫描全部分区。

读取顺序如下。

1. 沿用初始化持有方的批准范围、人口与当前民事覆盖检查。用原 `readPartitionHead` 验证已提交活动摘要、分区来源和最新序号。核验审批范围、审批摘要、提交时有效期和当前撤销状态。
2. 复用 `measurePopulationPartition` 核对每类活动的总时长和人数守恒。当前已独立登记的人口不能重复记入模拟活动。读取家庭后复查相同活动头和民事覆盖。授权被撤销、头已推进、原覆盖变化或缺少分区均不能汇总。输出不包含个人、家庭、审批或车辆编号。
3. `activity.activePeople`、`activity.excludedPeople`、`activity.personMs` 为已提交的模拟活动覆盖与人时，不能充当真实出勤、驾驶、购车或车辆占用。原有 demand、registered、visible 各自保留核验范围。已读取的统计只反映读取时刻，不具有后续处置权。

原 60 万人、1,322 个分区的选取和初始化计划来自仓库统一接口。以下隔离验收只在小范围运行实际初始化、活动调度器与聚合，未查询正式个人档案或推算车辆总量。

```sh
CITY_NATIONAL=1 MINIFLARE_MODULE=/path/to/miniflare/dist/src/index.js node development/society/world63-family-mobility-coverage.test.mjs
```

在 #1003 基线上 10/10，其中原生 Workerd D1 测试读取真实二进制选择掩码，两个 512 人测试分区排除 2 名已独立登记的成员，1,022 人 × 7,200,000 毫秒，恰为 7,358,400,000 人毫秒。跨分区家庭计一次，登记车辆数未知，原回执、人口和世界版本无改动。另测错周期、不同批次、撤销、缺少活动以及读期间发生民事变更。

## 全国车辆统计与首期全分区复验

由同一授权批次在固定快照内对所有原分区执行 readOwned 或 readCommitted。将同一 reader 返回的原对象按任意顺序传给 combineByOrigin(rows, familyCoverageAuthority)。该入口校验整批，不接受 JSON 合计、重复、漏区、不同世界版本、跨序号、跨时段或来源撤销导致的读取失败。各区审批可以不同，同区必须一致。保留原 combineOwned 的严格同审批规则。结果仅供服务器批次使用，不可作为授权或发布许可。

summary、byCity、byDistrict 是原选区划分，不能推断现住所或车停在哪里。一个完整家庭在最小成员序号所在分区计一次。registered.vehicles、visible.vehicles 是已核实家庭内的值。allRegistered、allVisible 要求整批成员和相应家庭全部核实。缺少任一家庭，合计返回 null。modelOnlyPeople 未取得正式整户登记证明。原初始化单任务最多 60 万人，新增批次由人口持有方提供独立批准范围，不得将多批重叠家庭直接相加。

原 C38 收入投影只用于需求参考。使用原压缩源与 proof 的 SHA-256、原收入组和车行校准权重，按 296 区实际城乡和单人户、多人户分组数量加权。每区每组直接采用 #1238 全国同类单元概率，逐区不重复拟合波兰目标。保留期望值精度到汇总后再取整。多车按两辆折算。未证明停车、家庭预算或驾驶许可时不逐人配车。全国人口索引只核对原 ordinal 和区市归属，忽略其中模型家庭示例，不另建身份和户号。

仓库根目录复验

```sh
node tools/world63-family-mobility-national.mjs
node tools/world63-family-mobility-national.mjs --detail
node tools/fixtures/world63-family-mobility-national.test.mjs
node tools/fixtures/world63-family-mobility-reference-native.test.mjs
FAMILY_NATIONAL_SCAN=1 node --test-name-pattern='national 600k original' development/society/world63-family-mobility-coverage.test.mjs
MINIFLARE_MODULE=/path/to/miniflare/dist/src/index.js node development/society/world63-family-mobility-coverage.test.mjs
```

全量遍历 25,000,000 个原索引位置、48,976 个按区切分的窗口，首期原 32,256 + 567,744 人、1,322 分区。C38 共 13,227,834 户。无车、一车、多车理论期望分别约 3,537,091、6,140,489、3,550,254 户。数量独立取整。首期 SQLite 使用全量原选择范围、原身份提议与准入初始化模块、隔离审批和 C38 测试凭证，不生成正式家庭或车辆。D1 另测已提交活动、按区汇总与撤销。两者均非正式库。回退停用新统计方法并移除独立工具，原 readOwned、combineOwned 及车行展示不变，无数据迁移。

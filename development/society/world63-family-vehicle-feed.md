# 正式家庭现有车辆登记范围（#1011 / #990）

仅内部、稀疏家庭读适配，不开公开 API、不改变玩家/NPC资产、银行、车位、驾驶权限。复用 #997 原正式名册最新事件与首户回执 SQL，#1011 原玩家及 NPC 持有者分流；纠正缺 JSON 属性被当空记录的缺陷。入口 `readFormalFamilyVehicleFeed(db, pin)` 仅供既有授权内部家庭持有方调用，输入精确现行纪元、C38 manifest、家庭 ID、世界版本及毫秒（禁止直接透传客户端）。实际依赖 canonical `readFormalPopMember`、`readFormalNpcPrincipal`、`registeredOwner`、`vehicleInstanceId`、#997 的正式私家客车分类。输出只有成员数及登记栏状态汇总，不包含身份、车牌、位置、资产明细或内部回执。

- 成员正式生命周期、代际、同户、最新家庭事件、未撤销现行 C38 manifest、明确初始成员或真实迁户全部核对。不以婚姻、资料联系人、住宅或收入模型冒充同户。重复/过时或缺成员拒绝。
- 未成年人、年龄/生命周期不明、账户尚无 typed actor、旧数据字段缺失全部为未知；JSON 显式 null 才是当前栏空。明确空也不代表整户全车为零。自有、有效租用、过期租用分开，仅计已核语义的当前登记栏；禁止重复实例或原牌（检查当前 people 与 typed NPC 已登记栏）。过期租车不计私有产权。现有 owner helper 的分类/牌证并不是独立产权全覆盖证明；不输出整户全部车辆数，也不发驾驶权。
- 原始家庭快照和持有记录二次严格复核，拒绝期间换代、迁户、撤销、产权变更。停车位占用、真实地图可见、驾驶证、产权全量及可购车缺口各保留 null；需要对应真实停车位置/排他锁/政府驾驶资质/正式车辆产权索引持有方。
- 稀疏查询有 256 成员/账号/typed principal 上限，单户 16 人；超时不进行不受控全表扫描，返回需索引的明确错误。没有安装索引或开启全国批处理；全国必须由 #997 已有表达式索引方案和读 owner 接续，且独立签署正式车辆完整覆盖（不能用单个 caravan 栏代替全产权）。无需新增生产表目前可验证私有稀疏合同；上线仍需收到实际可信内部调用方与真实验证证据。
- R828 当前实际正式 D1 聚合（无个人内容）：formal members 4，2 人有 household 字段、2 条 household 事件、2 条家庭初始回执；正式 player 家庭成员 0；1 typed NPC principal，0 caravan 属性；native people 1 caravan object，13 未登记，0 explicit null。因而此时未证明任何正式家庭整体车辆持有量，不能从一辆原玩家车推导全户，也不能以0承接全国统计。
- R828 100% `1dced61c-c73f-40f9-8da0-c329cb57e45d`；现有 household module SHA256 987ac33203a36c4f565040280ae9eb808f8a3ec94fe782f0b74853d6679b768b；仍只做本人 slot 和全国模型。现场未执行真实资产查询或写入。
- `node --test development/society/world63-family-vehicle-feed-core.test.mjs`：实际 Node24 SQLite :memory: 6/6，执行新 SQL 与真实状态分流，测试隔离字段表/上游依赖 fixture；不是 Workerd、不冒充实际生产名册/产权 owner 的端到端测试。当前依赖原正式模块源码在 canonical，wrapper 未接 Worker，待真实完整物理源和合法调用方后做精确运行验收。

#1011、#990 与 #1003/1007 原完整功能仍 open。已发布 R816 本人 slot 与 R820 规划参考可继续共存；不得用本适配冒充全国完整家庭车辆实际送达。
## 全国按户读取

默认入口保留三类来源各 256 条的稀疏保护。新增服务器专用 readIndexedPrivateFamilyRoster 与 readIndexedFamilyVehicleFeed，使用相同身份、当前户、变更事件、世界版本与双读校验。仍限制一户 16 人。家庭查询使用纪元与家庭 ID 表达式索引。车牌与实例号各查玩家和 NPC 一次，每次至多取两个匹配。按同一主体去重，两个主体即冲突。租赁、缺字段和确认空栏保持分列。

原表不迁移。候选 familyFeedIndexCandidates 包含一条家庭及两条 NPC 索引。playerTitlePrerequisites 对应 #997 两条原索引，若已有则复用。仅在统一队列核对 DDL、正式规模成本和备份后方能装配。没有自动建表或建索引。查询依赖的具名索引缺失时返回未知，不回退全表扫描。停用时切回稀疏读取入口，保留所有正式资产和凭证，索引移除由数据库持有方另行评估。

复验命令为 FAMILY_INDEX_LOAD=1 MINIFLARE_MODULE=/path/to/miniflare/dist/src/index.js node development/society/world63-family-vehicle-feed-core.test.mjs 。SQLite 60 万条匿名负载核对查询计划及末行重号。隔离 Workerd D1 玩家、NPC、成员各增加 16,384 行，读取器直接 SQL 读取 42 → 44 行。使用原 society_entities 主键，成员及车籍外部依赖为测试提供器，其内部成本未计。只证明按户原登记栏查询，不证明全国完整产权或地图位置。

## 当前家庭全国汇总

在授权、固定不变的原库只读快照中，调用 openFamilyVehicleStock(db,pin,familyVehicleReadAuthority,{readRegistry})。pin 使用已核对的 epochId、epochAt、manifestId、worldVersion、worldMs。readRegistry 可传 #1325 的 createFamilyRegistry 实例，缺省只核对登记栏。每次 await reader.advance(4) 读最多四户，按当前家庭键继续。读到 done 才提供合计。游标只在服务器内存存活，进程退出须从新快照重新开始。不可在每帧运行，不得让网页传户号、版本或读权限。

同户成员不会被分到两页。成员总量、事件数、C38 撤销、初始化纪元与世界版本前后复核。变更、证据矛盾或索引失效时丢弃本次结果。必须用不可变快照，分页之间的检查不能替代数据库快照隔离。没有当前户号者计入 unlinkedPeople，未实体化者进入 unmaterializedPeople。原区及城市按当前家庭的最小原人口序号归类，不是停车地址。每个地区空栏、未知、自有、在租、租期已满独立统计。缺少完整权属来源时 registeredOwned 和 visible 保持未知，零个观测个案不代表全区无车。

完整读取需要交叉核对每一辆车的实例、车主、代际、租赁性质、户号和同一世界版本。全国总量只有原 2,500 万人完整关联，产权和地图分别覆盖全部现行户时才可见。历史 13,227,834 户模型不参与当前分母。详见 world63-family-vehicle-feed-stock.mjs。只返回计数，绝不输出原成员、车牌、车辆或家庭标识。

独立运行上节 Workerd D1 命令。合入 #1325 的组合树另执行 CITY_NATIONAL=1 FAMILY_MOBILITY_INTEGRATION=1 node development/society/world63-family-vehicle-feed-core.test.mjs ，复用原民事事件、车行、银行、停车及产权读取，验证无车至两车、成员迁户与回售。没有对线上全库运行。回退只停调用及丢弃批次，不清除账目或原登记。

## 原库全国车籍

组合 #1325、#1330、#1336、#1356 后使用 createNationalVehicleRegister({manifestId,world},familyVehicleReadAuthority)。readRegistry 在单户入口同查正式成员、持有人、租用类型、玩家及 NPC 牌号和实例号，已有交车库存或重复停位会阻止核准。openStock 在原有按户分页中复用同一检查。原字段缺失仅在车籍机关对当前原始修订签发了有效无车决定时计为 reviewedEmptySlots，不能替代 explicitEmptySlots。没有正式账户、冻结、资料冲突等情况仍为未知。verifiedParked 只计已核验车辆的合法停位，地图可见数另需渲染来源。未完整覆盖时不发布全国总数。

经授权后，离线只读快照可用 CITY_NATIONAL=1 node tools/world63-family-mobility-stock.mjs /path/to/approved-snapshot.sqlite MANIFEST_ID 。命令保持同一只读事务，不拉取正式库，不建表，不保存个人明细或中间游标。需原成员和经济主体、familyRightsSchema、familyFeedIndexCandidates、原 familyLookupSchema 和一条新增 familyNpcBayIndex。失败丢弃本次汇总。停用时只关闭入口和读取，保留原始登记及审批。

预检 CITY_NATIONAL=1 FAMILY_MOBILITY_INTEGRATION=1 MINIFLARE_MODULE=/path/to/miniflare/dist/src/index.js node --test --test-concurrency=1 development/society/world63-family-vehicle-feed-{national,core}.test.mjs development/society/world63-family-mobility-registry.test.mjs 。隔离 D1 按既有外键次序先载入主体、再载入其非登录账户。

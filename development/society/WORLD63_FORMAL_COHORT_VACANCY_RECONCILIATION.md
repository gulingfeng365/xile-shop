# 60万人正式调度资格 → 当前真实针对性招聘岗位核对（只读源码）

## 范围及实际证据
R641 的现有全国调度资格群体是已批准的历史32256 + 新567744个明确序号范围，不等于实际居民、员工、可支配工资或已初始化。代码使用现有 `makeNationalQualificationRanges` / `previousWindows` 精确范围，并对实际正式 compact admission 回执及其 Merkle witness、当前正式来源、撤销状态、地区和 world version/processed time 重查。单个 lane 1–512 人；不将模型身份、历史档案教育或已初始化 synthetic actor 当作当前实际成年人、在职或待业人。正式状态初始化可读但未核实时报告 null，不以资格计算初始化。此任务没有访问任何实际个人源、执行生产操作或新建表/绑定/路由。

既有源调查（8个 GitHub 文件 blob 与实际工作基线一致）：`world63-formal-workforce-capacity-read` 的岗位报价、员工列表、既有消费、模型岗位容量、条件工资预留只是容量/需求观察，明确 `actualAvailableVacancies:null`、`approvedPayrollBudget:null`；`world63-formal-physical-worksite-read` 和公共服务规划也不把实体工位认定为正式空缺。独立职业试点的岗位和薪资不等于正式原库的 NPC 用工授权。既有 `prepareFormalEmploymentSourceBatch` 已由正式原库实际针对性 post、被批准真实资格、年龄、当前生命和职业状态进行匹配，但依赖未接通的独立 `readOfferCertificate/verifyOfferCertificate`。**未发现可以取代这三方真实用工/预算/工位权威的现有正式来源；本次不声称新正式岗位、真实批准工资额度或新个人已具备资格。** 实际官方现况仍应由根负责人的最新正式只读证据而非测试库确定。

## 具体可执行源码
1. `readFormalCohortTargetPostInventory(env,pins,formalCohortVacancyAuthority)`：一次有界 SQL，全国12行业实际已持久化正式针对性招聘记录，仅当前有效营业/招聘单位、真实同一零差额 post 回执、后续班次、未被选中、已存在未撤销 compact receipt、精确正式来源、地区和城市；只返回候选 receipt lane（不返回个人 CID/名册/用户数据）、按行业的记录数量和当前世界版本。限制4096组、1 lane最多512、拒绝重叠和版本变化。**只作为下一步输入索引，不是经核验空缺或个体资格。** 无岗位时不扫描1322条 lane/600000个人。
2. `createFormalVacancyCertificateBridge(db,{recruitment,worksite,budget},authority)`：把既有 matcher 所需的两个接口连接到三类独立真实域源，每个须提供可信 server-only `read(q)` 和 `verify(proof,q)`。无 provider 默认 null，不接受客户端/environment JSON 声称为真。scope 精确含 epoch/manifest + 当前world version/time、目标 ordinal/CID/generation、实际 firm revision/role/site/shift/wage、全国正式资格考试门槛；实际 D1 post、招聘旗、合法员工名单、当前真实现金报价、角色目录均独立重核。三类原始证据必须来自分别具有实际权威的已持久化 owner：
   - `formal-authorized-recruitment-owner-v1`：明确授权、真实未填岗位、实际当前服务或营业需求、独立需求回执、实际 offer 回执及资格种类。岗位旗/模型缺口不能替代。
   - `formal-worksite-shift-owner`：当前实际工位可用、原人员与班次无冲突、确切单一 vacancy。物理模型或配置容量不等于空缺。
   - `formal-current-payroll-availability-owner-v1`：当前实际有效工资预算 envelope、明确 owner 授权、确切预算 ID 和已授权额度、`conditionalEarmarkOnly:false`。现金可覆盖或现有条件预留不等于批准工资。
   - 三源 receipt 不得互换或复用；签名/其他真实证据核验由各源自身负责，桥接仅重核字段、独立核证结果、现行原库 post 和 head，合成只读 certificate 供既有 adapter；同实例证据与世界再次核对，不另建权限表，不签发正式批准。
   - 零考试角色须实际全国目录 `requirements(...).pass=0` 且角色本身无要求，专业岗位必须真实当前资格证明；已有历史教育属性不推导资格。
3. `createFormalCohortVacancyReconciler({c38,vacancyOwners})`：核实单个实际 cohort lane；当前无有效目标岗位或缺少其中任意域 provider 时，直接返回0个**已核实**可匹配岗位和未知全国真实 vacancy，不读取任何个体 C38 批次。存在既有针对性岗位和全部 provider，才调用已经存在的 `prepareFormalEmploymentSourceBatch` 和 `evaluateFormalEmploymentReview`（仅只读）复用真实当前 typed adult / canonical active member / current no occupation / professional proof / 独立 owner certificate / 不重复岗位与预算，最后仅返回 `summarizeEmploymentReview` 汇总，不公开 proposal CID、工资资产数据、也**不调用 commitIsolatedEmploymentReview** 或任何写入。模拟初始化不能代替真实 life-state；未成年、生活未知、已就业、资格未知的角色不产生供正式开发认定的任命。匹配是同一 lane 的只读评估，不等于实际招聘，也不得跨 lane 直接累加预算报价作全国资金承诺。

## 最终精确测试
源码和 native 测试均源代码候选，无实际部署。Node24、Miniflare/Workerd真实独立合成 D1：
- 2/2 PASS，runner 17417.392704ms；第1项10137.030475ms，第2项5743.458297ms。真实 compact review/admission SQL、Merkle witness、活跃和已撤销 receipt；实际新 inventory 无目标为0、有效一个候选 lane/一个针对性 post、排除已选择和撤销，拒绝篡改 count；缺少三类 owner 时个体读取计数0，原生命/就业/世界/正式 receipt 没有写入。
- 真实测试 D1 中现有零差额合法针对性招聘记录，分别覆盖商业零售与教育专业岗位；三个独立合成 Ed25519 证据源，拒绝不真实需求、条件预留、预算不足、实际工位未知/错址、验证失败、回执重用、专业岗位伪称零考试，旧证据在选择或 world change 后失败。使用原 matcher 和 review 对同一合成 fixture 产生1条只读 review proposal、未成年排除，实际身份/就业写入0。本测试的 owner 与历史身份来源皆为合成专用，不能当真实正式资格/招聘证明。
- 代码 SHA256 `97c2bfb50b1b5c4955393619d1d7aa8f549913b116376a6314b62878c4a02d58`；测试 SHA256 `3c367222b40eaf9910f8f9b5c0687c0af5754925fdd31ebdbf7d47b32927a631`。正式未读私人源、未创建账号/角色、未签发正式证明、未操作玩家资金、未修改原库或发布。

下一步：现有独立企业/政府各行业真实招聘、工位和工资预算 domain owner 需提供上述**现行持久化**事实读追踪与核证（不是为凑岗位生成虚假证明），在实际存在对应正式目标 post 与真实已激活、未就业、合资格人物时，经狭义审批才可进行实际只读候选核对；随后真实用工/资金/履历写入仍需独立专项授权和现有正式原 owner。没有真实提供方时保留 unknown, 不用模型量/已批准人口作为替代。

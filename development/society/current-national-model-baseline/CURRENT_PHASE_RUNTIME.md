# 2500万当前模型独立活动游标 v3（候选，非正式人群/经济写入）

基线为 #1631 的 v6590 当前开点，296区、25,000,000人、13,227,834户，原封存 manifest `14a52b8f…` 与 storage closure `0e23f5cd…`。原 #1316 每日核心不能直接恢复这个日中开点，否则会补算此前经济活动。本候选只从原 30日16:01 起运行**当前匿名计划活动**；原家庭现金、岗位持有人、经验、企业资金五列保留且逐区核验。此 PR 不代表完整正式自主生活、在岗、工资、出行载客、人群同步或交易；所有这些实际权益继续由各自正式 owner 验证。

- 原输入源根、原 gzip、物理分块、原静态 roster proof、每人岗位及原金额必须逐区通过校验，任何混入、中断/超界均拒绝。
- 当前活动独立 R2 prefix `current-phase-v3/<manifest>/...`，每区分 16,384 人，累计1677分片。不可变 frame SHA 与 ETag CAS head，回执确认后方成功。每批至多4个分片、1小时游戏经过时长。独立 `inspectBatch`/ `continueBatch` 恢复，不读取形式上的历史工资，不重启旧队列。
- 调整活动规则 v3：在原开点后按稳定匿名 ordinal 分散15–120分钟生效，工作日班次按12行业差异化8小时（农业7小时），医疗、治安、物流含晚班/跨午夜；学习、老年休闲、求职、购物与社交时段分散。每人 policy 切换与真实模型阶段跳转分别计数，始终保持 person-ms 守恒。规划活动并不等于已发生出行，也不生成真实居民。
- 原始正式双相时钟 worldMs 减原固定 epoch 得到累计经过时长；与显示日历、D1经济结算游标完全解耦。私有绑定获得时钟，暂停、epoch错误、回拨至已处理游标之前、同次revision变化或时间未到均拒绝。在需要撤回真实历史的特殊回滚中，须另有正式确认；此候选不会自动冲销金融。对实际经济 owner 的边界不作更改。
- 全国同一固定时间点需由协调者排队推进每一分片至 target，逐区封存后按296区 SHA 校验写全国 manifest 并CAS head。任何缺区、时点不一致、旧目标、重复地区均拒绝。不允许把不同更新时间相加当全国同步。全国摘要只来自计划状态。
- 私有 runtime 入口默认关闭，要求准确模式、原 manifest/closure/source root、到期时间及原时钟绑定；不注册任何生产路由、队列、定时器、正式身份或钱包权限。

## 验证（实际独立运行）

1. 原 v2 全296区、本地25,000,000人逐人恢复及一小时推进通过（1677分片，330.93s）；v3另行完整复核，最终数字将更新在证据文件/PR。两版均非正式执行。
2. 实际 Workerd + 独立 R2：真实原首区2个分片，重复请求、竞争不同目标 CAS、时间超限、暂停、禁用、源损坏、非法分片拒绝，原 gzip/source SHA 未变。
3. 实际 Workerd + 独立 R2：完全原封存 metadata 文件 SHA `e8907f22…`（112611 bytes）和原 closure hash 验证通过；首区和真实最大分拆区回读，原日历名义变更不会改变经过时间；private runtime scope到期拒绝、continue/inspect通过。
4. 实际 Workerd + R2 隔离合成 seal 语义：296区、两次全国 manifest CAS、缺区/重复区/旧目标拒绝、重放通过。合成测试不是实际全国封存结果。

运行：设置 `CITY_NATIONAL=1`、`MODEL_FIXTURE`（含已验原 `inputs` 和原封存模型 bundle）、`OPENING_FIXTURE`（296原 gzip+manifest）、`OPENING_CLOSURE`（原封存元数据，保留私有）、`MINIFLARE_ENTRY`（如未安装 miniflare 到常规模块路径）。然后分别执行 `node .../real-opening.test.mjs`、`node .../current-phase-workerd.test.mjs`、`node .../current-phase-host-workerd.test.mjs`、`node .../current-phase-seal-workerd.test.mjs`。源码实测不等于官网验收。

## 接入前置

以原 #1316 source bundle 的明确版本编译 `current-phase-runtime.mjs`；先验证原 static proof 和拟发布 worker binding 物理隔离。现有 input、opening 两个 R2 只读，输出为单独经站长批准的 R2；必要时使用既有专用隔离模型存储的独立物理目标（需经确认；不得写原封存或历史队列）。由 #32 单一协调者授权绑定/内部队列、限时scope、实际部署，固定 target、分区有界调度及截止条件，按今日实际经过时长开始；先观察独立输出再全量。此 PR 不启动任何正式计算或写入生产。正式经济/在场/人口仍未接通本活动游标，不可把本模型状态写成正式事实。


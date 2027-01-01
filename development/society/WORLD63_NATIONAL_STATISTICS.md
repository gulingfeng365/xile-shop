# 全国统计局

XL-29-NATIONAL-STATISTICS · [#29](https://github.com/gulingfeng365/xile-shop/issues/29) · [初版合并 #1032](https://github.com/gulingfeng365/xile-shop/pull/1032)

代码用于 World63 正式入口。集成后，官网已登录用户可在“全国人口与编号查询”打开“全国统计局”。页面显示存档结算时间和落后量，前台默认每分钟刷新，也可手动刷新和导出当前汇总。国家、州、城、区共 372 个层级节点。地区按人口编号的初始归属划分，迁居不会造成跨区重复。

## 人群和观测

“本期准入”从 R641 的 1,322 个不重叠分区核对有效回执，目标为原 32,256 人加新增 567,744 人。有效准入可以低于目标。“全部编号”在全国 2,500 万固定编号中查询同一类事件。切换人群不会改变调度范围。固定岗位的旧版 NPC 不属于这两组生成编号。活动分区使用各自最近一次通过校验的回执。生计与采购规划等单列为模拟活动。

“核对回执”逐地区展示 R643 初始化和 R645 活动。初始化覆盖人数等于独立初始化人数加初始沿用个人档案人数。成年人数只统计独立初始化时已核实为成年的人。独立初始化人数等于活动回执覆盖人数加待回执人数。后来转入个人档案者仍在回执覆盖内，只从模拟活动人数中扣除一次。缺少可靠回执时，相关项保留未知。

| 人数 | 计入依据 | 统计边界 |
| --- | --- | --- |
| 登记入住 | 生成身份、已消费的居住凭证、当前家庭与分房名单、房间和足够床位一致 | 未证明人物进屋或长期在家 |
| 当前在岗 | 有效任命、未撤销的在岗记录和地点对应，游戏时间在班次内 | 排除任职后离岗、离职、失去行动能力和班次结束 |
| 出行 | 核实当前代际、轨迹与位移。乘车另须有本人的乘客凭证和车辆移动凭证 | 步行、汽车、公交、电车跨方式按人去重。站点、候车和行程计划不计 |
| 通勤 | 原面包店步行链或核实到本人、工作地点、任命和班次的上班行程 | 属于出行子集。只计交通方已核实的行程 |

近 1 小时与 24 小时均按游戏时间，左开右闭。窗口人数（`travelled`、`commuted`）可以包含已经到达者。“结算时点”只计最后一步恰在结算时刻或有该时刻在途乘车凭证的人（`moving`、`commuting`）。全国和地区表使用同一份数据，切换到结算时点无须重查。各项可重叠。零表示对应来源可读且未找到合格记录，横线或 JSON 的 `null` 表示无法核验。

### 出行来源不完整时的核对方法

面包店通勤表和乘客凭证表分别核对。乘客表缺列时，保留可核实的步行及面包店通勤，不能据此认定无人乘车。面包店通勤表缺少 `trip_id` 时，保留合格的乘客凭证和步行记录。两项都不可用时，只计已核实的步行，通勤数未知。住宅登记也不能代替住宅实查。

仅在结构错误后检查列是否可用。检查不读取统计值，最终结果来自一次重新核对存档时点的完整批读。时点不符或其他读取错误时不返回部分合计。官网验收应从“全国人口与编号查询”进入“全国统计局”，分别核对近 1 小时、近 24 小时和结算时点的人数与覆盖说明。缺少真实来源的场景保留待验，不人为改表或补造回执。

点击“设为对照”在当前页内存保留一次汇总，手动或自动刷新后显示人数净变化。切换地区、人群、查询时间窗或专题，覆盖人数或纪元起点变化，在仅计步行与多种出行方式之间切换，读到较早的存档、常规刷新失败或会话失效时都会清除对照。两个窗口实际覆盖时长不同，窗口人数不比较。人数变化不能识别具体成员的去向。导出的 `displayPeriod` 记录所选视图，`period` 保留查询窗口，`comparison` 仅在对照有效时包含基准和差值。

## 民生与经济

此页仅现有 `XILE_OWNER_UID` 对应账号可读，小样本不外推。

- 全国模型失业率按求职人数除以模型就业与求职人数之和，须逐区守恒。实际样本限定正式成年活跃 NPC，近 7 游戏日申请、仍无任职且档案版本匹配者除以这类人与已任职者之和。全国实际失业率保留未知。
- 初始模型月收入分布依赖已核验的 C38 映射与原快照。近 7 游戏日实发工资按账户汇总，与雇主扣款及银行回执核对后分六档。工资不代表全部可支配收入。
- 挂牌空置率覆盖 63 城 1,890 套挂牌单位，扣除产权、有效租约和出生住房保留。公共初始住房另统计未分配率。实际物理空置率未知。
- 车辆拥有率按可核验玩家角色去重，自有车辆须有有效登记，租车不算自有。缺少正式 NPC 产权资料，保留全国 NPC 持有率为空。
- 企业按收支可核对的经营单位及已登记企业汇总，累计净额等于收入减成本减工资。机关和事业单位除外，迁移账从迁移时起算。

新增四项站长指标。成年 NPC 任职占比的分母是有可核验正式档案的活跃成年人。近七日领薪账户独立核算。NPC 私家车样本核对身份、经济账户、车辆实例与号牌，显式无车和未知分开。登记住址变更按人去重，原住户全部登记迁出才计迁出套数。住宅实查按当次完整核验的套数计算，只有明确确认无人常住的住宅才算空置。

## 可选的正式数据来源

- 交通方可在与游戏同库的已审核表上调用 `world63-statistics-transport-owner.mjs` 的 `appendVerifiedTransport`。表与不可变触发器由 `transportDDL` 定义。调用方用服务端的 `resolveCommittedLeg` 按回执号读取已提交的乘客和移动凭证。步行上班须匹配实际步行记录。无表时沿用原步行统计。表内各方式人数是有凭证的人数，空表不证明全国无人乘车。现有玩家公交记录和电车驾驶操作无法证明 NPC 乘车。
- 住宅方可按 `world63-statistics-living-owner.mjs` 的 `housingSurveyDDL` 准备表，通过 `appendHousingSurvey` 和受信的 `readApprovedSurvey` 提交同一时点、版本、房屋和几何信息下的整套常住人口核验。分房、房屋坐标和室内瞬时人数均不能代替实查。
- 两个来源均无对外写入口。统计模块不执行建表。生产启用须由对应业务方确认接受的凭证、迁移和回退方案。停用时先停止上游写入，保留已有回执。

## 历史趋势与增量核验

独立归档 Worker 的入口为 `world63-statistics-history-owner.mjs`，无 HTTP 入口。将 `world63-statistics-history-candidate.sql` 仅用于独立的 `XILE_STATISTICS_DB`。读取方和归档方均需要此绑定和 `WORLD63_STATISTICS_ARCHIVE=enabled-v1`。归档方另需原 `WORLD_CLOCK` 和 `XILE_DB`，双时钟沿用 `WORLD63_DUAL_PHASE=cutover-v1`。默认归档本期准入，全部编号可另用 `WORLD63_STATISTICS_POPULATION=index`。仓库不自动创建触发器或修改线上绑定。

由受信的结算任务调用 `captureStatistics(env,population)`，也可由该 Worker 的 scheduled 入口采集。每次串行核对整个统计范围后原子更新日、月、年三个游戏日历档位。需要稳定结算窗口，跨批变更即放弃。各期保留最后一次核验的存量及近 24 游戏小时去重数。无采集不补零，不累加不同天的通勤人数。全国页可看最近 90 个有记录的日、36 个月和 20 年。没有绑定时不显示图表。历史档案只有公开人口汇总，不含站长经济样本、个人标识、原始回执和令牌。

默认全国查询在同一数据库实例内复用通过验证的分区。完整扩容可调用 `createIncrementalNationalStatistics(db, approvedRanges)` 返回的刷新函数。核验初始 49,291 个分区后，只复核新活动回执对应的分区。缓存按数据库、审批清单与纪元隔离，依赖不可变表和连续行号。遇到撤销、时钟回退、行号缺口或增量超过 8,192 条，重新全量核验。覆盖与审批变动会使计算中的结果失效。在岗、工资、交通等时间敏感查询始终按结算时点重查。

## 接口与规模

沿用原会话和地图权限。仅允许 `GET /api/world/world63/society?feed=national-statistics`。浏览器导航使用 `Accept: text/html`。数据请求使用 `Accept: application/json` 和 `X-Xile-Map-Mode: national-63`。无公共缓存。页面和返回值均不包含个人标识、账户、地址或原始回执。

```text
/api/world/world63/society?feed=national-statistics&section=population&area=YD&population=scheduled&period=hour
/api/world/world63/society?feed=national-statistics&section=population&area=YD-BC&population=index&period=day
/api/world/world63/society?feed=national-statistics&section=economy
```

人口页默认值见第一行。地区仅接受版图内标识。服务端不接受客户端传入编号、世界时间、页清单或查询上限。跨批次核对世界版本、纪元、游戏时间、tick 及分区凭证变动。世界前移时重读一次。缺列仅影响相应来源。

普通在线查询先检查索引访问量。人员、人员事件与班次各限 16,384 条，移动头和轨迹各限 65,536 个索引记录。存在岗位入选索引时仅对入选项计数。超出时保留未知，避免将截断结果显示为全国人数。

经济账本的常规上限为 16,384 条，经营单位和登记企业各限 2,048 和 252 条。对较长的历史记录，仅在当前人员或账户清单完整且不超过 1,024 项时尝试补核。任职回溯须在读取上限内找到每位相关人员最近的任命或离职。申请样本须能覆盖所有潜在的当前求职者。工资须核对银行历史、账户版本、入账与付款授权。核不全的项目继续保留未知。

### 站长分批核算

- “查看事件依据与覆盖范围”内可启动。普通查询超限时按钮直接显示。请求人口接口时附加 `&batch=1`，仅限站长。每批最多 131,072 人，60 万人共 5 批，2,500 万编号共 191 批。只读查询不锁定世界。
- 第一批返回 `ETag`、统计范围和总批数。后续批次按序递增，原样携带 `If-Match`。凭证绑定范围、窗口、世界版本、纪元、时点、tick 和相关追加表的行号上界。每批前后均检查。依赖现有正式写入约束，头记录与人员状态变化须有追加回执，其他实体更新须推进世界版本。
- 返回值 `section=population-part` 中的事件数据只含该批小计。页面逐批累加，校验批号、人数、地区小计是否与合计吻合，以及通勤是否为出行的子集。全部吻合才显示合计并暂停自动刷新。取消、版本变化或请求失败会丢弃本轮小计。会话失效还会清空原报表。
- 缺少续批凭证返回 428，世界或依据变化返回 412。明细密集时先按最多 16,384 人定位精确编号，再按人拆分，每批最多 24 次精确读取。单人历史过长或读取预算不足返回 422。此时应选更小地区或核对完整只读快照。
- 班次超限时每批至多额外核对一次历史范围，最多 655,360 条入选记录。缺少入选索引时按全部选岗记录计。仅保留当前批首尾编号内、当时有效的完整班次键集合，最多 16,384 项。重新关联本人、任命、签到与地点，键不返回浏览器。超过上限仅在岗项保留未知。
- 世界持续变化时多批可能无法完成，建议使用固定只读副本。持续高密度在线统计仍需可核验的分区汇总。

### 扩容与只读快照

后续扩容用 `createNationalCohortRollup`。服务端须提供完整无重叠、保留原批次的正式审批清单。每次 `readNextPage` 最多 1,536 个分区，仅最后一页给出总数。读取不会创建审批、推进世界或写入任何业务数据。

`tools/world63-statistics-snapshot.mjs --snapshot /trusted/copy.sqlite /private/report.html` 由 Node 执行。只读事务内按准入区间及其补集分批，每批上限 131,072 个编号，同时计算两个时间窗。仅使用可信的已有 SQLite 副本。文件包含经济汇总，按私有资料保存，禁止提交。单机副本无权代替私有 C38 服务，缺少映射时模型收入留空。

## 复核

从仓库根目录运行。测试使用隔离合成数据，依赖 Node 24、esbuild 0.25.12、Miniflare 5、Python Playwright 与 Chromium。

```bash
export CITY_NATIONAL=1
export MINIFLARE_PACKAGE="$(node -p "require.resolve('miniflare')")"
node --test --test-concurrency=1 development/society/world63-statistics-{cohort,events,transport,batches,history,living,economy,runtime,cohort-native,native}.test.mjs tools/{compose-world63-statistics-main,world63-statistics-snapshot}.test.mjs
XILE_COHORT_SCALE=1 node development/society/world63-statistics-cohort-scale.test.mjs
XILE_EVENT_SCALE=1 node --test --test-concurrency=1 development/society/world63-statistics-{event,shift}-scale.test.mjs
STATS_PACKED=1 python3 development/society/world63-statistics-browser.test.py
CHROME_BIN="$(command -v chromium)" node tools/world63-full25m-population-panel-chromium.test.mjs
```

以下高负载测试可选，建议在至少 16 GiB 内存的隔离机器单独运行。每区使用独立的内存数据库，共生成 2,500 万个编号、5,000 万条合成回执。核对 296 区和 391 个区内批次。预期近一小时出行 2,500 万人，结算时点步行 1,250 万人。全国连续 191 批另由常规测试检查每批首尾编号。以上均不代表正式存档人数、单库并发量或世界实际调度能力。

```bash
CITY_NATIONAL=1 XILE_NATIONAL_MOTION_SCALE=1 node --max-old-space-size=512 --v8-pool-size=2 development/society/world63-statistics-national-motion-scale.test.mjs
```

## 组装与回退

交给 [#32 发布队列](https://github.com/gulingfeng365/xile-shop/issues/32) 匹配当前完整制品。`tools/compose-world63-statistics-main.mjs` 的 `buildStatisticsModule()` 构建独立运行模块。`composeStatisticsMain(source, expectedSHA)` 仅接受已核对 SHA 且五组写入开关均关闭的主文件。校验唯一分发位置、原人口面板和五个缓存引用链文件，逆向还原必须逐字节一致。任何不匹配应重新适配，禁止直接覆盖线上主文件。本次未执行生产迁移、绑定或调度变更。已含原统计局的宿主仅更新经核验的统计模块，勿重复插入路由。可选来源及历史归档分开启用。集成前可撤销本 PR，发布后回退应恢复上一个完整制品并核对原入口。

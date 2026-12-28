# 喜乐.shop 全国民生与玩家生活预算

全国民生模块接入 63 城集成分支 `integration/xl-63-single-signup-cutover`，沿用现有地图引擎、交通和 NPC 场景。人口、家庭和收入使用同一 C38 历史截面的匿名统计，覆盖 63 城、296 区、2,500 万人、13,227,834 户，含 5,463,382 个单人户。切换城市只改变查看范围。

## 全国覆盖核验

运行 `node tools/national-coverage.mjs` 可复核[全年逐区结果](development/society/national-life/evidence/national-coverage.csv)。以全国住宅已补建、第 1 天结束补齐学校和门诊为基准，逐日核对全部城市、区、城乡、六档收入组以及区内七个年龄段。漏区、重复计入、城乡错位、户数与人口不符或队列收支不平时停止。使用 `--write` 可重新生成结果。

每行对应一个区。城乡人数、户数、单人户和学龄人口为截面数量。`householdDays` 是每天纳入预算的户数之和，同一户全年计 365 次。`waitingSchoolDays` 按日累计候学人次，`waitingMedical` 是年末候诊人数。其他流量为全年合计。消费按城乡及收入组共用预算，未取得逐户收支、成员和实际房屋对应关系。全国汇总覆盖不能证明已为每户登记住房或实际成交。

## 游戏入口与权限

- 普通玩家可在 `/open-world` 的「找地点 → 本区房价与生活预算」比较当前片区的城乡、床位和品质。按需载入 296 区共 7,104 组参考价。收入只用于当前面板的预算运算，收起、关闭、切换身份、变更片区或将页面切到后台时清空。可把本市的面包房、中心医院和各学段最近的学校填入原有搜索框，路线和到访仍用游戏原流程。
- 「本市可见挂牌」使用同一登录会话已获得的公寓交易报价和面包房公开报价。只展示本市可见套数、七天租金区间、售价区间、营养餐单价和库存，不列住户、房号或户型图。没有可见报价不代表全市空置为零。七天开支合计使用本市七天租金区间、面包房当前单价和日常开支。家庭月收入按 7/30 折算，以其中 30% 计算租金上限，另外统计扣掉本周餐食及日常开支后仍可负担的套数。现货不足时显示缺口。挂牌没有户型筛选，片区 30 天参考月租单独显示。若上一次收到的是写入回执，面板至多请求一次普通只读刷新。不会提交交易或授予新权限。
- 原图房号及户型查询只保留在站长实验室。选择「住宅供给」与具体城市，展开「旧房改造与原街区门牌核验 → 核对原图房号与同层可用户型」即可查原图门牌和楼层。玩家地图不打包查询面板或目录，站点根路径也不提供这两个模块。原有获准居住和室内活动不变。
- 站长登录后进入 `/lab#national-life`。页面和 `/_labs/national-life` 都经过现有站长权限校验，访客及普通玩家返回 404。开发页使用匿名统计与物理索引，不读取个人存档，不写入正式人口、房产、租约、金融账本或世界时钟，也不授予分房或入户权限。开发初始化、旧房改造、路网和正式运行规则见[项目规则](development/PROJECT_RULES.md#开发期初始化与正常运行)。
- 2,500 万人为游戏设计截面，不能当成正式世界已完成初始化的角色数。下面的补建、租赁、服务和年度指标均为开发推演。提交集成分支不会自动更新官网。

## 构建与验证

在仓库根目录使用 Node 24，确保 PATH 中有 esbuild（验证版本 0.25.12）。已提交索引、开发页和玩家报价数据。全页脚本与开发数据只进入受保护的实验室。浏览器验证需 Python Playwright 和 Chromium，可用 CHROMIUM_BIN 指定路径。测试使用同一个回环服务和临时内存库，退出后关闭。

```sh
node tools/build-national-life.mjs --lab
node tools/national-area-prices.mjs --check
CITY_NATIONAL=1 node --test --test-isolation=none tools/national-area-prices.test.mjs tools/national-lab-access.test.mjs tools/national-map-assets.test.mjs tools/area-budget-public.test.mjs tools/national-budget-session.test.mjs
node tools/national-game-check.mjs
```

玩家资源采用 63 城的压缩资源表。`national-game-check.mjs` 调用 `python3 tools/build-city2d-worker.py --world63-owner-rollout` 构建本地玩家包，验证 `nationalMapAssets(files)` 无须二次修改。只有展开预算时才加载 `city2d-area-budget.js` 和 `city2d-area-prices.js`。不要用本地整包覆盖现役 Worker。

对于已保存的 #942 或已叠加 #1118 的旧包，使用 `node tools/national-map-assets.mjs <本地文件> <已独立确认的父文件SHA256>` 离线复核。组合器 `await composeNationalMapWorker(worker, {parentSHA})` 返回 `candidate`、`report` 和 `rollback`。它更新搜索窗和脚本版本，从玩家资源表撤下旧查询面板和目录，保留原室内模块及其他资源。已存在的预算和报价按原字节保留。未知版本、重复键、冲突资源及残留引用会中止组合。仅对摘要完全匹配的候选调用 `await rollback(candidate)` 才能还原原包。此操作不发布服务。

单独复核离线开发页时可运行 `node tools/build-national-life.mjs`，默认输出 `national-life-dev-25m.html`。此文件和开发索引均不得放到公开静态目录。

1. 在站长实验室打开「全国民生」。默认是住宅补建完成、公共设施尚未补建的第 1 天。要观察补建过程，选「重置」→「从补建前开始」。
2. 在「住宅供给」选一座城市或全国，再点「一键补齐」。已完成的城市不会重复建造。进入城市后按朝向和楼栋查看街道、正门和步道，展开开发核验区查看楼层、房号及估价。
3. 在「房价租赁」切换片区、床位、品质、楼层和家庭收入，比较租金负担。可导出当前范围内的片区行情。页脚可导出全国 63 城日报。
4. 调整收入、餐价、产能、学位或门诊容量，按天、周或 30 天推进。保存文件记录版本、参数、日期、单日网点调整、分城补建日期、限产记录和旧房方案。载入时重新计算并复核原楼层，不导入库存、余额、网点认证或户型几何。第 4 版仍可载入第 3 版记录，使用现行规则按顺序回放。

## 家庭消费与企业经营

在「家庭与企业」选择城市、行业、可用产能和持续天数，点击「按设定推进」。可用产能按全国生产设置折算，0% 为停产，100% 为对照。一次试验持续 1 到 30 天，随后恢复正常。继续推进可追踪复产后 7 天。开始下一次试验时，以当时的库存、资金和欠费为新起点。

试验组和对照组使用相同的初始库存、家庭现金、月租及全国参数。只有试验组进入实际推演合计。按本市购买力生成面包房订单，扣除现货并传递上游采购量，再从农场、货运站、加工厂到面包房逐级交付。每批投入一份原料产出两份商品。旧库存仍能售出，面包房当日补货次日开卖。未完成的产量按售价、产能、周转金和原料约束逐批归因，避免重复计损。

[限产复盘](development/society/national-life/evidence/production.json)记录喜乐城四个行业分别停产三天、随后恢复七天的结果。以加工厂为例，模拟第 2 至 4 天停产，当期加复产观察期共少卖 7,083,407 份餐食，全链净现金收益比对照少 50,006,365 联邦币。试验只使用分组和行业汇总，不读取个人金融账本或改动实际商店。

## 教育与医疗

在站长实验室的「教育医疗」选择地图网点和城市，查看各区的小学、初中、高中学生去向及候学队列。各校优先保留本校学生。学校关闭或缩减容量时，先在本市同学段安排转校，未能转校的学生进入队尾。剩余席位按原候学日期分配，同日需求按人数比例分配。各区取得名额后优先安排本区学校，再按区中心与网点街区中心的直线距离选择本市其他网点。距离只用于决定去向，不代表实际通勤里程。

门诊保留到达日期和七个年龄段的候诊人数，不重复接收仍在排队的人。原图由各市中心医院接诊。补建情景按同一队列选出当日能接诊的人，再优先安排本区门诊，剩余需求在市内按距离分流。当天接诊的人数、其中处理的历史候诊人数和等候天数可逐区复核。给定门诊物资时，每次接诊消耗一份，接诊量同时受人数上限和供给约束。

选定一家机构，输入学位数或门诊限额和物资，点「按此设置推进一天」即可模拟停课、转校或短缺，下一天自动恢复常规设置。指定原图机构的调整同时作用于原图和补建情景。区级规划单独推进。单日调整不能标注为已核验，也不能与正式核验快照混用。真实游戏学籍、问诊、治疗和库存不会被开发页更改。

### 一键补建学校和门诊

在「教育医疗」选择一座城市或全国并点击「一键补齐」。新建网点从次日接收队列，重复点击不会增加同一网点。切换「地图网点」「补建网点」「区级规划」可分别查看原图、原图加已补建设施、区级指标。三套队列单独推演。补建后选择城市可按学段、学校和楼栋核验原地图道路及门诊入口。

选址时依据原图首日各区分学段的候学缺口和七个年龄段的门诊需求上限，按聚居点需求分布分配。学校每栋四层，首层公共空间，其他三层各一间 24 人教室。每所小学至少两栋，每所学校最多十二栋，楼栋所在街区中心与主入口街区中心相距不超过 240 米。门诊首层接待，楼上两层共四间诊室，每间每日 15 人次。门诊需求上限额外预留 8% 以缓解积压。以上是开发期容量设定，未核实人员、物资或营业许可。只使用核验快照时，未核验补建网点不提供服务。

| 全国可补建 | 规模 |
| --- | ---: |
| 小学、初中、高中 | 2,345 所、833 所、708 所 |
| 教学楼与学位 | 41,671 栋、3,000,312 席 |
| 门诊部与日接诊能力 | 4,581 家、274,860 人次 |
| 网点所在街区 | 31,622 个 |
| 入口朝东、西、南、北的楼栋 | 15,747、15,684、12,099、2,722 栋 |

[逐城道路核验](development/society/national-life/index/service-roads.json)覆盖 46,252 栋建筑。按基准参数在第 1 天结束时补齐全国设施，第 2 天全部 3,434,040 名学龄学生都有学位，第 12 天清空候诊积压。全年就医需求与接诊均为 90,696,741 人次。详见[补建情景](development/society/national-life/evidence/expanded.json)和[原图及规划对照](development/society/national-life/evidence/year.json)。人次包含不同日期的重复就医。

## 住宅和街区

| 本次开发世界新增 | 数量 |
| --- | ---: |
| 城镇住宅 | 5,160,900 套 |
| 农村住宅 | 2,993,166 套 |
| 总计 | 8,154,066 套 |
| 其中规划租住 | 995,272 套 |
| 其中规划自有 | 7,158,794 套 |
| 楼栋和楼层 | 1,097,739 栋，共 6,474,726 层 |
| 街区和聚居点 | 590,606 个街区，覆盖 17,943 个聚居点 |

原地图可核验的城镇候选有 5,103,309 套，农村有 43,582 个门牌，其中 362 个床位数未知，不用于抵减缺口。按一至四人户型从大到小抵扣，城镇按全市缺口分摊到区及聚居点，农村按聚居点核算。不同地方和不同大小的空余房源不能任意互换。独立的设计表与街区实测口径禁止相加。套数够用也不能推断全部家庭已经有住所。

生成时避开既有建筑、水域、交通设施和在建地块，检查门前碰撞、步道、可通行道路和邻街接缝。本批全部落在原聚居点范围内。按临街面设置入口，东、西、南、北依次为 345,840、354,650、275,560、121,689 栋。北向入口通过新设步行支路接入原街道。索引中 `faces` 记录入口方向，`eastLink/westLink` 仅记录横街先向东、再向西找到的首个连通验证点，不表示建筑朝向或道路单行。查看[逐城核验结果](development/society/national-life/index/verification.json)。

### 旧房改造

在「住宅供给」选择城市并展开「旧房改造与原街区门牌核验」。可以按原门牌定位，或找全市下一处适合拆分、合并或重排的原有楼层。原图必须允许对应布局，原楼门须朝向可接通相邻街区的道路。页面会检查入口至路边是否可步行。可沿用或调整规划用途，合并不同用途的单间时需选定新用途。

点击「应用本层改造」会替换该层的旧方案，重新计算本市套数、床位和租住规划。整层和两间单间互斥。拆分时沿用原 01 室并增加 02 室，合户后撤去 02 室。其他楼层的门牌和规划用途保持不变，排序序号可能变化。点「恢复原层」可撤销该层改造。

这份方案独立于按原户数生成的全国补建和租赁模型。重放时按当前地图核对门前通路和户型，过期、重复和伪造的记录会被拒绝。没有把原有家庭迁出、把空置状态设为真或向正式登记接口提交任何改造。加层、扩建及调整出入口等其他类型仍按[项目规则](development/PROJECT_RULES.md#开发期初始化与正常运行)处理。

## 推演口径

- 价格采用游戏内联邦币。参考本地家庭收入、地价、租金中位指标、供需、面积、品质和楼层。以高收入家庭占比及地价识别 87 个高收入片区，保留经济型房源。月租预算取家庭月收入的 30%，月租按上月有效需求与空置量调整，每月变幅不超过 5%。售价由租金及地区估值倍数换算。各数值是游戏参数，不代表现实市场或已成交合同。
- 首月租住需求上限为 1,719,618 户，含减免租金目标。基准条件下模拟租出 1,084,654 套，未满足 634,964 户，其中 602,262 户的预算低于当地对应户型的经济型月租。通过 3,552 个城乡收入分组把月租按 30 日分摊到日常开支，再推演餐食需求、购买、商店库存、企业盈亏及生产补货。月内补建不追溯改写之前的支出。
- 按地区和年龄计算就学和就医需求，校验游戏地图的 567 所中小学和 63 家医院。默认每校 850 席、每院每日 60 人次为模型容量。可向 `advanceNation` 传入当日网点快照和 `verifiedOnly: true` 只使用核实容量。区级规划作为独立对照情景，不与地图网点叠加。

## 接口与复核

- 分配模块接入方式见[住宅供给接口](development/society/national-life/HOUSING_SOURCE.md)。按区、聚居点、床数和规划用途分页，读取已建成地图复核门口与道路。当前已完成 65,704 页、8,154,066 套的无重无漏检查，另抽查 7,751 个区位、床位和朝向组合。只有经独立核验且已保存的整层家庭住宅才可交原分配模块复核。

- `tools/national-street-pack.mjs` 的 `streetPack` 和 `tools/national-construction-pack.mjs` 的 `constructionPack` 读取索引。后者的 `prepareConstruction` 可按城市取得供给模型，按 `model.page(start, limit)` 分页，或通过 `model.resolve(homeId)` 反查。接入者在分配前仍需核对当前地图、占用、权属和授权。开发地图由 `constructionMap(base, [model])` 按需加载，不改原地图。
- `startNation(data, {built: false})` 可从补建前开始。调用 `finishConstruction(state, city)` 补齐一城，省略城市时补齐全国。读取 `supplyReport` 复核。正常运行不自动补建。示例见 `tools/national-integration.mjs`。
- 全量核验逐个反查原城镇的 5,103,309 个房号和全部新增房号。原城镇住宅按城市和户型抽查室内几何 5,233 次。使用 `--frontages` 会额外逐栋查验 1,097,739 栋新增住宅的实际路面、步道、正门、地址、原地块、楼高、行政区及邻接道路。新增住宅按聚居点、朝向和首末楼层抽查室内几何 36,342 次。365 天测试核对住户收支、租住与空置、库存、学位及候诊队列。浏览器测试使用 Python Playwright 和 Chromium，可用 CHROMIUM_BIN 指定路径。

```sh
node tools/national-construction-report.mjs
node tools/national-integration.mjs
node tools/national-production-check.mjs
node tools/national-remodel-check.mjs
node tools/national-expanded-check.mjs
CITY_NATIONAL=1 node tools/national-service-check.mjs
node tools/national-street-check.mjs
CITY_NATIONAL=1 node tools/national-construction-check.mjs
CITY_NATIONAL=1 node --test --test-concurrency=2 tools/national-{stock,care,economy}.cjs tools/national-{homes,market-cohorts,construction-blocks,construction-demand,housing-market,services,area-prices,housing-source,lab-access,map-assets}.test.mjs
CITY_NATIONAL=1 node --test --test-isolation=none tools/national-{map,market}.test.mjs
python tools/national-browser.py national-life-dev-25m.html
```

在 Bash 中可把 `--test-concurrency=2` 替换为 `--test-isolation=none`，验证在共享测试进程中也能正确读取索引。临时 D1 接口测试的依赖与命令见[住宅供给接口](development/society/national-life/HOUSING_SOURCE.md#验证)。

重新核验全部住宅入口时，以下命令使用已提交的供给索引，并在验证通过后写入[核验报告](development/society/national-life/index/verification.json)。报告汇总命令不传参数时仅比对当前索引、相关地图源码哈希与已保存的数字。开发工具不读取线上账户。

```sh
work=$(mktemp -d)
CITY_NATIONAL=1 node tools/national-construction-check.mjs --frontages development/society/national-life/index "$work/frontages.json"
node tools/national-construction-report.mjs "$work/frontages.json"
node tools/national-construction-report.mjs
```

如需从原始游戏地图重建，在仓库根目录依次执行以下命令，使用全新的 `national-index` 输出目录。生成器会跳过已有分片。更换基准后必须重新核验，不能沿用旧地图的结果。

```sh
CITY_NATIONAL=1 node tools/national-street-index.mjs national-index/urban
CITY_NATIONAL=1 node tools/national-rural-index.mjs national-index/rural.json
CITY_NATIONAL=1 node tools/national-construction-index.mjs national-index
node tools/national-street-check.mjs national-index
CITY_NATIONAL=1 node tools/national-construction-check.mjs national-index national-index/checked.json
CITY_NATIONAL=1 node tools/national-service-index.mjs national-index
CITY_NATIONAL=1 node tools/national-service-check.mjs national-index
node tools/build-national-life.mjs national-life-dev-25m.html national-index
```

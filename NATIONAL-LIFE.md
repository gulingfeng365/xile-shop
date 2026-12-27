# 喜乐.shop 全国民生与玩家生活预算

本分支将 R643 全国民生模块接到 63 城集成分支，基线为 `85f2a412dfd09e6f7aea5adbc39c1f7bdda2635e`。人口、家庭和收入使用同一 C38 历史截面的匿名统计，覆盖 63 城、296 区、2,500 万人、13,227,834 户，含 5,463,382 个单人户。切换城市只改变查看范围。

## 游戏入口与权限

- 普通玩家可在 `/open-world` 的「找地点 → 本区房价与生活预算」比较当前片区的城乡、床位和品质。按需载入 296 区共 7,104 组参考价。收入只用于当前面板的预算运算，收起、关闭和离开页面时清空。可把本市的面包房、中心医院和各学段最近的学校填入原有搜索框，路线和到访仍用游戏原流程。
- 「本市可见挂牌」使用同一登录会话已获得的公寓交易报价和面包房公开报价。只展示本市可见套数、七天租金区间、售价区间、营养餐单价和库存，不列住户、房号或户型图。没有可见报价不代表全市空置为零。下方 30 天估算基于开发模型，两个口径分别显示。没有新增交易请求或授权。
- 站长登录后进入 `/lab#national-life`。页面和 `/_labs/national-life` 都经过现有站长权限校验，访客及普通玩家返回 404。开发页使用匿名统计与物理索引，不读取个人存档，不写入正式人口、房产、租约、金融账本或世界时钟，也不授予分房或入户权限。开发初始化、旧房改造、路网和正式运行规则见[项目规则](development/PROJECT_RULES.md#开发期初始化与正常运行)。
- 2,500 万人为游戏设计截面，不能当成正式世界已完成初始化的角色数。下面的补建、租赁、服务和年度指标均为开发推演。提交集成分支不会自动更新官网。

## 构建与验证

在仓库根目录使用 Node 24，确保 PATH 中有 esbuild（验证版本 0.25.12）。已提交索引、开发页和玩家报价数据。全页脚本与开发数据只进入受保护的实验室。浏览器验证需 Python Playwright 和 Chromium，可用 CHROMIUM_BIN 指定路径。测试使用同一个回环服务和临时内存库，退出后关闭。

```sh
node tools/build-national-life.mjs --lab
node tools/national-area-prices.mjs --check
node --test --test-isolation=none tools/national-area-prices.test.mjs tools/national-lab-access.test.mjs tools/national-map-assets.test.mjs
node tools/national-game-check.mjs
```

游戏资源走 63 城现有的压缩资源表。`nationalMapAssets(files)` 生成传给 `world63OwnerEntry` 的资源集合，会移除旧户型目录并核对其余模块没有依赖。对已有本地 Worker 制品，可运行 `node tools/national-map-assets.mjs 路径` 只读检查。集成方可调用 `composeNationalMapWorker(worker)` 取得 `candidate` 和 `report`，保留原制品作回退。脚本只改地图入口对应片段、入口缓存版本、预算面板和旧目录所在的四个资源位置，校验逆向恢复与原始文件完全相同，遇到并行改动冲突即停止。它不发布服务。旧的通用构建脚本预期较早的页面结构，不能用于此集成基线。

单独复核离线开发页时可运行 `node tools/build-national-life.mjs`，默认输出 `national-life-dev-25m.html`。此文件和开发索引均不得放到公开静态目录。

1. 在站长实验室打开「全国民生」。默认是已经完成补建的第 1 天。要观察补建过程，选「重置」→「从补建前开始」。
2. 在「住宅供给」选一座城市或全国，再点「一键补齐」。已完成的城市不会重复建造。进入城市后按朝向和楼栋查看街道、正门和步道，展开开发核验区查看楼层、房号及估价。
3. 在「房价租赁」切换片区、床位、品质、楼层和家庭收入，比较租金负担。可导出当前范围内的片区行情。页脚可导出全国 63 城日报。
4. 调整收入、餐价、产能、学位或门诊容量，按天、周或 30 天推进。保存文件仅含数据版本、参数、日期、单日网点调整和各市补建进度。第 4 版仍可载入第 3 版记录，使用现行规则按顺序回放。

## 教育与医疗

在站长实验室的「教育医疗」选择地图网点和城市，查看各区的小学、初中、高中学生去向及候学队列。各校优先保留本校学生。学校关闭或缩减容量时，先在本市同学段安排转校，未能转校的学生进入队尾。剩余席位按原候学日期分配，同日需求按人数比例分配。每个区取得名额后按区中心与网点街区中心的直线距离优先安排。距离只用于决定去向，不代表实际通勤里程。

门诊保留到达日期和七个年龄段的候诊人数，不重复接收仍在排队的人。各区归入本市中心医院。当天接诊的人数、其中处理的历史候诊人数和等候天数可逐区复核。给定门诊物资时，每次接诊消耗一份，接诊量同时受人数上限和供给约束。

选定一家机构，输入学位数或门诊限额和物资，点「按此设置推进一天」即可模拟停课、转校或短缺，下一天自动恢复常规设置。调整只作用于地图网点情景中的指定机构。单日调整不能标注为已核验，也不能与正式核验快照混用。真实游戏学籍、问诊、治疗和库存不会被开发页更改。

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

## 推演口径

- 价格采用游戏内联邦币。参考本地家庭收入、地价、租金中位指标、供需、面积、品质和楼层。以高收入家庭占比及地价识别 87 个高收入片区，保留经济型房源。月租预算取家庭月收入的 30%，月租按上月有效需求与空置量调整，每月变幅不超过 5%。售价由租金及地区估值倍数换算。各数值是游戏参数，不代表现实市场或已成交合同。
- 首月租住需求上限为 1,719,618 户，含减免租金目标。基准条件下模拟租出 1,084,654 套，未满足 634,964 户，其中 602,262 户的预算低于当地对应户型的经济型月租。通过 3,552 个城乡收入分组把月租按 30 日分摊到日常开支，再推演餐食需求、购买、商店库存、企业盈亏及生产补货。月内补建不追溯改写之前的支出。
- 按地区和年龄计算就学和就医需求，校验游戏地图的 567 所中小学和 63 家医院。默认每校 850 席、每院每日 60 人次为模型容量。可向 `advanceNation` 传入当日网点快照和 `verifiedOnly: true` 只使用核实容量。区级规划作为独立对照情景，不与地图网点叠加。

## 接口与复核

- 分配模块接入方式见[住宅供给接口](development/society/national-life/HOUSING_SOURCE.md)。按区、聚居点、床数和规划用途分页，读取已建成地图复核门口与道路。当前已完成 65,704 页、8,154,066 套的无重无漏检查，另抽查 7,751 个区位、床位和朝向组合。只有经独立核验且已保存的整层家庭住宅才可交原分配模块复核。

- `tools/national-street-pack.mjs` 的 `streetPack` 和 `tools/national-construction-pack.mjs` 的 `constructionPack` 读取索引。后者的 `prepareConstruction` 可按城市取得供给模型，按 `model.page(start, limit)` 分页，或通过 `model.resolve(homeId)` 反查。接入者在分配前仍需核对当前地图、占用、权属和授权。开发地图由 `constructionMap(base, [model])` 按需加载，不改原地图。
- `startNation(data, {built: false})` 可从补建前开始。调用 `finishConstruction(state, city)` 补齐一城，省略城市时补齐全国。读取 `supplyReport` 复核。正常运行不自动补建。示例见 `tools/national-integration.mjs`。
- 全量核验逐个反查旧城镇房号和全部新增房号，按聚居点、朝向和首末楼层抽查新增户型几何 36,342 次。365 天测试核对住户收支、租住与空置、库存、学位及候诊队列。浏览器测试使用 Python Playwright 和 Chromium，可用 CHROMIUM_BIN 指定路径。

```sh
node tools/national-integration.mjs
node tools/national-street-check.mjs
CITY_NATIONAL=1 node tools/national-construction-check.mjs
node --test tools/national-stock.cjs tools/national-care.cjs tools/national-economy.cjs tools/national-homes.test.mjs tools/national-market-cohorts.test.mjs tools/national-services.test.mjs tools/national-housing-market.test.mjs tools/national-construction-demand.test.mjs tools/national-construction-blocks.test.mjs
python tools/national-browser.py national-life-dev-25m.html
```

如需从原始游戏地图重建，在新的空目录中依次执行以下命令。生成器会跳过已有分片。更换基准后必须重新核验，不能沿用旧地图的结果。

```sh
CITY_NATIONAL=1 node tools/national-street-index.mjs national-index/urban
CITY_NATIONAL=1 node tools/national-rural-index.mjs national-index/rural.json
CITY_NATIONAL=1 node tools/national-construction-index.mjs national-index
node tools/national-street-check.mjs national-index
CITY_NATIONAL=1 node tools/national-construction-check.mjs national-index national-index/checked.json
node tools/build-national-life.mjs national-life-dev-25m.html national-index
```

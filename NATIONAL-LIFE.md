# 喜乐.shop 全国民生开发页

基于游戏 R643 的 `3ab58dd3d415b089be2563c40a66636da98572cd`。人口、家庭和收入使用同一 C38 历史截面的匿名统计，覆盖 63 城、296 区、2,500 万人、13,227,834 户，含 5,463,382 个单人户。切换城市只改变查看范围。

这是与玩家入口隔离的离线开发工具。代码、索引和测试在 `development/society/national-life/` 和 `tools/`，未修改 `site/`。工具不读取个人存档，不写入正式人口、房产、租约、金融账本或世界时钟，不提供住户身份、分房或入户权限。开发初始化、旧房改造、路网和正式运行规则见[项目规则](development/PROJECT_RULES.md#开发期初始化与正常运行)。

## 打开开发页

在仓库根目录使用 Node 24，确保 PATH 中有 esbuild（验证版本 0.25.12）。预计算索引已随分支提交。已下载交付包的开发者可跳过构建。无需把文件放进玩家站点。

```sh
node tools/build-national-life.mjs
```

HTML 包含完整的脚本和数据。若浏览器限制打开本地文件，可用 Python 3 运行以下命令，在本机浏览器访问打印的地址。该模式只提供这一个文件，不需要 Playwright，不访问外网。按 Ctrl+C 停止。

```sh
python tools/national-browser.py national-life-dev-25m.html --serve
```

1. 打开 `national-life-dev-25m.html`。默认是已经完成补建的第 1 天。要观察补建过程，选「重置」→「从补建前开始」。
2. 在「住宅供给」选一座城市或全国，再点「一键补齐」。已完成的城市不会重复建造。进入城市后按朝向和楼栋查看街道、正门和步道，展开开发核验区查看楼层、房号及估价。
3. 在「房价租赁」切换片区、床位、品质、楼层和家庭收入，比较租金负担。可导出当前范围内的片区行情。页脚可导出全国 63 城日报。
4. 调整收入、餐价、产能、学位或门诊容量，按天、周或 30 天推进。保存文件仅含数据版本、参数、日期和各市补建进度，重新载入时按顺序回放。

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

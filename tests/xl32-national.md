# 第二组交通运营 · 贯通高铁与站台候选补丁

基线 R483（097491e），独立分支 work/xl32-transit。两份补丁只用于统一集成者评审和隔离复现。没有改动正式入口或发布。初次失败详情见 [逐项排查](xl32-handoff.md)。

## 两档接入

1. `tools/xl32-integration.patch` 接入既有 10 站的 G901 / G902、校园公交优先权、原有桥段修正建议、叫车面板与银行命令。包含共享入口、构建清单和铁路行程分发。地图组需复查桥位及进站让行。启用新贯通车需在隔离环境指定 `XL32_RAIL=isolated-v1`，叫车独立使用 `XL32_CAB=isolated-v1`。这些开关不控制地图几何和环境车逻辑。
2. `tools/xl32-national.patch` 依赖第一份补丁，新增 15 个候选站、17 个区间和站内接驳目录。扩展地图的站点与区间在打入此补丁后生效，请勿仅凭开关关闭就发布。需要地图组和统一集成者批准站址、曲线、出入口和高架位置。

| 车次 | 两端 | 经停站数（含首末） | 单程运行时长 |
|---|---|---:|---:|
| G901 / G902 | 喜乐西站 ⇄ 潮田北站 | 10 | 9 分 54 秒 |
| G903 / G904 | 石澳高铁站 ⇄ 禾阳高铁站 | 12 | 10 分 11 秒 |
| G905 / G906 | 海棠北站 ⇄ 丹梁高铁站 | 10 | 7 分 56 秒 |

沿用现有高铁时长、车站检票和行程记录。新增车次名与中间站停靠 9 秒为试点设定，不加收新票价。按实际轨道区间依次运行，不跳站。选定终点后只在起点验票，续乘从已确认行程派生。到站时间锚定第一次发车时刻，网络延迟不延长后续区间。下一站下车和撤销请求由服务端保存，保留单段原车次。跨线方案优先少换乘，再比较车上时长，换乘时仍须在真实站点重新检票。暂不限制席位。

扩展版 25 座城市共 600 个有方向的站点对，294 对直达，306 对一次换乘。检查了每条方案的站点衔接，6 个方向均走过隔离银行与行程接口。新站址按当前和模拟第 12 年两种地图筛选空地。区间沿用原投影和弧长算法，隧道按地块调查结果生成。17 段新线各有一段 2 公里候选高架，未核验所有跨线立交、运行图冲突或其他分支新增地块。地铁接驳目录不代表新增地铁实车已运营。

## 验证与限制

- 云浏览器使用隔离的实际乘车对话框、车厢行程条、模拟检票定位和 owner 接口。喜乐西站登乘 G901，途中刷新、自动续乘、终点潮田北站下车，反向乘 G902 在鹭港北站提前下车。未在正式账号或完整主站地图验收。后加的持久化下车请求、站内倒计时和扩展线以自动化测试为准。
- 原地图 G113 港区水道与 G167 海棠外港的引道移入最近净空区间。旧图 G167 锦湾口超过全国线终点，候选位置保留相对终点的距离。没缩短桥长，前后各保留 480 米引道。全国图跳过仅旧图才有的地块置换测试。
- 公交改动针对大学路东站南向来车与总统府西北站转弯、站前车道。原场景 26 项长测通过。扩大班次后另设长测，不把原回归通过等同于全部班次都无冲突。
- 叫车沿用银杏路和大学路双向试点及 6 / 8 联邦币测试价。中断下车仅在同一标签、角色、最近回执、同站位置及目的地点都吻合时恢复，期限 120 秒。浏览器禁用存储时只有内存凭据。未接入途中动态改令和全路网避碰。
- 未修改共享数据库结构、世界时钟、角色身份、职业或工资。回滚前须先停止新订单和贯通车检票并等在途乘客下车。先撤扩展地图补丁，再撤基础补丁，恢复对应静态构建。勿删除已入账的回执和历史。

## 可选的定时发车

隔离环境可将 `XL32_RAIL` 设为 `timetable-v1`。默认未配置时关闭贯通车检票。原单段车次继续保留，时刻表只约束新增贯通车。按既有行车时钟计算同一班车在各站的发车时间，两个乘客可从不同站登上同一班车。每 150 秒一班，发车前 9 秒开放检票，发车瞬间关闭。候选间隔覆盖最长的 G156 区间 130 秒及停站时间。三条线同向经过 G102 时相隔 50 秒，按双线分方向计算。未纳入其他列车、站台容量或实际闭塞信号。班次参数需运营方确认。

客户端倒计时仅作提示，服务端根据环境开关、检票口、行车时钟和班次号判断，过期需重新选车。下车和续乘从已签发的行程计算。跨线查询展示车上时长，等车时间另外计算。时刻表测试按每个起终点建立独立沙箱，连续乘坐另做实时长测。

`tools/xl32-legacy-road.patch` 为第三组单独评审的旧图行道树建议，默认不应用。可在基础副本另行打入并取消 CITY_NATIONAL 后运行 `node tools/city2d-transit.test.mjs`。

## 复现

从未打补丁的 PR 分支执行。生成器在临时副本按顺序检查并应用补丁，不会修改检出目录。保留默认地点与扩展地点两档。

```sh
export CITY_NATIONAL=1
node tools/xl32-stations.mjs
node tools/xl32-route.mjs
base=$(python3 tools/xl32-stage.py)
wide=$(python3 tools/xl32-stage.py --network)
cd "$base"
node tests/xl32-express.qa.mjs
node tests/xl32-bank.qa.mjs
node tests/xl32-cab-resume.test.mjs
node tools/city2d-campus-federal-bus.test.mjs
node tools/city2d-transit-platform.test.mjs
cd "$wide"
node tests/xl32-national.qa.mjs
node tests/xl32-timetable.qa.mjs
node tests/xl32-rail-matrix.mjs
node tests/xl32-rail-matrix.mjs --timetable
node tools/city2d-rail-reserve.test.mjs
node tools/city2d-rail-clearance.test.mjs
node tools/city2d-route-survey.mjs xl32-current-survey.js
cmp xl32-current-survey.js site/city2d-rail-survey.js
```

可选长测在对应副本运行。时长参数按真实秒数计算，完成时允许最后一次测试仍在途中。以下每个命令只操作临时沙箱。

```sh
node tests/xl32-rail-soak.mjs 1200 --network --timetable
XL32_FIRST_CYCLE=1 XL32_CAMPUS_CYCLES=100 node --test-name-pattern='keeps the door' tools/city2d-campus-federal-bus.test.mjs
```

本机隔离车站使用 `node tests/xl32-rail-preview.mjs`，只绑定 127.0.0.1 的 4818 端口。叫车使用 `node tests/xl32-preview.mjs`，端口 4817。按仓库预览规范单独运行并关闭。

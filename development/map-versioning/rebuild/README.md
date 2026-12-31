# 全国地图重建 · XL-MAP-02

2026 年 12 月 29 日 16:36 UTC，官网完成[地铁修订](review/stations/evidence/official-release.json)。本次发布使用 `rail-map/`，保留 `candidate/` 复核首次发布和旧行程。建筑改造继承原线路、站口和场站审查记录，同时重查改造区的几何、沿街门与接驳路线。下文的 13:06 记录对应首次发布。

地铁贯通、换乘、出入口和车辆场站的后续修订见[地铁复核说明](review/stations/README.md)、[新版全国分片](rail-map/)及[对应凭据](review/stations/evidence/)。`candidate` 保留为原发布版和旧行程迁移依据。下列统计与回执对应第一次全国切换。

本目录交付原耽国 **12 州、63 市、296 区、18,138 个聚落** 的全国统一版本。原始地图和交接资料均不含玩家存档。代码、地图和官网部署分别核对，以发布回执和实际验收为准。

2026 年 12 月 29 日 13:06 UTC，官网 `/open-world` 一次切换至本修订。发布时 Cloudflare 回读该版本占 100% 流量。入口仍需原官网账号。原有角色由服务端接入新版，未建角色沿用原登记流程。见 [发布回执](review/evidence/official-release.json) 和 [#32 交接](https://github.com/gulingfeng365/xile-shop/issues/32#issuecomment-8186549821)。这两份记录描述本次切换时的状态，后续发布前要重新核实当前版本。

官网已核对 69 个模块、89 个绑定、19 个匿名 HTTP 响应和 49 个公开资源。全量回归 501 项，接入回归 8 项。步行、全屏、乘降和换乘的实际操作在隔离浏览器完成，登录官网后的专号验收另计。复验时以 [行程记录](review/evidence/official-transfer.json) 区分模拟角色和线上角色。

- [八项接口及局部更新](INTERFACES.md)
- [实际全国分片](candidate/) 与 [独立版本和验收结果](review/evidence/)
- [原角色接口、权利核对与回退](release-gate.md)
- [官网入口、角色行程与复核](official/README.md) 和 [浏览器实测](review/evidence/browser.json)

## 版本及来源

| 项目 | 封存值 |
| --- | --- |
| 地理 | YD · 350,000 km² · XL-KM-SE-1 · 24 游戏单位 / 米 |
| 地图修订 | `xl-map-02-abaac880d253f4eb34be3271` |
| 清单 SHA-256 | `83dec8a41e65826f5a3cc6227710e0a48525ca2949ecad6ac2fcd781fa8b34ee` |
| 候选浏览器资源与地图交接摘要 | `2fc8f5dfe01af8e5f1ac8172b2498507faedbe0c84ec4d81c418b6b77a3bf18e` |
| 原始索引 | `dcf5642eff4f8f3c0ed7d1c6c9c78e564a242533` |
| 修轨前量测版 | `xl-map-02-01d8bea03c29def0a16893cb` |

前置成果按 #1446（`d5b395aa`）、#1448（`0248f215`）、#1449（`fb5bceac`）顺序并入重建分支，同时保留道路和设施测量依赖 #1447、#1452。旧候选的通过项、冲突记录及原始输入均可单独追溯。生成时以本次封存目录为基础，按实际需求重新测量全部区。整合分支更新不会自动改动已分配的门牌序号。

`candidate/` 含外部可复算的清单、门牌索引、296 个区片及本地 pin 共 299 个文件。其中 298 个为地图读取对象。运行和验收应各自固定审核过的清单摘要，不信任待验目录自报版本。变更原档会被拒绝。行政区、楼栋、路口、街段、门牌、车位和线路沿用永久 ID，几何变动写入新修订。

## 看地图和统计表

仓库根目录进入本目录后执行。复核环境使用 Node 24，Python 3.12。单文件浏览器地图不需要服务或账号。全套验收另用 Shapely 2、NumPy、Playwright 和可用的 Chromium。导出 Excel 时使用 XlsxWriter，读回验收使用 openpyxl。

```sh
cd development/map-versioning/rebuild
export CITY_NATIONAL=1
TEMP_MAP=$(mktemp -d)
PIN=review/evidence/pin.json
node candidate.test.mjs
node services-national.mjs candidate "$PIN" 2 "$TEMP_MAP/doors" > "$TEMP_MAP/services-national.json"
node review/transfers.mjs candidate "$PIN" "$TEMP_MAP/doors" > "$TEMP_MAP/interchanges.json"
cmp review/evidence/interchanges.json "$TEMP_MAP/interchanges.json"
node review/build.mjs candidate "$PIN" "$TEMP_MAP/map.html" "$TEMP_MAP/doors"
node review/tables.mjs candidate "$PIN" "$TEMP_MAP/tables.json"
python3 review/workbook.py "$TEMP_MAP/tables.json" "$TEMP_MAP/districts.xlsx" review/evidence/services-national.json review/evidence/interchanges.json
python3 review/check_workbook.py "$TEMP_MAP/districts.xlsx"
```

- 下载后在新版 Chrome 或 Edge 打开 `map.html`。选择州、市、区，切换全国、街区、室内和地铁视图。图内可拖动缩放。建筑正门按实际朝向绘制，室内平面统一将正门转向下方。
- 输入 `road-597308753#101` 查看历史住宅房号及两层户型。切换楼层后分别观察建筑面积、房间可用面积、角色可走面积。输入 `road-597308753#404` 应拒绝不存在的楼层或房号。
- 输入 `xlr-yd-bc-04-village-0005` 或选择「查看全国最长线路」定位松泉区的地铁。单程 56.87 公里，站间车程 57 分 17 秒。选择「起点住宅」或「目的商店」核对门牌。「沿线站点」分别定位站口邻近建筑。输入 `xlu-yd-yl-01-main-0001-l5` 查看云岭市通勤 5 号线。配车数、行车间隔和两方向的车程来自运行时刻表，候车和进出站用时另算。
- 在「街区」点击住宅查看逐楼核准的一条可行购物路线。试用 `xlb-yd-xl-04-village-0174-1p` 查看两程地铁与换乘距离，`xlb-yd-bc-01-hamlet-0025-7` 查看经过地下人行通道的步行路线。可从店名跳转到店铺再返回原住宅。接驳距离包含升降和通道，按去回较长一侧显示。路线是规划验收用的可达证明，实际人物仍按自身目的地、时间和当前路况规划。
- `doors` 是临时逐门量测目录，约 320 MB。生成离线地图时逐区比对 `services-national.json` 中封存的摘要，再为每个住宅门牌建立索引。浏览器按区解压并复核。省略地图导出命令的最后一个参数可只看基础地图、站线和聚落代表行程。
- 工作簿按区提供家庭分组、住宅套数、公共设施、土地与路网、购物接驳。按设计列出住宅户型和设施类型，按线路及停站入口列出地铁明细。换乘站按公共实体 ID 去重。「换乘明细」的 202 行按去回方向列出四个站口、换乘地块、三段接驳距离与两段车程。
- 无头复验使用 `node review/check.mjs "$TEMP_MAP/map.html" "$TEMP_MAP/screens" --all`。本次受管浏览器禁止直接访问本地文件地址。桌面和手机尺寸均使用断网 Chromium 的内存响应读取文件原文、校验区片摘要，不启动 HTTP 服务。已安装的系统浏览器可通过 `CHROMIUM_PATH` 指定。

## 从头复建并验收

下列步骤接续使用同一临时目录。所有生成目标必须为新路径。线程数可在 1 到 16 之间选择。先重建量测基准，确认布局没有改变，再按固定线路和聚落接通记录重建各区。未完成全部分片时不会签发可读版本。

```sh
set -e
BASE="$TEMP_MAP/survey"
ROOT="$TEMP_MAP/map"
OUT="$TEMP_MAP/worker"
node build.mjs "$BASE" 4 --survey-base > "$TEMP_MAP/base-summary.json"
cmp review/evidence/survey-pin.json "$BASE/pin.json"
node build.mjs "$ROOT" 4 > "$TEMP_MAP/summary.json"
cmp "$PIN" "$ROOT/pin.json"
diff -qr candidate "$ROOT"
node verify-bundle.mjs "$ROOT" --base "$BASE" --pin "$PIN" > "$TEMP_MAP/geometry.json"
python3 check_land.py "$ROOT" > "$TEMP_MAP/land.json"
node compatibility-audit.mjs "$ROOT" --pin "$PIN" > "$TEMP_MAP/compatibility.json"
node compat-ledger.mjs "$BASE" "$ROOT" "$PIN" > "$TEMP_MAP/allocations.json"
node settlement-check.mjs "$ROOT" --previous "$BASE" --strict > "$TEMP_MAP/settlements.json"
node services-national.mjs "$ROOT" "$PIN" 2 > "$TEMP_MAP/rebuilt-services.json"
cmp "$TEMP_MAP/services-national.json" "$TEMP_MAP/rebuilt-services.json"
node shopping-replay.mjs "$ROOT" all > "$TEMP_MAP/shopping.json"
node metro-runtime-audit.mjs "$ROOT" 2 > "$TEMP_MAP/metro.json"
node itinerary-audit.mjs "$ROOT" "$TEMP_MAP/legs.json" directory > "$TEMP_MAP/itineraries.json"
for name in housing activity interior interior-visit frontage walkers transit transit-terminal metro-city
do
  node "$name-audit.mjs" "$ROOT" > "$TEMP_MAP/$name.json"
done
node worker-bundle.mjs prepare "$ROOT" "$PIN" "$OUT" > "$TEMP_MAP/worker.json"
DIGEST=2fc8f5dfe01af8e5f1ac8172b2498507faedbe0c84ec4d81c418b6b77a3bf18e
node worker-bundle.mjs verify "$OUT" "$PIN" "$DIGEST"
node review/run-tests.mjs "$BASE" "$OUT" > "$TEMP_MAP/tests.json"
```

`review/run-tests.mjs` 串行运行本目录全部测试和原地图、交通模块的相关回归，逐个测试计数，遇到失败、取消或跳过时返回非零。整包测试还比对本次编译的资源和 304 个浏览器对象。重放使用内存或临时 SQLite。最终只读发布检查见 [交接说明](release-gate.md)。没有正式持有人时，预期返回 `live-head-unconfirmed`、`attempted=false` 和退出码 2。

## 四条工作线的验收口径

**住宅**　以 C38 的城镇和乡村分组、收入档、家庭规模及人口为边际约束，估算联合户数。4,811,184 栋住宅共有 14,287,935 套，覆盖 13,227,834 个模型家庭，另含 1,046,397 套预留与 13,704 套保留余量。逐套检查 432 种设计。全国需求和住宅按门牌核算，室内控制器另对每个聚落抽样。模型不证明实际入住、收入或产权。

**设施**　244 种非住宅设计共 125,588 栋。按用途分别核算学位、病床、顾客位、工位及其他设施容量。当前设计假设为每千人 3 张病床、生产两班制、规划有商场的地区每千人 6 个高峰顾客位。实际营业、签约和录用数据由原系统提供。只把能提供零售服务的建筑计入购物目的地。

**地块与交通**　独立检查 664,597 个街区、4,936,772 栋建筑、9,206,111 层、73,056,356 个功能房间和 10,581,662 个设计车位。净房间面积、扣除固定家具后的净空与半径 8 单位的角色中心可走面积分别统计。建筑正门、临街面、地块、停车位和通行路线使用同一坐标。原聚落的 505 组断点接通情况见 `settlements.json`。

- 全国 6,783 条地铁线共 13,812 座实体站、13,814 个公共站口。按线路计有 13,874 个停站和 13,876 条站口记录，换乘站在各线分别列出。铺轨总长 29,616.77 公里，单程和回程分开计量，共轨只计一次。最长接驳单程 56.87 公里。
- `review/transfers.mjs` 对需要两趟地铁的 101 个门牌逐一复核去回方向。202 次行程逐段记录进出站口和接驳距离，其中 7 个门牌使用次入口，33 个门牌在不同地块间换乘，最长换乘距离为 124.875 米。输入 `xlb-yd-xl-04-village-0174-1v` 核对丰泽区田园村 28 新站 2 号口。
- `services-national.mjs` 直接遍历本版住宅门牌，无需先前的例外清单。4,336,666 栋可步行到实际零售店，474,518 栋有接驳地铁。步行上限为每段 800 米，乘车距离另计。正反向通路、入口位置、水面、桥面和换乘均按实际走线检查，直线只用于排除必然过远的目标。
- `shopping-replay` 另对分配了具体购物线路的 53,068 个住宅门牌重放 106,136 次去回行程。封存报告中的 `prior` 及新增、纠正数量来自与上一购物方案的额外对比，基于现版重放时看当版门牌数、方向数、可达性和距离。原例外门牌检查 `exception-services.json` 仅作为历史复核记录，已被逐门核查覆盖。

**存档与更新**　原门牌 79,582 个、住宅键 182,814 个，合成往返 443,222 次。旧车站 30 个仅表示立面的楼层单列，5,746 个额外楼层候选中有 54 个缺少原配额分类，保留已有房号且不新增权利。发布前在原服务内只读核对已登记角色、原门牌、产权、租约、车辆和停车分配。未入册的程序生成门牌无法穷举。失效旧址按同区兼容房号或公共入口定位，不能授予房屋权利。原记录保留，行程按角色首次进入时建立。更新只向依赖地块、街段、范围或区号的订阅者发出通知。

## 隔离游戏入口

在仓库根目录运行。使用原 `/open-world` 路径和托管内存预览。按 [预览负载复盘](../../society/PREVIEW_LOAD.md) 核对服务基线，一次只运行一个场景。候选文件和起始门牌通过测试进程环境提供。生产入口不允许客户端选择版本、身份或落脚点。

```sh
D=development/map-versioning/rebuild
export CITY_NATIONAL=1 CITY_REBUILD_BUNDLE="$PWD/$D/candidate"
export MAP_SHOTS="$(mktemp -d)"
CITY_REBUILD_START=school node tools/with-society-preview.mjs node "$D/browser.mjs" --smoke --counter --stairs
CITY_REBUILD_START=xlb-yd-bc-03-main-0001-3o5 node tools/with-society-preview.mjs node "$D/browser.mjs" --mobile --regional --ride --no-camera
```

以下复验场景使用相同托管命令替换起点与参数。实际通过项以对应版本的复验记录为准。

| 起点 | 参数 | 观察项 |
| --- | --- | --- |
| `xlb-yd-cg-01-village-0042-8` | `--bridge --no-camera` | 经霁川桥到门口，重载后仍在目标位置 |
| `xlb-yd-yl-01-town-0007-lh` | `--mobile --passage --no-camera` | 步行通道中途刷新，再乘梯出地面 |
| `xlb-yd-yl-01-main-0001-500` | `--mobile --city --ride --no-camera` | 共用站口、选中间站、重连及下车 |
| `xlb-yd-bc-04-village-0005-6` | `--mobile --regional --ride --no-camera` | 松泉区长距离接驳。按列车时钟等候和乘车，耗时约一小时 |
| `xlb-yd-jc-01-village-0235-1s` | `--mobile --transfer --ride --no-camera` | 枫桥区换乘，首段下车出站重载后走到另一地块进站，再乘第二班车到店 |

Git 审查与官网发布分开。若需回退，先核对当前版本和 [原发布回执](review/evidence/official-release.json)，按 [官网回退步骤](official/README.md#回退) 操作。原存档、权益和后续行程均予保留。

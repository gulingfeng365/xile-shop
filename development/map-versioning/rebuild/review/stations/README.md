# 全国地铁贯通与站场

本版于 2026 年 12 月 29 日 16:36 UTC 发布到原站，见[官网回执](evidence/official-release.json)和[交接记录](https://github.com/gulingfeng365/xile-shop/issues/32#issuecomment-8192525936)。[专项 95 项](evidence/tests.json)、[首次全国图回归 345 项与共享 230 项](evidence/regression.json)、隔离 Worker 8 项分别列示，覆盖项存在重叠。基于本版另改一栋住宅后[全国再验](evidence/building-after-rail.json)，仅改造区字节改变，回滚时恢复其旧版本。该次测试改造未上线。

## 店铺和住宅

全国 [29,828 栋零售建筑](evidence/retail.json)含沿街店铺 27,106、超市 2,371、整座商场 156、市场 118、烘焙店 77。商场内单店和市场摊位不另算楼。26,092 栋被选作至少一栋住宅的默认购物目的地。用途和容量来自规划，不能用这个数推断实际开业商户或客流。

[本版全国地图](../../rail-map/) · [独立版本凭据](evidence/pin.json) · [逐线与旧站口对照程序](rail-register.mjs) · [车辆段说明](YARDS.md) · [上版全国地图](../../candidate/)

## 乘车

在街上找地铁口进站。到站台后打开「线路与场站」，可以查站序、出口方位、到站耗时、可换乘线路和车辆段。先选择下车站，再等开往该方向的列车到站、开门。换线需要走完通道，再等下一辆车。下车后可以从同一车站的另一座地面出口离开。地铁地图、室内和地面共用每米 24 游戏单位的尺度。

喜乐城外缘联络线从北向东，经南侧到西面。单程 17.503 公里，20 站、35 个地面出入口。第 3、6、10、13、19 站分别连接通勤 1、2、7、4、3 号线。线路两端没有接通。白礁市紫港区的 9 条支线接成 17 站、29.764 公里的贯通线，沿线 3 站可换乘。

## 线路与站口

| 指标 | 上版 | 本版 |
| --- | ---: | ---: |
| 线路 | 6,783 | 5,500 |
| 两站线路 | 6,731 | 4,492 |
| 超过 11 站的线路 | 3 | 12 |
| 最多站数 | 14 | 20 |
| 实体车站 | 13,812 | 13,110 |
| 去重地面出入口 | 13,814 | 13,889 |
| 多出口车站 | 2 | 779 |

- 2,158 条支线接成 945 条贯通线，原 4,316 个出入口全部保留地块、地面坐标和井位。合并的 678 个站台改作第二个出入口。另铺 11 条市内联络线，新增 138 个车站、237 个出入口。
- 676 对换乘关系中，62 对共用站厅，614 对由地下通道接通。148 条线路各有至少两站可换乘。逐一检查新旧两版每个出入口的实际地块和换乘目标，均无跨市或跨区地铁。距另一城市的站较近不会自动开通换乘。
- 在计算实体车站时，同一换乘枢纽按一站计，同一站多个地面入口分开计。换乘通道两端为独立站时仍按两站计。若按线路分别统计，共 13,172 条停站记录、13,951 个入口记录，包含共用站厅的重复引用。见[前后对照](evidence/service-reach.json)、[双向换乘](evidence/links.json)和[连续两次换乘](evidence/link-journeys.json)。
- 保留 4,492 条两站线，其中 3,526 条负责城乡接驳。两站线中 856 条接入换乘。最长的一条跨越 56.874 公里。保留原因还包括无可用替代、步行过远或个别家庭绕行时间过长。可按旧线路编号查每条线的去向。

## 规划取舍

规划依据是原图分配给各住宅的购物行程、住宅套数、聚落出行估计、路网和时刻表。缺少真实刷卡人数、票款与运营成本，以下结果不能用来认定盈利。站点间直线距离不足一公里只触发复核，不触发自动撤站。

1. 先寻找走向连续的线路。按轨道几何、弯道、可施工空间和可换乘站复核。旧站口接到新站台后，分别核对双向的步行、升降、等车及行车时间。一次单向增加不得超过 75 秒。只累计延误时，各贯通线按套数加权后的平均增时不得超过 30 秒。新增编组数还受分配出行量约束。第二轮延长不得破坏已确认的换乘关系。
2. 在其余近站中逐栋量测改乘邻线或步行的往返路线。每段步行最多 800 米。单向增时不超过原发车间隔且最多 180 秒，平均增时不超过半个原发车间隔且最多 90 秒。另以估计需求核算全部新增时间，每节省一列车，额外时间合计最多一个乘客小时。规则和决策封存在 [plan.json](plan.json)，估计输入在 [demand.json](demand.json)。
3. 59 个区撤下 81 条两站线，涉及 1,298 栋住宅的 2,283 套住房。59 条改步行，22 条改邻线。79 条仍可去原店，2 条改去同用途商店。按套数和往返方向加权，平均每程增加 0.23 秒，最大增时 172.314 秒。补充 33 条道路、12 座桥和 46 条步行地下通道。
4. 贯通涉及 165,906 栋住宅的 212,761 套住房。原定购物行程平均每程节省 21.863 秒。分原支线看，154,493 套的往返总时间缩短，58,268 套增加。紫港区这一条平均每程增加约 20 秒。为维持班次，贯通范围配车由 2,303 列增至 2,915 列。
5. [全国逐门复核](evidence/services-national.json)涵盖 4,811,184 栋住宅。4,337,764 栋可走到商店，473,420 栋需乘车，其中 101 栋需换乘。逐门结果只描述这类购物行程。

## 版本与行程

保留上版 `candidate` 作为存档迁移及复核的对照。新版 `rail-map` 可以独立读取。服务器根据角色原有行程、旧凭据和所在位置核实可恢复性。原列车行程仍有效且满足原图与新图的核对条件时，刷新后才能继续。撤销或吸收的线路若还有相关在途记录或引导目标，应保留旧服务或延后切换。不可给角色补造到站凭据。查询生成器 [inventory.mjs](inventory.mjs) 只生成参数和只读汇总查询，无数据库接入。正式站的核验与发布须由原发布方在原服务执行。

室内布局、住房、旧门牌和停车沿用全国重建的永久标识。下方命令只读公开设计资料，不访问玩家资料。版本凭据本身不代表官网发布。

## 复核与重建

在 `development/map-versioning/rebuild` 运行，使用支持 `import.meta.main` 的 Node.js。生成目录和输出文件需使用空路径。图表另需 Python 的 xlsxwriter、openpyxl 和本地 Playwright Chromium。

```sh
export CITY_NATIONAL=1
work=$(mktemp -d)
proof="$work/evidence"
mkdir "$proof"
cp review/stations/evidence/pin.json "$proof/pin.json"
pin="$proof/pin.json"
cmp "$pin" rail-map/pin.json
node rail-link-audit.mjs rail-map "$proof/links.json" --verify
node rail-yard-check.mjs rail-map "$pin" > "$proof/yards.json"
node rail-link-journeys.mjs rail-map "$proof/link-journeys.json" "$pin"
JOURNEY_CHILD=rail-map JOURNEY_CHILD_PIN="$pin" node --test-reporter=tap metro-transfer-audit.test.mjs
REGIONAL_TARGET=rail-map REGIONAL_PIN="$pin" node --test-reporter=tap compat-regional.test.mjs
node services-national.mjs rail-map "$pin" 2 "$work/doors" > "$proof/services-national.json"
node review/stations/retail.mjs rail-map "$pin" "$work/doors" "$proof/services-national.json" "$work/retail.json" > "$proof/retail.json"
python3 review/stations/retail-book.py "$work/retail.json" "$work/stores.xlsx" > "$proof/retail-book.json"
node review/transfers.mjs rail-map "$pin" "$work/doors" "$proof/services-national.json" > "$proof/interchanges.json"
node review/build.mjs rail-map "$pin" "$work/map.html" "$work/doors" "$proof"
node review/check.mjs "$work/map.html" "$work/pictures" --all
```

独立重建时先量测上版，提取冻结方案中的撤线决策，生成中间图。再按贯通方案重建全国图。对照上版的逐门路线需要几百 MB 的临时空间。中间图只用于验证。

```sh
node services-national.mjs candidate review/evidence/pin.json 2 "$work/prior" > "$work/prior.json"
node through-demand.mjs "$work/prior" "$work/demand.json"
cmp "$work/demand.json" review/stations/demand.json
node -e 'const {parent,policy,scanDigest,decisions}=require("./review/stations/plan.json").plan
console.log(JSON.stringify({plan:{parent,policy,scanDigest,decisions}}))' > "$work/closures.json"
node station-build.mjs "$work/closures.json" "$work/prior" "$work/stage" "$work/first.json"
node rail-build.mjs review/stations/plan.json "$work/stage" "$work/first.json" "$work/demand.json" "$work/national" "$work/report.json"
cmp "$work/national/pin.json" "$pin"
diff -qr "$work/national" rail-map
node review/stations/two-stops.mjs rail-map "$pin" "$work/prior" "$proof/two-stops.json" review/stations/plan.json
node review/stations/rail-register.mjs rail-map "$proof" "$work/report.json" "$work/register.json" > "$proof/rail-register.json"
node review/stations/service-reach.mjs rail-map "$pin" "$work/report.json" "$work/register.json" > "$proof/service-reach.json"
python3 review/stations/rail-book.py "$work/register.json" "$work/rail.xlsx"
node review/stations/guide.mjs rail-map "$proof" "$work/register.json" "$work/guide.pdf"
```

原始测绘版、几何和门牌审计的依赖见[全国重建记录](../../README.md)。用本版执行时令 `ROOT=rail-map`，令 `PIN=review/stations/evidence/pin.json`。官网合成需要独立的原站程序，不从 Git 中的摘要还原。

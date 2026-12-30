# 乡村客运换乘表

以签图 `xl-map-02-05f56dbbb7a3b6f9ac5af2f9` 的 3,526 条乡村两站线为母表。565 条存在原行程依赖，保留轨道。其余 2,961 条从每栋住宅门分别实走到原站，再从对侧原站实走到原店，返程单独计算。旧井、线、站、楼、商店、住址和车位留在原图。

## 构建和重排

下列命令从 `development/map-versioning/rebuild/` 执行，使用 Node 24、`CITY_NATIONAL=1` 和独立空输出路径。输入目录中的 `od.json`、`round.json`、`links.json`、`history.json`、`access.json` 逐件核对 [evidence.json](evidence.json) 的 SHA-256。来源均为公开地图和客流情景，不接收私人记录。

```sh
export CITY_NATIONAL=1
node corridors/rural/build.mjs "$INPUT" "$OUT" 30
node corridors/rural/build.mjs "$INPUT" "$OUT" 30 --check
node corridors/rural/verify.mjs "$INPUT" "$OUT" "$TRUSTED_SURVEY_SHA256" "$PROOF"
node corridors/rural/build.mjs "$INPUT" "$REDUCED" 30 "$OUT/over-hour.json"
node corridors/rural/build.mjs "$INPUT" "$REDUCED" 30 "$OUT/over-hour.json" --check
```

生产切换前合并持有人给出的留线清单，传给最后两条命令替换 `over-hour.json`。列表只接受唯一原线 ID 字符串数组。重排会拆分原车组、重选配车、重验时刻冲突并导出新表，原目录不动。15、30、45 为开往同一目的地的最大发车间隔分钟数。所有时长取 `clock.motionMs`，同一辆车循环行驶，9 秒靠站，跨组会车按全部周期的最大公约数和车身扫掠复核。

`survey.json` 记录绑定图版的 `ruralTablePin` 和各报告摘要。校验输入的 `TRUSTED_SURVEY_SHA256` 必须从已独立核对的 `survey.json` 摘要取得。仅向资源读取器供应 `links/rural-map/` 下的逐件内容，可信端显式传入相同 pin。默认不开通。后续修订图可在 verify 命令末尾加 `新图目录 新图外部pin文件` 检查兼容性。换图需按新图重新审查、封表、核定行程和车辆，原表不能跨图沿用。

## 计时与费用

- `study.json` 的 `rows` 为原线实际住宅、商店和接续时间，`fleet` 按车组仅计一次全循环。每组可连续串行多个村庄。原线按实驶往返里程占比分摊共用车辆和联络段。接续区间允许搭车，未假定有乘客。
- `over-hour.json` 独列任一住宅门往返任一方向错过末次上车时刻后单程超过 60 分钟的旧线。未计满载滞留和不可预测的延误。均值按各栋住宅单元数加权。每一方向取原入口到候车点、车门、车程和目的地实际回步，不将电梯口当停靠点。
- 使用目录 8 座 v-taxibus 和 16 座 v-port。无观测小时客流，按村庄投影出行量的 25% 集中于一个交通小时、其中 60% 在忙方向、席位使用率上限 80% 选车并列报 10/25/50/100% 情景。票价为基础报价，实际买票、减免和座位由宿主依原身份与服务授权核定。
- `allocatedVehicleKmPerMotionHour` 为每交通小时分摊的车辆运行公里。调度全圈已包括串联行驶，保养、库址、出入库未获核定，单列为空。静态验收不能替代用地、购置、牌照、票务、运维、在线行程兼容和正式启用审批。

## 从地图重测输入

原门口逐门服务证据目录 `DOORS` 和两站住宅专项 `TWO` 需匹配 `corridors/evidence.mjs` 中预置的摘要。计价模块的本地源码须匹配 `corridors/fare.mjs` 的版本。各输出目录预先创建，文件不可覆盖。

```sh
export CITY_NATIONAL=1
node corridors/screen.mjs "$DOORS" "$TWO" "$SCRATCH/screen.json"
node corridors/od.mjs "$DOORS" "$TWO" "$SCRATCH/screen.json" "$INPUT/od.json"
node corridors/rural-roads.mjs "$INPUT/od.json" "$SCRATCH/roads.json"
node corridors/rural/berth.mjs "$INPUT/od.json" "$SCRATCH/berths.json"
node corridors/rural/survey.mjs "$INPUT/od.json" "$SCRATCH/roads.json" "$INPUT/round.json"
node corridors/rural/links.mjs "$INPUT/od.json" "$SCRATCH/roads.json" "$SCRATCH/berths.json" "$INPUT/links.json"
node corridors/rural/history.mjs "$INPUT/od.json" "$INPUT/history.json"
node corridors/rural/access.mjs "$INPUT/od.json" "$INPUT/history.json" "$INPUT/access.json"
```

## 时钟复验与两车会车

在同一条往返线上多车运行时，用 `--balance` 为无法安全交会的独立班组重分配折返余量，或在班距上限内放慢一段。车辆数不增加，各段不超原速度包络，停靠仍为 9 秒，跨组与本组碰撞都需重新检验。搭配 `--check` 时也应传入相同的开关和保留名单。

```sh
node corridors/rural/build.mjs "$INPUT" "$FAST" 15 "$HELD" --balance
node corridors/rural/time.mjs "$INPUT" "$FAST" "$FAST_SURVEY_SHA256" "$TIMES"
RURAL_INPUT="$INPUT" node corridors/rural/review.test.mjs
```

时间检验按每辆车和原线的两个方向，代入真实 `busCall`、`busLeg`、`busVehicle`。判定最后一毫秒能上车，下一毫秒只能等下一班，并按每栋的实际步程给出单方向中位数、各分位和最长耗时。

## 50% 容量压力表

从已批准用于比选的 30 分钟基表开始，先剔除所有门到门最坏耗时超过一小时的线，并重排基表。超过 60 分钟、无换乘保障、未测通道路或时刻冲突的路线保留地铁。以下命令要求 `BASE_SHA` 是这份重排后基表的独立 `survey.json` 摘要。

```sh
node corridors/rural/pressure.mjs "$INPUT" "$BASE30" "$BASE_SHA" "$PEAK"
node corridors/rural/pressure.mjs "$INPUT" "$BASE30" "$BASE_SHA" "$PEAK" --check
RURAL_BASE="$BASE30" RURAL_PRESSURE="$PEAK" RURAL_PRESSURE_SHA256="$PEAK_SHA" node corridors/rural/pressure.test.mjs
node corridors/rural/time.mjs "$INPUT" "$PEAK" "$PEAK_SHA" "$PEAK_TIMES"
node corridors/rural/verify.mjs "$INPUT" "$PEAK" "$PEAK_SHA" "$PEAK_PROOF"
```

按各村庄出行投影的 50% 集中在一个交通小时、忙向占 60% 模拟压力，未使用已售票数或玩家记录。若原车组的每条受替代路线均够座，就完整沿用原班组摘要。否则在同一路径、站点和方向上对照 8/16 座车，复核车门、全程双向座位、停站、速度、会车和一小时服务约束。优先少用车，车数相同时先选目录估值较低者。保留原停站顺序和全圈闭合，任何直达方向都不能因调整减少班次。

按每组原有最短实驶时间加每站 9 秒求全圈理论下界。核对可用车型最大班距时取原班距和满足压力实座的班距两者较小值，并落在整数秒。每种车至少要配满“最短全圈时间除以最大班距，向上取整”。`study.json` 中 `pressure.gap` 记录实际车数超过该下界的数量。这个比较范围限于固定车组、原路和已测准入车型。原轨道车辆和拟初始化的公路车辆分列，目录估值不代表采购订单、扣款或处置收入。

作为跨村直达服务的联络段没有客流凭据。压力只计算各原起终点之间的忙向直达席位，额外跨站乘客和突发集中出行仍需宿主按实时车辆余座核定。时间采用 `motionMs`，财务账期使用 `worldMs`。以世界速率 50 倍计，一个游戏日只有 1,728 交通秒，不将一交通小时的产能乘 24 当成游戏日运量。

### 按滚动一小时的完整车次复核

`pressure.mjs` 默认沿用长时平均运力，便于复现旧比较。实际选车优先加 `--whole-hours`，校验任意连续一交通小时的最低完整班次，按发车周期向下取整。每 23 分钟一辆 8 座车，长期平均每小时约 20.87 个席位，有的整小时只有两班、16 个席位。整班复核会将这些脆弱班组一并纳入。

```sh
node corridors/rural/pressure.mjs "$INPUT" "$BASE30" "$BASE_SHA" "$WHOLE" --whole-hours
node corridors/rural/pressure.mjs "$INPUT" "$BASE30" "$BASE_SHA" "$WHOLE" --whole-hours --check
node corridors/rural/time.mjs "$INPUT" "$WHOLE" "$WHOLE_SHA" "$WHOLE_TIMES"
```

该版按每次上车截止后 1 毫秒起算，实查一小时内末班和下一班，报告每方向最低整班数和整班席位。假设车辆已经按表循环，初始上线需核实首批车辆各自所处的循环位置。

## 限区车辆视窗

在同一个已核验的地图版本下，以接驳时刻表的 `survey.json` 原始 SHA-256 生成独立只读视窗。视窗不改站牌、实体车辆、发车时刻、权限、车票或存档。与车表分开存放，按窗口锚点的清单摘要创建读取前缀。上线时需要在同一版本中核准时刻表和视窗两个锚点，提交方提供的键或摘要不能用于授权。

```sh
export CITY_NATIONAL=1
node corridors/rural/window-build.mjs "$TABLE" "$SURVEY_SHA" "$WINDOW"
node corridors/rural/window-build.mjs "$TABLE" "$SURVEY_SHA" "$WINDOW" --check
sha256sum "$WINDOW/links-rural-window-pin.json"
node corridors/rural/window-audit.mjs "$TABLE" "$SURVEY_SHA" "$WINDOW" "$WINDOW_PIN_SHA" "$REPORT"
```

复核当前匿名岗位情景与原半小时表差异，可在最后一条命令末尾追加 `"$BASE" "$BASE_SURVEY_SHA"`。客运模块须与运营版相同。单独工作树可用 `CORRIDOR_LINK_ROOT` 指定。独立检查会逐段核实分片内每个车体运动包络，逐车用实际调度、乘车轨迹和地面位置反查零半径即时窗口、240 米及未来 30 秒窗口，并复核表内全部车次差异。旧时刻表窗口不得跨车型、站台或班次改版复用。

Worker 使用 `ruralWindow({pin,view,read,ruralTablePin,ruralWindowPin})`。未单独核定视窗时该函数返回 `null`。调用方为 `read(key)` 在 `links/rural-window/` 后添加 `v-<ruralWindowPin.digest>/`。只允许读取 `manifest.json` 和 `d-NNNN.json`。锚点的 `tableDigest` 必须精确等于 `ruralTablePin.digest`。请求 `await window.nearby(point,rangeM,motionMs,district,horizonMs)` 采用权威地面点、实际行政区和交通时钟，查询半径限 0 至 240 米，前视限 0 至 30,000 毫秒。结果按实体车去重，同一区内包含全部可能相交的区间和车辆。每个响应条目给出 `key,siteId,tag,vehicleIndex,vehicleId,service,services`。同一车可在一帧中涉及相邻多个区间。

视窗为保守预筛，弯角和长直道边缘可能多返回车辆。客户端可见位置必须由服务端读取原始 `ruralDirectory.group(siteId)` 后核对车组、标签、车辆编号与车次，结合运动时间插值，按精确地面位置、距离与区界裁切。乘车仍在独立的站牌、车门、时钟和票务校验后受理。旧站口、时空包络或视窗结果都不可作为已到站证明。

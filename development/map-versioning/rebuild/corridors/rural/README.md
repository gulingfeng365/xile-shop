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

# 原公交停开组的实路复查

在 `development/map-versioning/rebuild` 内运行，地图取本地 `rail-map`，固定在 `xl-map-02-05f56dbbb7a3b6f9ac5af2f9`。不需要玩家资料、运营凭证、远端调用或数据库。每个输出使用新文件。脚本只做本地复核，不能签发客票、开通线路或替换线上地图。

## 对账

```sh
export CITY_NATIONAL=1
export CORRIDOR_LINK_ROOT="$REPO"
export CORRIDOR_FARE_ROOT="$REPO"
node corridors/surface-proofs.mjs "$ROOT" "$INVENTORY"
node corridors/surface-witness.mjs "$ROOT" "$CONTACTS"
CORRIDOR_BUS_ROOT="$ROOT" node corridors/surface.test.mjs
```

ROOT 下使用运营组提供的 `links-bus-packed-v1`、`links-bus-protected-v1`、`links-bus-packed-v2`、`links-bus-protected-v2`、配套的 `links-bus-proof-v*.json`、`links-bus-protected-proof-v*.json`、`links-bus-separation-v*.json` 和 `links-witness.jsonl`。外部核对的摘要列于 `surface-proofs.mjs` 和 `surface-witness.mjs`。如果并行检出，REPO 应指向接入实际公交、电车、原生道路及接站模块的同版项目。缺少包或任何摘要不符均停止，不能把初测数据冒充过审的运营表。

1. 每个组核对地图、车辆服务包、城市名录中的站名和实际脚点。受保护子表必须逐字保持未变车辆、站点和班次，待查组整组排除。仅有一处路口可走，不足以判定全时刻交通分离。运营方封包及物理复审核定后才可讨论上线。
2. 初版 1,715 组中 268 组在电车影响范围内，其余 1,447 组通过本轮筛查。同时另有 93 组尚无完整通过的原路线，1 组待原运营方核定。增补表将 93 组改为原连续路段内的短交路复测，通过 81 组，余 12 组另记。两轮合计待查 280 组，另保留 1 组权限缺口。
3. 读回原交会时刻时，用原运营轨迹插值、真实车身、原生电车位置和道路判碰逐一验证。端部街格只对实际画出的电车车身判碰。原时刻若未碰撞，可在同一街格、同一车次、同向电车和同一周期内前后各复测两秒。原时刻和补测结果分别记录。缺少可见接触的判断一律保留待查，不能反推安全。
4. 同一组不同站牌的每对双向选择计为两个方向。停站数 S 的完整往返线路共有 S × (S − 1) 个直乘方向。对账中不把方向数或站牌数当作乘车人数。

## 双向步路与接续

```sh
FIRST=ab86854e6fe47b3c90320919447628d8ea002e54f3e7302af4f058871aa44b21
HOLD=278266fcb5fa0b7d2fc10afa8fbc0b62c229f8f3c42b82377bcfd4fa997a4798
ACTIVE1=f87d8ebd0aec53d9dee3eaee73920931d608e1aad0887f22d399cd046fcefa47
ACTIVE2=1de7005ce5d6ccd36efbd9f8a95bd5a8d550ec9751ef02bc5f6634c5d817f206
node corridors/surface-holds.mjs "$ROOT/links-bus-packed-v1" "$FIRST" \
  "$ROOT/links-bus-separation-v1.json" "$HOLD" "$ROOT/links-bus-protected-v1" "$ACTIVE1" "$MAIN1"
node corridors/surface-holds.mjs "$ROOT/links-bus-packed-v1" "$FIRST" \
  "$ROOT/links-bus-separation-v1.json" "$HOLD" "$ROOT/links-bus-protected-v2" "$ACTIVE2" \
  "$MAIN2" "$MAIN1" "$MAIN1_SHA"
node corridors/surface-holds.mjs --short-turns "$ROOT" "$SHORT2"
node corridors/surface-summary.mjs "$OUT" "$MAIN2" "$MAIN2_SHA" "$SHORT2" "$SHORT2_SHA"
```

FIRST、ACTIVE1 和 ACTIVE2 是各 `links-bus-pin.json` 文件本身的 SHA-256，区别于内部清单摘要。受保护的第二版清单摘要是 `bb78491e373dbc9d22a5fd32724bd1d2a19f7296b72a5d6537a6620ebfec8118`。各个 SHA 由持有人拿本次落盘记录核对，不自动追随最新文件。第一轮亦可直接选择第二版，不提供前次测量文件。短交路更新可在 SHORT2 输出位之后再给新版包、独立包摘要、前次短交路测量和独立测量摘要。

- 从原站牌的站立位置查双向地面步路，速度取每秒 1.4 米。到另一处老站牌的直接步行取 2,000 米上限，图搜索取 512 次迭代，室外短接、斑马线及站牌前步道均要逐段通过。半径和搜索上限仅为本次筛查选择。超限或未查得完整证据一律未知。
- 再从同区实存的公交和电车中查找双向均可乘坐同一路的首个证据。优先复用原签发站，随后按两端接近程度筛选。每一端步行、进站和车门通路总和不超过 800 米。实际时刻、实车到站、车门开放、途中和离车都需复核。候车均值采用均匀到站假设，采样行程则从同一运动时刻起算。没有预测需求、跨方式优惠或自动购票。
- `summary` 分开报告能直乘、能步行、两者均无证据及原站牌恢复。综合行程取步行与已查得的直达证据中更短的一项。在同一张原站牌可以接合两条完整步行证据，合计仍限制在 2,000 米内。它们保存在 `walkOption.via`，不靠虚设换乘或跨区跳转。不同方向都只统计一次，时间均值按方向等权计算，不能乘人口作为总收益。
- 复用旧测量时校验旧证据摘要、地图、服务、沿线脚点、来源和旧方向。未变组直接沿用。附近有新组时，仍能用原路线的只保留原通过证据，未通过和变更方向重新实测。新增原生街角补接只在旧街角全部不可用时启用。已审核且仅影响待退役未付费状态的变化不影响通过行程。其余源码变化须重新核验。若用 `CORRIDOR_PROBE` 限定组数，结果只作为诊断，不能并入完整报告。
- 后续包仅凭摘要变化无法证明错相成功。须另验运营方封包、车体全时段分离与恢复。停开组地址仍保留，`resumed` 只表示候选表实际有同号站牌和双向服务。

## 与原轨道站点比较

```sh
node corridors/surface.mjs "$DOORS" "$PAIRS" "$SCREEN" "$COMPARE" "$ROOT/links-bus-protected-v2" "$ACTIVE2"
node corridors/feeder.mjs "$DOORS" "$PAIRS" "$SCREEN" "$REACH" "$PROPOSALS"
```

前者以原住宅、商店、进出口和两端实路核对已有城市公交及电车，省略最后两个参数时只比较电车。后者只为先前筛出的重点城区站对试编少量双向环线，按既有保留区域、站位及车体运动检查候选，未给出新线路权、调度权或车辆。两份测算与农村接驳表分别使用，各项方向数也与原公交停开组分开统计。

## 回归参考

| 独立测量 | SHA-256 |
| --- | --- |
| 两版保护子集核对 | 38229554bf804b62679d5aa8f3ecdc5c2abb8d3ba93ed020646ba38d0e0fa3df |
| 原 268 组可见车身交会复核 | d2d9d36d69b8505ab0119dfb5080803eec90c0c70c6cac2e40185c233aef0363 |

原 268 组涉及 61 城、2,017 个站牌、13,602 个乘车方向。复测原样点 267 组有可见碰撞，另 1 组原样点电车车身尚在画面外。同一车次在运动时钟 429314 毫秒进入边缘裁切区域，较原样点晚 25 毫秒，确认与原公交接触。追加待查的 12 组短交路另涉 56 个站牌和 216 个乘车方向。不能用原 268 组的碰撞复测结果声称这 12 组已完成相同复测。

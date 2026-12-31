# 铁路、电车和公交接驳

乘客从街上走到旧站口或实测站牌。选班、进站、确认车费、等候开门、上下车和走回街面是独立动作。所有地面坐标沿用每米 24 游戏单位。高铁与普铁共用原站址，检票口及站台分开。城市候车厅只提供查询，乘车必须到原站。地铁、航空和旧存档中的在途记录各自由原有服务核验。

## 场景接入

服务端调用 `await linkStep(options)`。由角色服务提供已核实的 `subject`、`scope`、`ground`、`tick`、`clock`、`nowMs=clock.motionMs`、`rights`、`tickets`、`journeyBusy` 和当前地图的 `original`、`view`、`pin`、`read`。`record` 是同一角色上次成功提交的 `link`。传 `body=null` 只读取。提交动作时浏览器只传动作字段及上次收到的 `seq`。时刻、位置、车体、票价、账户和其它身份字段由服务端决定。

| 动作 | 浏览器提供的业务字段 | 行为 |
| --- | --- | --- |
| `nearby`、`inspect` | 前者无，后者 `siteId` | 查询附近站牌与该站提供的服务 |
| `plan` | `siteId,service,to` | 查看本段进站、班次、车费及下车地点 |
| `railPlan` | `siteId,to` | 在真实铁路时刻表中查最早抵达的路线 |
| `wait`、`waitRail` | `siteId,service,to`，后者另带 `destination` | 到达候车脚点后沿合法通道进站。联程复核第一班 |
| `board` | `runId,offer` | 现场车门打开后核验原报价和乘车权限 |
| `cancel` | 无 | 撤销候车，按进站路线返回。电梯先到层 |
| `alight`、`exit`、`ack` | 无 | 在到站车门下车，出站，提交街面交接 |
| `dismissRail` | 无 | 清除下一段铁路提醒 |
| `resume` | 无 | 恢复原服务确认的已购行程 |

`reply` 是浏览器可见的场景。仅当 `ok && changed` 时，调用者才将返回的 `state`、已核准的票务及 `land` 的街面交接同时提交。保留 `record.trip` 期间禁止启动其它交通和普通行走。旧票抵达后的原业务结算交给 `settleLegacy`，执行前重新核对本角色的有效行程。普通地面、地铁、铁路接续分别进站，铁路联程逐段确认。错过班次后需要重新选择并确认，后台不会自动续购。

客户端以 `createLinkGame({session,context,act,read,sync,navigate,cancelGuide,controls,readout,settleLegacy})` 接入。`act` 和 `sync` 返回服务端回执，`read` 返回最近一次已确认回执。由父场景管理 `open`、`step`、`draw`、`close`、`active` 和 `dispose`。网页刷新后以角色记录重建行程。地图只展示已核实脚点，导航不会给予票务或上车权限。

## 票据与调度

- `tickets.quote` 和 `tickets.authorize` 的输入含 `mode,from,to,service,km,runId,operatorData`。授权回执须对应同一方式、班次、始末站、服务和整数金额。原银杏 1 路及 K102 的试乘免费仍须明确授权和收据。减免不能被旧报价自动改为收费。
- 票据按乘客实际所搭区间计算。`operatorData.dispatchId` 指向该物理班次，`dispatchService`、`runMetres`、`capacity` 描述全程与车组。班次成本按物理班次归集，乘客共享同一班车。占用区间为半开区间 `[departMs, arriveMs)`。同车过站沿用同一张票。
- 电车恢复时间 `rights.tramDelayUntil[city]` 用权威世界毫秒比较。暂停、班次改变、权限或票价改变时撤销未执行的上车确认。已上车的旅客保留原票。

## 私有交通资源

默认没有启用新公交表。发布负责人核对地图版本、线路许可、票务、容量和实乘证据后，才向 `owner.mobility.linkTables` 注入已核实的锚点。原场景的 `read(key)` 已绑定地图前缀。每次只读取该服务的清单、附近城市索引或目标车辆调度。服务端按授权清单校验字节数、摘要、版本、站牌、车身和车次。

```js
const linkTables = {
  ...urban.linkTables,
  ...rural.linkTables,
  priorBusTables: [previous.linkTables]
}
```

`urban`、`rural` 和可选的 `previous` 来自独立审定的私有资产清单。保留旧表时只挂同一地图版本，并保留对应旧对象，直至在途及取消候车交接完成。旧票沿用原车原班，旧候车只可取消。没有匹配锚点、票据、授权、时钟或真实车门时停止恢复。银杏 1 路继续由原试乘服务核验。

```sh
export CITY_NATIONAL=1
L=development/map-versioning/rebuild/links
node "$L/table-assets.mjs" "$package" "$approval" "$trusted_sha256" > "$inventory"
```

城市公交的 `approval` 为独立的 `links-bus-pin.json`，乡村接驳为已审定的 `survey.json`。摘要从独立审核记录取得。脚本只读本地包并生成清单，不上传、不改图。按 `objects[]` 将 `source` 对应的本地字节放在 `XL_MAP_296_ASSETS` 的 `bundle.prefix + key`，逐对象比对 `bytes` 与 `digest`。城市公交使用 `links/bus-map/v-<manifest SHA256>/`，乡村接驳使用 `links/rural-map/v-<manifest SHA256>/`。不发布 `survey/`、角色数据和审计资料。浏览器没有直接访问这些对象的入口。

## 离线验收

新包先审原运营来源及站牌，按原车同组检查完整双向路线、合法道路、桥与净空。区间班只保留能由原车连续往返的区段，候选调度与正式授权分开。不同公交组持续保持各自车体包络。与有轨电车交会时，按两方向真实加减速和停靠相位确定安全窗口，按原道路重新核验必要的改道，再以连续车体分离复核整个重复周期。

已有同输入、同目标的验收结果按独立摘要复用。整包首次验收可用 `bus-audit.mjs`、`bus-reserve.mjs`、`rural-audit.mjs` 和 `rail-journeys.mjs`。仅追加短交路用 `bus-increment.mjs`。按 `bus-separation.mjs` 识别待处理交会，`bus-protect.mjs` 可排除整组待复核车辆，`bus-subset.mjs` 逐站逐组核对保留字节和旧验收证据。单纯的乡村车体升级用 `rural-update.mjs`，只测变化车组。独立经营成本以 `dispatch-audit.mjs` 的物理班次统计为准。所有离线测试都使用仿真票务与本地场景。

## 与有轨电车交会的公交

原线路若在任一时刻会与电车接触，应先把同一辆车负责的全部班次从候选表中移出。原有在途保留原表和票据。独立工作目录保存候选路口序列、完整时钟与失败原因。时刻调整只延后原停靠时间，保留实际路口转弯半径和停站时长。若需要从旁侧辅路再转弯，第二轮只复核未通过的区段。

```sh
node "$L/bus-tram-build.mjs" "$original" "$original_pin" "$separation" "$separation_sha" "$draft"
node "$L/bus-tram-certify.mjs" "$original" "$original_pin" "$separation" "$separation_sha" "$draft" "$reviewed" > "$review"
```

两步均可在末尾附加 `--repair-prior "$first_draft" "$first_progress_sha"`，使用首轮完整 `progress.jsonl` 的独立摘要，只选择原先受阻的组。工作目录和复核目录均须另建。由原有运营程序逐一复现新增路口，校验全部站位、包络、路权、双向电车车体及整周期的最小间距。只允许独立复核通过的项目进入下一步。追加多个批次时，合包命令重复末尾三项，验收命令重复末尾两项。

```sh
node "$L/bus-tram-admit.mjs" "$safe" "$safe_pin" "$next" --admit-tram-priority "$reviewed" "$review" "$review_sha"
node "$L/bus-tram-audit.mjs" "$next" "$next/links-bus-pin.json" "$safe" "$safe_pin" "$safe_proof" "$safe_proof_sha" "$review" "$review_sha" > "$next_proof"
```

旧验收仅适用于路线字节、运营组、车位与票务键均未变化的部分。对新入表的组重新走一遍每个乘车组合，校验候车、开门、购票、沿途连续运行、读回、下车与落地。结果中 `errors` 必须为空，`counts` 必须与整表独立计算的总数一致。

## 街面可见车辆

`readTraffic(options)` 在原角色服务核实账号、角色、存档序号之后独立读取。只接受 `{id:'traffic',seq}`，使用角色已经确认的街面点和交通时钟。回执不含可写状态。车站、车辆和车体轨迹只在本区、视野半径内及随后的 30 秒钟有效。已退役的旧表没有街面查询权限。浏览器按 `motionMs` 插值，车辆到达实际站牌才显示门位。票务、座位和候车仍由单独的进站操作核验。

`createLinkTraffic({read,pin,districtAt})` 的 `read(signal)` 是独立只读请求。请求适配器应把 AbortSignal 传给网络读取。真实时间满 8 秒仍未返回时，下一次可见街面更新会放弃旧请求。退出、切区、暂停切换时取消在途读取。旧回复不能替换当前数据。用 `step({point,district,motionMs,paused,active})` 更新街面，隐屏、切换场景或角色离开时传 `active:false`。以 `nearby(motionMs,x,y,cam)` 返回的同一组车辆进行绘制和接触检查，公交优先通行使用 `sample(route,motionMs)` 的未来位置。对现有的车体绘制和地面碰撞函数，均先执行 `linkChassis(v)`，让乡村小巴采用实际车型。站牌使用 `drawStops(ctx,cam,motionMs)`，命中 `hit(x,y,motionMs)` 后可打开 `link.open(stop.siteId)` 查看该站正式班次。

```sh
node "$L/bus-window-build.mjs" "$next" "$next/links-bus-pin.json" "$next_proof" "$next_proof_sha" "$index"
node "$L/window-assets.mjs" "$index" "$receipt" "$receipt_sha" "$approval" "$trusted_sha256" > "$index_inventory"
node "$L/traffic-audit.mjs" "$package" "$inventory" "$inventory_sha" "$index" "$index_inventory" "$index_sha"
```

城市窗口使用 `windows.json`，乡村窗口使用独立生成的 `links-rural-window-pin.json`。清单分别含 `linkTables.busWindowPin` 或 `linkTables.ruralWindowPin`，与原表一起注入。窗口中的 `tableDigest` 必须等于现行表清单摘要。窗口数据仅用于缩小车辆查询范围，现场姿态从受该表约束的原车组计算。离线验收将同一时刻的公开车身、真实上车班次、开门状态和碰撞尺寸逐车对照。

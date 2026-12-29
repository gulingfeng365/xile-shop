# XL-MAP-02 全国运行接口 v1.0

四条线共用 `site/city2d-map-contract.js`、`city2d-rebuild-block.js` 和 `city2d-map-updates.js`。新数据写入完整候选版，所有消费者按同一份版本读取。开发工具不得给玩家分配产权、车票、工作或通行权。

## 先冻结的三项

1. 对象用 `(kind,id)` 标识。州、市、区继承 `city2d-territories`，旧地块、楼栋和入口各自沿用源 ID，旧房号沿用 `door#101` 等精确字符串。同字符串不同 kind 是不同对象。新楼在所属聚居点预留递增序号，首版分配后随楼保存。移位、改名、转向、改用途和更换地图修订均不重新发号。增建从上次最高序号之后分配，退役号不回收。道路沿用既有线路 ID，局部街段以一对永久路口号命名，方向是车道属性。车位按楼栋原号和固定序号登记。旧号拆分合并须有双向关系和冲突清单，找不到对应时保留原记录。
2. `mapFormat` 规定世界 YD、版本 1.0、坐标框架 XL-KM-SE-1，西北原点，向东为 x 正向，向南为 y 正向。地图坐标一律用游戏单位，24 单位为 1 米，576 平方单位为 1 平方米。设计档公里坐标只在输入边界乘 24,000。每次调用绑定 `{...mapFormat, revision, manifestDigest}`。读取前后均核版本，主版本、尺度、来源摘要或坐标系不符拒读，未知次版本需升级读者。回退使用已完整验证的旧档。历史版可独立只读，不能拼接两个版本的分片。
3. 矩形为 `[左,上,宽,深]`，几何与行走都用地面投影。室内局部原点取正门朝南时的西北角，`fromFloor` 和 `toFloor` 双向旋转。每层都用真实外墙、隔墙、门洞和家具实算面积。占地只计地面一遍，楼面按楼层加总，净房间面积、扣除墙和家具的净空、半径 8 的角色中心可站面积分栏，通达性另验。街段提供中心线、分向车道及宽度、人行道、过街、允许转向和限制。路径米数按可通行折线逐段求和。矩形外接框不能替代有孔洞或退台的楼面。

## 八个调用边界

| 使用方 | 接口及返回口径 |
| --- | --- |
| 地理、版本 | `requirePin`、`expectRevision`、`mapKey`、`newBuildingId`、`segmentId`、`unitId`、`bayId`。按稳定区号和摘要读取分片，保留 A 的源清单摘要。 |
| 建筑空间 | `buildingSpace(lot)` 给出建筑、地块、用途、面积、入口、套数、设计容量和车位。楼层由 `housingFloor` 或 `serviceFloor` 生成。房号和私人室内由原授权方按需解析。设计床位、工位和经营实绩分开。 |
| 路网、导航 | `streetSegment`、`routeMetres` 和 `layoutBlock` 共享路口与边界。门外脚点、铺装、转角和斑马线接续。断路或拒绝通行返回未到达，不补直线。 |
| 公共交通 | 站、线、班次、车辆、座位和始终站使用原交通系统的键。重算新站台和上下车点需要同班次证据。换乘按实际步行距离连接。无可核原班次时留存行程待恢复，不另开票。 |
| 人口活动 | 由已授权的人口源提供同一人的家、工作、学校、购物地址及当前进度。计划与实际位置分列，到门口和进楼分开判定。住址不从坐标、收入或设计容量猜测。 |
| 碰撞、地形 | 地面使用 `lot.rect` 与道路实体，楼层使用 `walls` 和 `fixtures[].rect`，位置和扫掠都检查角色半径。车辆、水域、桥面使用对应图层的实物边界和高度。 |
| 存档、资产 | `createRebuildCompatibility` 解析旧号、角色姿态和回滚副本，`planMigration` 对照原产权、租约及停车分配。权利记录须由原系统复核，冲突时整批保留。 |
| 更新事件 | `createNationalMap(options).subscribe(system, callback, districtIds?, scope?)`。版本切换后发一次 `map.changed`，范围取旧、新地块、街段、依赖区的并集。事件仅含公共 ID 与范围，禁止携带私有记录。 |

## 按区并行读取与局部修订

消费者先取得 `const expected = map.pin()`，在一组查询中向 `map.district(id, expected)`、`map.locate(id, expected)`、`map.at(x, y, expected)` 传入同一版本。返回期间若有更新，应以新版本重做这一组查询。旧快照可独立读取。只有正式入口核对当前激活记录、身份和授权后方可使用角色能力。

制图方用 `revise({root, expected, output, edits})` 建立子版，按永久 ID 提交楼栋转向或已量测的设计。原目录不变。变更记录为 `{kind,id,layer,before,after}`，每一侧保留 `{district,dependencies,plots,streets,bounds}`。新增或移除对象时只填存在的一侧。未固定的权利、需要另行分配的车位、失效的出入口和不成立的几何不能由客户端补写。

运行方将已验证的子版与其变更表一同交给读取器。读取器验证父子关系、完整变更范围及改变区片的摘要。原持有人可通过 `stageMapChange({previous,current,event})` 暂存行程和存档投影，返回同步的 `commit()` 和 `cancel()`。切换失败保留原快照。回退由 `rollbackRevision` 核对父版，交换变更前后的范围。

```js
const unsubscribe = map.subscribe('economy', event => {
  for (const area of event.districts) {
    for (const part of area.parts) {
      invalidateShopAccess(area.district, part.plots, part.streets, part.bounds)
    }
  }
}, watchedDistricts, { plots: storePlots, streets: accessStreets })
const { failures } = await map.replace({ pin: child.pin, read }, child.changes, child.previous)
unsubscribe()
```

第四个参数可省略。传入 `plots`、`streets`、`bounds` 中至少一项后，匹配任一项就收到该分段。先按订阅系统和区号筛选，再过滤每个独立范围。一个商店只需关注其地块或依赖街段。门牌搬动两端之间的其他街区不会因外接矩形覆盖而一并失效。行政区层在所订区内始终通知。订阅函数返回取消订阅方法，某个回调抛错会记入 `failures`，其余回调继续执行。已切换版本不会因通知失败而二次提交。

## 空间、行程和存档

- `planFootway`、`planItinerary` 读取门外脚点、过街限制、地下通道和真实车站。购物接驳用 800 米作为每一段步行的设计上限。它不截断地理坐标、轨道长度和乘车时间。候车、停站、进出站、换乘、过桥均保留独立路段。换乘站的线路停站 ID 与共用入口 ID 分开，不能用同名站代替已选站台。
- `createRebuildActivity(...).read(query, expected)` 在原时间与角色权限内返回 `addresses`、`plan` 和 `actual`。活动历史或班表缺失时返回未知或拒读。住宅户型和服务容量不能证明人在场。公共地图不携带个人活动。
- `createOwnerScene` 将地面位置、楼层、引导目标和在途班次绑定到一个角色版本。用原凭据和原系统的到达记录才能从既有交通恢复地面位置。具体调用见 [交接说明](release-gate.md)。

复验入口为 `CITY_NATIONAL=1 node development/map-versioning/rebuild/contract.test.mjs`。约定升级时同时修改兼容测试。未认证的目录、资产、运营、人数和实际许可均保留未知状态。

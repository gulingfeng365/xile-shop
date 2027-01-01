# XL-MAP-02 正式逐层特殊建筑面积 v2（独立源码候选；未挂载）
关联 #29、#1651、#1448、#2393／#2395 公共建筑真实面积。基线 #1651 `9c6c2217750f0dbd2ecf666a394e3f9157e74d86`；只新增独立模块，不写共享入口。

## 现役来源核对
- R1256 当前正式 Worker 72 模块。入口 `world63-map296-entry.mjs` SHA256 `fd8e048b973702a152567c25374820149d8633d8de3c0f1b531085d2331d3e6e`，原 worker.js `d44dccdb13a77e8f47fb080a5bd90cb1a19df4393688ff5ca225027bf1d1ba7b`。精确从当前正式 owner 内容解包四个实际应用模块：
  - city2d-map-contract.js `0821aae9c125a36a2cdcf5625e158f5d28e6d90f6062fb78ef2357add1239d14`（现有 v1 buildingSpace）
  - city2d-map-reader.js `a4c3833550b895a07a6ebf6428983f7c082565c5cd84ed6268de1df087eb287a`
  - city2d-rebuild-area.js `0106159bb2da9ae01805219fc3b71632aa29c4a8d307dbecaa0e3d9f5715859e`（原 radius=8）
  - city2d-rebuild-floor.js `b5481dad4ae902ddedf9d3bc3af4314b65a34a8b9a56eda964034507952272db`。
- 当前实际签图 `xl-map-02-05f56dbbb7a3b6f9ac5af2f9`，manifest SHA256 `306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27`、296区。#1651 上 `development/map-versioning/rebuild/rail-map/manifest.json` 实际全文 SHA256 与官方 pin 完全一致；无 `specialFloorGeometryV2`。现役原 manifest 自身标 candidate，实际正式指针由官方 owner 批准；本候选不把 candidate 字样或一份摘要当正式启用。未读取任何玩家记录。
- 原 `INTERFACES.md` 已明确地面一次、逐层楼面、扣墙和家具后净空、角色半径 8 中心可站面积分开，退台/有孔洞不能使用外接矩形。原 `site/city2d-map-contract.js::verifySpec` 仅矩形全板；本次不修改它。原 `site/city2d-rebuild-area.js::measureFloor` 已有矩形净空和 8 world units 保守方形角色中心。原 A `xl-map-02-a-building-area-review.mjs::measurePublicFloorOutline` 已有真正多边形/孔洞拓扑与几何面积核验，原 C、D 房屋屋顶/特殊方案为 candidate-reference，`actualGrossM2:null`、`activationEligible:false`。本次直接复用原 A 函数，而非重写原几何或升格未放置的 C/D 参考。
- 当前正式普通矩形面积仍用原 v1。未证明现役存在任何可直接启用的真实多层退台/中庭源。本候选在原签图无扩展字段时只允许报告特殊楼层未知；可附独立 v1 当前矩形口径参考（明确不是特殊几何），不推算、切换旧图或分配房屋。

## 未来实际签名发布的扩展接口
所有内容用现役世界坐标（frame XL-KM-SE-1；24 world units/m、576 unit²/m²），保存原稳定 building/door/district ID 与真实逐层 floorId + ordinal。不得生成替代楼层号，不以楼层数乘底层，不把屋顶方案、天井或地下投影重复加成实际楼面。
- **Manifest**: 主图原 pin 经过真实活动指针核验；在未来完整新签图 manifest 增加受哈希签名链约束的可选 `specialFloorGeometryV2={schema,revision,frame,unitsPerMetre,districts}`；每区明确该当前 district digest 与索引实际 SHA256、bytes。新 v2 索引/楼栋/楼层资源必须以原主管 canonical compact JSON（精确 JSON.stringify 字节）发布，拒绝重复键、其他数字词法导致的解析舍入或 BOM/空白；不是改造现有 v1 文件。正式图修订和 manifest digest 必随新内容重新确认，不修改现有签名/现役文件（旧 v1 reader 不能自行将扩展当成替换几何；如果正式地图主/次版本变更，须原 owner 升级读者，不放宽 requirePin）。
- **District index**: `special-floors-v2/districts/<verified SHA256>.json` 为单区已登记真实楼栋的稳定建筑 ID 和 exact asset ref。验证当区当前 signed shard、原地块/建筑 ID 权威目录；不扫全国家、不从地址/旧图猜测。
- **Building asset**: `special-floors-v2/buildings/<verified SHA256>.json`，当区 pin + 当前建筑和既有真实门址、实际 ground polygon 和其合法 sourceDigest、真实实际逐层 inventory、inventoryDigest（JSON 确切序列）、inventoryComplete、单层精确 asset refs 和相应实际指标。唯一 floorId、唯一 ordinal（可有真实地下层而不是虚构楼层）、唯一单层资产 SHA，且全量覆盖必须与真实 inventory 一致。groundM2 须独立有限正值、与原多边形复测一致，返回原几何重算而非容差中的候选值。实际完整、部分、未知分开；只在所有实际层覆盖并且某指标每层均有真实值时给该总值。公共地面占地只计一次；地块面积和楼面不是一回事。
- **Floor asset**: `special-floors-v2/floors/<verified SHA256>.json`，实际唯一楼层 id/ordinal、当前建筑/区/map digest、原实际 layer/sourceCollisionDigest、显式 slab Rectangle/Polygon/MultiPolygon（有孔洞、退台、真实局部不连续面）、usable、free、walkable 各自独立显式 signed surfaces 和合法来源 digest，以及 gross/exterior/void/usable/free/walkable 六个 m² 指标。每个 surface 必须明确 `unknown`（null）、`empty`（原主管实际确认0）、`measured`（合法 geometry），不能把无证据归零。真正原owner证实的 walkable 空集0即使 free 暂未知也保持0，非零 walkable 仍需 free 的真实包含。中庭/洞面积扣除，不能当作普通地面；每层用自己真实边界，不以地面或结构轮廓估算。
- **精确度与净空**：原 A 计算 gross/exterior/void；真实 surface 面积同办法独立重测。附加严格有理数边界 containment：检查子面每一边的真实交点、端点及分段中点；父面边界（特别是完整被子面包围的中庭孔洞）不能落于子面内部，公共边界可重合，拒绝越出或填洞。usable 和 free 均须在本层 slab 内，walkable 在 free 内。原 8 world unit 方形角色中心净空由真实当前墙壁/家具/周界 collision owner 证明，面积关系本身不是可达性或房间通行权。支持非四边形，不杜撰净空、楼梯、电梯或连通路线。每个 ground、仅gross slab、每一实际子面在原 A 计算前都须通过独立精确1024点/最多9位小数原值 guard；几何关系 proof 另有1024共同点/250000精确运算上限。Rectangle 的原 x/y/w/h 分别按十进制转BigInt、同尺度精确相加，不用浮点 x+w/y+h；拒绝退化和越界。不能证明时保留 unknown，绝不舍入、外接矩形/面积估计或扩大通行资格。源字节上限按区索引2MiB、楼栋和单楼层各512KiB；单楼最多200真实层，不加载全国，每次仅需真正当前一栋的索引+单层记录。
- **Authority**: server-only `specialFloorReadAuthority`、真正原 signed mapOwner.view()、真正官方当前 `verifyPublishedPin`、同一不可变原根只读 `readAsset`。真实几何、楼层目录、墙、家具和角色净空的原 sourceOwner.currentRevision、verifyBuilding、verifyFloor，必须核实当次真实激活源、原 geometry/collision digest、真实唯一楼层库存与全部逐层 reference 资产、实际面积用途及净空。原真实楼层和实际地图必须已经接入当前物理 owner；不能传一个直接 true 或照抄候选字段的回包。当前暂无此 v2 sourceOwner，调用不会自行挂载。每次 await 前后重新核对当前 view、pin、原 owner revision，任何变化弃旧。
- 公共输出仅楼栋、稳定真实楼层及其面积指标、覆盖状态；不输出室内多边形、真实房号、住户、私有布局、占用、产权、玩家轨迹。几何本身不会自动创建店铺租赁权、住宅权、门禁、路网连接或角色可达。原 v1 UI 完全不改；独立 `inspectSpecialFloorArithmetic` 只供未来地图 owner 静态出版验证，不能冒充正式当前楼层或官网实测。

## 正式前置、验收与权限
1. 原 map owner 与实际各建筑/室内/碰撞维护者先登记真实完整清单、稳定原楼层标识、逐层世界几何/孔洞/净空来源，保留旧签图回退点；逐层核对设计和真实放置区分。C/D 参考仅资料，不能写成当前真实使用面积。
2. 原地图生成、原签名 manifest 及所有受影响的 renderer/地面与楼层碰撞/家具/elevator/原导航/门牌及位置/住房、原已登记权利映射须统一同版；特别变化图层和坐标另审。禁止未授权变更正式地图、资产、位置、室内访问与权利。
3. 真正 v2 sourceOwner 与预留只读入口接续前，先验证原签图、新签图、单栋逐层和特殊洞洞的实际原资料；正式发布后只用新图正常玩家入口测试真正几何、真实楼层与当前原有门口、楼层保存、净空和通行（不能以面积指标代替步行）。不可启动隔离/旧图/替代游戏获取验收，不以本次预检关单。
4. 凡缺合法现实地图源、几何无法精确核实、某层无实际空间或 clearance 未由原 collision owner 实证，保持未知或仅展示 v1 明确矩形口径。不为缺源伪造新楼、造房号、创造签名或扩大国家数据的使用权。

## V2 独立审查修订

每一几何统一精确输入 guard（包括无子面的地面/仅总面积层），矩形端点用原独立十进制精确加法；正占地以原几何重新量取，可信零净空不因其他未知面丢失。新 signed v2 资源 canonical JSON 保留数值词法一致。没有改动 v1 或任何现役数据。

## V3 独立审查极小加固

原测量与签名指标的容差比较不允许把任何极小正值和0互相视为等值；明确真实空集0只有原证据为0方保留。每个多边形、环及顶点形状检查与1024累积预算在转换分配前执行，连不经过签名字节上限的纯算术预检接口也不会先遍历转换无界顶点。未修改正式源。

## 本次预检与边界
```json
{
  "node": "v24.24.0",
  "sha": "23b08c88cef524223d35ba5589952a73e7c6b39e56e9f54c55a8a4268e29716c",
  "syntax": 0,
  "imports": [
    "node:crypto",
    "./xl-map-02-a-building-area-review.mjs",
    "../../site/city2d-map-contract.js",
    "../../site/city2d-grid.js"
  ],
  "newManifestSlot": "specialFloorGeometryV2",
  "candidateRuntimeExecuted": false,
  "productionWrites": 0
}
```
终稿完整 Node 静态语法通过；实际当前官网模块和签图全文只读核对。没有执行候选模块/本地游戏、模拟隔离、迁移、发布、改图、角色操作或正式数据写入，未声明 v2 官网功能、楼层数据及任何新的可达/产权已完成。

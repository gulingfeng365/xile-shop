# R1249 非矩形、退台、挑空楼层的正式面积接入前置（#29 / #1651 / #2219）

**状态：正式数据未具备；只读源码核对；非发布候选。** 官网地图当前仍是虚构城市的原签名设计几何，不是现实测绘。R1249 的公共查面积已能显示现有签名矩形设计的占地、总楼面、净房间合计、可走面积；不应把这层能力解释为任意建筑已逐层精确测量。

## 精确现役事实（R1249，2027-01-02 北京时间）
- Map pin: `xl-map-02-05f56dbbb7a3b6f9ac5af2f9`，manifest SHA-256 `306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27`。正式现代 entry 从同一 immutable root 取 296 区 manifest/districts，`map-reader` 校验资源长度及 SHA-256，非 query 自选版本。比例 24 world units/m。
- `city2d-map-contract.js` `0821aae9c125a36a2cdcf5625e158f5d28e6d90f6062fb78ef2357add1239d14`: `verifySpec` 要求 grossM2 等于 frontage × depth × levels / 24²；`verifyLot` 要求地面矩形与同一 spec 的方向尺寸吻合，原独立门点、threshold、sidewalk、停车 bay 依据这个矩形。不存在已接纳的实际逐层 slab/parts/hole 输入。这也意味着不能只替换 grossM2 而不改源契约。
- `city2d-rebuild-block.js` `ce9859d03e184c14ef476388121920d4ed425512f16ade3659f4c334899f8bb4`: 生成地面 footprint rect。 `city2d-rebuild-exterior.js` `1744049743d0e2d67c4400dafa95fa7015a95b682740eef63ec41e94f5826dcf` 使用 same rect。
- `city2d-rebuild-floor.js` `b5481dad4ae902ddedf9d3bc3af4314b65a34a8b9a56eda964034507952272db` 从住房/服务同一 spec 取该层 plan；地面坐标边界仍用同样 frontage/depth。`city2d-rebuild-interior.js` `7219314ebda9d74df6d0142805c0ea62ecab265e19e0f237f5fb17d9c3279343` canvas dimensions 亦如此。`city2d-rebuild-area.js` `0106159bb2da9ae01805219fc3b71632aa29c4a8d307dbecaa0e3d9f5715859e` 的 gross/frontage*depth/24²，净房间由不重叠非公用房间取得，free/walkable 根据矩形与墙和障碍，不支持非矩形 slab 空洞。
- `city2d-map-reader.js` `a4c3833550b895a07a6ebf6428983f7c082565c5cd84ed6268de1df087eb287a` 读取 signed-pinned manifest 和资源并检验 digest。不能从未签名图纸、临时客户端 shape、视觉 tier、旧影子候选附会正式面积。

## 已有成果，不重复开发
- [#2219](https://github.com/gulingfeng365/xile-shop/pull/2219) 归并 #27 到历史 `integration/xl-01`；该分支 `site/city2d-build-plot-model.js` blob `6727705e643c7433d137e3acf1ba4c8750c4a89e` 的 floorAreas=已铺格×按原地块长宽计算的每格面积；sum=floorAreas.reduce，footprint=floorAreas[0]。这是合理的历史 DIY 图纸算法。 `design/building/BUILDING_DESIGN.md` blob `efd22f50edb99b3a0a70e96fcca02719ea89c6cf` 明确其只适用于历史图纸，不能推算正式地图。
- [#1793](https://github.com/gulingfeng365/xile-shop/pull/1793) 保留旧塔楼视觉裙房/退台，明确没有把美术退台作为签名物理面积或碰撞；不能从视觉推断产证/净面积。
- [#1446](https://github.com/gulingfeng365/xile-shop/pull/1446) 现有多边形/孔洞测量及严格公共 area owner 适配器（#1651 的 `development/map-versioning/xl-map-02-a-building-area-owner.mjs` blob `c2d0a04679b65a98409d277ec56dffa9ed1b6a0b`）；候选 C/D 原权威校验和摘要保留，但 actualGrossM2、actualUsableM2、actualLandRights、actualAvailable=null、activationEligible=false。继续复用，不另建一份面积账本或为候选赋予新权力。旧候选证明/隔离试验皆不算现役官网验收。

## 唯一可恢复的正式接续契约（由地图源生成组供给）
1. 原地图 owner 为原稳定 buildingId/plotId/districtId/原门和原 source revision 提供不可变 geometry bundle；整栋和逐层 ID、层序、世界坐标帧/方向、24 units/m 必须公开可靠，不能从地块容积或设计人口反推物理面积。以每层真实板面为源，包括一层中互不重叠的多板块、内凹、挑空、楼梯井、退台、各层不同尺寸。缺层或层序未知不能假设等层；明确 unknown，而非把模板裁切、推算或估计称为实测。
2. 沿现有 #1446 轮廓测量适配器只对原 owner 证明的几何汇总 footprint（首层实际板面）、每层 gross（外轮廓面积扣真实孔洞）、总 gross（完整逐层板面之和），分别保留明确地下/地上语义。房间净面积、公区、通道、设施和静态障碍必须有对应原楼层平面，分量不交叉，不能用 gross 扣任意比例猜测。可走区域基于 actual floor domain、边界、实体障碍、actor clearance；面积不证明连通/可进入或权属。如包只包含 slab，则净/可走为未知，不用矩形模板补齐。
3. 以新地图 revision/Merkle 或既有 SHA-256 manifest、资源摘要和签名许可正式提供；versioned reader 的 verified snapshot 首次核对真实 geometry completeness，再让同一 spec/lot/buildingSpace 与各层 floor/interior/exterior、门、电梯、楼梯、景观、导航和物理碰撞使用对应真实边界。跨新旧地图门点/地块/房号/停车 ID 迁移要保留原权威和已拥有权益。不能单改展示数字而让玩家走进挑空或穿过上层外墙。
4. 原 public Finder 可继续显示已验的旧矩形 schema；仅在同一 pin/source/楼层包完整核验后显示新逐层真实面积，公开只汇总、不公开私人房间、租约、产权、住户、工作场所授权。授权室内仍以原房型、真实授权范围、当前楼层和房间的精确几何显示本房/本套，设计均值标明。所有统计分开“旧等层设计 / 新逐层设计 / 未核实”，不得宣称现实测绘。
5. 接入验收（仅官网真实新地图）：至少矩形不回归、上层小于底层、L 形内凹、多板块、挑空、层级地下/地上、旋转方向、同名跨区、室内楼梯/电梯可达、真实门/导航、缺层 unknown、旧住宅当前房间正常。逐层结果与独立原 owner 面积重算一致；若只进行源码静态预检，不算游戏验收。

此记录只建立前置与责任边界。未改变现役地图资产、签名、源几何、数据、产权、位置、权限、价格，也无新 API、运行/隔离游戏、发布。原签名地图 owner 补齐首项后再进入共享 schema/renderer 协调，而非将 R1249 已发布的净面积功能推倒重来。
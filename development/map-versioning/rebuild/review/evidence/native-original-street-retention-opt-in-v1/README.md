# 原实际街道保真恢复：显式源码 opt-in

仅绑定 #2530 修复后历史 exact candidate inventory `1a7ec1562be6d7b275ecb7215ec27e4d95a5d401f656593ea65777c373a827d6`，原签图 manifest `306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27`、#2535 1390/768 完整证据。之后候选地图有所变更的区必须按其实际新父字节单区重算，不得重复用本历史白名单。未对当前正式游戏生效，拒绝将本证明当签图/路权/实际运行。

在现有纯原native `streetGround` / `createStreetNetwork` 中增加默认true的边、过街、定向转向、步行graph过滤；默认 `streetGround(view,original)` 无新策略、无改变路径的额外权限。新增 `buildOriginalStreetRetention` 只能显式使用 source-only mode；策略用 WeakMap 绑定同一实际不可变候选view和原native tile source，要求每一旧街在原source地面实际两向车行/步行原净空、原永久ID和合法约束成立。不能仅凭原街号、当前候选地表或用户输入开路。只进程内保持实际原edge，原既有 `view.footways` 原对象从未改写。所有受影响邻接街只保prior候选已有edge、cross和定向turn；允许向目标恢复的turn仅在原signed source 中实际存在。邻接外圈同样逐street验证，不以添加connector自动生成新权。

实际54路首轮发现8合法同侧步道link受原native到测量corner seam轻微移动影响。修正仅用实际previous native已通的同侧街道path，两个端点与当前corner缝合≤2.5m，始终在原同侧道路且实际current clearance全通；禁止跨街、through gap、改原cross；过滤先于路径检查，所有默认路径未改。实际150区最终source-only复验：
- 768/768原车道、原人行道、原cross/turn/restriction、原双向路径保真；未证0。
- 2,716实际受影响相邻原街、5,972外圈；2,068+2,324先前真实双向valid全保；0邻接退化、0新edge/crossing/directed-turn、0非原或prior已有步行graph link。
- 28先前through键使用错误邻街ID，实际相同有向角点现在通过原signed source明确存在的恢复crossing ID；不误称步道丢失。44个原旧街缺失后的through捷径及1204条当前unsigned候选才出现、原source无cross许可的方向键未保；它们若需未来新增必须由原交通权属owner正当认领，不冒称既有权利。
- 5项 source policy 绑定negative 通过：伪拷贝、不同view、缺失native adapter、原/候ground同对象、重复原edge。默认patched ground逐受影响及外圈 `segment` 与原未改source深相等。

最终真实rows SHA `4f8ada7ed178e63b8eb455ce294447df9b06b177bdd920cc5b7b52a282d7855c`，raw SHA `67464c10c2934ec240edc85abc7b8797c2ee4ddac115329602d6469d26e4b5e9`，gzip SHA `9ba6e5a10567dbf219d3acf7c3cee85d2bb26b915deaaf696972ea0e46a7903f`。两part按1→2直接拼接为原base64文本（不要自行增加换行），实际读回逐字一致。四源码实际 Git readback 和Node语法检查通过。核心exact源码150区实际执行使用内存静态原candidate/source，不启动游戏；附便携源码复查器只做读取及原native演算，语法已验，提供实际完整原始候选目录后可按下式复现（不能用假数据代替）：

`CITY_NATIONAL=1 node development/map-versioning/rebuild/review-original-street-retention.mjs EXACT_UNPATCHED_NATIVE_SOURCE_ROOT EXACT_SIGNED_PARENT FINAL_MATERIALIZED_CANDIDATE_ROOT EXACT_2530_INVENTORY EXACT_2535_EFFECTIVE_1390_GZIP_B64`

注意未来正式接入还需要源owner把本次精确旧edge清单与合法签图变更、学校/医院等新候选变动合并并核必要容量、原跨区兼容、界面/缓存版本链、实际官网验收。当前runtime没有传入retention第三参数；不存在自动激活、生产写、权利扩展或另建游戏。

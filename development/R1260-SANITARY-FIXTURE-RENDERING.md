# R1260 室内卫生与更衣 fixture 的独立2D/3D渲染前置

只针对已有未实施真实几何候选 #2651（体育更衣/卫生）和 #2673（原办公卫生间）的实际7个类型名：`changing-locker-envelope`、`changing-bench-envelope`、`sanitary-privacy-screen-envelope`、`toilet-envelope`、`shower-envelope`、`toilet`、`privacy-screen`。不另造原房间/资产、原坐标、原厕所或改碰撞、功能许可、角色存档、签图。现役R1260签图原service/housing实际furniture源码未产生这些类型；本次只提供通用renderer前置。

原2D `detail` 和3D `furnish` 的精确实际R1260函数span为 `9560dd96…`、`b6a5f252…`；在原卫生类switch前插入新分支，不碰真实interiorLayout隐私过滤、相机、原墙/门/阈值、其他类型、模型加载和draw batch。新物件全部沿原rect的局部归一坐标；不扩原资产尺寸：
- 厕所：可辨白瓷储水箱、椭圆盆体、内圈与冲水按钮，不再被2D普通desk fallback画成桌或3D完全无物件。两原类型统一外观。
- 隔屏：青灰可辨长向端框与上缘，实际原横/竖rect不变，3D高度≤1.82m且不超过当前楼层。
- 更衣柜：原四周实际changing room几何内，两排朝内面，实际0.5×0.5m足迹不变，金属面板/把手/通风孔，3D高度≤1.82m。
- 更衣长凳：无靠背真实长凳的木面三条和四角支撑，座高0.45m，原50×14u不变。
- 淋浴：原20×20u托盘、排水及金属立柱/花洒头；仅静态物件，不产生水或动画，不声明实际供水或卫生设施运营。

现有真实渲染继续走原实例分组，新增代码只在精确新kind case，不新增常驻DOM、网络、第二碰撞或帧循环。所有实际候选对象仍须原地图/资产owner接入、签图、官方验收后才能显示；此处不打开任何新fixture。

## Independent compose

`tools/compose-r1260-sanitary-fixture-rendering.mjs` 首先验证实际原R1260 entry SHA `50367d89…`，原interior `7219314e…` / interior3d `847f4a2c…` 及原函数span。对经过审查的真实合成leaf，允许另传准确当前SHA，但原绘制函数span必须逐字相同，否则拒绝；逆操作必须逐字恢复原完整leaf。直接cache边单列：floor→interior/3d、3d→interior；统一release coordinator仍须负责整个实际合成后的transitive parent cache。没有直接改共享entry或发版。

当前实际V6的两份既有独立候选3d原furnish span均保持实际原字节，因此可独立叠加，无需覆盖V6的门/threshold。见 `development/evidence/r1260-sanitary-fixture-rendering-static.json` 的真实leaf SHA、实际直连cache变更和原始V6两候选兼容证明。

## Actual static source verification

使用真实原packed源码和真实V6两组leaf运行3/3静态：
- 独立span、gzip、直接cache及packed slots逆变原字节。
- 10真实候选rect（含两厕所别名、横竖隔屏、原更衣柜两侧、长凳、淋浴），实际函数纯primitive recorder核原rect内边界、合理垂直高度、左右朝向、正向非fallback形状；2D每件5–10元件、3D每件5–8已有batch形状。
- 全部原2D22/原3D25种（涵盖原legacy未知kind）的同样实际函数输出逐项不改变，包括原卫生盆、住宅sanitary和原床/桌椅等，旧渲染保持。保留原内部隐私scope和原实际碰撞owner。
- 真实V6两个候选的3d furnish原span未被其门/阈值/版本改动影响，分别直接组合及cache逆变通过。

测试仅实际源码静态函数的primitive记录，无Canvas/Three.js游戏运行、角色、账号、另建试玩。正式官网可视效果/实际新fixture出现、权限和运营仍null。无正式写无部署，独立低风险源交付，由统一队列处理。

可复验：`XILE_R1260_ENTRY_FILE=<actual raw entry> XILE_R1260_REVIEWED_INTERIOR3D_FILES=<actual V6 candidate leaves separated by colon> XILE_R1260_REVIEWED_FLOOR_FILES=<actual V6 floor leaves separated by colon> node --test tools/compose-r1260-sanitary-fixture-rendering.test.mjs`；缺实际输入则对应静态测试明示skip，不冒充执行。
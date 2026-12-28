# XL-MAP-02 F 青岚源证据规划评审（独立候选）

本目录的 F 模块是全国改造并行的青岚独立特色设计，不是全国试点、不替代 A/B/C/D/E 原接口。原地图源钉为 R850 `df9f7d64ef055fa51ee71226381734b749f8b79e`，行政分片摘要 `f3650edd84f62293298d85b7b6a5efb2d315c417bad084a09e5a6995775d5044`。后续正式集成版本必须由当前 owner 读取；不能把较早已复验的 R855/R856 发布前置报告当作之后的正式验收。

## 回环评审界面

`createFLocalDraftServer` 只接收显式注入的原 owner 模块和授权，浏览器未授权只读六区名字/ID。六区 54 原街块、126 个源门标记、11 个开放地面样本保留原位。常用 GET：

| 路径 | 证据与版本 |
| --- | --- |
| `/f-draft/state` | 当前本地候选 reference/snapshot/package，不表示正式激活 |
| `/f-draft/geometry` | 所选区 + reference/snapshotDigest/packageDigest/layerDigest；原街块、视觉对象、预案摘要、原 A/C/D/E 可用证据 |
| `/f-draft/scene-plan` | 同区上述 pin + planId/planDigest；实际原路径内容引用，不预拉全部方案 |
| `/f-draft/scene-paths` | 同区上述 pin + reviewDigest/pathDigests，若是预案再加 planId/planDigest；仅精确原路径 SHA256 内容 |
| `/f-draft/architecture-floor` | 同区上述 pin + buildingId/registryRecordDigest/档案 manifest/archive digest/placement/level；原 D reader 按需 SVG，未正式放置 |
| `/f-draft/planning-review` | 当前 reference/snapshotDigest/packageDigest，逐区授权读六区证据；无候选 stage 状态变更 |
| `/f-draft/frontage` | 所选区 reference/snapshotDigest/packageDigest/layerDigest；精确原游戏立面模型、源门与原断面摘要，无几何或正式状态改变 |

路径与楼层图原内容摘要必须在浏览器复核；旧 pin、不同区、越 scope、篡改或撤权拒绝数据。预案切换不暂存；闭门全部是静态假设，不是实际交通事件、正式到场或容量影响。C 窗外唯一公开候选只另画原/候选外廓插图，不放入原 54 块。D 未放置方案显示原候选楼层 SVG，不画成已建。E 只返回原区级模型/地图样本下界/建筑候选聚合，正式量及节点归因未知。E f22217bc 起使用原 bound district/residential reader + owner verifier；F核原返回sourceBinding摘要，历史旧raw读取不可代替当前bound读取。

## A 原发布前置证据与 F 六区包

F 六区评审只把原街块、原门、道路/路径摘要、原建筑 A 记录、C/D/E 公开候选/容量区级引用、视觉源 ID 与物理待证项连在一起。84 拒绝/未核实体候选、64 仅几何样本通过长凳、D 未放置和 C 公开外廓另列，不构造物理操作、审批或权利记录。

启用 `releaseReviewProvider` 时，由原 A owner 提供当前集成读取与实际 F current stage 的只读评审。初始没有可核的原 A durable journal stage 时必须显示 no-exact-local-stage，不得借用 D/F 其它 stage 报告。A24 `d2368d0df090312418250491efc7a2a25d4aee80` 原流程：

1. 用传入的真实 F current journal、原 registry lifecycle 与 owner providers 调用 `createMapActivationHandoff().review`。
2. 用当前报告 digest 及 lifecycle pin 调用原 A `createHandoffPackageArchive().create`；必须使用独立候选临时目录、不得写共享/正式 archive。
3. 调用原 A `.export`，返回原 packageDigest 与 package 给 F。F 校验内容 digest、stage receipt、candidate/rollback snapshot、原 registry pin 与视觉 scope，保存原 A package 引用和缺口摘要，而非重造 A 的发布清单。
4. 当前正式 worker/制品缺时显示 blocked；历史 signed66 路径模板不是当前 raw/gzip 内容 pin。F 不签核、不激活、不发布。物理未放置不进入实际视觉 stage 的 A 门槛报告。

本页评审 JSON 为读取时证据快照。撤回清本页包并复核候选引用未动，不执行候选回退或发布；原 A 历史包只作来源。候选引用或 E 来源/权限改变时旧页包撤下，重新读取。

## 实际源测试

原生：`CITY_NATIONAL=1 node --test development/map-versioning/xl-map-02-f*.test.mjs`。跨 owner 联验均要求明确原模块 URL，不依赖合并/正式站点。真实浏览器使用 Playwright + `CHROMIUM_PATH`，不能将无 Chromium 的 VM/DOM 测试称为真实浏览验收。

`xl-map-02-f-architecture.integration.mjs` 使用 C 最终公开外廓 projection（C c1bfcb96）、D 基础/专项档案原 manifest/区摘要、A 公开 registry、B 原路/门、E 原区级 proof 与 C/D 回执。可选 `XL_MAP_A_HANDOFF`、`XL_MAP_A_HANDOFF_PACKAGE`、`XL_MAP_A_REGISTRY_ARCHIVE`、`XL_MAP_A_REGISTRY_LIFECYCLE`、`XL_MAP_A_JOURNAL_MODULE` 和 `XL_MAP_F_INTEGRATION_BASELINE`（当前 owner 证据 JSON）时，单独运行浏览器评审流程：本地明确视觉改色 stage、原 A24 包、六区包、撤回/回退、旧引用拒绝与原摘要保持。所有签署与正式权利保持未知或 false。原 C/D/E 公共回执和档案应由对应 owner 提供，不使用合成候选替代源记录。

## 沿街视觉候选

`xl-map-02-f-frontage.mjs` 复用原游戏 `buildingSolid`、实际原门方向和原道路/足道查询，覆盖六区126源楼栋、18原街段断面。既有F铺装关联只按原矩形与立面纵向区间匹配，不解析ID猜坐标。六区不同彩绘分格属于同一原模型外墙的非实体外观方案，原/候选墙壳、门投影、道路及足道宽度完全相同；模型高度与源楼层有不同口径时明确标示，不能据此推断真实高度。D/C未放置候选不画入立面。区级加载与颜色预览不会生成A实体或自动stage。

同区原多楼栋街景从上述126原轮廓按原街块及原朝向分组；不把不同街块、相反街面或未核道路猜成同一连续街。原世界纵向区间、真实投影空隙和可能重叠均保留，原/候选同一坐标尺度；原门投影、模型层冲突及所选原ID保持一致。图示空隙不是实际可行走或产权证明。街组和个体选择双向联动，复用同一个按需授权原区立面消息及摘要；错误/撤权/旧版清空两幅街景，不申请新舞台或实体操作。

### 原游戏绘制器的隔离对照

`xl-map-02-f-engine-preview.mjs` 直接导入原 `site/city2d-art.js` 的 `blockArt`、`frontStamp`、`treeStamp` 与原 `city2d-orbit.js` 的 `camera`、`streetscape`。本地管理器仅显式点击并重新核验当前区/候选引用/原立面摘要后才加载；loopback 内只供浏览器读取该F适配模块、公开原city2d JS及其必需city-lab-engine源模块，不改变正式站点或签署资源。使用原region/expand原九街块世界坐标并逐原模型及门匹配，原地面/原楼/原树和遮挡排序保持同一引擎。候选只将原已核视觉铺装和条带绘在原地面、待审树位绘成未栽植虚线标记；只对原引擎调用的既有frontStamp上部原暖色不透明像素保守着色/分格，原透明轮廓、底部门区域、塔与原接口未支持侧面不改。道路原画法保留，独立路面色参数不因此被当作真实道路涂改。未放置物理对象不交给绘制器。

原与候选每次使用同一原相机方向、缩放、地块、光线和静态时间；原始几何、门、树坐标前后完全一致且两份引擎命中面数组逐项相等，否则拒绝显示。六区原45°同一沿街视口实跑分别显示269/42/50/42/58/58原命中面，42原前视纹理接到着色适配（各区7，不是126个全方位立面）；679铺装、65待审树位、18原视觉条带为提交给地面画法的源对象数，不是全部同时在视口可见。位置/方位/缩放和样式改变清旧图，另按需重核渲染；关闭视觉原/候选逐像素一致，撤权清双图。C/D实体不渲染、不申请占位、不自动stage。

`xl-map-02-f-engine-preview.integration.mjs` 实际本地Chromium158、1200/390px、六区45°沿街及90°缩放、关闭、撤权、原引用不变均通过。首轮原JS/适配模块共89请求（含版本查询的重复模块实例），约2.02MB encoded/2.05MB含响应开销，不随区重复加载；比较画面每张760×520。首次区约1.10s，热模块其余区约154–224ms（含重核区读取、原引擎冷绘/两次热绘和Canvas像素读回）。双画布冷绘约82–715ms，缓存热绘约5.8–37.1ms；这些仅是隔离静态渲染与读回，不代表实际游戏动态帧率、吞吐或服务器验收。实地几何、高程、权利、正式渲染接入及生产负载仍需对应owner核验。

原绘制缓存只保留当前一授权区、同原摘要与A pin的不可变9张原地面和原streetscape实例；不缓存候选画布、颜色、权限或读取响应。区/引用/撤权、错摘要、token在响应途中改变均撤下旧画面与原缓存；重新授权才允许重建。原原地面RGBA理论backing为每区12,247,200 bytes，未含Canvas/GPU或引擎内部纹理内存，不能当作实测总内存。实际六区与原候选逐像素/命中不变复测通过；D01同视角重复两张完整PNG相同，改色仅候选PNG改变，原PNG完全一致。该次D01原资源准备81.4ms→3.1ms重复/0.2ms改色；整比较1,092.9→561.9/402.3ms（首区含原JS模块初次导入，不能将全部差值归缓存）。D06热换90°及缩放75.9ms、关闭61.9ms且0像素差。跨区、错摘要及中途token变更后重新授权均冷重建，原A引用不变；不降低首屏原源码传输或宣称正式游戏性能。

### 原公共地理概览到54原引擎街块双向定位

直接复用 `buildQinglanOverview` 的公开原设计行政边界、聚居中心、河道与交通目录，首屏只预置该公开目录摘要，显式按需读取 `/f-engine/design-overview.json` 并在浏览器复核；不传原门、候选实体、私有记录或其它区实际原街块几何。436目录中心中5个原身份精确且位于既有54样本，可指向相应原区/街块；431未精确定位仍为unknown，点击只显示原目录状态，不发请求或猜测原图。公开河流/交通仍为原目录，不当作水域现况或运营。当前授权区的9个原街块才显示于概览与局部导航图；区/已核中心→原区、原局部街块与原引擎选择联动，必须另行重核才绘制。不自动生成候选或stage。撤权仅保留公开目录，清当前区实际标记与画布；错目录摘要拒绝显示。

`xl-map-02-f-engine-navigation.integration.mjs` 真实Chromium158 1200/390px逐个渲染54个不同原街块同相机的原/候选两张图（6区各9）：原命中面28–275深等、原门/碰撞/树摘要不动、候选像素差8–14,718/395,200（岚亭有一处仅8像素，反映原高塔遮蔽/实际可见范围，不能称全面可见）。实际单对照68–986ms，非动态帧率。公开目录117,159 bytes按需读取，初始不预载；未绑定中心不产生网络请求，其他区实际街块不会出现在当前授权图，错摘要/撤权/原引用不变均通过。只检验54原样本，不代表436中心/青岚全市地物均核验，更不代表全国全面交付。

### 原引擎显示实际 A durable 视觉候选（与尚未暂存的画面分开）

原控制界面提供「尚未暂存的视觉控制预览」和「实际A当前durable候选快照」。后者使用现有F/A stage/rollback，不创建第二种stage。每次显式重核本区原几何后，从既有F授权管理器 `/f-draft/engine-snapshot` 读取当前A实际shadow区索引、视觉/物理摘要、实际SQLite journal stage receipt/当前pin、本区最近实际stage凭证；浏览器也必须匹配已有 `/f-draft/state` 的原当前/本区durable stage摘要、当前引用、原A实际区visualDigest。初始762原F预索引虽已在本地内存A候选中，未被正式或durable暂存，不能称为本区已暂存；其它区stage携带的本区源索引也必须注明没有本区实际stage，原/候选画面均显示原引擎。已关闭的本区实际候选亦为原图。

仅本区存在真实可见durable stage时逐个通过原A editor `/shadow-object/object` 和当前真实journal读回所有该区视觉稳定ID记录，核原A canonical object/appearance/geometry/ref摘要、原F sourceGeometry与原稳定ID、原区/shard依赖、原F候选种类与作用；拒绝任何实体放置或错scope样式。浏览器同原A canonical编码独立复核，并另核F投影的原JSON序列化摘要。只读渲染参数从实际A记录取得，未经暂存控件的颜色不会被误用作stage，源对象和未落位C/D实体不改。F适配优先使用原A owner导出的摘要接口（若该版本提供），浏览器按已联验的原A字节算法兼容读取。每次显式读均重核F和实际A选区权限，不以缓存绕审批。撤回/回退沿原F已有按钮及原A rollback引用恢复原候选而非真实权利，旧stage/换区/owner逐对象拒权或整F撤权清画面与原资源。

`xl-map-02-f-engine-stage.integration.mjs` 一次本地真实A SQLite durable stage演示（青岚岚亭53视觉记录改配色/铺装；其它5区仅原源索引），实际Chromium158 1200/390px。初始762原视觉refs、未暂存不着色；该次stage ID `9c5a828fae3f5b8ab8784d09853034cdd383471c5a5466f490ce31d6a43abc93`、journal pin `7e35f558062bf26725c09fe44ffed1800124ce9f48774e0f8aed731a3f2cb305`、选区原视觉摘要 `6ebe9e4ce8a00371bb57989546e166eb6e791228e1be6e526761255b4e0646ed`，原物理摘要 `89dafadc868e48a7fd4c8027d09811f764815b95b50e0d5361c4fba4e0587775` 不变。原PNG字节一致，候选3151像素差，53原A记录真实读取约42.1ms、总比较约751.8ms（隔离渲染非动态FPS），未暂存再改色不影响stage。实际原A记录篡改（含重算F外层摘要）和stage ID伪造拒，原A逐对象/整F撤权、重授权冷重读、其它5区实际carry源索引均核验；沿原A rollback恢复原引用、原/候选PNG逐字节原样、0像素差，旧stage HTTP/浏览器重放两层拒。此为隔离本地候选演示，不是签署、正式改图或发布。

### 南京公开真实街巷案例：量级校准，而非复制道路

以下为公开来源事实与原型比较，非南京规划规范、法定道路红线或青岚正式实际。案例地名只用于引用，绝不作为新青岚地址：

- [南京市城市管理局，2026-12-14，南祖师庵街巷环境提升](https://cgj.nanjing.gov.cn/bmdt/202612/t20261214_6064539.html)：报道原街巷宽幅7–8m、全长约300m，特指两栋原4–5层小商业。仅该现实案例，不作青岚所有楼栋的目标高度；报道没有等价车行道、人行道净宽、实际曲率或树距数据。
- [南京市政府网站（南京日报），2026-01-05，蓁巷校城街巷](https://www.nanjing.gov.cn/zzb/ywdt/njxx/202601/t20260105_5756936.html)：报道约500m原街巷的最窄物理空间10m，非全街宽或法定红线。交通治理需原有实际交通owner评估，不复刻案例单行线。
- [南京市政府网站，2025-12-09，小规模街巷更新](https://www.nanjing.gov.cn/msxx/202512/t20251209_5709592.html)：报道原占用空间微更新中每处约10–15㎡，非最低建设标准或公共土地权利。
- [南京市政府网站，2026-12-25，燕子矶新城环境改善](https://www.nanjing.gov.cn/bmdt/202612/t20261225_6075871.html)：报道实际项目1100m绿道、约1800㎡透水铺装、729㎡下凹绿地；不能将整个项目量级等同青岚一条1m纯视觉带或一个原地面矩形。原地形、水连通与排水未知时不创设新河/新绿地实体。

`buildNanjingScaleComparison` 只派生现有18原断面、126原游戏模型、11原开放地面矩形的已核数值和未知，绑定原ID/几何摘要；不改任何原几何、层数、交通、覆盖、地图签署或视觉stage。实际原18个断面均为原车路样本宽12m、两侧原足道组成合计14.5m（不含任何未知边带，无法推原完整街幅或合法红线），**全部原车路本身已超过7–8m和10m两个现实案例报道街幅的数值**，不能声称青岚样本已经形成南京式窄巷，亦不自动收窄原车路。126原模型中16层数与源地块记录冲突，另110模型与原地块层数记录数值一致但绝非正式实际楼层证明。11原开放地面样本实际分别为岚亭4㎡、其余10个9㎡，**全部小于案例10–15㎡量级**；既有原矩形可保留，但不能称已具备案例规模，更不能自行占用相邻道路或资产补足。南京案例曲率、原树距和法律用途未核，均明确unknown。

选定原断面、原楼、原开放地面绘制三幅独立尺度对照（原车路/原已核组成宽与案例报道街幅；原模型/源层记录与报道两栋小商业；原开放样本与微空间面积），显示比较ID、所选原引擎块是否相同、数值关系、4条官方来源链接。F原/候选模型和原visual strip完全保留。真实Chromium六区实际1/1（36.9s含原A/B源、原几何/米尺、模型层冲突、三个原指标对照、官方链接、错摘要/撤权），native21/21。选区读取增加为65,762/38,674/38,678/38,690/38,676/38,692 bytes，新增实际比较证据，不称流量降低。以上负结论是必须保留的原数据限制；改造真正窄街、可合法扩展公共空间、排水和种植须A/B/权利/其他owner专项证据，不能用配色冒充物理改造。

A30 `f66a48b8db617e3fb7a54e1b339b92c450af644f` 已公开原 `shadowObjectValueDigest`；F27原引擎阶段测试以该精确 owner 模块 blob `1dbc0d243e3dc09104cc773fdf6a762af91c903a` 重新实际联验（导出存在且53原对象的浏览器兼容 canonical 和原A owner digest逐项相同），真实Chromium158 + 原SQLite stage 1/1（31.83s），源物理摘要、候选3151差及回退0差不变。F的原JSON投影摘要仍分开；仅候选隔离。

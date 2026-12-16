# VISUAL · 画面与性能问题清单

[返回问题总台账](../PROBLEM_BOARD.md) · 本清单只登记 VISUAL 所属问题。核对依据：`team/visual-v1@cc239917`、[PR #24](https://github.com/gulingfeng365/xile-shop/pull/24)、VISUAL 任务回执与本轮性能/浏览器证据。

## 当前验证概况

- PR #24 目标为 `integration/xl-01`，当前仍 open、mergeable；尚无 review/comment，不能视为已整合或已验收。
- `node --test --test-concurrency=1` 覆盖的 32 项视觉、角色、天气、资产和轨道测试全部通过；Worker 构建/语法及触屏入口自动验收通过，未发现本轮失败测试。
- 桌面/触屏性能各有 38 个 1.5 秒样本；手机是 Headless Chrome DPR 1 模拟。详细逐角数据与截图见[性能报告](https://github.com/gulingfeng365/xile-shop/blob/team/visual-v1/development/handoff/visual-evidence/VISUAL-01/README.md)；触屏记录见[跨端报告](https://github.com/gulingfeng365/xile-shop/blob/team/visual-v1/development/handoff/visual-evidence/VISUAL-06/touch-ui-report.json)。

## VISUAL-P001 · 旋转时桌面帧耗未改善

- 问题：车站密集场景旋转仍有明显长帧，当前渲染缓存改动没有证明改善桌面总体性能。
- 优先级：P0。
- 状态：处理中。
- 负责人：VISUAL 性能岗。
- 对应任务：VISUAL-01。
- 证据：[已复现] 同一 Headless Chrome/DPR 1 的 16 朝向对比，桌面中位帧间隔均值 37.94→38.49ms，p95 均值 47.77→48.17ms；第 10 朝向 p95 由 54.55 升至 83.00ms。PR #24 的缓存键、栅格画布和命中顶点复用已提交，但未达到提速证据。可见人数峰值保持约 94–95 人，没有缩城或减 NPC。见[性能报告](https://github.com/gulingfeng365/xile-shop/blob/team/visual-v1/development/handoff/visual-evidence/VISUAL-01/README.md)、提交 `cc239917`。
- 下一步：固定城市/时间/视口，在目标桌面设备对第 10 朝向及全 16 朝向做可重复 CPU/帧耗剖析；定位主耗时后再改，不以缩小城市、删 NPC、清街或停玩法降负载。
- 关闭条件：同机同场景至少三次复测，16 朝向整体中位数与 p95 优于本报告基线，最差朝向不再出现该长帧回退；保留原密集规模并由 SHARK 复核帧预算。

## VISUAL-P002 · 高楼裁切、遮挡与透视边界未确认

- 问题：高楼近景可能遮住人物或出现屋顶/阴影裁边；当前证据不能确定是错误裁切还是预期透视。
- 优先级：P1。
- 状态：待核实。
- 负责人：VISUAL 画面/渲染岗。
- 对应任务：VISUAL-01 / VISUAL-02。
- 证据：[怀疑但未核实] 第 9 朝向的基线与修改后截图均显示近景高楼占据大部分画布；两张图外观相近。`city2d-orbit.test.mjs` 覆盖相机变换、命中面偏移与缓存键，但没有逐像素验证 16 朝向的建筑裁切、人物遮挡或投影边缘。见[基线截图](https://github.com/gulingfeng365/xile-shop/blob/team/visual-v1/development/handoff/visual-evidence/VISUAL-01/baseline-station-bearing-09.png)和[修改后截图](https://github.com/gulingfeng365/xile-shop/blob/team/visual-v1/development/handoff/visual-evidence/VISUAL-01/after-station-bearing-09.png)。
- 下一步：在银杏路/车站固定相机和缩放下采集 16 朝向边缘截图，检查屋顶、阴影、人物可见性和点击命中；把意图中的近景遮挡与错误裁切分开记录。
- 关闭条件：16 朝向与目标缩放下无意外建筑/阴影裁切、人物不可达或点击面错位；若视角遮挡属设计，则经视觉验收并保存对比图。

## VISUAL-P003 · 骨骼姿态适配器未接入街道人物

- 问题：已做姿态 landmark、步态和持物锚点工具，但运行中的银杏路人物仍由 Canvas `figure()` 绘制，适配器没有接入实际 actor，也未覆盖表情/动作衔接。
- 优先级：P1。
- 状态：受阻。
- 负责人：VISUAL 角色动画岗；外观身份契约待 SHARK 协调，人物档案映射需 LIFE 配合。
- 对应任务：VISUAL-03。
- 证据：[功能未完成，代码已提交但未验收] `site/city2d-character-rig.js` 与 `tools/city2d-character-rig.test.mjs` 仅验证隔离 landmark；[角色接入核查](https://github.com/gulingfeng365/xile-shop/blob/team/visual-v1/development/handoff/visual-evidence/VISUAL-03.md)明确未连入 `figure()`。当前候选 `Actor` 契约只有 `personId/actorId/controller/pending`，没有对应外观键或骨骼版本映射。单元测试通过不等于角色渲染验收。
- 下一步：请 SHARK 明确权威 `personId/actorId` 到外观键/版本的映射；请 LIFE 确认人物档案如何提供绘制所需外观。契约明确后，再由 VISUAL 将适配器接入现有 painter 并测试转向、步态、持物和表情。
- 关闭条件：真实街道 actor 通过权威身份与外观键驱动；多年龄/体型在 16 朝向动作连续、无穿插或持物错位，并有画面对比和跨队契约验收。

## VISUAL-P004 · 人物与门/建筑比例只有数值回归

- 问题：人物身高标尺已经接入绘制，但三种身高在暖色入口中的门、建筑、树与阴影相对效果没有完成画面验收。
- 优先级：P1。
- 状态：待验收。
- 负责人：VISUAL 二维美术岗。
- 对应任务：VISUAL-02。
- 证据：[代码已改，待视觉验收] `city2d-art-scale.test.mjs` 覆盖 124/160/195cm 的数值和 16 朝向直立矩阵；夹具在 `tools/fixtures/city2d-art-scale.html`。尚无三种身高与银杏路门面、树影同屏的验收截图。代码随 PR #24 提交，测试通过。
- 下一步：从真实 `/life → /city2d` 入口采集三种身高在 16 朝向的对比图，核人物身高、阴影、门窗与树冠比例。
- 关闭条件：暖色风格与比例在 16 朝向均经视觉检查，提交入口截图和验收记录。

## VISUAL-P005 · 车辆与铁路比例缺少画面矩阵验收

- 问题：共享单位、车辆数值与轨道净空测试通过，但任务要求的车辆/列车/站台 16 朝向物品锚点图尚未交付。
- 优先级：P1。
- 状态：待验收。
- 负责人：VISUAL 资产岗。
- 对应任务：VISUAL-04。
- 证据：[代码测试已通过，待画面验收] 当前检查值为轿车 1.50m、消防车 1.667m、公交 1.75m、轨距 1.435m、列车宽 3.35m；[车辆比例测试](https://github.com/gulingfeng365/xile-shop/blob/team/visual-v1/tools/city2d-vehicle-scale.test.mjs)检查 16 朝向几何，[轨道净空测试](https://github.com/gulingfeng365/xile-shop/blob/team/visual-v1/tools/city2d-rail-clearance.test.mjs)覆盖道路/轨道净空。没有提交车辆与站台同屏的 16 档截图矩阵；PR #24 尚未 review。
- 下一步：采集车辆转向、列车/站台净空、物品锚点在 16 朝向的截图；对照人物、道路车道和建筑入口核比例。
- 关闭条件：全向截图矩阵及净空检查通过视觉验收；若现有模型比例一致，记录结果而不无依据改尺度。

## VISUAL-P006 · 移动端 UI 仅通过浏览器仿真

- 问题：移动安全区与 44px 控件目标已改，但尚无实体 Android/iOS 设备上的触控、旋转、摇杆与浏览器安全区验收。
- 优先级：P1。
- 状态：待验收。
- 负责人：VISUAL UI/跨端岗。
- 对应任务：VISUAL-06。
- 证据：[代码已改，仿真通过，实体设备待验收] [触屏验收脚本](https://github.com/gulingfeng365/xile-shop/blob/team/visual-v1/tools/test-city2d-touch-ui.py)通过桌面 1280×860、竖屏 390×844、横屏 844×390；地图和控件未越界，实际触发旋转和摇杆输入。运行环境为 Headless Chrome DPR 1，不是手机硬件。截图与坐标见[验收报告](https://github.com/gulingfeng365/xile-shop/blob/team/visual-v1/development/handoff/visual-evidence/VISUAL-06/touch-ui-report.json)。
- 下一步：在实体 iOS/Android 浏览器或 PWA 检查安全区、触摸精度、横竖屏重排、软键盘和系统手势冲突。
- 关闭条件：实体设备上地图与关键控件均可见可达，旋转/摇杆输入稳定，无系统安全区遮挡，并保存设备型号、浏览器和截图。

## VISUAL-P007 · 天气与昼夜画面尚无场景截图验收

- 问题：天气时钟/质量档/昼夜色调测试通过，但日间、黄昏、夜间与不同天气的最终场景观感尚未对比验收。
- 优先级：P2。
- 状态：待验收。
- 负责人：VISUAL 环境/光照岗。
- 对应任务：VISUAL-05。
- 证据：[代码已改，测试通过，画面待验收] [光照测试](https://github.com/gulingfeng365/xile-shop/blob/team/visual-v1/tools/city2d-light.test.mjs)验证世界时钟、暂停稳定和叠色；[天气画质测试](https://github.com/gulingfeng365/xile-shop/blob/team/visual-v1/tools/city2d-weather-quality.test.mjs)验证高档保持既有工作量及中/低档预算。PR #24 有性能和触屏截图，但没有昼夜/天气多档场景截图。
- 下一步：在固定世界时刻与气候下采集晴/雨/雾、日间/黄昏/夜间以及 high/medium/low 画面对比，检查银杏路暖色识别度和高分辨率质量档。
- 关闭条件：暂停时画面不漂移，各天气/光照档在桌面及移动视口均保持可读且层次可接受，截图经视觉验收。

## VISUAL-P008 · Worker 构建器改动需 SHARK 审核

- 问题：为匹配 `r80` 客户端缓存版本，PR #24 改动 `tools/build-city2d-worker.py` 的依赖 URL 与响应版本；该文件归 SHARK 管理，尚未得到 SHARK 审核确认。
- 优先级：P1。
- 状态：受阻。
- 负责人：待 SHARK 协调；代码核对由 VISUAL 负责。
- 对应任务：VISUAL-01 / VISUAL-05；依赖 SHARK Worker 构建与整合。
- 证据：[跨队待确认] [模块归属](../MODULE_OWNERSHIP.json) 将 Worker 构建列入 SHARK 文件范围；PR #24 的 `cc239917` 修改版本串。PR 当前 open、mergeable，但没有 review/comment；本地 Worker 集成产物构建与 `node --check` 通过。
- 下一步：请 SHARK 确认 `r80` 版本策略及 Worker URL/头版本是否应由 SHARK 接管，或在 PR #24 中保留并联测。
- 关闭条件：SHARK 明确责任归属，集成后的页面资源 URL、Worker 响应版本和回退版本一致，并通过构建检查。

## 测试失败

- 本轮核对未发现失败测试：32 项 Node 测试、Worker 构建/语法检查和触屏自动验收均通过。性能 P95 未改善属于未满足的验收目标，登记在 VISUAL-P001，不作为失败的测试断言。

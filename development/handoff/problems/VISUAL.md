# VISUAL · 画面与性能问题清单

[返回问题总台账](../PROBLEM_BOARD.md) · 本清单只登记 VISUAL 所属问题。核对依据：`team/visual-v1@e7a8b023`、[PR #24](https://github.com/gulingfeng365/xile-shop/pull/24)、VISUAL 任务回执与本轮性能/浏览器证据。

## 当前验证概况

- PR #24 目标为 `integration/xl-01`，当前 open、mergeable，头提交 `247e2a9b`；尚无 review，不能视为已整合或已验收。
- `node --test --test-concurrency=1 tools/city2d-*.test.mjs` 共 86 项，85 通过、1 项既有跳过、0 失败；Worker 集成构建与 `node --check`、构建器 Python 编译检查、真实入口开车转向检查通过。
- R2 在 Chromium 156、DPR 1 下完成桌面和 390×844 触屏模拟各 3 轮 × 16 档，每档 1 秒，共 192 样本；桌面平均帧间隔 p95 为 81.45→93.81ms（+15.17%），触屏模拟为 42.46→52.62ms（+23.93%），未达性能验收。逐档数据、最差朝向截图、车辆/触屏对比见[XL-01-R2 验收报告](https://github.com/gulingfeng365/xile-shop/blob/team/visual-v1/development/handoff/visual-evidence/VISUAL-01/R2/README.md)与[JSON](https://github.com/gulingfeng365/xile-shop/blob/team/visual-v1/development/handoff/visual-evidence/VISUAL-01/R2/r2-results.json)。手机为 Headless Chrome 触控仿真；完整历史记录见[性能报告](https://github.com/gulingfeng365/xile-shop/blob/team/visual-v1/development/handoff/visual-evidence/VISUAL-01/README.md)。

## VISUAL-P001 · 密集旋转仍有长帧，改动待验收

- 问题：车站密集场景旋转仍有明显长帧，当前渲染缓存改动没有证明改善桌面总体性能。
- 优先级：P0。
- 状态：待验收。
- 负责人：VISUAL 性能岗。
- 对应任务：VISUAL-01。
- 证据：[已复现] R2 用缓存前 `cc239917` 和候选渲染代码 `e7a8b023`，同一 Headless Chromium 156、DPR 1，对桌面 1280×860 与触屏模拟 390×844 各跑 3 轮 × 16 档。桌面中位数均值 57.97→66.98ms、p95 均值 81.45→93.81ms；触屏模拟中位数均值 34.95→37.41ms、p95 均值 42.46→52.62ms，两个视口均无改善。最差单档桌面 172.25→200.50ms，触屏模拟 73.92→184.74ms；页面错误为零。可见人数/访客范围前后相近，排队车辆最大值桌面均为 8、移动模拟均为 6，没有削减城市或交通规模。[代码已改，性能待验收] `e7a8b023` 增加有界 `Path2D` 轮圈缓存；六款车型真实车库/街道驾驶通过，车库预览前后裁剪区仅有 2–6 个像素差异；桌面、竖屏与横屏控件验收通过。当前 PR 头 `247e2a9b` 只补验收证据，仍 open、mergeable，未 review。详见[R2 报告](https://github.com/gulingfeng365/xile-shop/blob/team/visual-v1/development/handoff/visual-evidence/VISUAL-01/R2/README.md)、[逐档 JSON](https://github.com/gulingfeng365/xile-shop/blob/team/visual-v1/development/handoff/visual-evidence/VISUAL-01/R2/r2-results.json)和[PR #24](https://github.com/gulingfeng365/xile-shop/pull/24)。
- 下一步：剖析轮圈路径缓存的命中、淘汰与构建耗时，并分别测车辆/电车面片和可见行人绘制；在相同基准下定位桌面与移动模拟 p95 长帧，随后在实体目标设备复测。请 SHARK review PR #24 的缓存变更后再评估保留。
- 关闭条件：同机同场景至少三次复测，16档整体中位数与p95相对同条件基线稳定改善，最差朝向长帧在目标桌面和手机设备均回到验收预算；可见城市规模、NPC和玩法不变，SHARK完成代码与帧预算验收。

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
- 证据：[数值测试通过，画面矩阵仍待验收] 检查值为轿车1.50m、消防车1.667m、公交1.75m、轨距1.435m、列车宽3.35m；[车辆比例测试](https://github.com/gulingfeng365/xile-shop/blob/team/visual-v1/tools/city2d-vehicle-scale.test.mjs)检查16朝向几何，[轨道净空测试](https://github.com/gulingfeng365/xile-shop/blob/team/visual-v1/tools/city2d-rail-clearance.test.mjs)覆盖道路/轨道净空。R2 的真实入口测试覆盖六款车库出车、转向、倒车和收车；车身预览前后无可见比例变化，裁剪区域差异为 2–6 像素。车站帧样本仍不是完整的车辆/列车/站台 16 档净空矩阵。详见[R2 车辆截图与报告](https://github.com/gulingfeng365/xile-shop/blob/team/visual-v1/development/handoff/visual-evidence/VISUAL-01/R2/README.md)；PR #24 仍待 review。
- 下一步：采集车辆转向、列车/站台净空、物品锚点在16档的截图；对照人物、道路车道和建筑入口核比例。
- 关闭条件：全向截图矩阵及净空检查通过视觉验收；若现有模型比例一致，记录结果而不无依据改尺度。

## VISUAL-P006 · 移动端 UI 仅通过浏览器仿真

- 问题：移动安全区与 44px 控件目标已改，但尚无实体 Android/iOS 设备上的触控、旋转、摇杆与浏览器安全区验收。
- 优先级：P1。
- 状态：待验收。
- 负责人：VISUAL UI/跨端岗。
- 对应任务：VISUAL-06。
- 证据：[代码已改，仿真通过，实体设备待验收] R2 重跑[触屏验收脚本](https://github.com/gulingfeng365/xile-shop/blob/team/visual-v1/tools/test-city2d-touch-ui.py)，桌面 1280×860、竖屏 390×844、横屏 844×390 均通过；地图/控件未越界，移动触控目标至少 44px，旋转与摇杆实际改变朝向和位置。运行环境为 Headless Chrome DPR 1，不是手机硬件。坐标和对比图见[R2 触屏报告](https://github.com/gulingfeng365/xile-shop/blob/team/visual-v1/development/handoff/visual-evidence/VISUAL-01/R2/touch-ui-report.json)及[跨端验收](https://github.com/gulingfeng365/xile-shop/blob/team/visual-v1/development/handoff/visual-evidence/VISUAL-06/touch-ui-report.json)。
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

- 本轮核对未发现失败测试：86项 City2D Node 测试中85项通过、1项既有跳过；Worker 构建/语法检查、六款车型实际驾驶和触屏操作通过。性能目标未满足：R2 桌面与移动模拟 p95 均未改善，登记在 VISUAL-P001，不是失败的测试断言。

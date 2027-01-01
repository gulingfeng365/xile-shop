# R1244 现役旧图海港道路终端 — #2124 源码复用候选

只有经证据确认的旧图普通车辆轨迹候选；不启用旧地图入口、不改变车辆/人口/道路权属或物理地图。#2124 原候选的原始 R1126 证据清单 `development/world63-legacy-coast-terminal-turn-packed-patch.json`（`d4890bdb4f910a9ac8ed650d2396dda0a466d621`），现役 R1244 `content/v2` 只读模块按精确字节核实。原隔离玩法和旧 verify 脚本未执行，也不作为当前验收。

## 原依赖完整核对，已知视觉变化严格可验证

原 18 个依赖输入中，17 个实际现役旧图解包 SHA 与 #2124 原始清单逐项相同。唯一不同的 `city2d-orbit.js`，不是放宽 pin：从 #2113/#2166 权威源码 `tools/world63-retained-core-facade-r1113-manifest.json` 精确取出六处原有视觉变更，当前已发布的旧图 SHA `bb405a5b2864db80635adfab37b3b372ed6c1b12a69020879d9095c79f2ea551` 可以完整逆回 #2124 原 pin `38dc575ef27e1b7fc345e7ac1efc7d4e9646e9509dbca701fa4cfd8a7775e911`；再正向恢复逐字等于当前。保留当前原 orbit 字节，不重装或撤销 #2113/#2166。

变化仅在旧核心区保留建筑绘制的 footprint、旧图画框、原立面贴图等。原 orbit 的 camera、rotate、streetBearing、wrap、hitFace 函数在 `export const homes=` 之前，除新增 `coreStops` 导入外逐字相同（当前该 preamble SHA256 `65a5d101573218c60f5f441f95a52cd142aed642c36487fe0fb18b62743b9980`）。原 18 native 依赖和 ambient 中没有 orbit 导入；旧 host 原 import 仅为 camera/rotate/streetBearing/wrap/streetscape/hitFace，实际 streetscape 画面和 hitFace 选择使用在 painter/交互表现，非海港原道路干地判断、车身碰撞或运动授权的依赖。此为静态差异和具体物理通道证据，不声称新版本画面已官网验收。

## 严格组装

`tools/compose-r1244-legacy-coast-terminal-turn.mjs` 无网络、文件或部署 I/O。只接受**确切完整现役 worker.js 源模块**，SHA256：

`0626fefd18b23b17484be030c736afad901048e82f0e99ac75c563ed01b42580`

全部原 18 native 依赖完整核验（唯一已知视觉变化需精确逆回和正向恢复）；唯一两处修改资源必须是 worker.js 中旧图 owner，原 1+11 锚点和候选 hash 精确复用 #2124：

- 旧 `city2d.js`：`04721cec65d9bc2b6569697cfe8168bf14033acaae575854402a81f0df5a4225` → `91d04819a321e971b7ecc41d174add3c4982cb37c4dc29398abd83675de84685`（只推进原 ambient 内部 import 缓存查询）。
- 旧 `city2d-ambient-motion.js`：`180783612a27a775f4049a023c175ee05b9b2195b1f844e88b69c135d139d150` → `dfec235f4fe4e85a6847c7c9e2e1bd9640d022b64f831ef30522d48658ed74c2`。

仅复用既有湾岸地面/车身原证及让行候选；不新增道路、角色、地图几何、手驾机制或正式交通权限。组包拒绝缺失、重复、未知模块/资源 hash、未知视觉版本及任何不完整逆变换。候选纯内存生成并验证 18 个依赖当前保持不变；回退要求精确候选 module SHA，保留原 gzip 字节逐字反向恢复完整原 Worker 模块。

本项不会改动现代地图或 #2341。二者同以现役原 worker.js SHA 为基线，**不得顺序把一个候选输出作为另一个输入**。若统一发布人未来同时接入，可在同一真实基线核验彼此互不交叉的原压缩值替换并做一轮完整回退证明，或按新正式版本重新钉定；不得跳过任一源码完整性检查。

## 只读源码预检（非官网实测）

- Cloudflare `content/v2` 原正式模块只读、没有导出私有模块；使用同一文字变换/区间选择逻辑与 Web gzip 在内存内组装，2 个目标候选解包 hash 完全一致；原 worker 逆变换逐字相同，完整实际 multipart 逆回逐字相同，其余 70 parts 未修改，重复 orbit anchor 触发拒绝。
- Node ESM 语法预检：实际旧 ambient 新候选、新独立 composer 均通过。旧 host 只作同已存在的 quoted module specifier 版本字符串精确变更。Node zlib 与 Web gzip 编码字节可能有差异，按解包 hash 验证候选，回退必须使用原压缩字节。
- 尚未部署、没有使用试验游戏环境，也没有建立玩家实际回执。

## 仍缺前置

#2124 2026-12-31 北京时间原发布人已确认该候选属于**保留旧图资源**，普通 `/city2d` 当时已是新的全国签图运行程序，历史 `/city2d.html` 另载 r64 资源，3D 也是独立入口。当前 R1244 旧 pack 存在不等于正常低权玩家可进入受影响海港。须由统一发布者确认真实正式旧图角色入口/路线并在官网实测后才可启用；不允许新建替代场或伪造历史验收。正式验收必须在真实同一车、晓港北湾和东湾的连续交通行驶中核查实际右转、干地车身、可见连续性和合法让行，保持现役新版及 #2113/#2166 已有画面成果。若正式旧入口不具备或原 module pin 变化，保留候选并停止该项发布；不要影响已完成的独立现代候选。

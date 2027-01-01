# R1244 官方现代地图公交候选源码复用（#2333/#2338）

源基线：#2333 `1450048a4e0fcb549fdf1c797663709b21691c48`。现役官网 Worker R1244 2027-01-02 北京时间只读核实：`content/v2` 原现代资产与 #1651 仓库文件不同，不覆盖整个现役 Worker、不更改任何正式数据或绑定。

`tools/compose-r1244-modern-bus-transport.mjs` 是无 I/O 的纯文字/压缩源码组装器。只允许原现役两个完整模块的确切输入；四个现代资源由 `world63-map296-entry.mjs` 持有，现代 HTML 仅由 `worker.js` 持有，后者另有同名旧地图资源。模块 SHA256：

- worker.js — `0626fefd18b23b17484be030c736afad901048e82f0e99ac75c563ed01b42580`
- world63-map296-entry.mjs — `d9a3cd783709b0377ac32d9d82c85f355b3efd6c67639fcbbd297a9cfa1139dd`

每个已确认资源原始 hash、旧地图对照 hash、候选 hash 和精确文字替换均在源码内固定。只修改现代普通公交巡航节拍（既有245u/s下游限制）、右侧真实门口、经原地图条件验证的站位及相应 NPC 视觉，现代上下车权限判断与实体/碰撞/原车位、班次、账本的原逻辑保留。同步现代 host 的2个 traffic、1个 NPC、2个 ambient import，NPC/ambient 直接 traffic import 及 HTML 入口缓存版本。禁止用旧地图同名资源替换现代资源。

- `composeR1244ModernBusModules({ 'worker.js': source, 'world63-map296-entry.mjs': source })`: 要求两个完整部署模块及每项资产、旧地图对照均严格 hash 匹配；不会自动输入输出文件。
- `composeR1244ModernBusMultipart(contentV2Text)`: 可选原真实 multipart 响应纯内存封装；按精确 owner module 名识别而不依赖返回顺序或 boundary，拒绝重复资源或未知哈希。只返回候选字符串与纯回退函数，保留未改模块、头部、边界和所有原有字节。绝不自动上传部署。
- `rollback` 仅接受精确候选，恢复原压缩字节（不是重新压缩旧源），复核原 module SHA 和完整 multipart 字节。
- 与部署入口/绑定/权限不发生交互。只可由统一发布人按正式官网环境和授权接续，版本变动后必须重新 pin，禁止忽略 SHA 或直接用旧 `site/*` 覆盖现役 pack。

## 源码预检证据（非官网玩法验收）

对真正现役 `content/v2` 只读获取的原始数据，Cloudflare 内存中使用本组装器同一 multipart parser、文字替换/区间选择/反向替换逻辑和 Web gzip 重新编码：71 个 MIME parts，69 个未改 parts 字节相同；四个同名旧地图源码 hash 保持原值；5 个新解包 SHA 与清单完全一致；完整 multipart 逆向逐字等于原输入；人为重复一个目标 key 被拒绝。此预检未写入正式资源、未导出或保存私有 Worker、未调用任何游戏运行器。Node 组装器自身与实际候选 traffic/NPC 文件的 ESM 语法检查通过。Web gzip 和 Node zlib 压缩字节可能不同，校验按解包候选 SHA；原压缩字节在内存逆操作中完整保存。Host/ambient/HTML 仅替换实际已存在的 quoted 版本字符串。

实际候选 SHA256：
- city2d-traffic.js — `c0995d486573e64e4f169438812aff89321e63db914a16f86e05f33162bb2380`
- city2d-npc-street-mobility.js — `526b282d25f86e0f1e071adb3f036e89b2f75bf24146b60d1ccdc15fca9469df`
- city2d-ambient-motion.js — `dca5c275fe6c2ad8eaec273c58c094d85ffb962eb6bbb604c6e2f76961214455`
- city2d.js — `5483d453118f9028af24b290c6cfbc30f1a63cac295aebc89bd91b0524523561`
- open-world.html — `7401c703494c0d1cbcce80c210cfdfa18298aa82f370a1a743a9cc181add857a`

## 正式验收前置

尚未正式上线，也未从普通玩家入口验收；现代地图是否实际为当前角色启用须由正式官网核实，不能仅凭 pack 存在或新旧地图分支状态认定。正式新版上车实测应覆盖普通公交驶过全站间、红灯和行人礼让、实际同班次右门候车/上车/随车/下车、停站后下车侧不授予上车权、终点卸客动画、正常道路独立 NPC 站立及可通过位置同步。当前未使用历史隔离实测，不把静态预检当作新版交付。不变更班次/票价/正式人口和角色数据。

回退仅以上两个确切源码模块或原版本恢复；不产生数据库迁移。若现役模块 pin 变化、接口版本变动、缺少官网新地图角色入口或验收不通过，先停该发布候选，由统一发布人接续实际修复。

# R894 公交静态站点、线路和剩余同一班次路径验证（#1616 前置，source-only）

## 复用，不重新规划
- 活跃 R894 Worker version e8bf22ad-3096-41ab-9a46-f098007d0a46，main ce30158b3bce19bcc866a89768477d656b5b60ef62c8aa84a66627a29a96587b。
- 现役 `city2d-crosstown.js` SHA 51372bd9c87641e35080a7e3954748704bbb3fa7505039c10112126cca014137；原 survey SHA 068132a0a1f302b4496e713985d4150cb5403a2bdb7cc1e90b19e3b82c5b1714。完整证据清单 `r894-asset-manifest.json`（80依赖项，主测试实际加载并逐一SHA验证其中68项），无外部网络或正式账号。
- `static-verifier.mjs` 对既有 crosstown 源码的精确锚点作可逆变换：把现有动态封路检查提为共享函数，通过新增只读 preboardGround 方法直接调用原私有 checkedRouteGround。绝不构造 seat、乘车时间戳、vehicleId 或实际收费回执来绕过原验收。
- 使用既有 `crosstown.service`、`book`、`sameRun` 原路线索引/连续段检查，验证可信 host 传入的当前拓扑 ID、地面版本、封路集合及版本，拒绝跳站、换向、重复段、未知线路、非同一连续班次、旧拓扑与封路。仅同一连续班次；合法转线、跨城独立线路和其他线路所有者不在本次接入范围（不是说它们本身不合法）。
- 不接受客户端上报的坐标、车辆或伪造权威数据；只返回静态拓扑 proof。明确 positionVerified=false、arrivalVerified=false、fareVerified=false，不能直接满足 #1616 的 `official-bus-route-proof-v1` 合同。仍缺正式本人当前位置/目的地 proof、当前拓扑/封路 authority、累计经过时间与正式剩余 itinerary owner；不接正式 HTTP 或 DB。

## Exact map Native 结果
测试复用 R894 实际资产的 map expand/region/simulate、原线路生成前缀 Federal/Campus（现役 cityBusBook 原函数）、原 crosstown survey，按真实静态图解释引擎创建 0|2 与已知 2|6（鹿鸣田园）survey 的隔离子目录，不是官方完整 63市 runtime。当前封路集为明确隔离 fixture；没有读取正式交通动态数据。
- **大学路东2路**，正反向44段，原独立严格地面 proof 通过38段（包含西向）；6段返回 null：
  ct329/0|2/1/14、/15、/17，ct329/0|2/-1/4、/6、/7。
- #29 既有2路行程涉及的 14段，真实起站“大学路东·东里东行” (7888570, 8368274) → “大学路东·东苑东行”。既有 checkedRouteGround 不能确认当前静态地面；隔离观察 9392部分宽度72，9393–9399若干地块缺四车道街段并有地面箱体穿入旧 verifier envelope。此证据仅说明旧严格整段地面验证器不能为这些段提供独立恢复证明，**不等于判定这些正式线路一定无法通行、实车原规划错误或线上车已经失败**。不修改 map、不放宽原 verifier，只待路径 owner 与现行拓扑语义协调。
- 原路线器另对真实杏花北苑2路（不同线路）使用现役 `surveyLine` 原函数成功完整编译20往/20返，69个SHA匹配模块、109237生成器步骤，Native约32.42秒。仅独立证明可复用该 survey，不将另一条线的成功冒充大学路东原行程。当前候选不全量接入杏花线路。
- 22 项 Native 测试通过：合法正向连续段/单段、合法反向、原严格不适用段留空、错向/错站/未知键、重复/跳段/逆序、真实另一市有效线路混接拒绝、旧拓扑及修订拒绝、未知/邻近/实际封路和封路 revision 中途变化、空或超限/附送车辆坐标字段拒绝。没有真实上车或收费。

## 复现
使用合法导出的**精确 R894** Worker main（嵌入 gzip assets）：
```
R894_WORKER_MAIN=/path/to/exact-r894-worker.js node --experimental-vm-modules development/release-envelopes/r894-bus-static-route-verifier/static-verifier.test.mjs
```
或 `R894_ASSET_ROOTS` 指定一个或多个冒号分隔的真实资产根。测试对每一被加载的源文件检查 SHA，缺失/版本不符直接失败。本轮通过 Native v24.24.0：现役只读取差异资产、复用本地 SHA 一致的既有 R879 地图模块；在内存 vm 模块装载，不需要写任何环境文件。没有将可能不一致的仓库默认分支当作现行版本，不复制大型地图资产至候选。

## 正式后续
本PR是只读、可逆、未部署独立 source candidate，**无生产路由、门禁、权限、数据库迁移、账号操作**。正式接入前由负责者协调 #29/#32，建立现有通用地图/封路/本人位置权威接口及原子领取消费，统一 crosstown 缺 proof 段与现行路网约束，并按当前版本验证。通过 source-only 不等于新设备恢复或官网实乘。

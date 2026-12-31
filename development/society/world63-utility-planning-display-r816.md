# #993 市政公共服务：独立规划工作量可见（R816）

实际核实历史 #993 只有独立模拟模块、文档和测试，当前 integration 没有原三个文件，旧PR不能直接覆盖正式制品。保全原三个文件（源精确 blob `79621cf1a7518600ed698720072d56f1b996c990`，旧 head `a850eb5d6f3e1b0ec423f8e7b8647e26f890b45e`），继续接入已有只读城市公共服务UI。**并没有正式水、电、清运供应库存或司机/消防人员调派接入。** 原供给零的合成模拟不能作为生产缺水/停电。所有本次数字均为游戏规划工作量参考，非实际产能。

## 来源与具体功能

- R816 现有 `occupation-public-services` 的正式 GET 在 `public-services-runtime.mjs` publicServiceSummary（现役模块SHA38a7370ead0b35ed7c26653bb20976eac6d7a00cbb183a3ec48318f62be766b8）只投影市政/教育实际证据及城市人口来源；内部对公共安全、医疗与保洁的运营owner尚未核实，不能推断真实供给/在岗/派遣。原页面有市政、教育真实读量，新面板完全保留。
- 既有公开设计账本 `design/world/regions.json` 精确 blob `55c96853a7944d40389a8454f7865b5970b4b9a4`，63城296区；调用原 #993 `utilityBaseline`、`utilityDemand` 对真实区级规划账本按六个四小时班复算。无暴雨、无额外重车的规划基线；道路交通用地作为代理，不冒充道路实测。每班消防目标是模型待命，不是实际火警/派遣。
- 仅当已有正式 GET 的城市索引、名字、规划人口、规划区数完全匹配原源，显示规划建筑数、日需水（升）、日需电（千瓦时）、日垃圾（千克）、道路养护（班组分钟/日）、消防待命（每四小时班）。来源范围不一致则规划未知。正式准入人数不重复加到规划人口，实际供水/供电/停供/清运/道路养护/消防人员、车辆和处置仍明确未知。
- 全国规划数：25,000,000人，3,374,342栋，6班总水3,964,456,450升、电422,132,616千瓦时、垃圾24,049,209千克、道路2,479,381班组分钟/日、消防984规划待命班组/班。喜乐城3,000,000规划人口6区，水495,000,000升、电54,153,024千瓦时、垃圾2,720,198千克，其他城市各自对应，无实际运营声明。

## R816 实际只读精确制品

active/latest 2edd7efb-66e2-4114-9a42-2f90bebbb6ab；deployment 1d1f0e6b-c93a-4a30-8584-958d08404d8d；原main 0435bff429644ebff8651d5025cab68345c69260e98efa3e8cd86c761b58a510；实际内存候选main 62fca0be395b9f5ed02f5394c5b26cf263764236f0486d60c2b7f1229ad93236。
原 panel SHA6560e21d61b3b2172b62ad762388b01526222fc04d985ec0472e4a068a5b360e；新59f4b8303188956c5a99f702d88fdd84b6293ee5bbe578e3e3ff11a53cde75f1。真实cache依赖 panel→occupation panel→society→city2d→HTML，5/267槽；其余262槽、全部66静态地图摘要输入原样，gzip逐槽逆回完整父包。没有后端模块、绑定、数据、权限、账本或任何操作逻辑改动。
若发布父版本变化，统一发布人只在active/latest相同后重新核实精确资产pin/缓存链和所有其他槽，禁止把旧候选整包覆盖线上或改变静态地图。

## 实际本地验收

原#993模型原生 Node 9/9 PASS。测试从当前真实公开规划账本提取原模块实际需要字段（保留原 federal 首行拒绝测试）和精确原模型/当前 dependencies 源，未改数值；精确原模型/测试 blob、各当前依赖blob已核实。新增当前 R816 精确客户端 ESM 原生 Node + 明确虚构 DOM 和 GET stub 2/2 PASS：63城逐个计划数从原模型重新导出与内置表一致；错误城市、区数/人口、写/权限标志全部拒绝；城市切换旧响应拒绝，原市政、教育真实字段保留，新计划标签、金额单位实际渲染，实际供给未知；只用已存在正式 GET、请求4次仅合成，0生产请求。当地浏览器执行环境缺Chromium二进制（上一独立验收曾实际启动失败），未冒充正式官网或真机验收。
 
复现：仓库现有 `design/world/regions.json`、原 utility 模块、当前 `site/city2d-jobs.js` / `city2d-grid.js` / `city2d-territories.js` / `city2d-nation-data.js` / weather 依赖保持；执行 `CITY_NATIONAL=1 node --test development/society/world63-utility-operations.test.mjs` 及 `CITY_NATIONAL=1 node tools/world63-utility-planning-summary.mjs`。新增UI fixture 是 opt-in：在隔离工作根目录复制工具为 `compose-utility.mjs`，复制 fixture 为 `native-utility-ui.test.mjs`，从已获授权的R816公开client asset导出精确源为 `public-service-old.mjs`；执行 `CITY_NATIONAL=1 node --test native-utility-ui.test.mjs`，仅在该临时目录生成候选。实际生产制品或用户数据不得提交。

正式发布由 #32 串行。发布后用既有普通专号打开「实际公共服务」选择城市，核实规划参考和未知实际运营说明，保留原市政/教育信息；不执行任何正式派遣、收费、写入。回退由实际父包5槽逆回；原模块仅源保全可独立撤销。下一步真实供应商/储备、车和人员owner与经营/运营回执仍需原授权和接入，不能从本卡推断真实公用服务已经运行。

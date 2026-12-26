# 第二组交通运营交接

基线为 R483（097491e）。最新候选版见 [贯通车与长测交接](xl32-national.md)。下表记录 4d2fe1b 的首轮结果，保留初始失败证据。以下按最初失败的**测试文件**计数。主要变化是修正测试环境、线路样本和过时断言，不能据此认定线上修复了 14 个故障。未发布。

| tools/city2d-*.test.mjs | 复查结果与依据 |
|---|---|
| bus-boarding-geometry | 4 通过。用实际站立点，保留道路扫描，并以确定停在门区的车辆验证阻塞及移走后恢复。|
| bus-continuation-connector | 3 通过。默认长步行上限无限，边界用例明确传 48000，未改线上上限。|
| campus-federal-bus | 未通过。补齐独立执行所需依赖，按主入口传四车道集合。原长测 18/26，定向复测 7/10，其中 5 个原失败已恢复。还有 3 个车辆重叠。|
| city-bus-compiler | 2 通过。用认证物理线路定义，避免依赖已撤下的旧线路目录。|
| journey-guide | 10 通过。按实际障碍时点验证重试，允许提前找到可走的绕行。|
| physical-bus | 2 通过。临时注册测试站点，结束时移除。|
| rail-clearance | 6 通过。全国使用实际里程公式、曲线长于弦长及跨 ±π 的最小角差。旧图仍检查 72 秒和 1.005 倍。|
| rail-reserve | 未通过。改用全国隧道覆盖表，保留两端各 480 米校验，一次报告三处冲突。旧地块置换仅在旧图运行。|
| regional-bus-wave2 | 3 通过。含松溪共 9 条，模拟适配器返回 operating，单独核对换区选线。|
| signal-hull | 6 通过。横向公交受停车线约束，绿灯后逐帧检查连续起步，最长观察 1 秒。|
| target-bus-reachability | 1 通过。按物理定义补齐测试站点。|
| transit-directory | 1 通过。隔离加载旧站点，不将退役线路重新上线。|
| transit-platform | 仅在候选补丁下 3 通过。构建清单漏人口生命周期和职业市场两个已有模块。|
| transit-presentation | 5 通过。由线路定义构造历史行程。|
| transit | 2 通过。按全国坐标及普通铁路校验。逐站验证物理位置和银杏路到各站的可逆相邻边，每城抽一个回程调用，未穷举所有站点对。|
| yunbu-market-bus | 1 通过。使用路侧站立点，和原始标记相差 4 个坐标单位。|

## 首轮发现

- 总统府西北站回程队列与 h11586/9588/-1 重叠。大学路东站延迟红灯生成与长车穿越两例分别在测试经过 130160 ms 与 v9339/11445/1、v9339/11297/1 重叠。建议联合复核环境车优先权、南向车入场和车身扫掠区，保留碰撞断言。
- 全国桥段 G113 2.10–4.60 km、G167 1.51–3.90 km、84–87 km 和覆盖范围不兼容。请地图组与集成者核对桥位、洞口和里程基准，未挪动地理数据。

## 首轮复现命令

在 PR 分支根目录执行。生成器只写临时副本，锚点变化会报错。公共文件由统一集成者审核 tools/xl32-integration.patch，勿重复应用到生成副本。

```sh
git apply --check tools/xl32-integration.patch
stage=$(python3 tools/xl32-stage.py)
cmp "$stage/xl32.patch" tools/xl32-integration.patch
cd "$stage"
export CITY_NATIONAL=1
node tools/xl32-route.mjs
node tests/xl32-transit.test.mjs
node tests/xl32-bank.qa.mjs
node tools/city2d-transit-platform.test.mjs
node --test-name-pattern='keeps the door' tools/city2d-campus-federal-bus.test.mjs
node tools/city2d-rail-reserve.test.mjs
node tests/xl32-preview.mjs
```

最后一条仅监听 127.0.0.1:4817。云浏览器使用此独立面板、隔离 SQL、模拟时钟和站点定位，走实际 owner 入口及银行事务。银杏路出发 30 → 出租车扣 6 → 24 → 取消网约车仍 24 → 网约车返程扣 8 → 16。两次乘车中刷新后均可完成下车。未使用主站余额。并发重放、余额不足回滚、取消、过期、身份、异地和改价另有接口测试。

补丁包含 city2d.js 出行对话框接线、Worker 与 owner 环境开关、model 命令分发和构建清单。默认关闭，仅隔离环境设 XL32_CAB=isolated-v1。复用原有请求回执、银行存款和财政入账，未建新账本。未改职业工资或数据库结构。

试点只支持银杏路和大学路双向，每种车型每端一台模拟车，6/8 为测试定价。按发车时既有信号和交通指令预排等待，未接入途中动态改令或车流避碰。完整主站对话框、真实定位与下车占位仍需集成联调，尤其要验证断线时到站回执和本地落点一致。未达到正式开放条件。

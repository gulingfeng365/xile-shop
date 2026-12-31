# H · 同源候选地图审查器真实浏览器性能对照

此独立脚本只接现有 A 候选地图清单/registry/HTTP/console/SVG，不新增地图引擎或普通玩家入口。**同一个原始22,654对象公共registry**，分别用原全部内存registry与A持久分片archive（相同pin/内容），使用真实本地Chromium的同一GUI、同一原图对象、同视口/查询限额，独立Node进程。正式游戏帧、Worker CPU、D1读写、生产峰值不在此测试覆盖内；Node RSS不包括Chromium子进程。archive构建成本不计入打开档案的初始化时间；冷表示新逻辑读者/新浏览器上下文，未刻意清宿主机文件缓存。

```sh
CITY_NATIONAL=1 XL_MAP_A_DIR=/path/to/exact/combined/development/map-versioning \
XL_MAP_A_ARCHIVE_DIR=/path/to/exact/source-archive \
XL_MAP_A_ARCHIVE_DIGEST=9bd6bb1a383479c894a6aaf40a421d0751d1a66aa1d579272534d27d27bd21a8 \
CHROMIUM_PATH=/path/to/real/chromium \
node development/map-versioning/xl-map-02-h-spatial-browser-benchmark.mjs memory
# 相同环境改为 archive，同一份原始数据；交替运行。
```

实际 R857 1af5830718807ece7b927c8dfc44aecc8501b5a0 本地兼容组合，A25原测试源 `35e96e20d38d34fe27138f6b0bad731cdce5fdee`；地图候选原R850 df9f7d64…；archive上述SHA，registry和manifest精确相同，Chromium 158.0.8127.0。每个模式3次独立进程，共24实际界面场景（1100×850/390×850、原止步用地盒road-1041035586、原道路T0149），每场景8次相同原分页、精确对象选择、缩放/还原。三次全部同源API响应bytes/SHA、SVG字节SHA、原ID/区/图形数、每场景14个API调用一致；止步盒4原图形/3715响应字节、道路15原图形/17798响应字节。没有少渲染对象或换图层缩小样本。所有场景无横向溢出及页面错误；该原止步盒不是合法宗地/原道路图不是实际可运行线路证明。

| 本地Node测量，3次 | 全内存原registry | 分片archive |
|---|---:|---:|
| 初始化中位数（ms） | 4978.1 | 88.6 |
| 初始化RSS中位数（MiB） | 483.7 | 126.9 |
| 进程峰值RSS中位数（MiB） | 533.7 | 306.9 |
| 浏览器交互阶段Node CPU中位（ms） | 2847.1 | 3271.7 |

同态浏览器交互（冷页3次中位；热页为第2、3次进程的16个逐次样本，P50/P95是点击至原响应、DOM完成及两次RAF绘制机会，包含Playwright调度，不是纯render CPU）：

| 视口/原场景 | 冷内存→archive ms | 热P50 内存→archive ms | 热P95 内存→archive ms |
|---|---:|---:|---:|
| 1100 止步盒 | 87.1→89.8 | 81.2→81.5 | 97.3→198.3 |
| 1100 原道路 | 73.9→108.8 | 81.0→98.1 | 291.1→178.4 |
| 390 止步盒 | 75.6→75.2 | 81.1→81.2 | 115.7→164.6 |
| 390 原道路 | 87.0→93.5 | 83.9→97.6 | 207.7→148.1 |

脚本实际交互期RAF回调间隔P95均16.7–16.8ms（由本地Chromium显示调度决定；不是游戏3D帧率）。archive降低同源本地Node驻留/启动开销，部分热读中位延迟或CPU反而增加；尾部波动大，不称一律更快。原道路同页需多个归档blob，8-blob缓存有重复读取；保留全部原内容与检查做进一步独立分析，不为优化去掉几何。P95样本有限/多组开发共享机器，非生产SLO。回退为使用原内存registry的只读候选测试配置，不改变正式图层、66签署、原存档或他组接口。

## A29 源对象批读后的独立复验

A29 bbadab6d29a55249137540f60877ad46e738e67d 与原 A25 35e96e20d38d34fe27138f6b0bad731cdce5fdee：分别精确取得源树，在相同原R850归档、同机/同Chromium、同8-blob/4MiB读取配置、同两原对象/视口与GUI下，各3次archive进程实测，新旧各12场景。完整原registry pin、4与15图形数、每场景14请求、响应长度、SVG字节逐一同值。跨版本原HTTP JSON字节不同，A26早先提取行政boundary改变返回键排列、真实原world面积计算改为整数坐标除576。两页直接对象语义对比只有一个矩形面积浮点差 1.4211×10⁻¹⁴㎡，并非不同几何或面积模型。

| 场景 | A25 archive | A29 archive |
|---|---:|---:|
| 原道路同9页累计blob reads | 144 | 88 |
| 原道路累计本地读取字节 | 9,449,361 | 5,497,593 |
| 原止步盒累计blob/字节 | 5 / 288,217 | 5 / 288,217 |
| 3次Node峰值RSS中位（MiB） | 306.9 | 303.0 |
| 3次Node交互CPU中位（ms） | 3271.7 | 3037.4 |
| 1100原道路冷页中位（ms） | 108.8 | 113.1 |
| 1100原道路热P50/P95（ms） | 98.1 / 178.4 | 81.6 / 119.1 |
| 390原道路冷页中位（ms） | 93.5 | 103.6 |
| 390原道路热P50/P95（ms） | 97.6 / 148.1 | 87.9 / 319.6 |

热页以第2、3进程16个逐次样本对照；RAF P95仍16.7–16.8ms。读字节显著减（非网络），部分耗时改善，窄屏尾部反而较差；不称已证明线上延迟指标改善。

### 全国原公共证据全页等价

新 xl-map-02-h-spatial-equivalence.mjs 不造第二套读服务。独立调用旧/新 A 精确源读取器，采用与候选 console 完全一致的九种空间审查类别，原大小100页；同一R850 **完整70,976源对象** archive b8ee59400a2d5b645c80cd063875d3d1edb604e50049d5b9eb01beaaa5308c59（registry b7fcf4e3…）。命令示例：

```sh
CITY_NATIONAL=1 XL_MAP_A_OLD_DIR=/path/to/a25/development/map-versioning \
XL_MAP_A_NEW_DIR=/path/to/a29/development/map-versioning \
XL_MAP_A_ARCHIVE_DIR=/path/to/exact/full-archive \
XL_MAP_A_ARCHIVE_DIGEST=b8ee59400a2d5b645c80cd063875d3d1edb604e50049d5b9eb01beaaa5308c59 \
node --max-old-space-size=1400 development/map-versioning/xl-map-02-h-spatial-equivalence.mjs
```

真实一次完整全国实际读取 296区、3,231页、72,542公开图形区引用（区内道路引用可重复跨区，不误称72,542独立建筑）、0 unresolved，全部九类：24,160楼栋、252开发源地块、24,160入口、2,353道路区引用、19,632公交站、1,953地铁站、10铁路站、20机场航站、2公交路缘；其他行政目录不属于这九类，不虚称正式登记。两版本所有原ID、record/geometry/shard pin、源图形所有坐标、顺序、状态及其它非浮点面积字段深等，13,136个矩形面积转换浮差最大2.8422×10⁻¹⁴㎡，为原坐标换算舍入而非几何变化。归一后不计面积浮点的精确内容摘要 ac39030bbfb16780e2dfc6c6210436c8d079b2f5623174474a0e348c8014705d；实际旧/新原wire摘要分别 1fb26a0362914673131a3f88860f7d0a9411b6c52cf6d87ca25b22f90a72934a / ae75d7ae3c40da372f0d35791d34ca8519a54e2b9512d86645cddc250b13c9f9，故不称跨版本响应逐字相同。

真实本地8blob cache未扩大：旧71,444→新60,849累计blob reads；14,984,299,195→12,701,964,559累计逻辑文件读取字节（重复读、非实际网络下载）；旧/新交错按页查询累计308.402/257.452秒，全套567.278秒。设备/并行负载共享，本次是开发全国审查，不应成为普通玩家每次查询；不是正式地图/服务器压测或权利验收。此为明确历史完整R850 archive pin对照，后续新增原对象新archive必须单独重核。

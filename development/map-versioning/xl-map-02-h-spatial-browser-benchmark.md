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

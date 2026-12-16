# 隔离分支验收记录

运行基准为 team/build-v1 的 71e55cf，性能脚本另增 Chromium 主线程采样。早先的跨城长测使用 fa605d9 阶段的预览进程，运行期间后续修改未热替换其服务端。所有实测为本地隔离数据。未发布，未实机验证移动端。运行环境为 Debian Linux、Node 24.22.3、Chromium 156.0.8078.79，容器限额 4 核和 16 GiB。

## 复现

使用仓库根目录和安装了 Playwright 的 Python。路径 /usr/bin/chromium。逐条运行，开始前按 development/society/PREVIEW_LOAD.md 核对存量服务。每条托管命令自动创建与回收一个内存世界，命令之间不保留存档。

```sh
export LIFE_DIR=/tmp/build-evidence
CITY_NATIONAL=0 node tools/with-society-preview.mjs python tools/test-build.py
CITY_NATIONAL=0 node tools/with-society-preview.mjs python tools/test-build-sync.py
CITY_NATIONAL=0 BUILD_TOUCH=1 node tools/with-society-preview.mjs python tools/test-build-sync.py
CITY_NATIONAL=1 node tools/with-society-preview.mjs python tools/test-build-site.py
CITY_NATIONAL=1 MOBILE=1 node tools/with-society-preview.mjs python tools/test-build-site.py
CITY_NATIONAL=0 BUILD_PERF=1 node tools/with-society-preview.mjs python tools/test-build.py
CITY_NATIONAL=0 BUILD_ROUNDS=100 BUILD_INTERVAL=150 node tools/with-society-preview.mjs node tools/build-soak.mjs
CITY_NATIONAL=1 node --test --test-concurrency=1 tools/city2d-build*.test.mjs tools/build-codec.test.mjs development/society/build*.test.mjs
uv run --no-project --with-requirements tools/world/requirements.txt python tools/world/verify.py
CITY_NATIONAL=1 node --test --test-concurrency=1 tools/national-*.test.mjs tools/city2d-facades.test.mjs development/society/traffic.test.mjs
node --test --test-concurrency=1 tools/society-preview.test.mjs development/parliament/policy.test.mjs development/society/live.test.mjs tools/city2d-orbit.test.mjs tools/city2d-body.test.mjs
CITY_NATIONAL=1 DEST=39 ENDURANCE=1 node tools/with-society-preview.mjs python tools/test-national-road.py
```

## 住宅和并发

- BUILD 41 项通过。含模型、几何、房间连通、独立交互点、图纸、资产、回滚、编码与道路树木。全国交通及城市 51 项通过，分区预算、人口和轮廓独立校验通过。
- 桌面 1366×820 在 101 室收纳再摆放、拖动和旋转沙发，换三面饰材、添加隔墙和门、设置书房、买椅子、恢复草稿并确认。新沙发位置 (402,252)，版本 1，余额 1920。第二个隔离访客使用 844×390 横屏触摸事件读到原布局，移动到 (444,252) 后版本 2，余额仍 2000。两端均途经门洞抵达餐桌、回到沙发坐下，退出重进和刷新后存档与确认回执一致。102 室仍为初版，未读到另一套草稿。脚本验证室外无装修接口和室内模型请求。
- 两个独立浏览器上下文同时在场。101 室更新至版本 5，102 室独立到版本 1。过期写入 409 且草稿仍可恢复，互不冲突的天花板和墙纸合并后可跨户套图。落地灯购买、收纳和出售后账户由 2000 变为 1880、1880、1940，逐次重放回执未重复记账。桌面与触摸两组通过。测试为 Chromium 输入事件，未用物理手机。
- [桌面编辑](evidence/build-desktop-edited.png) · [触摸编辑](evidence/build-touch-edited.png) · [实际坐下](evidence/build-desktop-sofa.png) · [浏览器重入](evidence/build-touch-reload.png) · [版本冲突](evidence/build-sync-touch-conflict.png)

## 道路长测

21:24:43–22:55:55 UTC，1280×844，约 148.8 公里，99 km/h 巡航、停车再出发、跨路段、抵达松塘市栈桥商街，脚本成功退出。未跳时。独立几何测试在 25295 个街区对 252218 棵树逐个采样树干碰撞区域九点，未发现占用受检车道。建设街区的 1528 棵保留，树冠与阴影仍可能覆盖路面。

[路上](evidence/road.png) · [到达](evidence/road-arrival.png) · [每分钟采样](evidence/road.csv)。91 个样本中预览 RSS 最大 323680 KiB，累计 CPU 到最后一次为 64.29 秒。Chromium 同组进程 RSS 求和最大 1198680 KiB，可能重复计入共享页。最大单个 Chromium 进程从首次 385524 增至到站前 532884 KiB，到站采样为 684036 KiB。进程组累计 CPU 末次 4001 秒。数据表明内存上升，仍需往返测试和堆快照区分缓存、到站加载与泄漏。

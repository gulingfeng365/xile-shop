# 隔离分支验收记录

> 历史档案 · #27。以下隔离运行方式和旧验收记录只供溯源，已停用。当前只允许在喜乐.shop 官网原入口运行游戏与验收。XL-01 的整合不开放试玩入口，也不含正式产权授权。

运行基准为 team/build-v1 的 71e55cf，性能脚本另增 Chromium 主线程采样。早先的跨城长测使用 fa605d9 阶段的预览进程，运行期间后续修改未热替换其服务端。所有实测为本地隔离数据。未发布，未实机验证移动端。运行环境为 Debian Linux、Node 24.22.3、Chromium 156.0.8078.79，容器限额 4 核和 16 GiB。

## 复现

使用仓库根目录和安装了 Playwright 的 Python。路径 /usr/bin/chromium。逐条运行，开始前按 development/society/PREVIEW_LOAD.md 核对存量服务。每条托管命令自动创建与回收一个内存世界，命令之间不保留存档。

```sh
export LIFE_DIR=/tmp/build-evidence
CITY_NATIONAL=0 node tools/with-society-preview.mjs python tools/test-build.py
CITY_NATIONAL=0 node tools/with-society-preview.mjs python tools/test-build-sync.py
CITY_NATIONAL=0 BUILD_TOUCH=1 node tools/with-society-preview.mjs python tools/test-build-sync.py
CITY_NATIONAL=0 node tools/with-society-preview.mjs python tools/test-build-portrait.py
CITY_NATIONAL=1 node tools/with-society-preview.mjs python tools/test-build-site.py
CITY_NATIONAL=1 MOBILE=1 node tools/with-society-preview.mjs python tools/test-build-site.py
CITY_NATIONAL=0 BUILD_PERF=1 node tools/with-society-preview.mjs python tools/test-build.py
CITY_NATIONAL=0 BUILD_ROUNDS=1000 BUILD_INTERVAL=150 node tools/with-society-preview.mjs node tools/build-soak.mjs
CITY_NATIONAL=1 node --test --test-concurrency=1 tools/city2d-build*.test.mjs tools/build-codec.test.mjs development/society/build*.test.mjs
uv run --no-project --with-requirements tools/world/requirements.txt python tools/world/verify.py
CITY_NATIONAL=1 node --test --test-concurrency=1 tools/national-*.test.mjs tools/city2d-facades.test.mjs development/society/traffic.test.mjs
node --test --test-concurrency=1 tools/society-preview.test.mjs development/parliament/policy.test.mjs development/society/live.test.mjs tools/city2d-orbit.test.mjs tools/city2d-body.test.mjs
CITY_NATIONAL=1 DEST=39 ENDURANCE=1 node tools/with-society-preview.mjs python tools/test-national-road.py
```

## 住宅和并发

- BUILD 42 项通过。含模型、几何、房间连通、独立交互点、图纸、资产、回滚、编码与道路树木。全国交通及城市 51 项通过，分区预算、人口和轮廓独立校验通过。
- 桌面 1366×820 在 101 室收纳再摆放、拖动和旋转沙发，换三面饰材、添加隔墙和门、设置书房、买椅子、恢复草稿并确认。新沙发位置 (402,252)，版本 1，余额 1920。第二个隔离访客使用 844×390 横屏触摸事件读到原布局，移动到 (444,252) 后版本 2，余额仍 2000。两端均途经门洞抵达餐桌、回到沙发坐下，退出重进和刷新后存档与确认回执一致。102 室仍为初版，未读到另一套草稿。脚本验证室外无装修接口和室内模型请求。
- 两个独立浏览器上下文同时在场。101 室更新至版本 5，102 室独立到版本 1。过期写入 409 且草稿仍可恢复，互不冲突的天花板和墙纸合并后可跨户套图。落地灯购买、收纳和出售后账户由 2000 变为 1880、1880、1940，逐次重放回执未重复记账。桌面与触摸两组通过。测试为 Chromium 输入事件，未用物理手机。
- [桌面编辑](evidence/build-desktop-edited.png) · [触摸编辑](evidence/build-touch-edited.png) · [实际坐下](evidence/build-desktop-sofa.png) · [浏览器重入](evidence/build-touch-reload.png) · [版本冲突](evidence/build-sync-touch-conflict.png)

## 道路长测

21:24:43–22:55:55 UTC，1280×844，约 148.8 公里，99 km/h 巡航、停车再出发、跨路段、抵达松塘市栈桥商街，脚本成功退出。未跳时。独立几何测试在 25295 个街区对 252218 棵树逐个采样树干碰撞区域九点，未发现占用受检车道。建设街区的 1528 棵保留，树冠与阴影仍可能覆盖路面。

[路上](evidence/road.png) · [到达](evidence/road-arrival.png) · [每分钟采样](evidence/road.csv)。91 个样本中预览 RSS 最大 323680 KiB，累计 CPU 到最后一次为 64.29 秒。Chromium 同组进程 RSS 求和最大 1198680 KiB，可能重复计入共享页。最大单个 Chromium 进程从首次 385524 增至到站前 532884 KiB，到站采样为 684036 KiB。进程组累计 CPU 末次 4001 秒。数据表明内存上升，仍需往返测试和堆快照区分缓存、到站加载与泄漏。

## 地块施工

桌面 1320×850 和触控 844×390 均在 road-962793970 完成图纸保存和加载、屋顶和逐层立面、撤销重做、上下层不同轮廓、楼梯和电梯、预览与街景各 16 个旋转档位。实际等待施工后从街面进入，二层换地板并购置盆栽，一层无家具，重返二层能找到同一编号。收纳、恢复饰面、出售、回到改建界面检查两层不同外观，拆除后等地块重新空置，再提交新的建造请求。首次建造 revision 1，重建请求 revision 3。脚本未等待第二栋竣工，未在浏览器提交改建工程，服务端另测改建和占用拒绝。

[设计](evidence/plot-design.png) · [施工](evidence/plot-construction.png) · [竣工后街景](evidence/plot-street-6.png) · [二层](evidence/plot-upper.png) · [横屏装修](evidence/plot-touch-interior.png)

## 室内前台采样

4 秒单次 requestAnimationFrame 回调间隔。游戏的可见人物计数为 1，7 件家具，只取当前室内，画面没有室外楼群。编辑器静置，未持续拖动。TaskDuration 比值为渲染主线程任务耗时占采样窗口比例，非整机 CPU 占用。堆为 CDP Runtime.getHeapUsage 的采样值。

| 场景 | 回调 Hz | P95 毫秒 | 主线程任务 | JS 堆 MiB |
| --- | ---: | ---: | ---: | ---: |
| 桌面生活 | 60.1 | 17.4 | 11.7% | 21.4 |
| 桌面装修 | 60.2 | 17.0 | 3.9% | 22.1 |
| 横屏生活 | 60.2 | 17.7 | 9.4% | 22.5 |
| 横屏装修 | 60.2 | 17.0 | 3.8% | 23.2 |

## 竖屏和回归

- 390×844 竖屏触控，1.5 倍放大并复制沙发，撤销回到零支出，重做、恢复原倍率并确认。余额 2000 到 1320，两个编号不同。关闭原浏览器上下文，另一访客读到相同设计、独立余额及空的已购清单。[竖屏复制](evidence/build-portrait-copy.png) · [另一访客进入](evidence/build-portrait-reopen.png)
- 政策、社会生活、角色、视角和预览回收 43 项通过，含成功、失败、中断、父进程丢失及空闲退出。加上 BUILD 42 项和全国 51 项，共 136 项 Node 测试。三个命令分别执行，地理校验和 Chromium 脚本另计。
- 初次双客户端 100 轮请求正确完成，但系统没有提供 /proc/PID/task/PID/children，未得到有效的服务器进程采样。已改为查找同一托管父进程下的预览子进程，实测内存页大小，扩展至 1000 轮复验。仅测回环地址、内存 SQLite 和两个隔离账户。

## 保存与读取

[双客户端 1000 轮原始数据](evidence/soak1000.json)。149.87 秒，间隔 150 ms，2002 次读取，1000 次有效提交、1000 次相同事件重放和 1000 次过期冲突。每轮比对完整户型、另一户和独立账户。末轮 8 件家具、仅一件新购，余额 1920。读取中位数 1.61 ms、P95 2.98 ms，保存中位数 8.29 ms、P95 12.90 ms。服务进程 RSS 首次 73468 KiB，峰值 220856 KiB。每秒 100 个时钟节拍，累计 CPU 差值 24.24 秒。仅为本地串行请求，未测生产网延迟及同服大规模并发。

另在隔离数据库中购买一盏灯，再移动同一件灯 100 次。查表确认仅一个资产、一条当前户型、一个最终坐标 (500,350)、101 条回执，余额 1880。移动前后 society_world.body 逐字节一致，版本号另行推进。

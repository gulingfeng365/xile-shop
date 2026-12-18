# #29 手机全屏：一个次要动作归入工具
独立开发检查点。仅正式地图、粗指针竖屏、宽 ≤680 CSS px、地图全屏/页内沉浸、室外非第一人称且未在载具视图时移动原「动作」按钮到「工具」；不改变实际动作。横屏/普通页/细指针桌面沿用原按钮与原 DOM 位次。#quick、#zoom、#orbit 与原短横 HOLD 的相应补丁不动；退出、驾驶和交互不隐藏。

待测（本席环境无 Chromium）：在仓根分别执行 `node tools/render-world63-phone-map-actions.mjs --baseline > /tmp/phone-actions-before.html` 和 `node tools/render-world63-phone-map-actions.mjs > /tmp/phone-actions-after.html`，用既有隔离 Chromium 打开，启用触控、粗指针竖屏 320×568/360×640。实际源组件/CSS、夹具处理函数只计点击并开/关测试对话框，不代表生产业务。
- 默认「动作」宽高 0，原 #quick 中心坐标与 baseline 同、可触；开工具后「动作」≥44×44，中心实际 hit，真实触点只计一次。关闭动作对话框，焦点回工具，背包亦能开关。
- 对每个按钮用真实点击：退出（最后）、开车、远行、互动；三个地图操作应仍在原位置且唯一计数。测前/后 #game 的矩形固定。
- 在宽横屏和细指针桌面重新载入，只保留原 thumb 位置。退出沉浸后实际原按钮回 #thumb；新打开的工具不影响原缩放/旋转。对切换方向正有焦点的关注焦点不丢失。
- 不复用老横屏 HOLD 的 Chromium 结果，并非 Android 或官网验收；若可触区小于44/首键被挡即 HOLD。正式部署前必须在 actual Worker 独立提取 JS/CSS hunks，避免镜像整文件覆盖别的已发修复。

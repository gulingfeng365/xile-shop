# #29 步行重试区独立两帧：待真浏览器，不是顶部卡片
候选仍 HOLD，不修改生产 UI。现款 `#walkingJourney` 的 hidden 只在空状态改变；walking/waiting/arrived 共享 `.act` grid、固定状态 2.7em 与第二行 minmax(50px,auto)。等待时仅增加可见的第二列按钮，短操作文字留在同一行，理论等高；首次由 idle（flex）起步和最终清除是不同转换。地图缩放只是可能后果：画布 ResizeObserver 见到高度改变才会调整 bitmap，仍需记录真实边界。
用原 DOM/CSS 修订过的夹具，运行 `node tools/render-world63-old-card-obstruction.mjs > /tmp/retry-flow.html`，在既有 Chromium 143 以 320×568 粗指针打开本地文件的 `?immersive=1` 和 `?immersive=1&longAction=1` 两次；使用「开始路线 → 被等候车辆暂挡 → 车辆离开并继续」，各一次停一帧看 `recordOldCard()`；注意 #game/#status/#action/#retryJourney 高度与 #game 矩形、真点命中，最后只针对 root 许可实际飞线复验。桌面/高速与其他样例无需重跑。第一条只短文案，第二条仅在阻碍刷新时放入正式生成的门文案，未模拟真实行程事件、不改 DOM 以外的世界。
长操作不是临时编造：现有地块 121871476 的 `road-487485904`，鹤关「进入鹤关市照峰台旧坊科创中心11号楼」；启动时真实短 `#action` 是「步行中…」，阻碍时通过 stop→refresh 可显示附近入口。源码标称估算：308px底栏内容减 retry 约72 与2px列距，再减 action 左右8px，正文约218px。18字可能换两行：22.5×2+8=53px，比50px行下界多3px；不是测得的高度；字号/字体/安全区不同会变化。
不要把3px估算扩大成半秒掉帧，不许隐藏终点的 role=status 播报，不做覆盖地图拖动的浮层；真需要等高方案，先记录移动端画布高度如何不比稳定活动状态缩水。

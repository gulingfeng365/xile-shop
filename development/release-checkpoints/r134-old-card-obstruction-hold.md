# #29 旧导航顶卡和避障反馈：隔离验收未跑浏览器
当前 Git 镜像 R134。源码反证：普通步行 `steer → transitGuide.obstruct → publish` 只写 `#status`、`#walkingJourney/#retryJourney`；旧 `#routeCard` 的现网 CSS 门只有在途面板 `#transport.aboard[open]` 或显式高速 `#roadStop:not([hidden])`。两条不要混为旧顶部推荐卡复现；不拆安全动作、不吞提示、不改任何游戏文件。
运行 `node tools/render-world63-old-card-obstruction.mjs > /tmp/routecard.html`，用既有隔离 Chromium 开文件。两组三次点击：320×568 粗指针竖屏、1280×800 桌面。依次「开始路线 → 被等候车辆暂挡 → 车辆离开并继续」；每次等一帧，`recordOldCard()` 比对 map/顶卡/状态/按钮。预期旧 routeCard 均不可见、仅第二步显示 Retry；若画布边界动，把夹具实际差异记录为状态布局，非旧推荐。
正控「主动请求高速下车」只展示专用安全卡，四个按钮均保留，再关闭回隐藏。不得把正控当成步行 Bug。这个 fixture 使用实际静态 HTML/CSS 与实际控制器、复刻 blocker 的肯定/否定状态，没操作真实账号、不连接真实公交或钱包。能测到的字段限矩形/可见性。源码与生成语法通过，Android/官网未知。

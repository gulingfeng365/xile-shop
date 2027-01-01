# 全国家庭车辆隔离验收包

对应 #1413 提交 f0843ed9d3c57c9cd508c9cec66308b51107ee18。仅供下载与隔离复验，请勿部署或合入正式入口。

下载 family-1413.zip，解压后进入 xile1413 目录，运行 `sha256sum -c SHA256SUMS` 校验文件。

- practice.html 为新增单文件练习页。用浏览器打开即可，复用车款界面和一次性测试响应，模拟已到店，可撤回、购车、预还一期或结清。刷新重置。它不会连接数据库或官网。受管浏览器可能禁用本地文件，验收用断网 Chromium 内存加载。
- fixture.sqlite 由 runtimeFixture 重新生成，为购车后的独立合成样本。可用 SQLite 只读查看。三名虚构成员，一笔成交和一份贷款。无登录会话、密码、正式账户或真实玩家存档。请勿导入正式库。
- worker.mjs 为原打包测试重建的 Worker，使用一次性 test 清单，仅限隔离 Workerd。复跑完整场景请使用源码中的 tools/fixtures/world63-family-mobility-release.test.mjs 和 development/society/world63-family-mobility-release.md 所列依赖，运行时会创建全新测试库及临时会话。
- results 包含原生、Workerd D1、全国 63 城、索引、断点续查、浏览器及打包结果。各场景相互独立。模拟数量不能当作生产车辆数量。

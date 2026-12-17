# 正式 63 城地图：室外续位、车辆碰撞和道路树木

基线：`a34c05f2a34c671f0bb7dde419a25f4b727110a4`。只更新正式地图与暂停时的只读视图，不写生产数据库、不重置存档、不调整时钟、不恢复旧四站。

- 修复官网已登录但未展开地图角色的账号无法续位的问题及首次视图慢加载时的起点覆盖。同浏览器、账号、角色世代和世界初始化期只恢复最近安全室外位置；不跨设备同步，不恢复室内或车上状态。
- 按画面里实际车身位置、大小和朝向为行人做扫掠碰撞。键盘、触屏及自动走路共用；能绕过车，原已重叠时能退出。不修改轨道、交通调度或车与车碰撞。
- 根据真实车道、路口、步道、铁路范围过滤树根和对应碰撞，保留路边、绿带与公园种植。原独立 /life 不变。

候选资源版本 `w63owner2r3`，构建 SHA-256 `41d60044e50d53cd2e7acfdf9cdc6e76a2d71ebdfd11e11cea150b22e4cf82f5`，Cloudflare 版本 `fbf8f5fc-ceb2-44c9-ab4b-5ceba0c9aec6`。验收脚本：`tools/verify-world63-browser-reentry.mjs`、`tools/verify-world63-browser-collision.mjs`、`tools/verify-world63-road-trees.mjs`。回滚仅指回上一个 Worker 版本 `1c45bf25-a34a-4140-859c-bd391ed48b21`，不倒带时钟或地图版本。

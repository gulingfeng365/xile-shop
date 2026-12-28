# 原地图道路候选可读审阅图（SVG/HTML）
仅使用当前R850源地图、B全国实际路缘候选报告与原stop/box，不建或发布新UI/地图引擎。 `xl-map-02-b-road-review-example.svg` 为真实5条影子标线之一的原地块样例，绘制实际原碰撞盒及原道路/铺装、旧门点、精确候选矩形与实际原道路宽、公交车身宽、候选净宽和明确完整路径未证状态；SVG的0.5m着色采样仅供图面阅读，不能当道路精确边界或交通许可。可悬停原门/矩形查原ID和坐标。

运行生成四种真实样本的原生details交互HTML：
```sh
CITY_NATIONAL=1 node development/map-versioning/xl-map-02-b-road-review-svg.mjs > /tmp/xl-map-road-review.html
CITY_NATIONAL=1 node development/map-versioning/xl-map-02-b-road-review-svg.mjs --svg > /tmp/xl-map-road-review.svg
```
包含原门外立面候选、原已有标记静态路径、新标线视觉候选、阻塞拒绝四类；不带外部脚本或资源、激活控制、账号或生产写入。1/1独立自动化：四种SVG状态、原地点、宽度、路径、拒绝原因、唯一无障碍标签、原门未变；仓库示例逐字与实际生成一致。实际生成HTML 4个details/4个SVG均经本地XML解析通过。当前执行机只有 Chromium wrapper、无真实binary及Playwright cache，隔离服务云浏览器亦不能接入；未运行浏览器或真实设备视觉/交互验收，不冒称已验。 

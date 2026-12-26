# M46 三维街景联动

本批次把已验收的街景资产整合分支接入主线，并补齐现代 Three.js 街景的共享世界时钟、天气表现和资产加载预算。

## 运行时变化

- `site/world-time.js` 从 `/api/world/clock` 获取权威快照，只用已验证快照在轮询间推进客户端显示。
- `site/explore-weather.js` 的自动天气优先使用共享世界时钟，预览晴天、多云和下雨仍保留。
- `site/three-walk/daylight.js` 将天气状态接入天空、阳光、雾、曝光和沥青湿润度。下雨会降低日照、增加雾并让道路反射更明显。
- `site/three-walk/district-assets.js` 改为按 `props → facades → canopy` 串行加载，降低街景包同时解码造成的峰值。启用省流量或设备内存不超过 2GB 时跳过树冠包，基础街景和立面仍保留。

## 资产来源

街景、人物、轿车、持物和可编辑 Blender 源文件来自 `origin/work/model-overhaul-integration`。每个运行时资产继续经过节点、网格和贴图数量校验，失败时保留原程序化街景。

## 验证

- 变更后的 JavaScript 通过 `node --check`。
- `git diff --check` 通过。
- 本地静态服务器返回现代街景入口、共享时钟脚本和三个街景 GLB 均为 HTTP 200。
- 真实全屏浏览器复测仍需可用的 Chromium/WebGL 2。当前隔离环境缺少可执行 Chromium，不能把历史 Chromium 141 截图误报为本次复测结果。

## 回滚

移除 `world-time.js`、现代入口中的天气脚本和 `daylight.js` 天气接线即可恢复原昼夜代码。街景资产包仍有逐包失败回退，`?asset=legacy` 继续使用原程序化超市场景。

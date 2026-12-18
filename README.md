# xile-shop

喜乐.shop 的私有协作仓库。初始开发基线：已上线的 M37，Cloudflare Pages 部署 569afef3-e651-4058-ae31-b650d8bde648。

- `site/`：可部署整个目录，含 Three.js、三份 GLB、原版兼容入口和现有 Worker。
- `database/`：已归档的建表和迁移脚本，仅供本地/预览数据库复现使用。不要按文件名批量对生产执行。
- `tools/fullscreen.cjs`：Playwright + Chromium + WebGL 2 冒烟测试。安装 Playwright 并设置 `CHROMIUM_BIN` 指向可用 Chromium，再运行 `node tools/fullscreen.cjs`。

动态城市首阶段实验模块位于 `development/city-simulation/` 与 `site/city-lab.html`。它使用稳定种子生成银杏路式道路、地块和建筑编号，按统一 50 倍世界时间推进建设生命周期，并通过浏览器本地存档演示离线恢复。模块同时校验权威时钟锚点，结算人口、住房、岗位、交通需求、土地价值、税收和建设支出，并保存可重放的城市历史快照。模块还提供 1 至 50 年政策实验、按需室内生成、交通驱动道路扩展和隔离房地产权益操作。实验区域采用 50 倍高密度城市核心与 500 倍区域空间配置，生成郊区、村镇、农田、森林、湿地、丘陵和滨水地貌，并使用分区视图和渲染预算避免一次性加载全部高精度对象。实验页面可以运行政策比较、登记购买或租赁、提交带有产权提案的建设项目。运行 `node --test development/city-simulation/test.mjs development/city-simulation/*.test.mjs` 验证核心引擎、历史记录和地图质量。实验页面不写入正式账户、货币、土地或投票数据。

从 `main` 切任务分支，先看 AGENTS.md。通过 PR 审查后再合并。这个仓库没有配置生产自动部署；现有 Cloudflare 绑定与用户数据不迁移。

# xile-shop

喜乐.shop 的私有协作仓库。初始开发基线：已上线的 M37，Cloudflare Pages 部署 569afef3-e651-4058-ae31-b650d8bde648。

- `site/`：可部署整个目录，含 Three.js、三份 GLB、原版兼容入口和现有 Worker。
- `database/`：已归档的建表和迁移脚本，仅供本地/预览数据库复现使用。不要按文件名批量对生产执行。
- `tools/fullscreen.cjs`：Playwright + Chromium + WebGL 2 冒烟测试。安装 Playwright 并设置 `CHROMIUM_BIN` 指向可用 Chromium，再运行 `node tools/fullscreen.cjs`。

## 宏观国家模拟

`development/macro/` 包含按统一世界时间批量运行的人口、经济企业、财政、教育医疗科研、城市基础设施、能源环境、公共安全、食品供应链、家庭分配、住房房地产、交通物流、治理绩效、社会保障、信用市场、财政风险、公共政策、国家韧性和国家统计内核。`development/macro/runner.mjs` 负责从已验证的世界时钟样本补算已关闭月份，并通过 `database/migrations/macro-national.sql` 的幂等快照、历史、事件和账本表持久化。账户 D1 的结账事件通过 `database/migrations/macro-input-queue.sql` 进入不含玩家身份的宏观输入队列，调度器提交周期后确认消费。公开统计读取入口为 `/api/world/macro`，浏览器总览页为 `/macro.html`。所有宏观测试使用隔离虚构数据。

从 `main` 切任务分支，先看 AGENTS.md。通过 PR 审查后再合并。这个仓库没有配置生产自动部署；现有 Cloudflare 绑定与用户数据不迁移。

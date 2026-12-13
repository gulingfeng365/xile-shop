# xile-shop

喜乐.shop 的私有协作仓库。初始开发基线：已上线的 M37，Cloudflare Pages 部署 569afef3-e651-4058-ae31-b650d8bde648。

- `site/`：可部署整个目录，含 Three.js、三份 GLB、原版兼容入口和现有 Worker。
- `database/`：已归档的建表和迁移脚本，仅供本地/预览数据库复现使用。不要按文件名批量对生产执行。
- `tools/fullscreen.cjs`：Playwright + Chromium + WebGL 2 冒烟测试。安装 Playwright 并设置 `CHROMIUM_BIN` 指向可用 Chromium，再运行 `node tools/fullscreen.cjs`。

从 `main` 切任务分支，先看 AGENTS.md。通过 PR 审查后再合并。这个仓库没有配置生产自动部署；现有 Cloudflare 绑定与用户数据不迁移。

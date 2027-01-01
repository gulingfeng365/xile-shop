# 喜乐开放世界 · XL32 本地练习场

R498 隔离候选，含第三、四、五组非农场模块与社区入口、邻地退让、单侧封路候选。对应 #514 484dd1b、#533 7a1cc64、#532 fd76e3f、#581 2afc83b。未包含 #507 扩展交通试验。仅供本机测试，不能部署到正式服务。

## 启动

安装 Node.js 24，在解压后的 XL32 文件夹中打开终端，首次联网安装依赖。

```sh
npm install --no-save playwright
npx playwright install chromium
node play.mjs
```

以后在同一目录执行 `node play.mjs` 即可。已有 Chromium 时可以设置 CHROMIUM_PATH 指向可执行文件，Linux 默认优先使用 /usr/bin/chromium。无头检查使用 `node play.mjs --check`，会等待地图和找地点面板载入，然后退出。验证环境为 Node 24、Playwright 1.62.1 和 Linux Chromium。

浏览器自动打开本地模拟地址 https://xl32.invalid/open-world，只有脚本创建的窗口能用。无需登录。演练角色初始有 100,000 模拟币，每次启动独立生成，关闭窗口后清空。没有主站余额、账号或存档同步。首次安装依赖后可离线游玩，游戏请求在浏览器上下文内转入本地 Worker，外部链接不可用。无对外监听端口。

## 文件

- combined134.mjs 是实际使用的本地测试 Worker，内嵌 186 个前端资源，使用隔离测试后端。
- local-env.mjs 提供临时角色、SQLite 和世界初始化。database 仅含建表和迁移 SQL。
- play.mjs 是本地启动脚本，启动前按 SHA256SUMS 核对构建和 SQL。请勿提供线上凭据或生产绑定。

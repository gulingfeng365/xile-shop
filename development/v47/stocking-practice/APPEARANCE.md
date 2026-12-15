# 外观进入理货实训

既有理货实训会从同源 /api/avatar-appearance 读取当前登录角色的外观并显示在值班卡片；未登录不发外观请求。显示真正存档而不是角色工坊里的未保存预览。练习暂用统一绿制服，不修改原有衣柜、外观、发薪、世界时间或库存。外观读取或共享画面组件不可用时，练习继续。默认为轻量二维，玩家可切换到三维。待上岗、理货、休息和下班状态来自实训本身。

部署到原 Worker，保留原有 D1 绑定 XILE_DB 和两条路由，无需迁移数据库。回滚用父提交的 Worker 模块，保留同一数据库表。

## 隔离回归

使用 Node.js 24。在临时目录复制本目录的 worker.mjs、model.mjs、assets.mjs 以及 run-browser.test.mjs。将角色工坊分支 `dot/character-studio-v2` 的 `9dfdc58595dca3946cec41dc7fe5fd9c36a00dee` 对应目录下 model.mjs 复制为 look-model.mjs、render.mjs 原名复制、api.mjs 复制为 look-api.mjs 并把其 `./model.mjs` 导入改为 `./look-model.mjs`（仅用于临时目录避免模块重名）。从部署站点的 /three-walk/vendor/ 下载 three.module.min.js、three.core.min.js 到临时目录。安装 `@sparticuz/chromium` 和 `playwright-core`，运行 `node --test run-browser.test.mjs`。测试使用内存 SQLite、两个隔离角色、实际接口和浏览器、真实 WebGL。不会访问生产账户或写数据。

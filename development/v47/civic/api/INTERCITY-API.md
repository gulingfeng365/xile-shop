# 官网城际试算接口

`GET /api/world/intercity-plan?from=YD-XL-XLC-YX&to=YD-HT-01&depart=1320`
复用仓库原有路线算法与同一份名单、线路目录。调用端按选定的模拟分钟查询，不读取或修改游戏世界时钟。区级编号映射到上级城市，接驳不计入。结果包括建议线路、腿段、过站和等车时间；同城没有城际段。最多可指定 `maxTransfers=0…6`。返回 `bookable:false`，不承诺线路运营、价格、余票或结算；不访问数据库和用户数据。

## 运行与上线

在仓库根目录，运行：

```sh
node development/v47/civic/api/build-intercity-worker.mjs /tmp/xile-intercity-worker
node --test development/v47/civic/intercity-planner.test.mjs development/v47/civic/api/intercity-http.test.mjs
```

产物是 Worker 模块 `worker.mjs`（入口，内嵌仓库公开名录）、`planner.mjs`、`intercity-http.mjs`；无绑定、密钥、数据库或写接口。仅绑定 `/api/world/intercity-plan`，不要覆盖 `/api/world/*`。先核验 GET 返回 200 JSON 和 `x-xile-intercity-api: planning-v1`、错误城市返回 404、POST 返回 405，再使用当前承载 `/intercity-plan/` 的方式更新该路由的 `index.html` 与 `view.mjs`，保留已有目录、CSS 和 `/transit` 运营路径。不要部署整个仓库快照。旧页面版回退后可移除新 API 路由；不需回滚数据。

新页面不会偷偷用本地模拟替代坏掉的接口：服务故障显示可重试的中文提示，重复提交只显示最后一次结果。

## 已上线界面兼容

2026-12-15 官网的 v2 页面已比仓库早期快照多出政区筹设站面板，本次前端改动以该线上文件为基线，完整保留查看筹设投票站的旧功能及原有政区校验。其依赖 `planning-stations.mjs` 已补回仓库；生产存在同版时不必覆盖。公投名册、正式票箱和计票逻辑均不变。

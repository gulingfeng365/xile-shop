# 全国城际行程规划试算

独立只读候选：`/intercity-plan/`（部署到候选预览环境后）。保留原 `/transit` 的喜乐城本地交通。没有修改现有 Worker、世界时钟、票价、座位、真实账本、用户资产、地图或选举数据。

## 数据和行为

- 政区数据是[已批准的 v0.2 名录快照](https://github.com/gulingfeng365/xile-shop/blob/2e1446088c1265f968ed85d453698176097fc662/development/v47/civic/territories/owner-approval-v0.2.json)的 372 个公开名称/ID/父级（1 联邦、12 州、63 市、296 区）。测试时也核对了[官网政区 JSON](https://xn--fjqs1p.shop/api/world/territory-plan)的同口径 SHA-256；页面在本地校验这份快照后才加载。
- 目录包含 4 条跨州走廊和 12 条州内区域线。线路与时刻是独立提案，没有被当成已批准线路或运营班次。节点是城市，不是车站或投票站。选择一个区仅取得其所属市；区内至城际的距离、时间和路线未填报，不计入试算。银杏路等 4 个本地站不会混入。
- 查询从手动输入的模拟第 1 日时刻开始，夜间无班时滚到次日。支持双向、下游上车、中间停靠不换车、至少 12 分钟换乘间隔（均为候选参数）。出发地和目的地同市时，明确返回无城际段。
- 不读官方世界时钟，也不把模拟时分解释为现实时间。零账户、零支付接口，不显示余票、售价或任何预留状态。
- 仅使用现代浏览器自带 Web Crypto。以 HTTPS 或本地 localhost 打开；直接双击 HTML 不能读相邻 JSON，不是预览运行方式。

## 接入及回滚

- 只新增 `site/intercity-plan/{index.html,intercity.css,view.mjs,planner.mjs,catalog-v0.2.json}` 和本目录测试/说明。无数据库迁移，无新绑定，无现有路由改动。
- 本地候选预览：从仓库根目录运行 `python3 -m http.server 8000 --directory site`，打开 `http://localhost:8000/intercity-plan/`。测试：`node --test development/v47/civic/intercity-planner.test.mjs`。
- 实际验证：6 项 Node 测试通过，包括双时刻共 7,812 条有序城市对、反向直达、次日换乘、无效地图和地区校验。390×844 Chromium 隔离浏览器验证：默认喜乐城→海棠市，改选银杏区→白礁市和 22:00 后返回第 2 日 11:05、两段线路及接驳提示，无横向溢出。隔离 HTML 以已验证的快照替代资产请求；SHA-256 本身由 Node Web Crypto 使用原始数据验证。
- 后续接运营数据前，需确定真实的城际节点、班次及合法权限，再接售票/定价；不能把本试算结果当出行承诺。入口仅在候选预览验证通过后另行挂接首页。回滚为移除此目录及两份研发文件，对旧站没有影响。

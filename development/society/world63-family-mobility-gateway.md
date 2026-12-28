# 家庭车辆会话接入

独立候选，对应 #29 和 #32。依赖 #997 当前事务游标、#1027 家庭确认和 #1011 私有登记读取。文件不改动共享入口，未挂载时没有公网接口或数据库写入。默认不创建授权、订单、账户或测试身份。

## 统一集成

服务端使用 `createFamilyVehicleGateway({readAccess,readRegistry,readBasis},familyGatewayAuthority)`。仅在 #32 批准的全国地图入口中将 `familyVehiclePath` 的请求转交返回的处理函数。保留入口原本的发布开关和授权检查。挂载前先审核 #1027 同库候选表与触发器。未提供消费证明读取器时仅有读功能。

- `readAccess(env,subject)` 由发布及权限持有方提供，校验当前允许的账户、身份世代、民事修订、家庭和地图拓扑。通过后原样附上 subject 的绑定字段、verified、canRead、canPurchase、manifestId、availableModes、canDrive、合法的车行 city 和经核验的现场 peers。未获授权、来源不全或权限取消时返回 null。不得直接回显客户端数据。
- `readRegistry(env,scope,map)` 使用 #1011 的 `createFamilyRegistry` 实例，绑定同一地图与范围。产权分类和可见实例从权威持有方读入。缺成员证据时车库为未知，不能以此购车。仅向本人返回家庭合计与已核实的交通选择。
- `readBasis(db,scope)` 沿用 #1027 的家庭预算和需求契约。确认从服务端重新读取，受世界版本、本人账户余额、家庭成员和在场回执同批约束。不能把开发夹具接到正式入口。
- 已核准的页面可在家庭出行容器调用 `mountFamilyVehicles(root)`。复用原 Cookie 与地图模式。读数、报价或订单回执不写 localStorage。退出登录后原容器应随原会话销毁，重新打开必须重新鉴权。

### 请求

`GET /api/world/world63/society/family-vehicles` 只回传脱敏 summary 和 decision。`POST` 只接收 `{"quoteRef":"……"}`，须来自本人点击确认，同源 HTTPS、JSON、无查询串，最多 512 字节。两者均需 `X-Xile-Map-Mode: national-63`。客户端不能选择账户、家庭、车位、位置、价格或时间。订单号从本人报价引用稳定派生。服务端确认仅返回成功与是否重放，界面随后重新读取登记状态。若响应丢失，重试同一报价即可，不替用户主动购买。

复用 `authorizeWorld63`、`readAuthority`、`readFormalMotionContext` 和 `readFormalProcessedClockContract`。实时钟可略领先于已处理游标，交易只能记在原已处理世界时间。时钟暂停、落后超过原契约允许范围、版本变化、未到车行或现场回执过期均不得扣款。未部署或权限不符时关闭，出错不返回个人信息或 SQL 内容。

## 复验

在 #1011 与 #1007 已集成的工作树可省略前两项路径设置。单独分支不提供 #1011 时仅以隔离账户原有车籍运行基础测试。D1 测试强制使用 #1011。

```sh
export FAMILY_REGISTRY_MODULE=/path/to/1011/development/society/world63-family-mobility-registry.mjs
export FAMILY_D1_FIXTURE=/path/to/1007/tools/world63-family-mobility-d1-fixture.mjs
CITY_NATIONAL=1 MINIFLARE_MODULE=/path/to/miniflare/dist/src/index.js node development/society/world63-family-mobility-gateway.test.mjs
CITY_NATIONAL=1 node tools/world63-family-mobility-gateway-browser.mjs
```

使用独立测试会话、批准额度与初始步行锚点。绑定原登录与已处理时钟、真实地图构造、人口登记、原交易车位和 D1 银行。原生组合测试 4/4。Chromium 用 httpOnly Cookie 直接请求相同处理函数，未登录 401、未在场 409、成交后断开响应、同一订单重放、三种宽度刷新、退出登录 401。只记一笔 67,422，车辆仍停在原车行。浏览器中途请求由 Playwright 传给隔离处理函数，未发布到官网。

合入 #1032、#1011 后，额外设置 `FAMILY_MOBILITY_INTEGRATION=1` 可在同一隔离库执行统计对账。分支单独验收可将 `FAMILY_STATISTICS_MODULE` 指向 #1032 的 `development/society/world63-statistics-economy.mjs`，并保留 #1011 路径。直接使用统计局原读计划、车辆 SQL 和投影函数。三人的玩家持车率分母恒为 3，家庭层只有 1 户。

| 同一家庭操作 | 自有 | 在租 | 已停放 | 车行二手库存 | 玩家持车率 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 操作前 | 0 | 0 | 0 | 0 | 0 |
| 第一人到店买车 | 1 | 0 | 1 | 0 | 1/3 |
| 原车主回售 | 0 | 0 | 0 | 1 | 0 |
| 第二人在另一车行租车 | 0 | 1 | 1 | 1 | 0 |
| 第三人接手原车 | 1 | 1 | 2 | 0 | 1/3 |

全程核验同一车牌与车辆编号，库存不重复入户，租车单列。没有正式 NPC 登记与地图实车观测时两项维持未知。以上是隔离交易的测试结果。

`createFamilySessionHandler` 提取同一会话、当前成员、时钟、地图、来源和响应前复核，供原购车与独立的共驾候选组合。购车仅接收 `quoteRef`，共驾分支 `/use` 仅接收 `actionRef`。两套请求不能互换。未挂载任一路由。

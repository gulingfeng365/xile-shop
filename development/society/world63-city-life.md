# 四城街坊邀约与城市生活

[查看双端截图、逐日统计和测试结果](world63-city-evidence/README.md)

[PR #1000](https://github.com/gulingfeng365/xile-shop/pull/1000) 对应 #29 的 LIFE-02 和 #32 的 XL-29-CITY-LIFE。接入点是仓库共享登录地图 `/city2d`。服务端默认关闭，合入源码不会改变发布版本。

## 在地图上验收

从「城市生活 → 全国」选择试点城市。在「朋友去哪儿」看六个场所的开放时间、价格、赴约和在场数。点门牌可沿现有接驳前往。到达后靠近同一对街坊，能看到双方轮流接话。遇到玩家互动或紧急事件时，街坊会暂时停下对话。

| 城市 | 街区 | 「产业与招聘」优先展示的企业 |
| --- | --- | --- |
| 喜乐城 | 商业中心 | 喜乐城商业银行 |
| 澄岭市 | 文旅街 | 澄岭市报社 |
| 青岚市 | 产业园 | 青岚市加工厂 |
| 岚桥市 | 仓储区 | 岚桥市货运站 |

- **邀约与消费**　同班次街坊优先联系已有朋友，轮流发起邀约。两人收信、回复后各自步行，沿人行道和斑马线前往约定地点。先到的人会等候。服务端按日程重算双方位置，检查营业、席位、经营许可、报价、余额及库存。两人到场才在同一笔提交中结算。餐厅和商场按现价扣库存，电影院每人 15 元、体育场 10 元、KTV 20 元，公园免费。到场数与累计接待人次分列。
- **新闻与关系**　NPC 看手机、发信和转发当时的报道。消息影响目的地、交情和对公共服务的评价。「本地新闻」披露直接阅读、转发后阅读及评价均分。收件箱、个人评价不公开，选票不变。
- **经营与政务**　四城复用 24 个门面。现有写字楼、工厂和仓储物流企业显示招聘、供货及库存。「商铺经营与市政收支」列出经营权登记、租售、营业额、消费税、预算和案件处理。消费税按每次成交总额的 10% 向下取整。欠租立案即暂停营业，司法部门有经费时调解补缴或解约。每市每天的办件支出上限为 12 元，实际从国库支付。
- **迁居与旅行**　以匿名人数模拟。每个起点每天至多迁出一人，先查求职者，再查可同业换岗的人。核对空岗、工资、房源、房租、食品价格与通行条件，在职者另比较搬迁成本。出差和旅游分别统计去程、停留和返程，访客不算迁入。沿用原有实名角色、房屋权属和投票归属。

## 集成条件

1. 使用 `python tools/build-city2d-worker.py --integrated --national-route-candidate` 生成全国共享包。脚本输出到标准输出，模块引用同目录 `entry.mjs`。该版修复了共享资源清单、资源路径和含数字的模块版本，并保留私有客户端限制。
2. 服务端模块加载前须能读取 `process.env.CITY_NATIONAL=1`。沿用 `officialEntry` 的 `SOCIETY=enabled`、合法会话、银行账户、`XILE_DB` 与 `WORLD_CLOCK` 检查。仅已有 63 城企业和居民名册的共享世界可由服务端明确设定 `SOCIETY_CITY_LIFE=npc-v1`。首次启用先按原规则追平时钟，从当前时刻开始活动，不追售过去的门票。请求参数和试玩身份不能打开此权限。
3. 共享入口只运行 NPC 行为和公开面板，拒绝全部玩家 `cityLife` 交易。玩家购票、经营权申请、撤回、到期承接与回购仅限隔离内存测试。交易试验的位置来自客户端上报，不能据此开放正式资产交易。
4. R643 的独立入口带 `existingWorld63` 标记，始终排除在本次接入之外。其 `--world63-owner-rollout` 构建在原基线 `802fceb` 即报 `Owner map loading viewport changed`。正式接入仍需分别复核候选包、权威人口、门面权属、运动凭证和资金账本。未改正式开关、绑定、数据库结构或发布流程。

## 复验命令

在仓库根目录使用 Node 24、Python 3、Playwright 和 Chromium。浏览器默认读取 `/usr/bin/chromium`，可通过 `CHROMIUM_PATH` 指定。以下命令依次运行。共享入口测试直接加载打包后的 Worker，以合成会话、内存 SQLite 和可控世界时钟走真实路由，无需启动服务或访问官网。

```sh
node development/society/entry.test.mjs
node development/society/world63-city-runtime.test.mjs
node development/society/world63-city-life.test.mjs
node development/society/world63-city-cycle.test.mjs
node development/society/world63-city-commerce.test.mjs
node development/society/world63-city-entry.browser.cjs
```

固定场景使用 50 倍时钟推进到中午。喜乐城电影院接待林青禾和许子涵，累计 2 人次、30 元。该期新闻直接阅读和好友转发后阅读各 4 人，公共服务评价均分 50.3。桌面和触屏均应到达商业中心电影院，画布实际画出观后感。合成玩家存款保持 2000 元，界面没有到店付款或租售按钮。这些数值用于固定测试，持续运行的世界会随时间变化。

多日测试从同一时钟起点推进到第 48 次换班，在每个班次边界重复读取。检查中 24 个门面都有街坊到场，四城累计接待 754 人次，发生 10 次迁居。按上表顺序，净迁入分别为 −8、+4、+2、+2。每次读取都核对旅客行程、迁居去向、企业账本、居民钱包与财政余额。原有创业机制可为新企业增员，编制变化与迁居分别核对。

另行验证玩家交易时，按 [预览负载规则](PREVIEW_LOAD.md) 逐项运行托管测试。三轮依次检查桌面购票、触屏购票与两类屏幕的公司申请、撤回和四城企业链接。每轮使用临时内存数据并自动回收。

```sh
for screen in --desktop --touch --business; do
  CITY_NATIONAL=1 SOCIETY_CITY_LIFE=isolated node tools/with-society-preview.mjs node development/society/world63-city-life.browser.cjs "$screen" || exit 1
done
```

## 兼容性记录

- 核心代码 `45cfec5` 与集成线 `cf18efd` 的预检通过 83 项，含日程、街景、模拟交易、登录、打包、现行雇主控制流程与临时服务回收。另在 `28a5d0f` 增加多日回归 1 项，合计通过 84 项。运行环境为 Node 24.22.3 和 Chromium 156。
- 集成线更新城市初始化算法后，在 `7324ed8` 上再次检查共享包的桌面、触屏和 48 次换班，门牌、对话与多日统计一致。上述结果来自合成数据和加速时钟，未进行官网验收。

现行 `world63-formal-entry-employer-control-native.test.mjs` 通过原有日程需求、录用和到期检查。额外运行的旧 `world63-formal-entry-employer-daybook.test.mjs` 在第 74 行未向工厂传入 `map`，读取 `address` 时失败。在 `802fceb` 使用相同的 `tools/build-formal-entry-employer-runtime.mjs` 和 esbuild 0.25.12 可重现，两边生成的雇主模块完全相同。该旧测试未计入通过项。

## 范围与回退

门面租售只涉及经营权。未新增独立室内、逐人迁籍、可跟踪的旅客车辆或通用诉讼。停用时去掉共享服务的 `SOCIETY_CITY_LIFE`，让世界正常推进一次，确认面板消失、未完成的预约取消。已发生的交易、交情、新闻与合同记录保留，恢复后不追扣停用期租金。可以整体回退本 PR 的源码，不需回退表结构，代码回退不会冲销历史交易。

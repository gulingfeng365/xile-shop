# G4 宏观经济组接线与回退

XL5-MACRO v1.0.0，规格 `6ba98086`，基线 R849 `0abfc853`，原 PR #1410。2026-12-28 已在 R850 `df9f7d64` 临时副本复验。只有仓库指定的集成负责人改动下列共享文件。G4 提供本目录模块及隔离装配验证，不注册路由、申请绑定或安排生产任务。

## 先看隔离结果

- [本轮结论与限制](README.md) · [当前接续经营与 63 市核算](evidence/operating/README.md) · [工资回执](evidence/payroll.md#税后经营方案连续三个月逐人入账) · [季末居住负担](evidence/tenure.md) · [两套回归](evidence/regression.json)
- 正式数据仍缺少足够的授权结算来源。[#1433](https://github.com/gulingfeng365/xile-shop/pull/1433) 的 R850 只读检查 `02fcec96` 报告三张工资义务表和预聘资金预留表缺失。[#1440](https://github.com/gulingfeng365/xile-shop/pull/1440) 的 `1cda3eee` 仍要求独立核验录用和资金来源。这两项属于原业务组。此处不得把缺失的工资、预算或空缺数写成零，也不代建业务表。两组的检查不能替代统计模块对月报的独立授权。

- [原值、面额、实体、联合及压力对比](evidence/comparison.md) · [早期联合方案的 63 市、行业与 GDP](evidence/GDP.md) · [波兰工资、住房与消费](evidence/burden.md) · [实际扣缴规则的敏感性试算](evidence/pl-household.md)
- [字段、期间与覆盖](UNITS.md) · [清单](manifest.json) · [全量复算](REPLAY.md) · [版本及测试](STATUS.md)
- 推荐保留历史资产原值，分币仅作为存储和结算精度。新情景按工资、工时、产品、地区、投入和实际支付能力分别校准。暂不迁移。固定人群的十年收入估计、代表企业盈利和低收入家庭月度缺口均有局限。核验真实雇佣、住房、成交、原料及家庭可支配收入之后才能考虑影响世界结算。

## 现有入口和唯一改动点

1. `development/society/world63-owner-entry.mjs` 的 `world63OwnerEntry` 已分派 `GET /api/world/world63/society?feed=national-statistics`。沿用开关、同源、登录及只读权限，不增加 HTTP 接口。保留 `authorizeWorld63`、`readClock` 和 `readFormalC38Bridge`。
2. `development/society/world63-statistics-runtime.mjs` 的 `fetchNationalStatistics` 在鉴权、检查站长、核验同一世界后取得 `readStatisticsReport`。仅在 `report.ok` 且经济页时可增加扩展。#1315 候选 `8870a968` 的 `withStatisticsHistory` 应先保留。其独立历史库只储存人口等已核验时点，不能确认销售、投入及库存月结。
3. `development/society/world63-statistics-client.mjs` 的 `installStatistics` 在 `load` 校验通过且 `economy(r)` 结束后调用 `mountMacro(content,r.xl5_macro)`。回到人口页、刷新中断或重新鉴权失败仍由原文档清理。关停时完全沿用原文档。`development/society/world63-statistics-page.mjs` 的 `statisticsPage` 使用现有 nonce，按原计数器的序列化方法传入 [UI 函数与样式](ui/panel.mjs)。禁用或非站长不传。不要在正式包中引用 `fixtures`、Node 引擎、CSV 或推演数据。
4. 只有独立测试允许 `fixtures/page.mjs` 的 `previewMarkup` 在内存替换严格匹配的宿主片段，仅允许 `projection.synthetic` 与情景 `synthetic` 同为真显示推演。正式只读入口没有预置示例和第三方网络请求。

最小接线示意位于原处理函数内部。这里的 `authority` 是集成方注入的原服务适配，自行从浏览器拼装会话、时间或记录一律禁止。未具备该接口时保持原流程。

```js
import {createMacro} from '../xl5/macro/src/index.mjs';
import territories from '../../design/world/regions.json' with {type:'json'};

// verifiedReport = 原 report 或已走完 withStatisticsHistory 的同一份报表
if (!owner || verifiedReport.section !== 'economy' ||
    env.xl5_macro_enabled !== true || !authority) return verifiedReport;
const macro = createMacro({env, territories, host: authority});
return await macro.decorate(verifiedReport);
```

不要把带个人会话的实例放入全局缓存。每次请求需针对同一授权会话重新检查世界代次和时点。长期对账应在原服务后台分期取得已核验月结，不在地图请求内运行 120 月引擎。隔离长期进程峰值约 3 GiB，不能据此认定通用 Worker 可承载。在线时延和额度尚未实测。框架默认不建立任何数据库或定时器。

## 宿主只读协议

|宿主方法|可信来源及返回|
|---|---|
|access()|原会话授权，返回布尔 statisticsOwner 或 releaseReader。角色撤销、无能力、来源未知时不给数据|
|readHead()|已处理时点的 worldId、epoch、epochAt、worldMs、worldVersion、through（最近已完整结算的 YYYY-MM）、isolated。结算月份须由原日历确定，读前后不变|
|listSettled(head)|同一 head，complete 为真，refs 每事件的 source、eventId、revision 最新引用各一个。保留撤回引用。未完成不返回空的完整清单|
|readRevision(ref)|按世界、代次、来源、事件号和修订从原服务回取 v1 快照。缺失先重读，取不到则整批停用|
|readRelease(request)|按 worldId、epoch、period、hash 回读同一发布审批。仅对获批的全国实际汇总提供 eventId、revision、worldMs、approved、withdrawn、isolated 及原请求字段。撤回需由发布方单独签发|
|alarm(record)|由宿主接收 xl5_macro_ 前缀的冲突类型与修订号，不附用户标识、原始报文或凭证|

`schemaVersion=1`，`source=statistics.settlements`，逻辑键含 worldId、epoch、source、eventId。`scope` 只含 period、cohort、synthetic，另有 revision、worldMs、kind、visibility、payload。完整字段和单位见 [原服务示例](fixtures/settlements.mjs) 与 [校验器](src/observations.mjs)。示例属于合成测试，不得充当业务来源。

- `statistics.settled-month` 的 payload 包括 settled=true、unit=cent-v2、basis 和 rows。全国按来源范围每月唯一快照，各行是互斥叶子区。人口、劳动、企业、生产和商品可单独缺失。销售和退款已经原服务按业务号去重，移库两端一一配对。原商品口径、重量、税费和促销必须匹配。新权重更换基期号。
- `statistics.withdrawn` 的 payload 为 null。旧修订不能让记录复活。同版冲突隔离报警。按月索引重算所有后续依赖，重复同一修订不会重复入账。断点时禁止把缺失月插成零。
- 站长调用 `inspect(report,{area,checkpoint})` 读取指定区、市、州或 YD。默认全国。首次恢复才传检查点。仅可由原服务安全存放 `checkpoint()` 返回的引用和摘要，按世界代次、隔离标记和授权域分开。不得下发网页。恢复后先重读所有版本与发布记录。摘要不提供认证。源撤销、清单裁短或任何混合代次应停止输出并由原服务提供完整可信链。
- `publication(period)` 只返回经明确批准的事实或撤回对象，本组无发布副作用。批准摘要对 `{scope,payload,sourceRevision}` 的规范序列化取 SHA-256，具体见 [入口](src/index.mjs)。价格比例以百万分母表示，值按基期 100，金额整数分。实际活动、允许公开、全区覆盖且员工、就业和企业均至少 50、指标完整才有事实候选。50 是隔离保护门槛，宿主可进一步收紧。对未批准、断档或小样本绝不声称已发布。测试只给 `preview`，正式出口仅允许 `visibility=public` 的 `macro.period`。新闻组须从原发布渠道读取已公开事实，不能读取站长样本或预测。证券组没有已结算的授权输入，财富效应关闭。其他组无需提前上线。

## 资产兼容与专项迁移审批

本次仅运行 [纯函数演练](src/money.mjs) 和 [离线恢复证据](evidence/pricing-v1-restore.json)。主张先保留 1 元的记账价值。扩展精度时 1 个旧整数元对应 100 分，面额倍率仍为 1。十倍、百倍仅是隔离敏感性对照，不能应用在个人余额上。

|原系统责任方|需统一的金额字段|绝不随面额改变|
|---|---|---|
|银行与玩家账户|现金、存款、贷款本金、利息额、还款、应收|业务号、收付款人、利率、时间|
|就业与财政|班薪、月薪、税款、抵扣额和税档金额|工作时长、状态、比例|
|商业与企业|售价、订单、存货价值、成本、历史成交、退款|数量、单位规格、库存件数、交货状态|
|住宅及合同|资产价值、租金、担保、分期和合同金额|地籍、产权、受益人、期限|
|其他获准计价方|既有报价、报表金额|股数、持有权、持股比例、修订、历史原文|

1. 专项批准前只读隔离副本。原服务按世界、代次、业务号、币种和字段版本冻结清单，核对旧余额、总账、未结订单、源记录摘要及备份可恢复性。跨服务记录先分配原服务唯一业务键。
2. 双读 `major-v1` 及 `cent-v2`，笔笔标版本，精度和面额独立。原始记录保持不可变。用整数中间量核算，半分进一，班薪按累计差额分配。退款冲回原支付分额。未知字段、溢出、重名异值、旧客户端无法精确表示的小数都拒绝并提示升级。
3. 若获批准，原服务按原业务号原子切换单写 v2。同值重放沿用首次回执。汇总两边按统一精度核验，检查资产减负债、库存、税前税后、现金流、购篮数及租金和还款占比。通过后方可切读，变价只影响批准后的新业务。不得在本组开户、补贴或重签合同。
4. 发生偏差先封锁新版本写入、下架扩展、保留原始回执与不可整除的分币尾款。仅可精确还原的旧视图由 `legacyView` 导出。已有新分币交易须由原写入方重放或冲正，不截尾、回灌或再次扩大余额。历史任务书与检查点保留。未迁移时仅关闭 `xl5_macro_enabled`、丢弃读者缓存，恢复原页面和报表。

## 阻塞与联合复核

R849 联调可复算，#26 为未并入该线的固定离线依赖。#1315 的 45 个统计文件在临时目录与本分支装配验证，未取用其生产绑定。预览测试使用原内存数据及 Miniflare 临时 D1。正式接线仍需集成方确认同一部署源码，提供完整有版本的月结汇总和发布撤回审批，使用正式前的隔离环境核验资源预算、权限与回退。关停状态无需任何生产写入。

### 银行覆盖及工资收款

本组只提供 [候选网点分布](evidence/banks.md)。在隔离统计入口由集成方将 `site/city2d-territories.js` 的 territories、`site/city2d-institutions.js` 的 directory、`site/city2d-employment.js` 的 markets 与 establishment 注入 `src/bank-network.mjs` 的 bankNetwork。要求全国模式，权限、读版本及原开关检查通过才加载，不随正式页面启动。

`await salaryDestination(network, {world,epoch,worker,period}, readApproved)` 只接受服务器注入的原工资服务对当期、同世界、同代次和本人的核验结果，返回银行键或 null。R849 原 `development/society/worker.mjs` 与 `database/migrations/city2d-society.sql` 未提供多行收款服务。未接入时禁止按地理位置、候选网点或客户端声明补造指令。名录跨组接线须由原银行服务统一提供收款、冻结及回执能力。正式接线关闭。

## 站长统计局的隔离比较

页面沿用原“民生与经济”的站长授权及错误处理。预览装配在 [fixtures/page.mjs](fixtures/page.mjs)，只允许测试服务注入。模拟数据不会随正式响应、原导出、公开 macro.period 或客户端遥测发送。正式接入仅由持有原统计入口的集成方调用 [ui/panel.mjs](ui/panel.mjs) 的 mountMacro，保留原服务端权限及数据版本核验。缺少预测授权时只展示获准月结。关停开关、撤权或读取失败时移除面板，保留原站点的重试流程。

- [全国推演](evidence/xl5_macro_390_chart.png)和[年度核算](evidence/xl5_macro_1280_annual.png)取自[税后经营的十年预测](evidence/operating/README.md)。地区按生产地归属，可查看 12 州、63 市和 296 区。产品税和补贴缺失，显示增加值，单列波兰市场价 GDP 及净税参照。年度用工按原引擎和标准班数估计。
- [资本订单](evidence/xl5_macro_1280_orders.png)取自[三份资金流](evidence/capital-bridge.json)。调整开局假设时比较同月的订单、实际成交、未成交、来源和余额。尚无足够凭据将这些成交全部列作固定资产。
- [家庭收支](evidence/xl5_macro_390_cash.png)和[个人到账](evidence/xl5_macro_390_payments.png)只取同一经营口径的前三个 30 天窗口。页面只收全国和 63 市的匿名汇总，按地区验证企业扣款、代扣、个人实收和家庭消费。这里的 90 天有逐人带薪班次，不能替代十年的就业预测。工资与银行页上的网点和机构分配均为估计，不能据此开户。

### 居住压力

[桌面](evidence/xl5_macro_1280_rent.png) · [窄屏](evidence/xl5_macro_390_rent.png) · [压力测试](evidence/xl5_macro_390_allrent.png)

同一季度可切换三种口径。市场租户分项按两档收入和七类家庭估算市场租住人口，列出同组独立假设下的预算不足人数及条件上下限。选择城市后重新读取该市人数与界限。每户租房的压力测试按户统计，金额取各户不足的总和。原始调查、模型输入和不确定性见[计算说明](evidence/tenure.md)。预览只下发全国及 63 市必要字段，不下发收入分组表或银行回执。载入前核对三期银行记录、预算分组和统计表重算结果。未经确认的租住身份不进入正式核算。

“居住压力”默认展示[全部付租居民](evidence/tenure.md#全国付租居民的游戏规则)。提供合并组付租比例 0%、25%、50%、75%、100% 五组试算，单独保留市场价租户与全租房压力两个口径。200 万到 350 万是全国付租人数的参考范围，切换城市时只比较全国数值。条件和默认值登记在 manifest.json，任何选择都不绑定居民或改变余额。

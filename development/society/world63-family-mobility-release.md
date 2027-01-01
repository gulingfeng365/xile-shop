# 全国家庭车辆集成交接

#29 / #32。源代码基线为 R849，`0abfc853401852de72573c7d3e76a9830b92e421`。统一审核 `work/family-owner-orders-29`，已包含 #1407、#1408、#1409、#1411、#1412 及其前置变更。选择本分支时不再逐一合入旧分支或串行套用各版本数据库候选。唯一共享源码增量是 #1387 已报备的 `readFormalSceneTopology` 只读导出。原入口、生产签名、正式库、其他玩家资产和发布状态未变。

## 统计口径

| 项目 | 已核验范围 | 结论 |
| --- | --- | --- |
| [需求分布](world63-family-mobility-demand.md) | 原 C38 2,500 万人、13,227,834 户、六档收入和原城乡家庭结构，基尼系数 0.249 | 参考波兰 GUS 和 Eurostat，模型约 353.71 万无车户、614.05 万一车户、355.03 万多车户。分布不写入产权。 |
| [登记](world63-family-mobility-nationwide.md) | 全部 63 城、296 区和 48,976 个原始人口窗口。首期 60 万人有 1,322 个初始化窗口 | 支持[同一只读快照按整户续查](world63-family-mobility-stock-resume.md)。按批准身份、当前家庭、原个人或非登录经济主体、实例号、车牌与停车状态核验。租用与自有单列。家庭变更重读，产权不按比例重分。[与子女同户](world63-family-mobility-dependants.md)时独立核对未开户成员无车及当期收入证明。 |
| [清单与地图](world63-family-mobility-observe.md) | 同一时钟和世界版本下的权属、同一帧的完整实例集合 | 未拿到正式账本或完整同帧证据时，各自的全国合计均为未知。隔离车数不外推。 |

## 当前交易边界

- `playerOrder` 接受已核实的本人单次申请。单独确认时才允许原银行放款和车行成交。`withdrawal` 按原申请人撤回未成交的玩家或 NPC 原单。本版本对撤回凭据增加了唯一约束及防替换检查，联合审核时必须重新生成结构摘要。原有成交、产权、贷款或车位费均不能通过撤回冲销。
- 车籍页显示本人已核驾驶资格的剩余游戏时间。家庭出行计划须再有原车主实际授权，方可显示驾车选项。核查范围见[家庭入口](world63-family-mobility-runtime.md)。车行和提车时的两秒只用于检查当前位置。静止确认只接续原地的正式步行回执。
- 对账使用任一已审核的固定头。在线读取按页执行，跨进程恢复用[离线原库续查](world63-family-mobility-stock-resume.md)。进度不含可用于签发、行驶或扣款的原始身份。

## 统一入口挂接顺序

1. 由 #32 复核原 #929、区域协调 #1016、银行、移动和停车持有方的精确版本。用 `prepareFamilyAssembly(db,familySchemaReview)` 在原结构上生成一次联合候选。它只读，返回 `statements` 和 `expected`。保存审核版本和预期结构摘要。持有方批准备份、迁移锁及整批事务后才可应用，不能在请求或启动时执行。已有部分结构、同名替换、并发变更和银行门禁漂移均应停下复核。
2. 完成联合迁移后用 `verifyFamilyInstallation(db,expected,familySchemaReview)` 只读核验实际对象。摘要覆盖当前评审的依赖、家庭车辆表、索引、交易、区域与运动触发器。含市政车位结算和非登录车主售后的隔离示例共 225 个对象，242 条操作。**不得将示例库摘要直接用于正式库**。原结构须由对应版本的联合评审生成。
3. 页面只使用一种组装方式。原始全国文本资产用 `composeFamilyVehicleAssets(assets,{mapLink:true})`。已有内嵌 gzip 文件的入口用 `composeFamilyVehicleRelease(main,pin)`，传入统一组独立核对的主模块 `mainSha` 和 `assetCount`，可同时钉住四份源文件的 `assets` 摘要。输出 `candidate`、`proof`、`rollback`。改动 HTML、地图、在线位置及社会界面四处，新增八个界面资源。逐一检查缓存依赖、66 份签名住宅资源、其余压缩内容和字节回退。页面转换本身未打开服务端路由。
4. 在获批的原站点和原银行上调用下列服务端组装。`site` 为使用新资源的原授权入口，`bank` 为原银行 Worker。`channels` 使用[持有方通道](world63-family-mobility-service.md)，不得装入测试数据、HTTP 证据或自行推定的资质。由现有服务端处理器按授权作用域使用。禁止把返回的服务实例跨数据库、跨清单复用，禁止将私有方法导出为 HTTP 接口。

```js
import {openFamilyVehicleOwner,familyOwnerAuthority} from './world63-family-mobility-owner.mjs'
const app = await openFamilyVehicleOwner(env,{
  site, bank, installation: reviewedExpected, channels,
  readServices, projectionProof, readModes, readFrame
}, familyOwnerAuthority)
```

`app` 为 null 时保留原站入口，禁止开启家庭交易。此处从已有 C38 桥核实清单、签发记录、当前范围、撤销与原存档来源，再核对原处理时钟。没有手填清单号。C38 只能识别身份，不能批准资产。使用 `app.worker` 作为原路由器的全国子入口，其他业务保持原路由。选配的 `readServices` 配合原投影校验文件，`readModes` 和 `readFrame` 缺少来源时不声称有公交、出租车或可见实车。`app.snapshot(env)` 供私有统计使用。

`app.service.apply` 接收原部门的凭证引用。`consider` 按已登记序号补查 NPC。`advance` 在已有采购、银行或运动事件中处理到期工作。申请、签约和交车各自留痕。缺驾驶资格、到店、预算、停车、原库存或真实资金不能成交。玩家原银行周贷和获批车行向非登录主体提供的 30 游戏日分期分账。现有自愿出售、保养、租赁、原车更新和共享沿用原交易与权属限制。非登录车主[自愿出售、返店保养和到期续保](world63-family-mobility-aftercare.md)采用车主与交易方的独立凭证。原车行交接、免费标线位和[市政标线位按单支付](world63-family-mobility-parking.md)已接通。未核实收费条款及结算的付费位不可用于购车或驾驶。无完整交通授权和合法路径时等待。原来两秒只约束现场位置，[停留后原地确认](world63-family-mobility-footing.md) 不限制阅读时间。

## 复验

仓库根目录，Node 24。按[全国联验](world63-family-mobility-nationwide.md)准备 `FAMILY_REGION_ROOT`，此次使用 #1016 的 `1dcc677e9ff05282edf6112b6571a880fb72522e`。`MINIFLARE_MODULE` 指向本机 Miniflare，`ESBUILD_BIN` 使用原全国工具指定的 0.25.5。原生测试可先移除这两个变量。一次运行一个浏览器或 Workerd 场景。

```sh
export CITY_NATIONAL=1 FAMILY_MOBILITY_INTEGRATION=1
node development/society/world63-family-mobility-owner.test.mjs
node tools/fixtures/world63-family-mobility-release.test.mjs
node tools/world63-family-mobility-national.mjs
FAMILY_INDEX_LOAD=1 node development/society/world63-family-vehicle-feed-core.test.mjs
FAMILY_NPC_ALL_CITIES=1 node tools/fixtures/world63-family-mobility-stock-resume.test.mjs
node development/society/world63-family-mobility-service.test.mjs
node development/society/world63-family-mobility-orders.test.mjs
node development/society/world63-family-mobility-runtime.test.mjs
node development/society/world63-family-mobility-aftercare.test.mjs
node development/society/world63-family-mobility-aftercare-road.test.mjs
node development/society/world63-family-mobility-dependants.test.mjs
node development/society/world63-family-mobility-dependants-road.test.mjs
FAMILY_NPC_ALL_CITIES=1 node development/society/world63-family-mobility-nationwide.test.mjs
node development/society/world63-family-mobility-npc-road.test.mjs
node tools/world63-family-mobility-maplink-browser.mjs
node tools/world63-family-mobility-runtime-browser.mjs
node tools/world63-family-mobility-loans-browser.mjs
```

- 使用原准入算法、原 R530 分配、临时签名和隔离空名册，读取 296 个地区 60 万人范围，核验 0 新车和未知全国数。撤销清单、停钟、删掉保护触发器或替换入账规则时不启用。
- 单库 63 城 SQLite 和隔离 Workerd D1 分别验证每城一份原始公开序号及临时家庭、工资、资金、资质、到场与车位。申请后 0 车，成交后 63 个不同实例、车牌和占位，31 全款、32 车行分期、192 期次，本息合计 742592。逐期资金守恒，外键无误，无新增玩家。通勤另案验证同一 NPC 的 176 段停车与 9 段到原岗位行程。
- 仓库原构建器生成 260 份页面资源，本次输出 268 份。原 256 份压缩内容保持不变，66 份签名资源包含在其中。用该隔离入口及固定测试清单在 Workerd 内执行完整打包后的代码和 D1，核对已登录页面、12 份变更资源、旧位置拒绝、原地确认、贷款、原车停放、还款和幂等重试。Workerd 内银行请求采用手动重定向并拒绝跳转。隔离包不代表官网 267 份资源的精确制品。
- 撤回与结账并发时，先撤回会让放款、库存、产权和全部扣款一起回滚。若成交在先，则撤回失败。NPC 已取得审批但未成交时，撤回会移除待购任务，旧确认不能放款。撤回后另行提交新单，重试旧凭据不会影响新单。
- 离线续查另用 63 城同一隔离快照，61 户已核无车、2 户各一车。独立进程续查统计与一次完成完全一致。60 万行匿名索引负载下，原家庭索引和跨来源四处车号、车牌查重均使用索引。负载行不作登记。
- Chromium 覆盖 320×640、640×320、1280×820，核验本人及同户登录、读条款超过两秒、未成交撤回、驾驶按键、刷新、停回和退出。浏览器只验证实际短距离驾驶，不能据此认定全程通勤。

## 待办与回退

#32 尚需在最新精确制品核对缓存闭包、签名与回退，协调原持有方批准联合结构及输入，再安排统一发布和正式专号实测。没有执行生产迁移、写入、合并或部署。回退先停新发证、新申请和新授信，保留已签合同偿还、在途恢复、停回和权属对账。`rollback(candidate)` 只接受与本次候选摘要完全一致的输入。禁删账、改余额、抹除原产权或把地图重新生成当作恢复。

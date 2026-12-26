# 家庭的可选服务

仅在单独获准且有合成住宅、角色、银行和时钟的隔离环境使用。这些适配器没有挂入官网、家庭体验页或已有试点库。它们复用 `openHouseholdDemand` 的上下文和授权，`readProof` 由可信服务端提供。禁止从浏览器读入许可、单位、价格、位置、凭据或职业记录。

| 服务端入口 | 单独批准和服务证据 | 结算边界 |
|---|---|---|
| `openHouseholdTraining` | 本人同意在职进修及当日额度，`proof.training` 指定学校、学费和有效期，核对原教师证书、当日实发工资、校内工位和在场记录 | 原 `study` 扣本人存款、给学校入账并消耗教学物资。培训标记不授予新职业、执照或毕业证。 |
| `openHouseholdVehicle` | 成年户主批准本人交通资产预算，`proof.transport` 指定同城二手挂牌和原卖车回执。核对实际下班、用餐、到家、座位、车辆实例及车牌唯一性，保留下一期租金 | 原 `buyUsed` 转移已挂牌产权、从车行下架并按原价分配车行款和税费。仅核验产权，不生成车辆、付车票或完成乘车。 |
| `openHouseholdLease` | `proof.tenancy` 和每名成员分别确认的本期、下期同址名单。核实原租约已到期、同一套房仍空置、营造社可受理 | 本人主动调用原 `homeMarket.rent`，一次预付七天，绝不自动扣费或占房。只允许同址连续租住，不办理搬迁。 |
| `openHouseholdSharing` | 两位成年成员各自允许同一个 `proof.homeVisit`，核对空手回家的成员、付款人在原柜台的个人购物记录、当日食品限额和两人真实在场 | 额外一份按原 `shop` 购买。送出、接受、谢绝、撤销、用餐及周末活动邀请分别调用原 `social`、`eat`。不自动答复、扣对方余额或公开邀约。 |

前三个入口的 `view()` 读取可执行状态。`apply()` 只收 `operation`、一次性 `requestId`、前序 `expectedVersion`、`expectedWorldMs`、`expectedHouseholdRevision`、`expectedLifecycleRevision`。操作依次为 `study`、`buyUsed`、`rentAgain`。后两者还需要匹配 `view()` 给出的 `expectedOffer=offer` 或 `expectedLease=lease`。冲突时重新查询和确认，丢失响应时使用同一请求重试。

家庭分享入口使用相同的版本字段，另须 `expectedVisit=visit`。每次只允许当前账号提交 `view().actions` 中的一项。赠送确认前，实物保留在付款人的原背包。双方按现有路径在同一套住宅内碰面后才能提出赠送和接受。用餐后仍需两人另行同意才可开始共同活动。历史只有在各自授权范围内才计入代购和受赠后的实际用餐。

租住成功后，`lease.resume()` 向当前成员返回原家庭接口。它用已入账的租住回执选择预先确认的下期名单，恢复同址日程，不代签同意或改写上游证明。上游按原记录推进住房和家庭版本后可直接使用原家庭接口。历史租约缺少可核实地址、多人签名、牌证或资产来源时保留旧记录，拒绝新交易。

## 同一家庭的七日反馈

`readHouseholdWeek(context, approvedHouseholdOwner)` 用原回执和已确认的工资事件按当地日汇总，最多七天。每位参与者须同时具备 `shareWeeklyReceipts`、`shareConsumptionHistory` 和有效的 `historyFromWorldMs`。每天标出完整、部分和未核实记录的覆盖范围。未授权或缺少依据时，不据此判断某人没有消费。岗位选择另需本人 `shareCareerOptions`。从原职业规划器取得的候选只显示匹配人数和去重后的空缺，预计工资不进入收入。接口没有发薪、招聘、迁移或消费写权限。

`sharing.test.mjs` 的同一合成家庭连续经过两人购物、家庭赠餐、共同活动、两人竞争一个岗位、到岗领薪和原住房到期再租。仅在住房竞争分支检查另一位合成租客占用同一房源、经准许的匿名 POP 流入对地区补货量的影响。原家庭没有搬迁，人口预测没有生成身份或订单。

```sh
CITY_NATIONAL=1 node --test --test-concurrency=1 development/society/world63-household-demand-{training,vehicle,tenancy,sharing,week}.test.mjs
```

回退按依赖逆序撤销服务提交即可，无新增数据表、部署入口或正式数据操作。

## 本机双角色体验

`CITY_NATIONAL=1 node tools/xl32-g10-household-week-browser.mjs --interactive` 在有桌面的本机打开两个隔离的 Chromium 窗口。需要 Node 24、esbuild、Playwright 和 Chromium。默认程序路径为 `/usr/bin/chromium`，可通过 `XILE_CHROMIUM` 指向本机 Chromium。关闭任一窗口结束演练。去掉 `--interactive` 即为自动触控验收。

从退休成员窗口开始。在柜台可选自付或空手回家。换到户主窗口点刷新，本人购餐后可以直接回家，也可以再买一份。两人都在家且两个窗口保持打开时，户主提出赠餐，另一位成员刷新后自行选择收下或谢绝。用餐后的棋局同样需要另一方单独确认。次日户主可以申请原岗位、步行报到、工作领薪、回家。户主与退休成员分别确认是否继续同住，学生与另一位待业成员在本次合成样本中已确认。租约到期先停止住宅访问，再查原房是否空置。仅户主主动确认报价才会付租金。

日序与游戏银行记录相同，从 1 开始显示。原时钟的本地日索引 5、6、7 对应面板第 6、7、8 天。六类需求来自原家庭预算投影和当日服务回执。待核实的供应不计为已服务，未收下的第二份餐仍由付款人持有。点击每日收支可查看已授权的真实合成回执。

自动触控结束后，命令输出临时截图目录。目录中的 `report.json` 只保留合成角色类别、操作、回执状态、版本变化、收支结果、浏览器版本和脚本及截图摘要，不含成员编号、会话或账号数据。

加上 `--limited` 可以用同一户的低存款起点演练，手动和自动模式均可用。户主首次租住后剩 27 联邦币。若退休成员决定空手回家，户主按原价买一份餐后只剩生活预留的 3 联邦币。即使店里还有一份，也不能继续代购。次日实领 12 后仍付不起 54 的到期租金。两人同意同住也不会自动动用其他成员的资金。租约失效后，两边都不再显示住宅和旧收支。只有户主看到自己的预算不足提示。

### 接线边界

- 本机只截获 `https://household.invalid/open-world?pop-household-pilot=1`，使用原生活对话框挂载代码和资产位置。没有网络监听、额外网关或新身份库。测试版入口只在该保留域名生效。页面禁止发起网络连接，Playwright 的本机回调只绑定各自的主页面。
- 原体验页负责人可复用 `mountHouseholdWeek(host,{admitted,isActive,read,act,draw})`。只传已授权的当前角色视图，`draw` 仅绘制该角色的核准脚点。卸载时调用返回值的 `remove()`。测试驱动不进入官网模块，不能接入原单人签名库。
- `act` 接受意图、请求号、原世界版本与时刻、家庭及生命周期版本。家庭同住确认还须使用当前视图的一次性请求号，以便在没有交易、世界版本未变时也能拒绝已撤回的同意。丢失回执只允许重新读取。刷新和重开临时 SQLite 连接会重新核对原记录，结束本机演练后不保留家庭和资金。
- 如需上线，须由原负责人另行核准双人会话、当前与下期成员同意、在场凭据、班次与时钟采样。不得把本机回调、预先同意的合成人员或时钟驱动替换进正式环境。现有签名版本的构建、数据库、资产和发布入口不变。

`CITY_NATIONAL=1 node --test --test-isolation=none --test-concurrency=1 development/society/world63-household-demand-sharing.test.mjs tools/xl32-g10-household-week.test.mjs` 另验各自购买和只买一份的分支，以及原双人争岗、赠餐撤销和住房竞争。

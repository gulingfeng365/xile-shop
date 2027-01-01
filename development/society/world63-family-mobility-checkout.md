# 家庭购车确认

关联 [#29](https://github.com/gulingfeng365/xile-shop/issues/29) 和 [#32 的认领](https://github.com/gulingfeng365/xile-shop/issues/32#issuecomment-8117523662)。原样复用历史提交 689455d 的 `world63-household-mobility.mjs` 和其测试。依赖 #997 的家庭、车行、车牌和银行事务。只新增候选凭证表、私有服务端函数与可嵌入的确认面板，不注册公网路由，不开设账户。

## 宿主接入

由经过认证的宿主创建 `createFamilyCheckout({readBasis},familyCheckoutAuthority)`。上下文沿用 #997 的当前玩家账户、家庭及人口版本、原产权主体、地图与交车区邻车。另需当前车行 city、clockRunning 和与 worldMs 相等的 processedMs。确认时必须有本人的 consent、request 和未过期的到店步行回执 motion。不得从页面接收账户、收入、位置或同意标记。无权使用另一户或家庭其他成员的存款。

1. `quote(db,context)` 只读。消费方可用 `renderFamilyCheckout(root,summary,decision,post)` 显示脱敏总价、每月估算和提车说明。summary 的登记、租赁、停放与地图数需来自已有核验接口。不能把缺失的存量写成零。
2. 页面确认只回传 `{quoteRef}`。服务端给该订单分配稳定 request，断网重试保留它。同一个 D1 绑定中，仅同时在处理的相同人、代际、世界版本、请求和报价才会复用核验，失败立即释放。跨进程和晚到的重试仍查原数据库凭证。`confirm(db,context,{quoteRef})` 重算全部要素，旧报价变化时要求重新确认。本人同一报价及请求重放返回原单，即使之后已售出也不重新登记。
3. 按 #32 审核后才可在原银行和交易所在库安装 `familyCheckoutSchema`。确认沿用 `prepareFamilyTrade`、`society_guard`、`society_post`、车行及交车位核验。扣款、车辆登记与购车凭证同批提交。账后余额、付款人、车行回执、实车及交车位不匹配会触发整批回滚。相同预算修订、同一需求期、同一份停车授权都只能成交一次。转让或报废后重购须有新的需求凭证、预算和车位授权。撤回先关调用，保留原车、凭证与账本。

## 收入和市场证据

`readBasis(db,scope)` 是持有方在服务端提供的私有读取函数。它必须从同一个受世界版本约束的权威来源核实以下项目，缺失时返回 null。只有与世界头同步变化的凭证可声明 `fence='world-head'`。独立变化且没有同事务校验的外部批文不能直接接入。单独的最近 64 条账户记录、初始 C38 投影、职业意愿和浏览器自报都不构成已结算家庭收入。

- scope 中的人员、家庭、世代、民事修订、世界、城市与时间必须一致。提供 verified、有效期 until、payer 和家庭实际持证的成年 driver。驾驶授权仍由 #1007 单独核验。
- period 为完整已结算游戏月，带 closedAt、periodComplete 和对应家庭成员的已验证原始收支回执。调用 C38 的 `observedHouseholdIncome` 和 `equivalenceScale`。预算 budget 使用家庭内递增 revision、basisRef、付款人可使用的现金上限 cashLimit、必留存款 protectedReserve、月必要开支 monthlyEssential 和已有车辆月成本 monthlyFleetCost。最终还受原银行本人账户是否冻结及存款约束。
- need 复用旧决策服务的缺口和替代交通费用，slot 为稳定的一次需求编号。offers 中提供真实可售车型或二手 listing、库存凭证、每月能源估计、年保养次数及依据。单次最多比较 32 个候选。报价取原车行含税费与保险价。月使用成本按能源、获批车位月费和年保养保险折算。若现有方式已覆盖出行且全年费用不高于购车加一年使用成本，则保留原方式。
- right 是有唯一授权号的合法停放依据。当前候选用现有地图可核验的标线车位，不能虚构住宅车位。按位置、车体、车门、占用和家庭归属核验。实际交付仍在车行原交车位，只有完成真实驾驶才能停到目的地。新车候选的 catalog 引用没有产权含义。登记时由原交易签发车辆编号，二手过户沿用实车号与原牌。
- 本次为本人全款确认。贷款、短租意愿和余额展示不产生债务、扣款或实车。生成式 NPC 没有获准的车辆支付主体时保持关闭。

## 可复验记录

```sh
CITY_NATIONAL=1 node --test --test-concurrency=1 development/society/world63-household-mobility.test.mjs development/society/world63-family-mobility-checkout.test.mjs development/society/world63-family-mobility.test.mjs
CITY_NATIONAL=1 node tools/world63-family-mobility-checkout-browser.mjs
CITY_NATIONAL=1 MINIFLARE_MODULE=/path/to/miniflare/dist/src/index.js FAMILY_D1_FIXTURE=/path/to/1007/tools/world63-family-mobility-d1-fixture.mjs node tools/world63-family-mobility-checkout-d1.mjs
```

已合入 #1007 时可省略 FAMILY_D1_FIXTURE。浏览器脚本需要 Playwright 与 Chromium。测试里的授权、月度凭证和步行初始锚点均为隔离输入。SQLite 验证迁户、冻结和结算瞬间余额改变的回滚、两人竞争、重放及真实车行转售。Workerd D1 两个账户四个请求仅一笔扣款、一张成交凭证、一辆登记车。Chromium 320×640、640×320、1280×820 核对替代交通、报价变化、断线重试、刷新与同车同位。测试没有接入正式玩家资产或签发真实家庭收入。

复用 #997 的 `familyLookupSchema`，在同一版本同时检查实际交车位和受权的家庭停车位。二手车另按原牌与车号查重。仅在测试库建候选索引，未改正式库。原生回归普通及全国各 7/7。400 条远处无身份索引记录不阻塞成交，另一连接在报价后占用将来的家庭车位会使订单失效，腾空后同一订单才成交。Workerd D1 两人四次确认仍只产生一笔车款与一份实车产权。

## 全国车行与停车覆盖

报价上限为 64 条，容纳原车行 50 款私家车型和最多 12 条二手货源。按每条同时核对交车位、后续车位，最多 128 个候选位置，保留原附近占用查询、车位冲突及预算保护。超限整批拒绝，不截断选择。车辆无合法交车位时不报价。

familyStreetSpaces(world,{city,model,i,j,rings}) 从已核实住所或活动街区坐标出发，在原地图逐圈查找标线车位，默认三圈、最多十二圈，按需停止。对取整后的坐标重复核对车体、门和合法停车键。每项 verified 固定为 false，仍需停车持有方核实使用权、时限、占用、步行路径和费用。不会将车辆移至建议位置。

复验 CITY_NATIONAL=1 node development/society/world63-family-mobility-dealers.test.mjs 。63 城各一份独立原生 SQLite 快照，沿用同一测试付款人、原车行、原地图、隔离预算及后续车位权利输入。逐城核对全目录、一次扣款、重复确认、原编号、城市发牌及合法停回。50 款共 3,150 个地点车型组合，3,100 个通过静态交车几何核验，月台旅居车在 50 城无适用交车位。仅有几何证据的车位不得通过购车资格核验。测试没有开通真实车位、发车或调整任何正式资产。

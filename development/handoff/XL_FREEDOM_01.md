# XL-FREEDOM-01 · 开放世界自由度升级

## 最新范围
小鲨本人不开发建筑、装修及相关迁居；BUILD 或其他协作者的既有授权与任务不受此限制。其余仍按用户授权，在 2026-12-17 15:18:27 UTC+8 前作隔离接续。不部署、不改 main、不读写生产。

## 第一批工作
- **FREEDOM-SHARK**：P0 · 世界事件和多维人际关系。
- **FREEDOM-GEO**：P1 · 农村生态与空间基础。
- **FREEDOM-CITY**：P1 · 现有公共服务及乡村道路可达性。
- **FREEDOM-MACRO**：P1 · 就业与社会行为信号。
- **FREEDOM-LIFE**：P0 · 摆摊、定价、通用商品与生活操作。
- **FREEDOM-VISUAL**：P1 · 桌面及触屏长帧证据校验。
- **FREEDOM-BUILD**：P0 · BUILD 原队负责建筑与装修；小鲨本人不开发。

五个域和 SHARK 关系分工作为本对话内部子代理运行；不是给六个原 Codex 对话直送。原 BUILD 的会话、任务及 PR #27 保留。这里没有向其原会话直送新指令，也不要求该队停工。

## GitHub 真正基线
- `main`：`a65156bfede0091e05b51e3702840f480e6bfce8`
- `handoff/six-teams-v1`：`0f959635d5f477fb32c80e5ae1ec219e3a819835`
- `integration/xl-01`：`dc73b569e202a1ab5934df95b702a7da2d788714`
- `traffic-junctions-63`：`29443bf41dfeb875bdc73ddce055bd716cdcbde9`
- `team/shark-v1`：`9668cc4c329a16e5cc03f81a17854769d046e0cc`
- `team/geo-v1`：`13986b3fa837749e67aa4e1a710dc796194947af`
- `team/city-v1`：`8c26a95193e398327c51acca2991e62ae5a6af22`
- `team/macro-v1`：`abb97fa90f8c5513f6568e8b5de38eb47334407c`
- `team/life-v1`：`612d8cbc67720d20cc1033e23012ce67a230537a`
- `team/visual-v1`：`247e2a9b0bd96a54fa55559547e9d6f009857da6`
- `team/build-v1`：`b8601c78b28e096b90893395c593105b9421f15a`

主分支部署痕迹与候选功能分开。候选 #21–#27 和历史有效 PR 未一锅合并。保留模块所有权，先做有证据的独立改动。原始大项保留在 XL-FREEDOM-01 用户指令；本表是首批领取，不是缩减范围。

## 首批实际隔离交付
- **GEO**：[9ba9a7e](https://github.com/gulingfeng365/xile-shop/commit/9ba9a7e7946030e41d7529de86411d25fdd80d89)。实际 GEO Space/296 区候选生态回归10/10，不推断地块、保护区与物种。
- **CITY**：[50fc809](https://github.com/gulingfeng365/xile-shop/commit/50fc80993b2c2e2c3d181eb863646fb749df1d50)。全国候选道路覆盖5/5，学/医/公交无候选路的聚居点468/1/1，容量仍未知；未改建筑。
- **LIFE**：[8f284a6](https://github.com/gulingfeng365/xile-shop/commit/8f284a6b4724d1aa30271f6276f34b7ccb6c2288)。独立摆摊回归5/5，125成交、实测库存和余额、重复回执、冻结回滚；旧库存仅有三类，未扩商品。
- **VISUAL**：[be2fa39](https://github.com/gulingfeng365/xile-shop/commit/be2fa3996f27d31024bcdf3ea0fd44ae8124f698)。实际192条原样本与否证3项测试；桌面手机仿真的p95均变差，禁止据此宣称已优化。
- **MACRO**：[6774ac9](https://github.com/gulingfeng365/xile-shop/commit/6774ac9e1362d7f62d8fecf9c5ec81336554ca38)。粗粒度就业信号3项原机回归已计入SHARK总数，只读同期间观测聚合。
- **SHARK**：[6774ac9](https://github.com/gulingfeng365/xile-shop/commit/6774ac9e1362d7f62d8fecf9c5ec81336554ca38)。真实隔离 HTTP、关系、世界事件与既有回归合计43/43；只在显式沙盒开关捕获，暂不归档和公开。

[SHARK 草稿 PR #28](https://github.com/gulingfeng365/xile-shop/pull/28) 指向 `integration/xl-01`，依赖 #21。其余成果保留各队的可审查候选分支；未合并或部署。长时间接续时，先集中验证 LIFE 市集与世界事件接口，再考虑有权威数据支撑的消费者接入。使用原隔离预览生命周期管理，不运行重复完整世界实例。

## 第一批跨队联调回执

[独立联调分支](https://github.com/gulingfeng365/xile-shop/commit/1de1f4089a9ca1641b155fc56e118357bb010935) 把 LIFE 的价格扩展接到 SHARK 事件流。现有隔离 SQLite 里，摊位 125 联邦币能正常成交：库存少一件、余额扣一次，买方收到一次私有事件，卖方或第三人不读取买方私人事件；重新提交不重复扣款或产生第二事件。联合测试 17/17，包含既有全国场景回归，测试集合与首批部分重合。保留原 #23 和 #28；不改 integration/xl-01 的现行目标提交。不部署。下一步优先解决有界事件归档、消费方游标和读取授权；待可重放／回滚证据齐全再进集成评审。

## 隔离事件归档回执

[归档候选 `0a5b40b`](https://github.com/gulingfeng365/xile-shop/commit/0a5b40b82036d4873cbe48694b3238c6b66a59e1) 继承市集事件联调。用同一 SQLite 事务搬移热事件和保存归档游标，失败时两者同步回滚。私有视图一次读取历史和热数据，分页不重复；重开后原购买重放不再扣钱；两连接只归档一次。联合隔离 12/12。归档仅沙盒工具，未接网页、生产数据库或常驻调度；事件长期清理规范、消费者处理幂等和带授权的新闻摘要仍待实现。下一阶段从 `integration/xl-freedom-event-archive` 继承，保持 BUILD 原工作不受小鲨暂停影响。

## 05:38 接续 · 私有市场消费者

[候选 `96a8ec7`](https://github.com/gulingfeng365/xile-shop/commit/96a8ec7ccdb837a8c06aaa69cc51a868aef8f961)：从热事件和历史归档统一读取、按连续游标计算匿名购买量与金额，汇总与游标同一事务保存。并发重跑只统计一次；失败不移动游标；归档断档明确拒绝；程序不扣款也不发布价格。跨归档/市集联合 16/16（含四项新消费者测试）。不对外暴露明细，不写生产。仅沙盒；尚未接 MACRO 全国权威输入、消费者可授权部署或新闻公开。后续从 `integration/xl-freedom-market-signals` 继承，优先联调读侧宏观消费者；缺真实供方时用可重放的合成夹具并保留候选标记。

## 05:58 接续 · 市场汇总一致性

[候选 `cb49d45`](https://github.com/gulingfeng365/xile-shop/commit/cb49d45193324b119b42df3342cfe6bb41081a80) 修复旧汇总格式看似有效、各行业合计却与总额不符时继续累加的问题，并拒绝晚于当前权威世界时间的归档事件。两个新增隔离回归，相关套件 6/6；不写缺损快照、不移动游标、恢复到一致状态后可继续。已逐字核对远端两份源码。仍是沙盒私有汇总；未向 MACRO 输出，也不改生产。下一项：用已固定的 MACRO 候选验证只读、带覆盖范围的跨系统诊断，不将沙盒交易当成全国经济数据。

## 06:18 接续 · MACRO 市场覆盖诊断

[候选 `89b3ec4`](https://github.com/gulingfeng365/xile-shop/commit/89b3ec485d4b3a7eeb3e7b2aa30b5addf684d2fa) 只读返回沙盒事件消费进度，区分未运行、追赶中、已追平但无购买、已追平有购买；不会向宏观模块传入交易数、金额或个体标识。不将累计事件当作月度或全国样本。隔离回归 8/8，另外用真实 MACRO @`abb97fa90f8c5513f6568e8b5de38eb47334407c` 的 `nationalSummary(createNationalState({startPeriod:'2026-01'}))` 与实际 Society 购买完成一次同钟验证，未并入对方代码。匹配只在来源使用同一权威采样时成立，时钟推进或修订时不出诊断。无生产和 UI。下一阶段优先转做玩家可见的 LIFE 小闭环（可用商品来源或身份关系），而非继续扩充宏观诊断。

## 06:38 接续 · 背包自由挂单

[候选 `d1b8659`](https://github.com/gulingfeng365/xile-shop/commit/d1b865900a0ba7464cf040b1651f69b954cf8e6f)（`integration/xl-freedom-direct-resale`）：原直挂单在界面和后端都卡在 100 联邦币；统一改为可精确记账的正整数，仍只出售已有库存，保留旧挂单、摊位和银行模式。隔离回归 4/4，实测两账户 125 元成交、转移一件、退款类失败不扣买家余额（卖家冻结）、撤价拒绝、重复请求只结算一次；源文件与 GitHub 一致。网页字段已改并过语法检查，未完成真实桌面和移动端走查；直挂单成交尚未消费到世界事件。未合并、未部署。下一步补可重复的入口浏览器用例，或继续接直挂单确认事件。

## 06:58 接续 · 转售实际成交进入世界事件

[候选 `6e3c002`](https://github.com/gulingfeng365/xile-shop/commit/6e3c0023b55887f5df1cb3b1efc294d746cd2301)：从现有两账户成交事务生成买方私有 `resale.purchased`；冻结失败无事件、重放不重复。旧零售指标只统计商店和实体摊位，处理游标通过转售记录但不计入零售金额。隔离联合 17/17；远端源码逐字核对。另已保存双会话桌面及移动视口测试 `CITY_NATIONAL=1 node tools/with-society-preview.mjs python tools/test-direct-resale.py`，静态解析通过；本轮Chromium包装器找不到可执行程序、Playwright 官方安装返回 HTTP 403，未产生浏览器验收或截图，托管预览已退出。后续等待可用浏览器执行该项，先继续不依赖它的社会玩法。未部署。

## 07:18 接续 · 街坊实际受助后的关系记忆

[候选 `b2abf92`](https://github.com/gulingfeng365/xile-shop/commit/b2abf926501a24ed22c3712cacfe10880f7710ed)（`integration/xl-freedom-neighbor-memory`）：现有帮街坊事务成功后才生成私有事件，以现有街坊编号和账户主体记录 NPC→协助者单向熟悉、好感与信任；不虚增履约或尊敬。行动、事件和关系在同一事务，履历顺序和幂等沿用已有回执；注入保存失败、过期请求都不改变状态。关系内部字段不进入网页响应。关系/事件隔离 9/9，远端文件已核对。未把这些数值合并到独立短信记忆、替代旧交情或改写 NPC 的行为，未部署；下一项可在当前分支用受助记忆影响一个原有寻求帮助的决策，保留体力、工作和预算约束。

## 07:38 接续 · 街坊回请

[候选 `3ebf06b`](https://github.com/gulingfeng365/xile-shop/commit/3ebf06b5bafbf14c60cabd56180332f6c0578117)：老交情不足时，确实帮过的 NPC 仍可能回请吃饭一次。在原熟人面板显示合适的行动；依然检查当前工作、双方体力、NPC 余钱及本地商铺库存，不放宽介绍家人或带班权限。不公开关系底层分数。隔离 8/8：实测没帮过会拒绝、NPC 累会先休息、回请从真实余额支出 18，重放不重复支出，记忆已回报则不再触发。网页只做语法校验，未跑浏览器、未部署。后续可验证其它既有日常动作能否推广到同一事件链；勿移除体力或预算约束。

## 07:58 接续 · 街坊送餐留痕与旧存档体力

[候选 `fa39f6b`](https://github.com/gulingfeng365/xile-shop/commit/fa39f6b7ecafd22804cdf3eed45d1bc93ec70cb8)：已有送餐在实际消耗一份库存后写入私有 `neighbor.mealShared`，不会生成邻里人情债、覆盖此前受助记忆或泄露给其他账户。修复旧街坊没有体力字段时把未初始化错判为需要休息：采用现有模拟的初始体力 75，实际为 0 仍拒绝，成功后实际扣 10。隔离 9/9，含入库失败回滚、重放不重复、旧体力字段缺失与数据可见性；远端三份文件与测试源码完全一致。未合并、未部署。下一阶段转向独立的日历/承诺或其他现有生活链路，避免继续只改一个街坊动作。

## 08:18 接续 · 把已有街坊约定列进通讯录

[候选 `8d74224`](https://github.com/gulingfeng365/xile-shop/commit/8d742240cdaccb72fb2fd5a8e455f9a3742f2ab0)（`integration/xl-freedom-reunion-agenda`）：在现有街坊通讯录列出自己的实际赴约记录，按权威世界时间显示尚未到点或可赴约，沿用既有找人入口；仍需本人找到街坊完成互动，其余账户不可见。没有新增时间源、虚填日程或自动赴约。银杏路真实模型流程回归 2/2（含到点前 1 毫秒、到点、实际到场后清除），全国模式既有事件回归 9/9。全国模式中旧银杏路固定坐标夹具在未改基线同样走不到示例街坊，不能据此宣称全国赴约链已验；页面语法通过、未跑浏览器，无生产改动。另将父任务陈旧的建筑暂停摘要对齐用户澄清，BUILD 状态和 PR 不变。

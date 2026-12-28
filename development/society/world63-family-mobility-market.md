# 正式类型 NPC 车辆交易接入

本模块为 #29、#32 候选。服务器持有方才可调用，没有自动迁移、新钱包、资金补发、自动发照或代替审批。先接 #1356、#1359 与既有经济主体、车行和停车索引。在经过批准的原库中评审 familyMarketSchema。prepareFamilyNpcBank 和 prepareFamilyNpcWalk 仅返回候选语句数组，各语句为 [sql,...bind]，须由持有方审核后以单个 D1 batch 原子安装，不得拆开执行。不会在导入或首访运行。银行扩展逐字比对 #929 三个原门禁。移动扩展只支持已核原始 SHA 的场景门禁。任何更新版本必须由原持有方重新合成并复测。已装日常、面包房或其他门禁时不能直接覆盖。

服务端流程如下。

1. 从当前统一身份、家庭和已核准库存取得实际需求。approveFamilyPurchase 只接受已审核的明确决定，含家庭修订、车价上限、个人支付授权、生活预留、车位、使用成本、需要的行程与替代交通、已结期间及车行库存凭据。原始签发与撤回经[服务端事件通道](world63-family-mobility-service.md)提交。撤回使用 withdrawFamilyOrder 比对当前本人、代次、家庭和原单。保留的 cancelFamilyPurchase 仅限市场持有方直接作废原凭据。不能由请求体设置审批、actor、价格、余额或坐标。
2. readMarketSelection 从原库交叉核对同户原车籍，原始 bank_accounts 存款及归属，已关账的 28 至 31 游戏日期间中原社会账本可识别的工资、NPC 原工资凭据、驾驶许可及免费或已结算的合法标线车位。按现有 household mobility 规则选择。家庭其他人资金不转给本人。不把贷款、模型或出售收入当工资。未审核收入和费用、家庭变动、没有真实车位或现有出行方式已满足需求且成本更低时不得发车。收费位的使用和扣款规则见[市政停车结算](world63-family-mobility-parking.md)。
3. advanceNpcBuyer 沿已有同代移动头按原步速、地图阻挡与实际时间步行或保持原地。原位不存在时停止，不能初始化。stageNpcPurchase 先完成月账与权属核验。到达原交车处才用最新原移动凭证 confirm。相同决定的并发与断网重试只读原单。每次使用当前处理时钟、原地图及真实邻车。不能以测试时间或路径直接接入正式库。
4. 交易复用 fleetAct、原车牌计数和实车车位。原 typed 经济主体账本与更新门禁仅增精确车辆分支，保留工资和租房规则。授权、原社会回执、扣款、分账、车籍、唯一库存、同户需求与车位消耗同事务提交。无匿名玩家替身。既有玩家和 NPC 交叉验重。售后先按原车位置接续，登记不等于已上图。

复验 CITY_NATIONAL=1 FAMILY_NPC_ALL_CITIES=1 MINIFLARE_MODULE=/path/to/miniflare/dist/src/index.js node development/society/world63-family-mobility-npc-purchase.test.mjs 。使用各城市独立原生快照、原人口序号、隔离初始位置、雇主资金、工资审批和许可。保留原约束，不代表正式有人到店。回退关新批次和新单，未结合同必须保留偿付入口，保全原账本、车位、有效资产和全部凭据。已有交易时禁止直接撤销数据库门禁。

# 车行与到期款的全国调度

供 #29、#32 服务端集成。无定时器、公开入口、数据库自动安装或额外时钟。接入按共享世界现有活动与经济推进的授权执行。

- 在原会话、地图、驾驶和 #929 数据结构上复核 `familyDriveSchema`、`familyTrafficSchema` 的行驶位置索引、车籍和已批准市场结构。授权任务及当前分期的索引投影已合入最新 `prepareFamilyNpcBank`。既有触发器版本不符时停止，交由持有方合并。勿叠跑父 PR 的版本。
- 持有方用 `createFamilyDispatch({manifestId},familyDispatchAuthority)` 绑定当前清单。现有运动处理调用 `step(env,{kind:'buyer'})`，经济处理调用 `step(env,{kind:'payment'})`，也可传服务端分片城市序号 0 至 62。每次按全国或城市索引取一件已到期工作。购车步进需运动处理持续调用。没有获批的原位置、现成路径或足够的调用频率，任务只能等候，绝不补走距离。
- 只读 `readFormalSceneTopology` 取两次同一版本的道路、施工、地块与机构门面，复用原发布校验。无位置授权能力。离线原库统计同样需要原版本地图和已审核的构建配置。均不可借用玩家位置。车辆出现数据只能阻止占位，不能证明权属或到场。
- 工作表只保存原申请或借据引用。实际交易前重读原时钟，付款或购买后原表触发器同步移除或排入下期。15 秒的并发领取超时只用于故障恢复，不延长移动回执。暂停时不领取，过期申请自动出队。核验失败的购车等待 2.5 秒，待核验欠款等待一个游戏分钟。购买仍受原资产回执、库存、车牌、驾驶许可、车位和家庭版本约束。回退停止入口，保留未结清款、车辆、回执和任务，继续由统一组处理已签约还款。

隔离复验可用 `CITY_NATIONAL=1 node development/society/world63-family-mobility-dispatch.test.mjs`，设置 `MINIFLARE_MODULE` 后包括 D1。逐城执行 `CITY_NATIONAL=1 FAMILY_NPC_ALL_CITIES=1 node --test-name-pattern='63 cities' development/society/world63-family-mobility-npc-purchase.test.mjs`。63 次独立原库场景用于覆盖地理差异，不能计入生产保有量。

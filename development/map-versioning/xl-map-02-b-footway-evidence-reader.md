# B36 — B31–35 当前原source只读查询
本模块 `createOriginalFootwayEvidenceReader(world,{reviewer,index,registryPin,readCurrentPins,readPointEvidence,readContinuityEvidence})` 原B31 reviewer/A32 source owner注入、原296区shard，B32原888 mode durable摘要与B33–35持久原source证据，按需读既有原checkpoint。不会复制地图、创建新路线或向原运行入口写入。
* `districtStatus({districtId,mode,expectedSourcePin})` 支持near/distant/vertical，返回原历史source receipt summary only（当前source pin须仍完全相同），非实地通行状态。
* `query({districtId,id,axis,side,run,mode,expectedSourcePin})` 必须精确原门、同侧、原目标run；mode near/distant/vertical、surviving-subrun 或 F29。只验证真正已记录的原来源，未查证任意门或超出既有原run则拒。对原source pin和原district checkpoint摘要、B31原精确query/path，B32原逐层source chain、B33原trim结果、B34原标线接驳、B35现有blocked候选回执逐项复验。旧完整7+上游44未知保留，独立存续6不补全旧线路；F29两条原独立4m native run不连接中间缺区间，另2缺A原门pin。
* `pointEvidence` 和 `runEvidence` 与 `survivingSubrunEvidence` 各自独立，顶层 path 总为null。原未完整run仍可能展示原门→单点旧证据（不是完整步行）。`visualReview` 只能是blocked source candidate annotation、navigationEligible:false，与原静态证据分开，不返回候选路线。这不会给G选择/付款、动态交通、正式通行、权益或发布授权。
* 当前A index/registry/shard均严格匹配；篡改、陈旧、其他区域/门/区间等 fail closed。源档案仍归原owner，实际公共源查询按需读取。
实际测试 A32 archive + B31/B32 原checkpoint：296×3原摘要、四原普通exact source、全七原gap及六独立subrun、上游未知例与F29四原查询，陈旧pin、假原门/区间路径篡改拒。原正式记录未改。

B40: 可选注入 `readAdditionalEvidence(districtId)` 读取B38原每区完整source checkpoint，支持 `additional-horizontal`、`additional-vertical` 两个独立mode。固定原B38持久296区summary/两分卷当前pin、原区receipt，精确匹配选中原门、轴、side、run 与原B31/B32 source verifier。全部592 source mode、426原点/425原native链实测，166纵没有额外独立原登记门（仅districtStatus提供此原因），另1原点未证完整run；不能回用旧代表门/横门填补。原888旧mode和旧unknown保持原独立查询。原source几何和实际通行、建设、支付权利不混合。

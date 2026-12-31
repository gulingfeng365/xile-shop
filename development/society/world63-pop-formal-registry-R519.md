# World63 正式人口：R519 既有正式记录与 2,500 万生成基础人口 (v1)

## 证据和范围
Cloudflare R519 实际正式 Worker528 版本 081beb24-c539-45bb-808d-aab3f2db0484 / Git 235e0abe15ffd14ad891fb76d7d0e9384e46fc61。只读查询正式 `XILE_DB`（与 POP_NATIONAL_DB 不同物理库）所得正式 society_world version 3591, format2, epoch national-initial-world.formal.v2：819 家 firms，4095 条 npc 经济槽位，14 条 people 存档；10 条 people 有文本 CID/整数代际；4095 NPC 均无 CID、generation、districtId。未读取或输出玩家个人明细、未迁移数据、未触及合成国模。
既有 `occupation`、`occupation-city` 中 25M 是地图人口统计/模型分布，经济 NPC 具有现实运行的资金/活动/企业槽位，但并非完整正式民事登记、岗位签到人口。禁止把两类相加；禁止把合成试点工资、资产、ID、年龄、教育等作为正式数据。
 
## v1 已实现（只读）
- 正式原认证入口 `GET /api/world/world63/society?feed=occupation-formal`，可附 `firm=0&role=0` 获本人资格引用。UID/CID/generation（含重复检查）、版本、正式 epoch、企业双向岗位记录、企业合法性共同判决；不新增岗位或工资。展示真实登记记录量、已核证民事 ID、双向已录用角色、未核证、NPC 经济槽位等不同口径；企业 owner 仅是已存引用类型，非资产权属证明。未知全国正式居民/真实就业/到岗和居住地仍为 null。GET only，原 apply 动作为唯一实际资格与业务权威。
- `GET ...?feed=occupation-population-index` 返回固定 2,500 万生成基础人口的 296 区索引、地区区间和现行正式 aggregate labour ledger；`district=YD-XL-XLC-YX` 查询一个区，`resident=1`（至25000000）查一个稳定编号。
- 冻结 R519 地图数据 296区/63市/2500万，按区 ID 稳定字典序生成不重叠区间；出生基准编号不会因就业、迁居、家庭变更而改变。编号键含正式 epoch，防重置冲突。基准行业岗位数量完全保留，互素置换均匀分布、现有五个职业基准权重只给初始模型个人角色。剩余人保持 unclassified。家庭分组按 3/2/4/1/5 循环、最后组截断，不创设亲缘/住址/资产。所有初始分配公开注明生成模型，不冒充已核证的当前个人职业、生活、住址；当前状态未获正式事件为 null；现行正式地区劳动力总量单列。这 2500 万是可实时寻址的稳定身份引用，不是已有2500万条实名账户，也不批量构造或保存2500万对象。
- 全国查询仅296区×12行业；单独个人编号二分搜索 O(log296)，互素映射无对象存储。未来正式生成身份覆盖独立于真实持久记录 API，不需要25M每秒寻路。冻结基准如与新版地图市场不一致，聚合数据不可用而非重新分配既有编号。
- 旧 NPC CID proposal 只从正式 epoch/稳定经济行索引 SHA256 候选生成；已有 CID 永不覆盖，已有代际原样保留；没有代际需要独立连续性/首次生命证明，不默认1；重复和非普通 civic-32 拒绝。仍只 proposal，0 writes、canApply=false。

## 正式化后续阶段：需要明确授权的写入
1. **冻结关联映射**：在正式版本及 D1 备份下生成干跑对照，只使用真实现有 people UID/CID、经济 NPC 索引、当前 epoch/版本/行 revision 与实际身份历史。NPC 缺 CID 或来源不明待确认；不使用合成 POP_NATIONAL_DB 身份。保持1个 source key、1个稳定编号、1个 CID（旧CID保留），真实人/经济NPC只有在同一人口基准登记证明后才能占用一个编号；没有证据保持未映射，不加人口、不任意挑号，不自动把职业地当居住地。
2. **持久注册适配**（待审批）：新增 additive ledger，唯一键 (epoch, ordinal), (epoch, source-kind, source-key), (epoch, cid)，以及 source version、CID、代际、适配版本、迁移批次与 proof。服务器 CAS 检查 epoch+version+row revision；重复 request ID 幂等，无覆盖，不修改旧钱包/资产/账号权限/存档。分区批次逐页扫描、预期数与 SHA receipt 对账；运行前后以只读统计校验守恒，重复人隔离，不全量创建25M行。
3. **按需物化**：玩家接触/搬家/就业/家庭/照料等正式业务从稳定编号读生成基础（不递归生成全区），有合法来源的状态写入本人的 versioned overlay。生成记录和已物化记录是同一ID的覆盖，不加人口；同一CID/代际不允许出现两个活动岗位或家庭户籍主记录。真实已有角色必须保存原 UID、CID、代际；源缺位需要复验，不虚构姓名/资格/资产。正式失业/就业、登记/出生、迁居与家庭变动必须有唯一事件和守恒前置；暂时禁止永久死亡。
4. **人口/职业生活**：以地区分片与离散事件推进，岗位、学校、家庭阶段、住址、活动时间等只由对应正式业务/合法生成规则改变；街上只对附近有出行任务的个体展开实时移动。记录 current occupancy、上次模拟 epoch/time 与 next due task，不把未物化者假装有实际坐标或工资；日常模拟设计规则、人口变更/迁移与正式资产操作分别获批准。审查集体事件的守恒、聚合分片检查点、重放幂等、缺失/未知再审。
5. **切换验证/回退**：先验证干跑报告的 duplicate CID/ordinal/source、映射前后总人口、正式岗位冲突和余额/资产/权限零差异。在用户明确批准的少量样本和专用测试身份中验证，之后逐片批准开启。代码可独立回退至 R519 + 只读统计；正式迁移每批保留精确 version、备份、幂等 receipt；撤销只删除无下游依赖的新增映射行，若已参与真实业务则禁止自动回退资产/存档，须专项人工处理。任何正式建表/绑定迁移、生产 CID 补写、正式新身份、真实工作/资格/工资/账户/资产、世界时间等写操作仍需授权，不能因为本只读 API 或生成索引上线而自动执行。


## 源码窄接入及验收凭证
- R519 源：world63-auth-entry.mjs 唯一现有 city feed 分支前加入两个正式 GET；world63-owner-entry.mjs 同一 method/单feed guard 扩展。没有新 Worker wildcard 或独立试点入口。
- site/city2d-occupation-panel.js 唯一 cityDetail 调用后，在 officialOnly 下挂新模块 city2d-formal-population-panel.js；build-city2d-worker.py 仅在现有 assets loop 和 pilot manifest 前独立增加该静态项。共同的 city2d-society.js 缓存键 v2→v3 留唯一正式发布者统一改，避免覆盖市政队的改动。
- 冻结基准 JSON SHA256 44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6。25M完整区间，296区、63市，888个跨区边界/远端编号样本稳定；原11791445基准行业就业严格守恒，正式现行劳动力变动由原aggregate ledger读取。
- Node24 `CITY_NATIONAL=1 node --test development/society/world63-pop-formal-registry.test.mjs development/society/world63-pop-generated-index.test.mjs tools/world63-occupation-ui.test.mjs tools/world63-occupation-city-ui.test.mjs` 实际18/18通过。真实SQLite及原owner router签名cookie、map header、只读限制、重复CID/同岗/闭店、epoch竞争、旧身份保留、正式分区人口守恒、既有UI回归。正式事件投影合同仅纯读，未接入任何正式资料写入。
- 浏览器 fixture tools/world63-formal-population-panel.browser.py 已保存，未通过实际浏览器：环境 chromium 可执行脚本存在，但其真正二进制缺失；恢复 Playwright headless 下载被 CDN 403 拒绝，已停止重复尝试。不得宣称本地浏览器或官网已验收。

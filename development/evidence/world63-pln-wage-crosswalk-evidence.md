# P0-PLN 真实全国历史行政区→现役签图地域映射与基础职业参考（源码、未批准）
本项仅给 #2414 / #2435 提供可复核、可签章的**地域与岗位参考源证据**，不签发任何正式工资、报价、政策行、实际岗位、资金、税率、资产或授权。真实正式 map head/原主管/工资owner未接，当前候选不向普通玩家输出，不运行旧图/隔离游戏。

## 实际复用、不是同名猜测
历史 P0-PLN 输入 `0523f66c4c7d7b49d6604ff8b61d81350c189adb`，当前真实地图 manifest 声明原始索引 `dcf5642eff4f8f3c0ed7d1c6c9c78e564a242533`，原 #1651 签图资源 `9c6c2217750f0dbd2ecf666a394e3f9157e74d86`。三版本实际 Git 文件逐一读取、原文完全相同：
- design/world/regions.json：blob55c96853a7944d40389a8454f7865b5970b4b9a4，SHA256 013eb6e4923e80e6b4c1a35f548cc01bdaf7c7d131a6e73a7da4895f466a41a9；
- administrative-boundaries.geojson：blob76a6775e60b72685b492929bee2d100516d9d8c0，SHA256 9d2ae3ec8246579a7f330f283cbfe0109e26e8bd08c2bf2c0af5fc37a7852a9a；
- spatial-index.json：blob0fc2adaeddefc8eebac34b35ffbd1abc86b8e891，SHA256 483950bd6c82d230d64c42bea9a46fcd6eb4aea1d6a8ee385995794bb6892bf5。
原 dcf 与 #1651 的 ruralDistrictShards 同blob2b0d2b4a392ac406b65ce399e8a44816d5209e47；原 build.mjs 确认实际 nationalIndex 直接读取三原文件，以 createMapManifest 生成每区 adminDigest，再封存进实际签图清单。纯静态 V8 等价 SHA256（标准 abc 向量与真实现役 3.6MB manifest digest 交叉校验）原样复算 createMapManifest 原源码，未启动地图或游戏：源 manifest digest f3650edd84f62293298d85b7b6a5efb2d315c417bad084a09e5a6995775d5044 与实际现役清单完全一致，296/296 区 adminDigest、city、state 都精确一致，405行政共享边。实际签图原文 manifest SHA256 306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27；directory SHA256 a1b4c3f20c7db8ea4c0f5ca9523a349791af9be25c7e887693cec1447ed3e117。真正全国行政区 identity 同时由原确定性行政边界和稳定层级源证明，不把新图建筑面积或门址当旧地理。

最新实际Cloudflare两次 deployment GET 同一 8f6562e3-8c59-43d5-bbec-aa8e61263af8 / 0ccd1c62-f6a0-4659-b8cd-4685f02af8ec 100%，22:36:12 UTC 实际 Worker d44dccdb…、modern runtime bfe1c8b4…、entry 6a05aefb…；map revision xl-map-02-05f56dbbb7a3b6f9ac5af2f9，bundle51d012f3…，release5c8d9e54…。Entry 原文 pin 与历史包逐字吻合，观察只读，不宣称未来版本自动沿用站长授权。此前同时发布变动了entry和部署但地理源同；新部署仍需原实际源重新核实并签署正确范围。

## 全60基础历史岗位的数据源绑定
#2414 exact ref 19c1dc8c… 原公式源码+摘要固定；63/63原 city 输入逐一真实获取和原 Git blob 对比，city lineage 63/63。#1410 calibration/shift-wages/poland/manifest 与原 P0-PLN 任务书全部固定原ref/blob/SHA。#1316 jobs（blob b9d89c93…）/roster（blob039a97c1…）原 12 sector×5 base roles；实际当前 Worker 两个原职业数组 D2/U、目前 modern runtime _4 从已部署原源码精确提取，逐个 sector/role 60/60 ×3 对应原 role title/industry，当前 Worker city native order 126/126（两套63）及 modern runtime 63/63 对应原历史城市索引。提取只保留岗位身份、名称和模型产业归类，不把旧固定工资字段作任何依据。144扩展未核价；企业动态form、真实岗位资格、实际工作地点不凭同名推断。
原 #2414 匿名参考运算再次从实际63城数据、296区和原固定算法纯静态复算，5920产业薪级组合、11,791,445就业、12,678,963模型岗位、原加权中位与原来源一致；不保存逐区/岗位金额，不向普通玩家公开。
 
全国296身份对应×60基础参考角色＝17,760潜在查表键；不是17,760个正式招聘或工资政策。证据中的 approvedRateRows 明确空。#2422原policy每份上限200行仍有效，须真正明确审批政策分批协调；不能据本表自动签任何工资。firm18 的实际#2417原签图门 district-1-6 落在当前YD-XL-02-D01，其已核历史对应地理行政digest27091214bb0a375cd18fcd0cdae3154f77fa3d4e90bb60239aab9affa2eb32a9 / boundary a92d973a7be08c99a2ce68cc90634f7f5010b4cc3f58e3f1148789907372a4d5，对应城市索引1、sector6、base:0店员只作原#2435私有审阅。现已建立真实地域源，仍不证明实际招聘、现有固定岗可让位、实际岗位空缺或正式金额。

## 可签章的私有读取候选
`world63-pln-wage-crosswalk-evidence.json` SHA256 82ee720fa6eea8046f73417671f143ddbb98676d4549744f6bc176ece49ad1f2；296 mapping root775207fab4a734ead4fa2b802738df7cba283953e34c4442f391d6e45a413f43；60 role source root620f969d514897c45a8e37a713adc6565f917f83fb5692b398c610a6890a392a；63 city input root f3da0304198f3b633b70a34dfe4c3c32f7fec805627810f9baa4bc5a8a1f36d3。
V2 不接受调用者提供 approvedCrosswalkKey、批准或撤销 callback。模块本身私有 WeakMap 必须由**另行独立评审、真实站长原 native root/map authority owner** 授权的同一环境/DB对象闭包注册，当前没有安装入口，任何调用（即使拿到模块Symbol、自签key/假回调）均返回 null。原 #2431 同一 private formal-map reader 直接读同DB原geometry provider和实际原map typed receipt；V4原map根证书、实际站长签名、原批准receipt/撤销、当前模块/地图/部署tuple独立回核。没有实际签章根及共同发布主权，不能通过。现役源版本更换不能自动继承历史签图的角色参考授权。

具体未来正式接线最小原权威链（下列新字段/typed receipt 都是未安装的候选契约，绝不是已存在的真实权威或已批准范围）：
1. 原站长登录与真实机构授权来源（XILE_OWNER_UID的原A2，非另域地址/NPC key）；真实原站长根授予仪式、可信root公钥及其scope由原native owner严格绑定当前正式XILE_DB实例、实际站长、真实epoch，持久化`$.formalStationRootAuthorityV1`及原0-delta root receipt和可真实撤销的域；root key不得从caller/DB自证或回调获信。
2. 原 #2431 V4 `$.formalSignedMapAuthorityV2`及其真实Map authority receipt包含原root cert/map key双签。需要实际单独原站长map签章scope decision receipt（ID/hash及真实scope、root签名、撤销），以及原map grant/cert撤销，实际source调用 `readOriginalFormalMapAuthority` 必须返回与真实原private view/当前部署完全一致。跨任何新部署需重新原站长批准，不能靠同地图几何继承。
3. 原私有工资地域跨版本scope：原真实站长另行签 key-grant decision与政策decision（scope签名不包含自身ID/hash），只允许 private-P0-PLN-planning-reference-only、明确districtIds和roleRefs、证据/root/地图/部署/当前真实累计时钟/epoch、明确过期；root签该独立signer证书，原station decision、grant、approval三个实际持久原回执均零资金变更，`$.formalWageGeographyReferenceAuthorityV1` 指向该实际原receipt及祖先。所有原决定、root、grant、approval、map receipt/disjoint domains都需真实原撤销查询与最终重读，必须同原正式DB，不能借用地址/人口/工资支付签章。
4. 当前source只实现私有校验/D1只读候选及明确未来native挂载边界；没有新路由、试点、安装或正式写。将来需由原真正native owner提供真实私有品牌/授权、前述实际签章和原事务receipt，不得为测试添加公开installer、假签章或模拟native callback；旧工资支付/正式报价仍须独立合法雇主/机构、真实政策金额及预算、原金融原子事务。单独站长批准机构代理制度不等于批准某个scope/key/金额。
5. 2027-01-01 UTC 实际最新部署 2a33e0fd-e0df-46c0-9898-9db3ff9a5b39 / c7b6900d-c484-4d2e-99c6-6efce511e322。真实正式 XILE_DB 与原DB一致；正式binding仅原站长UID及其他独立scope身份/地址签章等，无实际跨版本工资root/crosswalk签章。实际D1两次精确只读同v8007，三个typed head均NULL，原相关authority domains回执0，readiness SELECT EXPLAIN18/45，6次写0。11个现有authority/revocation表是其他domain专属，不借权。V2`inspectOriginalWageCrosswalkAuthorityReadiness`只返回聚合存在性和明确authorizesReferenceRead=false，不泄露原root/receipt/actor。
6. 公开/仓库审阅artifact移除匿名模型内部anchor数字，不输出私有pay值；原参考source及计算摘要SHA与模型计数保留，技术地域与角色根未变、新artifact SHA需要未来站长重新明确绑定，不存在旧正式签章可撤销。

`tools/verify-world63-pln-wage-crosswalk.mjs` static replay checks exact original source files, imported manifest algorithm bytes/pins, current manifest/directory, 63 city raw sources, original roles/roster/algorithm and actual native modules/role offsets/city order, all296 output. Actual V8 source static and pure original algorithm full admin recompute completed; Node tool not run in this turn. Existing formal D1 SELECT EXPLAIN head91/receipt21, current map head NULL, 0 writes. No formal exposure, signing, DDL, approved rows, quote or payment.

**最短下一步**：站长可审阅已经实证的全国地域根和岗位参考根，决定真实私有规划参考授权范围；由实际原主管真实签奏/提供授权密钥、现役签图原权威（#2431/#2437）与独立工资政策原事务接线，核当前正式业务岗位、金额、实际雇主独立权限/资金；本证据不是正式授权、更不是自动招聘或发薪。

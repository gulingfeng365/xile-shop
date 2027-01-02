# R1260 原正式签图 owner 接合交接（只读，不签名、不启用）
 
## 结论
 
原真实公开地图与完整行政地理索引已可用于源级核对，但**不等于正式权利/工资签图**。现役官网 R1260 的正式 D1 只读聚合显示 `society_world.body.formalSignedMapAuthorityV2` 有效头 0、`original-official-signed-map-release-v2` 发行回执 0、`original-signed-map-revocation-v1` 撤销回执 0。D1 changes=0 / changed_db=false；未读取或输出私人身份、工资、坐标、候选审批密钥或回执正文。这不是空权利的批准，更不允许补造回执。
 
实际现役 entry、runtime、worker 完整 SHA 见机器证据。R1260 仍有前述公开签图 revision/manifest/bundle/directory/release 元组，但原 #2431 旧 native owner 固定 entry pin 与现役 R1260 不一致。#2431 最终原 V3 的 `prepare()` 只产生未启用私有候选，没有执行批次或真实 consume：共同 release writer lock 未存在，真实 A2 站长会话和单独签图授权验签配置未核，现役发布仍不可单凭旧源码或公开 bundle 赋权。新运行时若因 #2591/#2596/#2606 或其他发布变化，必须在正式候选最终字节再次核实模块/部署/绑定 pin，并由原 native owner 再行授权，不沿用旧 source callback 或旧签名。
 
## 精确复用契约（不另建地图/权限/工资账本）
 
复用 #2431 的 `world63-original-formal-map-authority-r1254.mjs` 最后源（机器证据固定真实 Git blob/ref），保留原 `society_world` head、原 `society_receipts` 及原 formal writer。
 
1. 原公开签图 owner 的 `readActive`、实际签图资源、manifest/directory、真实当前部署和模块各完整 SHA、正式 D1 绑定、原 #32 发布独占和候选复核是**几何及来源**证，不是站长授权。
2. 真实站长通过原 A2 身份及原有效 session，针对实际已审核部署、固定 formal database hash、真实 epoch/version/elapsed head、准确 map tuple、directory SHA、现役 entry/runtime/worker SHA、original release approval ID/hash、predecessor receipt/hash、真实及游戏经过时间 expiry 作明确授权。原 #2431 签名域为 `formal-official-map-station-authorization-v2`、真实站长 Ed25519 公钥验签。当前没有 verified signer 或正式回执；不把布尔字段当已签授权。
3. 只有真实发布者和正式 writer 的共同排他协议存在、原 owner 原 session / expiry / exact D1 world raw CAS 同 transaction 可核、原世界所有合法写入保留 typed head、原 receipt 唯一防重以及旧授权撤销/继承可核后，才可以按另行批准发行原 `society_receipts` 零资金 delta 的 typed `original-official-signed-map-release-v2` / `formalSignedMapRelease`，并将准确 receipt ID/hash、epoch/version/elapsed、原 mapRevision/manifestHash/bundleHash/releaseId、真实/经过时间 expiry 安装到原 `formalSignedMapAuthorityV2`。没有此真实 native caller/lock 不执行。撤销复用原 typed revocation，保历史，不删原记录或回滚地图位置。
4. 原私有读接口 `readOriginalFormalMapAuthority` 只有真实当前原签图 owner、同 D1/资产、原授权、typed head、严格 canonical receipt hash、expiry、无撤销与同 head 最终复读都满足时才产生 `original-current-formal-signed-map-authority-v2`。其他组只通过该原正式接口消费，不复制假回执、公开 endpoint 或通用授权。
 
## #2602 296 区真实源同源证的合法用途
 
实际 Git 精确 gzip 独立解码：96869 bytes、SHA256 7eadc13fc4034a74ed7d017bf42c4abb92d172fa7d4f273b71b2877d0c301807；压缩 26002 bytes、SHA256 16f1628c73508fb400bce416f0aa16c7a68250f90fb2f5067b541c63c874e82a；296 rows，原 63 市/12 州，不靠地点同名；该原证自身明确 mapping authority receipt、actual policy、actual quote 均 null，任何授权 false。其精确原行政源、原历史地区索引和原当前完整 pin/原 admin digest 可用于之后**原 owner**核对跨区域参考映射，不能直接作为实际地区法律/工作地点权限、工资档次、空缺、预算、正式报价或到岗。
 
原 #2422 private wage receipt owner 使用原 `formalSignedMapAuthorityV2` head、原 receipt actor/id/hash、exact native site map tuple、原正式资格和同 world CAS。原 #2428 institution/quote/vacancy owner 同样要求原 typed receipt、防撤销、真实 map/epoch/expiry以及原真实当前工位、occupancy/legacy window/报价/资格/机构授权；#2602 的静态映射只能作为它们下一步同位证的一项输入。机器证据固定三个实际消费者源 Git blob/ref；工资新旧规则及原合法历史不改。本交接不授任何岗位、合同、时薪、政府雇主、资金保留或发薪权。若后续实际新签图批准，原 owner 还须精确核受影响地区的相同源 lineage 和实际工作门/位置，而不自动把历史同 ID 当现役映射。
 
## 与 #2582 位置安全发布门的独立并行条件
 
原地图权利 typed receipt 和原全位置 owner continuity 是两个**独立**条件，任何一方不得替代另一方。#2597 实际仅聚合观察，完整原位置库存/真实 owner proof 尚未完成；#2591/#2596/#2606 是原 native owner 源级定位修，不能冒充真正原合法位置全部兼容、正式地图切换或 formal signed map authorization。原 map publisher必须真实保证连续原位置保存与合法回退，不冻结人物、不设置手动同步按钮、不从空现代父记录推出生点。正式发布须同时通过原 #2582 守卫、真实独占发布+回退证、原 typed authority 与原工资/地区 owner 需要的各自专项审批。当前共同 durable release writer protocol 缺失，不能将 Cloudflare 部署和 D1 两次读数宣称同一真实原子事务。
 
本交接仅补齐实际源依赖、原正式零回执状态、当前模块不匹配以及原证后续消费路径。没有修改正式 DB、工资、角色、地图签名、部署、原时钟或权限，没有生成站长签名或任何真实回执。任何真实发行/激活仍待原 owner、明确专项批准及正式验收；当前可继续独立静态/源码开发，不将此作为停止所有其他工作的理由。

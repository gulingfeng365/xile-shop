# R536 正式 C38 生成 NPC 市政任用独立候选
基线正式 Git 65268b41df899c7050744105fa587412fb50ccf2；保留 R532 已发布玩家市政材料提交与现场审核、R536 C38/600k。仅在原 model/worker works 既有授信/正式CID scope/现场位置/CAS 路径增加市政主管真实错峰补充岗候选。未修改共享 auth、地图、人口模块、正式数据、绑定或发布。

## 首次业务身份合同
- 仅允许独立、当前有效新域 C38 bridge lookup 确认同 ordinal / generated CID / generation=1；由既有实际 WORLD_CLOCK 的 readClock 与 C38 sourceBirthMs 权威数据推算当前年龄，不使用旧归档 age、历史职业/教育、政治签名或目录模型作现任职资格。资格和求职接受必须由真实业务 owner 签发独立已提交证明，严格同 C38 manifest/出生/年龄/权威时钟/当前世界版本/同人/实际岗位/站位/班次。
- 独立资格证明和实际单位/世界CAS再次核对后，唯一首次写入口是 national owner `ensureC38GeneratedMember(env,q,c38IdentityLifecycleAuthority)`（现有正式别名PN+CID先持久，再正式generated成员惰性物化），不再直接调用旧lazy。错误资格/未成年/过时的实际岗位或世界版本，全部拒绝且不会虚构物化或职务。
- 正式任用、签到、离岗、释放只使用既有 formal POP durable proof/event；到岗/离岗另外核验同代真实短步路径、工作位、时钟与C38当前身份。当前无实际正式资格和运动 receipt owner 的生产连通，不以本地fixture充当真实业务证明。actual current generated post read 使用 env 及C38同一当前身份，只显示有限岗位，未知不当0/已在岗，不公开PN/CID/私有receipt。实际官网未发布/未验收。
- 已有正式玩家市政办理零变化；现有真实主管签名岗位使用原 society_receipts 和 firm 既有正式JSON，公开单位视图删除私有 formalPopPosts；无新数据库/账本/迁移。共享 auth 不修改，R536既有市政 read-only panel 保持；等根安装真实生成资格与运动owner时可消费本模块 readCurrentGeneratedMunicipalPosts(env,...), 不误启用生成岗位。

## 隔离实际验收
- `CITY_NATIONAL=1 node --test development/society/world63-generated-municipal-duty.test.mjs development/society/world63-municipal-duty-view.test.mjs` 最终3/3，约61.399s（实际生成链56.083s，原正式市政真实签名链3.197s）。真实 native SQLite、完整600000范围碰撞核查、新域Ed25519批准、正式 C38 private identity RPC reader with explicitly isolated fixture source/archive、既有正式owner签名GET/POST真实主管站位→岗位→独立持久职业owner资格测试回执，不冒称生产C38真实源行或实际业务资质签发。C38源旧档17岁，实际权威当前18岁；未成年伪装成年拒绝；错误资格拒绝；旧lazy直接调用被既有alias DB trigger拒绝；资格回执返回后世界版本竞争CAS拒绝无alias/member；重核新证明后合法正式PN↔CID/ordinal/代际别名1，成员1，appointment、on-duty、off-duty、leave恰4正式事件，实际地图走入及走出工作位，重复任用幂等；原银行余额不变，新增人口0，旧政治/PN/CID源不变。资格/运动owner均为局部隔离真实格式fixture，尚未接正式本地授权业务owner。
- 完整官方资产build未通过：R536基线（非本批）工具 `tools/build-city2d-worker.py` 漏列已由 `site/city2d-roam.js` import 的 `city2d-district-infill.js` 及其同名资源；用 git65268b4直接核对已存在，未改地图，已交根和地图/住房owner修复。候选模块/所有共享修改语法通过，必要真实签名/CAS测试已通过；不能宣称全量build已通过或正式生产已部署。

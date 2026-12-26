# 正式生成 NPC 市政补充岗：实际职位→资格→物化→任用→到岗/离岗→释放
依赖 #649（市政正规签名和现场查验）以及全国人口 owner 600k lazy 模块（826b9cb9da6a9714fca82706479b756eaa192e7c）。当前候选仅市政厅政务受理、审核工作位的独立补充岗位；不能声称全国600k已完成职业、物化或出勤。未部署、未写正式数据。

## 合入接点（由共同文件 owner 执行，不整文件覆盖）
1. `development/society/model.mjs`：增加 `import {generatedMunicipalPostAction,publishGeneratedMunicipalPost} from './world63-generated-municipal-duty.mjs';`。
   现有 works 分支、#649 的 `if(municipalAction(a))` 之前加入 `if(generatedMunicipalPostAction(a)){check(formalWorld63,'仅正式市政岗位');[delta,message]=publishGeneratedMunicipalPost(s,id,a,spot,check)}`，原 if 改 else if。所有其他操作保留。
   `firms:s.firms.map(({owner,staff,` 同一公开 view 解构中加入 `formalPopPosts` 且不回传它；私有主管 CID/ordinal/receipt 不应经过通用单位视图。
2. `development/society/worker.mjs` 增加 `import {generatedMunicipalPostAction} from './world63-generated-municipal-duty.mjs';`。原 #649 的 `if(municipalAction(command))` 扩为 `if(municipalAction(command)||generatedMunicipalPostAction(command))`，继续验证原正式角色 scope，现有正常同源签名、fresh presence、CAS、receipt；不要创建替代存档写口。
3. 无新 DB、schema、绑定、routes。当前模块只导出 server-side authority 的事件函数，不开新的 public POST 任用/出勤。合入单元测试时以上共享接点和既有 lazy module 必须已可用。

## 实际数据边界
正规现存单位负责人 role4、该正式单位职工名单、鲜活签到与实际办公位同时确认才可发布补充岗位；岗位来自真实物理工作位的 extra roster 角色、容量1；已有固定源的通勤/在岗时间、真人占用、同站同班、代班冲突拒绝。收据和岗位元数据仍在原 society_receipts / firm 现存对象；正式人口任用/签到/离岗/释放仅在已有 POP authority proof + event ledger，未加第二账本。
首次合法职业事件前必须由现有全国 owner 识别范围准入，独立 career/life owner 确认当前成年、资格、可工作、接受单位具体岗位和班次的已提交正式回执；没有这些真实记录时不物化、不发任用。真实正式 C38 生命资格映射仍由另 owner 核证。此处 code/test 不产生实际成年资格证明。任用之后，具体同 CID/代际/岗位/工作位的现有可信场景 owner 真实短步运动、碰撞验证、位点、时钟共同核验；签到不等于工资或派遣，当前仅候选。

## 本地真实正式格式验收（非官网）
- `CITY_NATIONAL=1 node --test development/society/world63-generated-municipal-duty.test.mjs`：1/1，30.827s。采用已核对的全国600k完整 collision sweep、原生 SQLite/现有正式 owner GET/POST、同一真实主管签名会话/正式位置、实际站内地图路径（拒绝未到工位、第三人越权、未成年、不足16单位的离岗片段和错CID运动）；资格证明是独立 owner 本地测试夹具，不是生产资格回执。实际生成身份 lazy materialized once，正式appointment、on-duty、off-duty、leave 共4次正式事件，新增人口0，原银行余额未改。真实已签到但没有当前读证时未知，有同一实际站位最近运动证据才核证1个；输出不含CID。首次不满足实际位移阈值的片段被拒绝，改为沿真实路径走至20单位以上后通过。完整复验成功。
- `CITY_NATIONAL=1 node --test development/society/world63-municipal-duty-view.test.mjs site/city2d-municipal-panel.test.mjs`：6/6，2.478s。正式签名办件GET/POST原流程、无正式准入policy时不误报、DOM保存实际范围人数和未知任用/在岗标签、过时版本隐藏、第三方隐私。真实600k range计数源复用已正式激活namespace，公共市政仅显示总计与补充班状态；该版本未部署/未官网实测。
- #649 独立市政读口文件 `world63-municipal-duty-view.mjs`、`city2d-municipal-panel.js`、面板测试更新于此批；统一整合时先保留 #649 读口及其签名共享接点，再应用本批这些非共享文件。正式生成任用的真实资格与运动 owner 必须独立接入，不以本地测试夹具做生产 proof。无新增物理数据库、绑定、路由或正式玩家数据操作。

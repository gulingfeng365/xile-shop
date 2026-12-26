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

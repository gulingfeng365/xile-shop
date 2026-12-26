# 第八组医疗与校园容量接线

本次从 `34cc10fb5e66ebb55f57d8478f1d0b39cd46ca0e` 增量开发。独立引用第九组 #550 的 `2bcd3ca97f3d1f6cf233350350185d0769a5028a` 三个工作点文件，以及第八组医院工位修正 `5365434a83c43d71c949ac5c078ea83b6d0b1600`。不修改原职业、人口、楼房、时钟和发布入口。

## 非区属校园接线

`attachCampusDuty({db,scope,slotId,map,workplaces,dutyOwner,readSession})` 只在独立校区库内工作。原大学仍走原教师试点。当前共享勤务仅接受默认单位，以下接线交第一组确认。

1. 在现有 `civicWorksite` 与 `readDutySceneMember` 中保留默认区属校验。非区属课程需由勤务负责人额外提供受信场所解析。用实际任用的城市、行业、学校、楼层和已批准课程调用 `campusVenue`。非在册校区、在建地块、未准学前活动或没有合法入口，一律拒绝。
2. 场景负责人沿用 `createPilotSceneOwner` 的本人住宅、步行、到门和碰撞验证。由负责人在实际进门后加入 `campusIndoorRoute` 的室内分段，核验证据落在本门、本楼层、本角色工位。同一站点不得混用学生、老师和接待席。
3. 原 `openD1DutyPilot` 的绑定和签到应核实同一任用、排班、场所许可及实际抵达回执。提供原形状 `view(actorIndex)` 和 `observations(actorIndex,48)`。在岗现况与唯一当班签到均须成立。课程服务不会替他人写入共享签到。若将来授权发薪，班首到岗和完整工时仍由原工资接口另验。
4. 服务端 `readSession(head,selection)` 独立验证学员、监护、任用和整课双人在场区间。返回原 `learner`、`attendance`、`authority`。后者还须含当前世界及场景版本、采样时刻、`assignmentId`、`stationId`、`seat`、`shiftId`、`checkInProofKey`。任用与学员只能由专库当前课表选择。所有证据变化应先推进专库头。只向已获准的上层服务提供 `view`、`act` 和重新鉴权的 `transcript`。

本地勤务接线专测使用受控的接口样本，实际录用身份与步行坐标来自原合成试点。17 种缺岗、错点、重复签到、过期、代签及权限异常均受阻。共享签到表新增 0 行。尚未取得多场所共享签到的真实回执，不计为该功能已上线。

## 容量与资格

- `serviceCoverage` 按现有职业模型精确匹配 XL-GEO 候选资料。63 城 296 区共 2500 万模型人口，学龄需求 4,008,673，学校容量 4,302,700，医疗需求每日 309,140，诊所容量每日 544,380。共享学校 668 和共享诊所 4 已包含在原容量中。区级模型岗位空余只提供上限。以上均不表示真实居民、学校报名、医院接诊或在岗人数。
- `planServiceRound` 接受同一轮已批准的服务范围、雇主、限定预算、受信求职群组和教室或诊室的实际占用。先核对人口版本和区属授权，再用原报价与 `evaluatePilotHire` 验证教育、年龄、经验、证书、工资门槛和空缺。多资格候选按可用人数分配，站点只用一次。只在已授权试算时处理最多 16 个单位、48 个岗位和 48 个群组，不按人口生成实体。
- `readTeamCapacity` 只读原两处独立试点的已核实角色、预算、工位、物资与报名证据。权限回调应核对同一时刻及主体，并提供授权工种、额度、服务范围和房间占用。试算只覆盖新增岗位，现有任用另列。任何预计人数、席位和支出均无发证、聘用、授课、扣款或发薪效力。
- 先核实教学席位和本校教师，再验证由学校明确批准的教务支持。学前活动只有一个教学工作点时，无法同时安排所需助教，正式招收预测为 0。社区诊所仅有一个接待点，两种候选岗位不能同时占用，不能据此收费。无合法落脚点的门诊不提供名额。原整班医院门诊要满足 11 种工种、4 处来访点及表单、护理包、检验包、药品约束。

## 离线验证和回退

若依赖尚未同树合并，设置 `XILE_WORKPLACE_MODULE`、`XILE_HEALTH_PLAN` 指向上述版本中各自的 `world63-workplace-space.mjs`、`world63-health-service-plan.mjs` 绝对路径。已合入可省略。构建时只缩减地理数据字段，验证保留在运行模块中。

```sh
export CITY_NATIONAL=1
node tools/xl32-g08-capacity.qa.mjs
node tools/xl32-g08-capacity-duty.qa.mjs
node tools/xl32-g08-capacity-build.mjs "$NEW_DIR"
XILE_POP_NATIVE_D1_MODULE="$MINIFLARE" node tools/xl32-g08-capacity-native.qa.mjs
XILE_POP_NATIVE_D1_MODULE="$MINIFLARE" node tools/xl32-g08-academic-campus-native.qa.mjs
```

本机容量 6 项和勤务 1 项通过，原生校区 D1 回归通过。esbuild 0.28.2 生成的 `pop-service-capacity.mjs` SHA-256 为 `11c2f68d416de49ac2a883b777cea088accff53730bc93291da79f3aeac3635f`，1,096,074 字节，gzip 328,271 字节。原生 workerd 以两处临时 D1 运行该制品，大学增聘预测 4 人、58 联邦币，医院 11 人、178 联邦币。预算归零不提供岗位。交换绑定或没有批准时均拒绝。重复读取的经济快照完全一致，实际聘用和支付增量均为 0。

本次没有公开路由、部署、新增绑定和数据库迁移。官网未实测。回退本次候选可直接卸下独立 ESM 并恢复上述起始提交，不改任何库。日后如需发布，仍由 #32 核实最新正式版本、明确授权和可恢复的同版制品。

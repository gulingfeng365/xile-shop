# 家庭车从购入到共享通勤

关联 #29、#32。基于 #1033 的原会话和时钟。复用 #1007 的家庭驾驶模块和 #1019 的标线停车修复。没有路由挂载、正式授权、新表、自动建表、人口调整或线上资产操作。

## 持有方接入

在已核准的全国入口中，持有方可用 `createFamilyHandoff({drive,readAssignment},familyHandoffAuthority)` 组合。drive 使用 #1007 的完整 `world63-family-mobility-driving.mjs` 导出。未绑定上述依赖时关闭。仅处理 `/api/world/world63/society/family-vehicles/use`。原会话、HTTPS、来源、地图模式、已处理时钟和正式人物由 #1033 核验。未授权时不得用本文件评估真实个人。

`readAssignment(env,subject)` 由家庭授权与活动持有方提供，需在同一世界版本和当前身份读取，不能照抄浏览器输入。返回字段须包括

- subject 全部字段、verified、canUse、classification 为 private、manifestId、当前 ownerOrdinal、driverOrdinal、原 vehicleInstanceId。
- 两人相同的 selectionId 与 activityRef，分别绑定一次选择和本次用车目的。明确选定对象的 memberLabel、expires（游戏毫秒）、与实际驾驶人同身份、同代、当前版本的 licence 及受信活动 intent。换成员、换车、换活动、改户或用车完成后重新选择。续期仍须原车主确认。
- 服务端独立读取正式家庭与原产权。给本人确认时显示已选成员与剩余授权时间。GET 只返回当前状态、可执行动作引用，及当前驾驶人本人的车内或步行恢复位置。POST 只接受一个 `actionRef`。每次核对会话、授权、时钟和当前状态。旧界面提交失败应重新 GET 核对，不改造一张新订单代用户确认。

地图仍通过原 presence 交付驾驶与步行现场。出发前由驾驶人到原车门，准备、上车分别确认。驾驶中只有已签发的下一段引用能对已收到的服务器驾驶采样调用 recordFamilyMotion。新动作引用由上一段成功结果返回。持续提交不会反复读取整户，仍使用原运动序号、两名成员修订、现场和世界版本的数据库条件更新。经过无安全车门的窄处允许原驾驶人在车内原位刷新，不能下车。停车必须另行停稳并使用原停车流程。下一段出发仍需重新授权，前次私有步行进度只能用原到达记录在原处同步。禁止将其他人的位置、控制引用或行车记录写入公共数据。

## 复验

在 #1033、#1011、#1007、#1019 合入的组合工作树运行下列命令。单独分支请设 FAMILY_DRIVE_ROOT 为合入 #1019 的 #1007 development/society 目录，FAMILY_REGISTRY_MODULE 为 #1011 的 registry.mjs 完整路径，FAMILY_D1_FIXTURE 为 #1007 tools/world63-family-mobility-d1-fixture.mjs 完整路径。仅设置 CITY_NATIONAL 不代表已联测，启用 FAMILY_MOBILITY_INTEGRATION 后缺少驾驶模块会明确失败。

```sh
CITY_NATIONAL=1 FAMILY_MOBILITY_INTEGRATION=1 node development/society/world63-family-mobility-handoff.test.mjs
CITY_NATIONAL=1 FAMILY_MOBILITY_INTEGRATION=1 MINIFLARE_MODULE=/path/to/miniflare/dist/src/index.js node development/society/world63-family-mobility-handoff.test.mjs
```

原生 SQLite 4 项，含临时 Workerd D1 为 5 项。隔离会话、初始车行步行锚点、候选表、月度额度、分配与驾驶资格、学校预约和前台驾驶输入仅用于测试。读取原地图、注册、任职、银行、车行、共享和停车服务。车主实际扣一笔价款后，乙在原车行经同意提车，连续 175 段到学校附近已核准的标线位。新授权后从同一车位连续 145 段到原任职单位。两次停车保留原编号和车牌，乙名下没有新增产权。D1 单独验证购车、授权、提车和第一个并发运动序号，未把 D1 首段测试当作完整路线。未接正式账户。撤回时先停新授权，核清已出发车辆与步行交接后撤下入口，保留原车、资金及回执。

## 原页面组合与浏览器复验

在获准的地图容器调用 `mountFamilyHandoff(root,{renderFamilyDrive,onRecovery})`。使用 #1007 原 `renderFamilyDrive`，onRecovery 只在当前驾驶人的会话内接收已核验的驾驶或步行位置。地图每次提交原驾驶记录后调用返回对象的 `afterPresence(false)`，在位置停稳后传入 true 以重新读取合法操作。连续运动期间不显示旧停车确认。步行由前台调用 `walk('hold')` 原地同步、`walk('advance')` 逐步前进。退出会话时 `dispose()` 清除界面和未完成请求。不得把恢复位置写回别人的步行头或把客户端坐标交给此接口。

```sh
CITY_NATIONAL=1 node tools/world63-family-mobility-handoff-browser.mjs
```

上述组合树，或按前文提供 FAMILY_DRIVE_ROOT、FAMILY_REGISTRY_MODULE。实际 Chromium，两个独立 httpOnly 会话。请求由 Playwright 转交隔离处理函数。车主点购车、第一次同意授权后主动断开响应，再读已生效状态。第二个成员无到场记录时不能提车。两段驾驶各在 320×640、640×320、1280×820 重新加载原位置。窄路段保留车内位置，不显示下车按钮。两次停车后再读原车和驾驶人步行头。仅一次购车和两次不同授权，登出 401，没有页面异常。驾驶轨迹来自已有地图测试输入，未修改线上地图。

## 出发前复核

#1325 车主确认界面同时显示活动用途。确认引用与钥匙绑定任务、接送对象代际、目的地、回执和精确停车姿态。提车和实际出发都核对相同的已授权选择。出发前再次从原岗位、场所和有效活动回执计算目标，旧车位、变更目的地和过期活动均不能用于出发。世界推进本身不改变同一活动的标识。保留取消和撤回路径，已行驶的车辆不会因活动更新被移走。未带活动绑定的历史未出发钥匙需原地取消、重新核准。

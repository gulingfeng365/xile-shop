# 专用 POP 试点通勤与到岗 UI

本增量接 #455。保持试点默认隐藏、显式 owner URL 与受保护 GET 的全部前置。新增动作只在服务端同时向当前 actor 和整个试点开放 capability 时出现，且与真实场景阶段相符：

- 已有核验的隔离聘任、尚未建立场景：开始隔离通勤。
- 已知住宅内、街道或单位内：推进一次专用测试时钟 8 秒。显示服务器回读的步次、房间、地图单位坐标、实际步行米数、等待时间及通过门数；不把快进称官网自然耗时，不冒称外部车辆仿真。
- 到达真实隔离工作点且尚未确认到岗：工作点签到。只有持久 GET 的 confirmedOnDuty=true 显示已核验到岗；不自动授课、生产、结算工资，也不暴露 perform-service。
- 请求仅 action/requestId/selection，不发送时间、位置、轨迹、补造工资、资格或证明。模糊结果同 requestId 重试；只有回读新阶段/步次（即使因信号完全未移动也有真实 step）或能力变化才释放下一请求。
- 明确合成模型复制账区/版本与实际地图工作点、候选辖区不同，不将候选区当正式人员、单位归属或跨区通勤。

发布制品从 #455 对真实 R468 产生的 candidate society 逐字仅将目录模块 cache key 从 v1 改 v2（脚本 `tools/world63-occupation-pilot-scene-ui-patch.mjs`）。现网若尚未发布 #455，应串联两步精确变换。原 owner 路由、地图、其他静态资源不变。授权和数据库必须由主控落实；此处不写正式数据、不自行发布。

测试 `XILE_POP_PILOT_UI_V1=/path/to/exact-v1-society.js node --test tools/world63-occupation-pilot-scene-ui.test.mjs tools/world63-occupation-pilot-ui.test.mjs`，实际R468前一补丁证据可另设 `XILE_PUBLIC_R468_SOCIETY`。界面模拟场景浏览器脚本 `tools/verify-world63-browser-occupation-pilot-scene-ui.mjs` 以相同变量运行，另需已装 Chromium、CITY_NATIONAL=1 和 #450 实际隔离网关文件；模拟的场景轨迹不是实际 #456 路径。由独立集成席以正式 runtime、隔离真实身份、真实 D1 经济和场景源进行候选验收；官网与生产数据仍按专项授权。


排班补丁：提前到达、waitingForShift=true 且 scheduledNow=false，并同时收到 global 与 actor wait-for-shift 权限时可显式等待（每次由服务器推进至排班或最多10分钟）。此等待不计出勤、工资或步行；道路信号等待数据保持独立。只有 scheduledNow=true、waitingForShift=false 的已到达未签到场景，可以点击签到。空缺或矛盾排班字段不提供签到；等待步次改变后才释放下一请求，同请求重试仍适用。保持已拟定的 v2 资源缓存键，静态 host 字节不变。

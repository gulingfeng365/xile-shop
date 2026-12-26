# 家庭需求合成体验接入

默认关闭。未直接改动官网 Worker、共享场景、账号、正式 D1 或职业入口。当前证据来自本机 Chromium 和 workerd 的合成账号。镜湖试点只用一名家庭成员演练结薪后的买餐、回家、用餐。其余成员用于核准同住、收入与需求。母版人口预测和邻近地图展示分开运行。

## 发布负责人接线

1. 按 #32 确认最新 Worker 主模块与解压后 `/city2d-society.js` 的 SHA-256。用 `CITY_NATIONAL=1 node tools/xl32-g10-household-build.mjs 新目录 上版目录/worker.mjs 主模块SHA 社会面板SHA` 生成候选和清单。要求 esbuild 0.28.2，默认包别名 `esbuild-service`。原版完整模块集保持不变，仅叠加生成的主模块和 `pop-household-pilot-runtime.mjs`。面板已内嵌，勿作为第三个 Worker 模块。脚本无发布或覆盖操作。基线、锚点、资源清单、重复补丁不符时停止。
2. 只用专项获准的全新空白 D1。离线工具 `tools/xl32-g10-household-store.mjs` 的 `initializeApprovedHouseholdStore({db,actualId,approvedId,existingD1Ids,approved:true})` 要求核验实际 UUID、批准 UUID 与现有绑定全集，检查空库后一次批量建模。不得复用正式库、已有职业库或其他组试点库。独立库沿用原社会表、银行触发器和回执，含四个无密码合成成员，无登录会话。原职业人口库不允许社会表，故使用独立标记 `household_trial_meta`。任何会话表、额外业务表或缺失守卫都会关闭入口。
3. 仅向 `POP_HOUSEHOLD_PILOT_DB` 绑定上述独立库。复用现有 `WORLD63_OWNER_ROLLOUT=owner-approved-v1` 和 `SOCIETY=enabled`。新增开关 `WORLD63_POP_HOUSEHOLD_ACTIVE=isolated-nonplayer-v1`、`WORLD63_POP_HOUSEHOLD_ID=trial-household-jinghu`、`WORLD63_POP_HOUSEHOLD_EPOCH=synthetic.household.trial.1`，以及只准独立普通测试账号的 `WORLD63_POP_HOUSEHOLD_UID`。UID 只用于既有登录会话核验，不传入合成角色或账本。
4. 合成入口为 `/open-world?pop-household-pilot=1` 的生活面板。仅允许唯一参数。未准入时隐藏入口。API `/api/world/world63/pop-household-pilot` 要求同源 HTTPS 和 63 城地图头。服务端限定当前版本的下一步，只收意图、请求号与三个前序版本。该角色的工资由原班次和银行在合成初始化期间实际结算。服务读取预演时由原时钟协议核准的离散采样，逐次重新计算步行、库存、收入与消费。客户端无推进世界时钟、发薪、指定人员、改价或改坐标的能力。
5. 检查候选完整部署体积、CPU 与 D1 额度。按 #32 发布锁确认单独授权、正式版和官网操作证据。回退时先停用新增开关，再恢复发布前完整 Worker 模块集和配置。保留合成库快照以便核验。正式库无恢复或迁移步骤。

## 本地验收

```sh
CITY_NATIONAL=1 node --test --test-concurrency=1 development/society/world63-household-demand-{experience,gateway}.test.mjs
CITY_NATIONAL=1 node tools/xl32-g10-household-browser.mjs
CITY_NATIONAL=1 node tools/xl32-g10-household-native.qa.mjs 上版完整模块目录 主模块SHA 社会面板SHA
```

第二条使用原地图绘制、临时 SQLite 和独立合成班次驱动，从出门上班开始。第三条使用本机回环、Miniflare、一次性 D1 与 Chromium，验证编译后主模块的登录门禁、CSP、资产与单独加载的生活面板。仅在本地将获准页面的主体缩减为试点对话框。它不等同于完整官网验收。重开柜台、付款后和返程中页面，验证仅一次扣款。工资 12 联邦币，餐费 18 联邦币，余额从 24 变为 6，体力升至 95。两条脚本均输出临时截图路径。

## 独立模拟复用

服务端通过 `openHouseholdDemand({env,actor,readProof,workplaceDoorApproach},approvedHouseholdOwner)` 绑定固定合成成员和经确认的授权资料。最后一项只在企业用餐时需要，使用 #544 的实时门点。独立模块支持上班、上学、就诊、购物、返程和休息。地图方按已确认视野调用 `trial.view({room,x,y,radius,visibleIds})`，仅替换原本地居民。可用 `householdExperienceClient().view()` 获取最小视图，同一个客户端在用户点击后调用 `act(operation)`。丢失响应时重试原意图并复用请求号，不自动付款。

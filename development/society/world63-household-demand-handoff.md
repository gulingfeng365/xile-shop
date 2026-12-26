# 家庭需求合成体验接入

独立模块默认关闭。当前仅有本地合成验收，未接官网路由、玩家存档、注册或正式 D1。家庭需求依赖既有 society、银行触发器和地图，不可把只提供人口汇总的绑定当作合成社会库。

## 最小接线

1. 隔离服务在 63 城构建下加载 `world63-household-demand-owner.mjs`。用独立合成环境、固定合成成员、由服务端按当前版本读取的完整授权证明创建 `openHouseholdDemand({env,actor,readProof,workplaceDoorApproach},approvedHouseholdOwner)`。最后一项只在企业用餐时需要，使用 #544 的实时门点。授权符号由同目录 family 模块提供。合成环境用既有时钟、工资、租售、就业、职业生命周期、物资和银行规则。服务端同步当日班次。体验请求无权推进时钟或发薪。
2. 身份负责人确认单独获准的普通测试账号。只在同源 HTTPS 的 `/api/world/world63/household-trial` 绑定 `protectedHouseholdExperience({enabled:true,origin,allowedUid,authorize,trial})`。其中 `authorize(request)` 复用现有登录及授权校验，成功返回已准入的账号 UID。UID 只用于入口比对，不能传入合成角色、家庭或账本。拒绝或未接线时返回 404。不要转发正式环境绑定。所有者在读取和提交前检查隔离标志、合成库标记、成员同意及版本。
3. 在经批准的入口按需加载 client 模块。调用 `const client=householdExperienceClient()` 和 `await client.view()`，只按用户操作调用 `await client.act(operation)`。可用意图为 `depart`、`walk`、`counter`、`review`、`checkout`、`care`、`return`、`consume` 和 `rest`。请求只带意图、请求号及三个基线版本。操作结果为新的只读视图。响应丢失时重试原操作，已提交的请求号只复用原回执。409 时重新读取确认。任何场景的演员只能替换原本地居民，不能新增人口。跨场景的可见性请使用服务端 `trial.view({room,x,y,radius,visibleIds})` 按经确认的视野筛选。
4. 关闭开关、解除独立路由并卸载体验入口即可回退。保留合成库快照用于核验，正式库不做恢复或迁移。接线前需另验部署体积、请求 CPU / D1 限额与真实账号授权。当前本地脚本的工资驱动与加速测试时钟只供专测，不可发布。

## 本地验收

```sh
CITY_NATIONAL=1 node development/society/world63-household-demand-experience.test.mjs
CITY_NATIONAL=1 node tools/xl32-g10-household-browser.mjs
```

第二条使用 Chromium 手机触控和临时 SQLite。仅拦截本地虚拟域名的页面、脚本、同源体验请求和独立合成班次驱动。街道中途刷新及付款后原库重开应保持状态。镜湖试点收入 12 联邦币，营养餐 18 联邦币，余款 6 联邦币，体力 95。运行结果给出临时截图路径。

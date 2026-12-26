# 家庭地区需求回放

这是独立合成试点的服务端只读接口。家庭的日常活动、企业买卖、租房、供货和运费继续使用原命令。关闭两个读取入口即可回退，不涉及库表和时钟变更。

## 接线

- `openRegionalHouseholdDemand(inputs, approvedHouseholdOwner)` 接受家庭原有的 `context`、原聚落资料 `settlements`、独立国模库 `nationalDB`、#535 的 `readNational`、#562 的 `catalog` 和当前授权读取器 `readGrant`。只允许服务端注入。完整示例在 `tools/xl32-g10-household-regional.qa.mjs`。
- 每个完整国模年和招聘报价版本打开一次，市场、成员或预算情景变动后调用 `await reader.observe()`。读取 #535 的 296 个区汇总，核对同年同版和总人口。#562 使用原市场报价和匿名就业规划，只在批准的那个区显示模型空缺和模型匹配。岗位不计家庭收入，不改就业、工资或编制。当地日取家庭时钟，国模年单列。发现任何版本变化或未完成的国模批次时拒绝旧读取器，重新取得授权再打开。多个独立库只做前后版本核对。
- `readGrant({version,worldMs})` 返回当前合成家庭签署的地区范围、情景编号、国模年与版本、原报价版本，以及各区批准的商店、房源和分组预算。查询房源需要当前家庭成年成员单独选择 `allowRentalSurvey`，有在住租约或产权的成员不能代查空房。区服务范围由原负责人核定，未核定的区保留未知。一个实体门店或一个出租单元只能进入一个服务区。
- `bands` 里的 `shareBps` 合计为 10000。每个分组按每户的可用款、保护款和支付上限核算食品。只有明确的 `seekers` 参与新租房测算，每户 `rentReserve` 至多取其已保护且实有的款项。食品与租金不能重复使用这笔钱。没有预算证据时传入 `wallet:null` 和 `rentReserve:null`。这些受控情景用于比较承受能力，不代表正式收入分布。
- 只在实际开放且缺货、确有可负担需求且无在途货物时提示检查补货。店主仍需从原企业入口单独确认订单。货物在途时货架为零，到货后才更新。模型缺口不会变成实际订单。
- 迁出成员需要原签署名单、新名单、租户本人确认、有效租约和本人原始租房回执。原家庭人数及其当前需求随成员变动，新区在租单元不再可售租。#535 没有跨分片家庭迁移写入口。这里不会据此移动匿名人口、生成目标地身份或在新区渲染旧居民。
- `planHouseholdErrands(context, approvedHouseholdOwner)` 只对主动选择当天 `queueFoodDay` 且允许本人买餐的成年住户测算室内出入顺序。返回同一名单中的序号。另一人正在购物、已有人挡住原路线或食品缺货时分别等待。每次出门前重新读取，实际出发、移动、购买和回家仍由每个人各自确认。只支持已有公寓单元，注册住宅仍使用原流程。

## 本地复现

独立测试直接使用家庭分支。跨库回放还需 #535 的国模与生命周期实现、#528 的职业试点、#562 的需求测算和 #544 的门点模块。缺失依赖时回放不会生成替代数据或计为通过。只用临时 SQLite 和原有实体，测试结束关闭。

```sh
CITY_NATIONAL=1 node --test --test-isolation=none --test-concurrency=1 development/society/world63-household-demand-{errands,supply}.test.mjs
CITY_NATIONAL=1 node --test --test-isolation=none --test-concurrency=1 tools/xl32-g10-household-regional.qa.mjs
```

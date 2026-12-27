# 第10组｜现有警员归队候选重基

基线：集成 `6e0a0b237e848dc649aadfbe34c34ccf822a2bea`。复用 [#822](https://github.com/gulingfeng365/xile-shop/pull/822) 的归队、连续步行核验和原手机显示；不另建警员、排班、财政、路网、服务台或案件接口。#822 的 R594 接线曾含旧投影替换；本候选去掉该部分，保留 [#1061](https://github.com/gulingfeng365/xile-shop/pull/1061) 完整投影和并行组新版停车。原有巡逻、初核、派警与现场完成路径不动。

工作区提交仅含独立模块、测试和离线接线补丁，不修改共享源。正式新写入必须保持关闭：`world63-g10-police-return-mode.mjs` 为硬关闭，不能由请求或环境变量启用。Node 测试加载器仅在自己的进程内启用合成夹具。原来已发生的处置不追补，不设生产 cron、绑定、SQL 迁移或新写命令。合成启用链路只在现有同一在岗警员原班次新增归队锚；复用原前台心跳在同城连续步行进原局一楼时证明返回；原接警手机仅对该角色显示非计薪回执与相对用时。已经失联的间隔不计距离，候选未自动派人或移动人物。

## 实际证据

```sh
CITY_NATIONAL=1 node --test development/society/world63-g10-police-return.test.mjs \
  development/society/world63-police-return-privacy.test.mjs \
  tools/city2d-police-dispatch.test.mjs tools/city2d-police-field-phone.test.mjs
CITY_NATIONAL=1 node --test development/society/world63-g10-police-return-phone.test.mjs
```

- Node 24.24、实际 Owner 签名 HTTP handler、临时原生 SQLite 与独立合成时钟。流程及 #1061 和现有派警/手机回归 18/18。喜乐城同一人原局归队 35 段、步行距离下限 16.9 米；门外不签收，门内同一 heartbeat 重放仅一份，移除在场后竞争提交无回执。数据库关闭重开后回执完全相同。原班仍在、人物与执勤阵容不变、零交易额。错楼、跨站、乘车、采样跳点、换代和换班拒绝；报案者仍只见其原处置结论，旁观者不得读取经验轨迹或私有回执引用。默认关行完整处置不写回队字段，即使有同名环境变量。
- 原手机组件和离线资产 5/5。63 城及原五种警务职务匹配，错号/迟回包/畸形回执拒绝；查看和展开无提交。用当前 Git 的原构建器生成 257 份资产，组合只改 phone / city / HTML 三项和两处资源版本引用，254 项压缩字节相同。组合后的 SHA-256 分别 `744de7514b4f927cbc903002ed255fb8a615b8b70ec8e41393663bd7d00b9ac3`、`b12cd9da0d6cf39d05b2c540948113cf08170cf2ab0a14aa7ba51d1bbd9a786f`、`713247b9bbf29fd5338c2d4ea3f9becae6433903dd3ece2b6b20b4f93f1dbf2a`，不是官网制品。

## 接续

评审只需按最新实际基线验证范围明确的补丁及既有测试，不替换正在发布的整包。未接正式 Worker、D1 或前台浏览器，本轮不占 #32。确需正式开写时必须单独审核写入范围、现役回退点、专号与真实浏览器验收；不可改本测试开关后直接部署。未启用时撤回本候选即可恢复；未来已写过归队私有状态的回退保留 #1061 过滤，不清档、不重演归队、不改资产。

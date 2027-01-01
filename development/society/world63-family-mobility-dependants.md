# 与未成年子女同户的车籍及购车

全国家庭车辆持有方在 #29 与 #32 的[服务端通道](world63-family-mobility-service.md)内核验。儿童计入原户人数，收入仍由原工资期间和 C38 等价规模计算。未建立账户不能推导零资产或零工资。未核实子女名下可能存在的财产时，全户拥有总量保持未知。年龄、亲属关系和无车证明都不授予驾驶、借款、代扣或处分权。

## 两份独立依据

适用情形为原民事登记有效、年龄可核、未满 18 岁、同户且尚无原非登录经济主体的成员。复用原 `readFormalNpcPrincipal` 校验身份与持有状况。不会为了核验开户、建立影子资产或写入收入。各持有方用独立凭证号，与原成员及修订、当前家庭、清单、世界版本和处理时间逐项核实。

| 事件 | 签发方 | 所需原始内容 | 可以核实的结论 |
| --- | --- | --- | --- |
| `vacancy` | `familyTitleOffice` | 明确 `noPrincipal:true`、`holderRevision:null`、`titleClear:true` | 当期无车。不能代签收入证明 |
| `nonEarner` | `familyPeriodOffice` | 明确 `noPrincipal:true`、`completePeriod:true`、`noEarnings:true`、`from`、`closedAt` | 在这段相同的 28 至 31 个游戏日内无收入。不得据此认定没有车辆 |

两者均由 `world63-family-mobility-rights.mjs` 导出授权标识。沿用 `op`、`evidence`、`prior`、`until` 和服务端共同范围。`service.apply(env,{kind,ordinal,receipt})` 仅传凭证引用。拒绝跨成员、跨期间、缺少依据或同一原经济主体当期有冲突收支的记录。无车结论由两套原登记读取交叉核实，实际工资不为子女新增任何虚构记录。成年人只适用原有本人核验。已有账户的未成年人也须直接核查原账户和登记栏，字段缺失时仍需对应原持有人修订的无车核验。发现未成年人的非空资产时保留原登记并等待权属复核。

成交时复查全户无车依据、未开户成员当期证明及原主体缺席状态。原数据库即使没有推进时间，撤证、开户或迁户也会拦住扣款。无车证明失效只降低整户汇总完整度，已查实的车辆、停车和存续合同不变。续证后再由同一账本回读。

## 复验与回退

按 [集成说明](world63-family-mobility-release.md) 准备 `FAMILY_REGION_ROOT`，下列测试仅使用隔离原生库与可选的 Workerd D1。姓名、真实存档和生产凭据均不参与。

```sh
export CITY_NATIONAL=1 FAMILY_MOBILITY_INTEGRATION=1
node development/society/world63-family-mobility-dependants.test.mjs
node development/society/world63-family-mobility-dependants-road.test.mjs
```

- 三名原人口序号分别作为一名成年人和两名未成年成员入临时户。核对原工资、一个原账户、一张驾驶许可、付款及一辆实车。分别在付款瞬间撤证、开户及迁户，验证原车和钱款不变。
- 四名原人口序号包含两名有资格的成年人和两名子女。先核对无车，成交一辆后验证车行交车位冲突。由家庭接送需求触发第一辆车沿路网停往学校附近。此处验证的是驾驶与停车，不认定乘客已上车或入校。第二笔需独立预算、出行需求、资金和车行凭证，复用同一授信号整单回滚。两笔合同按本人各还六期，核对车牌、实例、车位及各期资金守恒。过期和续证时核对成员与已购车辆。

当前申报增量包含家庭车辆候选表的 `nonEarner` 类型。请 #32 在原基础上一次性生成最新联合候选，不叠跑旧候选。真实持有方未提供凭证时保持未知和暂停申请。回退时停止新的核定和申请，保留原账本、现有产权、登记核验、停车及履约。

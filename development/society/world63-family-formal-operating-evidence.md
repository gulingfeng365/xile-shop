# 原正式家庭购车：经营费用、权利及预算凭证读取

## 可复用的真实来源（#1576 后续）

- `readProspectiveCashOperatingEvidence` 从经过当前世界头、C38 家庭净名册、当前角色、正式地图拓扑双重核验的本人范围读取原驾驶资格和最新已生效的停车权。原 `readUsableFamilyParking` 保留已付或明确免费、未撤销、原具合法地面停车标线及当前拓扑守卫；随后核实原车行实际营业、同城真实可提车点几何和原 `quoteCar` 目录全款价、保险报价、单次保养报价、停车成本。它不授予车位、不生成库存号或购买审批、不证明实际车位空置。返回的是原当前证据组成，不是买车报价授权。
- `monthlyFuel`、`serviceVisitsPerYear`、总月运营费为 null：原现役没有可核实的独立燃料/实际预算审批资料；租车日费不是燃料价格，不能冒充。正式未来出行/备选覆盖、实际运营批准仍缺。
- `readClosedCashBudgetEvidence` 完整复用 #1475 的原已封存工资、扣款、正式出勤及已完成交通收据；不足 30 累计模拟日明确不可用。本人私有读取不返回原流水 ID、家庭成员 ID 等。该结果始终 `approved:false`，玩家外部账本/未来支出未知时不能变成真实预算审批。
- `createExistingCashOperatingOfferReader` 仅恢复原已批准、同一当前世界版本与时刻、同一实际家庭及角色、未撤回、未成交、无贷款的唯一现金申请。原已批准的月燃料估算与保养次数来源是 **既有不可变 market.terms**，不是实际油耗或新批准。重新验证原名册快照、原许可、真实已支付/免费停车、原库存 ref 与报价，输出同一个原 approval。无当前既有授权记录即返回 null。该 callback 是严格 replay-only，**绝不能用于从零创建首份购车申请**。未将其自动挂到未知真实预算/出行 owner。
- #1576 的专号严格认证 GET 预检现在使用这些真实读源，只有已核实原安装后才输出布尔和报价候选数，不暴露实际余额、车位坐标、身份及凭据。所有不明确时仅允许已批准专号查看缺项，原购车 POST、银行 CAS、原产权及幂等仍不变；编译配置 null。

## 实测与边界

`CITY_NATIONAL=1 node --test --test-isolation=none development/society/world63-family-formal-operating-evidence.test.mjs development/society/world63-family-r879-cash-entry.test.mjs`

原签名C38、当前角色、实际原数据库权利、原车行地图、真实原银行/工资及现有区域隔离 fixture 两个场景 2/2。实际隔离原市场审批生成之后才出现 replay-only 经营来源；同一UID错角色/拓扑/世界版本/凭证、无既有审批、多个待处理授权不明确、原撤回、原消费成交后均拒绝。原封存30日真实隔离工资80,000，外部覆盖未知且预算不获批准；实际原现金成交一次借记、一次产权、相同原停车位、一次收据，重试不扣且没有贷款。测试中的用户、批准来源及工资全部是明确的隔离 fixture，不能冒充生产资格。

原 #1413 持久迁移计划（本分支原上游 `tools/fixtures/r855-family-1413-exact-migration-plan.json`）的242条语句摘要 f81d491e82e9be97db99bf6805d7ead9270d8982a7e99edc8b4a1a245598c1ee、185新增对象及40原前置，与本轮现役R882的原 verifyFamilyInstallation 225对象、SHA a14d2118a2e9ae417c233129de75c6da2fdfe52a8fca25ab8c6550f253ac5e7d 实际只读比较完全一致。它不是新授权、未证明具体发布批准收据全文；编译安装批准及专号仍不自动启用。

没有新建资源、改时钟、发钱、买车、改变正式数据/授权、改共享 main 或部署。R879入口组合器中只更新独立模块的源码 SHA，实际当前R882 main 不在本PR修改范围。

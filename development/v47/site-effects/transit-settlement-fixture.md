# 隔离验收：同库才能把座位、票价收据和联邦币扣款一起提交

基线 `d4c504972bdf347bc03fd030cd0f574184fdbb91`。**未改生产路线、网站/Worker、正式票价、钱包或法案。**

当前源码 `site/_worker.js`（blob `a606d55d659789a00c7fce1a3fe10a6bf486d3f0`）的 `worldTransit` 对 `env.XILE_WORLD_DB` 预留票座，而同文件便利店的虚拟钱包购物批次在 `env.XILE_DB` 更新 `users.balance` 并追加 `wallet_ledger`。`development/v44/transit/transit.sql` 明确只迁移 World DB，`database/schema.sql` 定义账户与钱包。两条链路在这份源码中没有共用的数据库事务；本轮未检查生产绑定配置，也没有打开生产数据库。拿两个不同的 SQLite 连接各装原表，可复现 World 看不到钱包、钱包库看不到票；不能把对两套绑定分别调用两次报告为原子结算。将来如要接收费，需先明确同库结算权威，或具备可验证的预留/确认/释放协议和对账；本切片不模拟后者已存在。

当前验收仅在 `new DatabaseSync(':memory:')` 的测试内明确合并两个原 schema，原样引用现有票/座 INSERT 与 `dot/certified-proposal-policy-executor-v1@6192f98c41c69ad5b65569b42b1b47339a7c32cc` 原有 `transit-admission-gate.sql`（源 blob `e1b730d80f38a8338a6fb7acda14ade6a41f7898`）。全部号段、审批摘要、联邦币、票价和测试钟均为合成数据；只有原签名链的独立验收才签发模拟政府确认，此处不声称把票价变成了现实已授权政策。

在合成同库交易中，SQL 再核验现行世界时钟、两段余位、批准版本和政府规则；两段共 25 分的假票价九折按现有规则是 23 分。成功只扣一次、两段同时占位，并写入一张独立不可改的价格收据；不足、首/末段满座、未生效/已过期报价、收据写入故障均不遗留新票/座位/扣款。旧免费预留的请求重试只返回原票，从不补扣；已付请求重试不跟随当前报价重算。测试实现没有导出结算 API，更改此分支或还原原业务代码都不需要动真实数据。

```sh
node --test development/v47/site-effects/transit-settlement-fixture.test.mjs development/v47/site-effects/transit-quote-reader.test.mjs
```

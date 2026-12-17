# 独立 SIM 短信的跨分支联调

本目录聚合测试用的通信代码，不改动任何正式 Worker、迁移记录或站内余额。测试只在内存 SQLite 运行，构造的 Request 对象不会外发，不接电话、语音或短信网关。不会提升既有管理员权限。

- 自助申领和独立 SIM 登记原样沿用 `dot/game-admin-telecom-credentials@91087c1693d45904ac7c2d69e2378732476982ff` 下的 `development/v47/telecom-admin-credentials/multi-sim-v1`。
- 话费、独立卡短信和测试调用的现成 Worker 原样沿用 `dot/telecom-carriers@ac718a5e55126612f133033d2c14f181fc1fd2e6` 的 `development/telecom-carriers`。
- 启动后确认默认收费仍关闭，只在这个用例的内存库打开花城卡充值及独立卡短信开关；不会批量迁移旧余额。

```sh
node --test development/freedom/telecom/secondary-sim-contract.test.mjs
```

两个合成新账户各办主、副卡。花城副卡从本人虚拟钱包独立充值，显式确认短信费率后向谢怜副卡投递；用户可用实际卡号识别收件箱和发件箱。重放只产生一条短信和一条扣费，主卡余额、旧短信表不变。没有接入真实语音、合并正式路由或开放生产收费。

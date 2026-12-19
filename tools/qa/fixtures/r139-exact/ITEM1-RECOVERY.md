# #29 第一条恢复索引（不部署）

## 已经实际验证

- **官网 R139**：[正式归档 afc5a7d](https://github.com/gulingfeng365/xile-shop/commit/afc5a7d085476981b0533808cbe2d21cdc81a632)。浅水、深水、未核泳资提示、辅助回岸，以及回岸前后原生命／护盾显示，已由普通 QA 实测。没有正式训练、伤害结算或角色接续。
- **完整本地玩法回环**：[本机 HTTP 联测 7cdcfa1](https://github.com/gulingfeng365/xile-shop/commit/7cdcfa1f5d4b0f7c44b37a478fb141f2c2b6d7ac)。原生游戏动作已提交且事件后的东浅岸场景确认后，只有同角色主动使用一次邀约才进入真实隔离练习；练完只产生一条隔离回执，同角色可读泳资，返回原岸，生命和盾不变。输入文件为 [动作所有权锁定 1fb4e91](https://github.com/gulingfeng365/xile-shop/commit/1fb4e91967a897efecfbc672b3bcfd58e4b38ded)、[后置权威场景 15fb520](https://github.com/gulingfeng365/xile-shop/commit/15fb5207f7d568708ac3a0c47b00f41cd587fb7e)、[原邀约与练习 1bfcf24](https://github.com/gulingfeng365/xile-shop/commit/1bfcf243cb1253ebf55d683ca65e84aa1e220510)。旧 `597e` 无动作创建所有者冻结，不能用来作为此闭环的基线。

```sh
CITY_NATIONAL=1 node development/society/world63-native-post-offer-course.test.mjs /path/to/1fb4 /path/to/15fb /path/to/1bfc
```

- **UI 联调独立证据**：[客户端邀约接收器 65b1d16](https://github.com/gulingfeng365/xile-shop/commit/65b1d16cd67649bff74dd698d47ae2a7c1586ee6)及其 `development/society/world63-shore-invitation-client.mjs`（原内容对象 `eb6dd8349581088dc1cdad18baac84fc7bd94cf8`），不声称此文件是上述最短回环的额外输入。[两场精确资源触控脚本 6688286](https://github.com/gulingfeng365/xile-shop/commit/6688286b8ca189fd61cbe8d6ac3acb672f244f7b)只过 Node 语法检查；[三件精确资源与同行交接](https://github.com/gulingfeng365/xile-shop/issues/32#issuecomment-7863017426)已完成，待协作实际运行。这不是 Android 设备，也不触发正式回岸或资格签发。

## 正式必须保持的边界

[共享 GET 可选只读装配 7ff1b5d](https://github.com/gulingfeng365/xile-shop/commit/7ff1b5db92e05c52d6e3aa5671b2fa35f2d86b49)是开发检查点，不是官网发布。两闸默认关闭，原 GET 响应、查询及世界双时钟保持不变。正式训练尚需受授权的明确课程／签发者、同一角色和会话的真实当前脚点与场景，以及课程回执与资格修订同事务的正式来源；只看在线坐标不行，隔离回执也不能用。现有回岸按钮不依赖训练。

可单发的原生命盾防旧响应候选 `7fc38d1` 与课程独立，仍待普通授权 QA 的正式 GET 合约、现场 HUD 及回退验证。正式深水伤害需独立获批游戏事件和权威持久见证；正式角色接续需原生命周期／出生回执、资产和回退授权，不从课程或隔离测试派生。定时轮不登录、不写生产、不发站。未完成的不用其他清单任务顶替。

# 隔离试点与练习场复测资料

2026-12-27 的历史开发样本。以下链接固定到各自提交，涉及多个分支。仅供离线核对，不代表当前官网表现。

- [#13 练习场页面](https://github.com/gulingfeng365/xile-shop/blob/9b58643bfabc9a79ce649d17441f7072db54aa3f/site/range.html)
- [#1119 摇杆与双指测试](https://github.com/gulingfeng365/xile-shop/blob/d9cfc7d4f800d23316d219a3d10007ee0a23e8f5/tools/sport-view.cjs)
- [#1118 查房和预算浏览器测试](https://github.com/gulingfeng365/xile-shop/blob/fa8ac11e07cea18eed957e9551e26c62ad23b655/tools/area-budget-browser.qa.mjs)
- [#1140 17 条职业试点复测步骤](https://github.com/gulingfeng365/xile-shop/blob/46a88527201393bd5794e9b2a163a225f1b201f3/tools/world63-pop-offline-checks.md)
- [#1140 职业浏览器夹具](https://github.com/gulingfeng365/xile-shop/blob/46a88527201393bd5794e9b2a163a225f1b201f3/tools/world63-pop-service-browser-fixture.mjs)
- [#1140 制造业样例](https://github.com/gulingfeng365/xile-shop/blob/46a88527201393bd5794e9b2a163a225f1b201f3/development/society/world63-pop-manufacturing-seed.mjs)
- [#1303 大学教学试点](https://github.com/gulingfeng365/xile-shop/blob/c2dfb934b9e87a228239b95beb4a1ed69d30ebe8/development/society/world63-academic-service-owner.mjs)
- [#2171 整户规划合成样例和断言](https://github.com/gulingfeng365/xile-shop/blob/5b92f267cebbb3c2c7004275e9e023e39e8f4f03/development/society/world63-residential-capacity-evidence.test.mjs)
- [#1125 街景浏览器回归](https://github.com/gulingfeng365/xile-shop/blob/03dba75d8c869830bf477b1b54e4578209160a89/development/society/world63-committed-scene-layer-isolation.test.mjs)

## 证据

[results.json](results.json) 保存 48 组历史通过记录的分组计数、合成会话检查、两次临时 D1 服务流程摘要及图片 SHA-256。测试组之间有重复，不能相加计算独立测试数。保留原日志组名，800-post 对应 #2171，pop-634-session-green 对应 #1140 的制造面板，route1125-source 和 route1125-packed 对应 #1125 源码与打包版本。历史记录不包含完整失败日志、数据库副本或真实用户会话。

在 #2171 提交 `5b92f267cebbb3c2c7004275e9e023e39e8f4f03` 的独立工作区根目录使用 Node 24 执行以下命令，核对 [5 项断言](housing.tap)。耗时会有差异。

```sh
node --test --test-isolation=none --test-reporter=tap development/society/world63-residential-capacity-evidence.test.mjs
```

## #1118 合成页面截图

每档使用两个合成会话，换号后清空输入，未发起外部请求或业务写入。图片为面板截取，文件名数字表示浏览器视口宽度。金额只用于演示。

|视口|户型|查房与预算|承受力|
|---|---|---|---|
|320 × 568|[户型](320-physical.png)|[面板](320-paired.png)|[估算](320-affordability.png)|
|390 × 844|[户型](390-physical.png)|[面板](390-paired.png)|[估算](390-affordability.png)|
|1280 × 800|[户型](1280-physical.png)|[面板](1280-paired.png)|[估算](1280-affordability.png)|


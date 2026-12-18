# #29 · R119 商店／住房相关「券」的来源（只读取证）
基线 `7a55e227beace869390cd0be1761e0b468fb32d8`。未登录、未写生产、未修改币种、价格或功能。未核对其他装备相关术语。

- **公开店面 / 移动端共用商品字段。** 官方匿名对练分店 `/api/store?section=all&zone=arena` 实际 HTTP 200，`currency='联邦币'`，当次 `activePolicy=null`；顶层为 currency、startingBalance、activePolicy、zone、products；商品只有 id、name、price、description、originalPrice，65 个商品没有普通家具或券字段。 `site/_worker.js:1615–1619,2135–2139` 表明基本品政策/对练分店优惠直接影响 price，不发券；`site/app.js:174,292,316–322,666–667` 明写联邦币。不能把 `originalPrice` 与 `price` 的差当成用户有券。
- **正式租住装修。** `site/city2d-build-editor.js:45–46` 写「调整现有家具和饰面 · 不扣费」，`world63-home-build.mjs:69–86` 只按模板件和免费饰面验证，无 coupon 或付款参数。模板家具不是零售 SKU。
- **地图内确有「券」文案。** `site/city2d.js:3321,3505–3518` 的旧楼层向导和通用值班台把 `book.credit` 作为旅行券拼进文案，通用 note 即使为 0 也显示。正式 world63 标记下 `:3345–3346` 已从 HUD 排除旅行券，`:3536–3543` 禁止旧的 「租住 · 20 券」按钮，`:3672–3689` 不恢复、不持久化旧 book。通用值班台/二楼旧玩法文字的这些位置仍没有同样的正式模式文案屏蔽；这是源码可达路径，不声称已登录在手机版目击。它不是网站家具优惠券或正式钱包。
- V8 抽取实际 HUD/note 源码复验 4/4：正式、只读的 HUD 不展示券，旧 HUD 展示，通用值班台 0 券仍展示。若授权做独立修复，按现有正式模式旗标隐藏值班台和向导中的旧券文案，保留旧模式语义，不能顺手改官方货币或把券换算成余额。

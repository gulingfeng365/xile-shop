# 已登记家庭的购餐核对

`createNationalHouseholdMeals({env,readResidence: residence.readHousehold}, nationalHouseholdMealsAuthority)` 只在全国模式、`sandbox` 和 `isolated-v1` 同时启用时提供 `readHouseholdMeals(scope)`。由服务端传入当前带账户成员的住所查询参数。需要原住所模块核验过的全户名单，普通通勤证明不能代替。未加公开接口、写账、发餐、调度或数据库迁移。撤回时移除调用。

- 回读前后核对住所分配、首户名单、别名、代际、成员状态和世界版本。按东八区游戏日核对本人和同户成员各自的 `npc-meal`，核实同次出勤工资、到店、同意、商品报价、扣款与商家库存变化。重复、撤销、孤立或矛盾的凭据保留未知。无账户者标记 `no-account`。仅本人能返回实付额，不返回余额或其他成员的支付金额。
- `confirmedPurchases` 统计各自成交的成员人数。两人分别付款可计两笔。重复查询同一个人仍只计一次。换成员查询时 `householdDayKey` 不变，已有成交或证据冲突时停止本户当天的追加建议。此键用于汇总，无领餐和锁单效力。消费记录不能证明已进食或形成家庭库存，`consumed` 保持未知。
- 无授权来源时 `need:null`。可传现有 `createOfficialHouseholdPurchaseReader` 返回的私有函数作为 `readApprovedNeed`，保留名册的 256 条稀疏读取限制。只核对当天，已有足够可转移餐份返回 `need:false`，完整证明支持同一门店的一件食品且本人可支付时返回 `need:true`。缺货、预算不足或证据不全均不替代批准。
- 仅在未配置上述函数时可独立接入 `readSignedNeed(scope)` 与 `readTrustedIssuer(keyId,source)`。需要 `formal-household-shopping-budget-owner` 以 Ed25519 签署 `residentialGrantBytes(payload)` 并提供 `{payload,signatureHex}`。签名覆盖完整当前成员摘要、当日本人、住房、预算、可转移库存、实际位置及到店报价凭据。两次核验同一有效回执和未撤销签发方，原商业模块重读商户原行。普通意图或旧名册拒绝结果均不能启用此路径。仓库未配置正式签发方。

用 Node 24 执行 `CITY_NATIONAL=1 node --test --test-isolation=none development/society/world63-national-household-meals.test.mjs`。内存 SQLite 运行现有开户、工资、柜台消费程序和交易触发器。回读阶段启用 `query_only` 并核对变更总数。264 人表用于验证跨过旧稀疏上限，签发方和住宅授权由测试夹具提供。该测试不表示正式库已有相应人口、授权或交易。

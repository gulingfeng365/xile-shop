# 云埠市面包房收银员独立试点（R481候选）

本候选仅使用隔离合成居民、已核验现实游戏地图和既有职业/场景/签到机制。不是正式零售企业经营、正式员工工资或正式玩家钱包。

- 真实地图 `district-1-6`（云埠市面包房），收银员 base:1。合成工作者 local-10633-10690-0，住所 road-890730574，街道距离41.277m；合成顾客 local-10631-10691-0，住所 road-890813881，街道距离82.277m。两者不生成正式NPC。
- SQLite及实际原生 Workerd D1 端到端均通过：真实录用、6步通勤与两个门、等07:30→08:00私人时钟签到，12步顾客移动，实际已有游戏 `quote(f)` 和 `act(type:shop)` 两次销售，24联邦币/份。顾客余额100→52，营养餐0→2，门店隔离现金0→48，库存2→0；第三次因无库存拒绝，重复请求不扣费，服务回执2，工资0。
- 独立 SQLite 初始种子 SHA256 f41a258ddccee825cddbccdfce42c57444a539bc22f706eac247c8f85aee0068。52 schema statements，15个表精确FK回放，8条初始插入，初始 head=2/2、07:30、无任用/签到/销售；aggregate SHA256 523c03c2c03dd59dcc71996ad06ee109478e3434dc196df3c4f947718a37d124。使用 tools/world63-retail-seed-validate.mjs 生成 replay statements；先插 duty head 原始1/1，再触发 customer 使2/2。
- 实际 Chromium + native Workerd D1 编译候选完成27次UI POST（录用1、通勤起步1、通勤6、等候3、签到1、顾客起步1、顾客移动12、结算2），四视口无横向溢出、页面完整刷新保存2/2；20次初始渲染替换、延迟 GET/POST 中保留原禁用按钮，无重复写入；普通用户/混合标志拒绝。
- runtime esbuild0.28.2、browser ESM/ES2022/minify、CITY_NATIONAL=1（globalThis.process及process.env均定义）。原始 SHA256 82a4e6c05c1d1c329ad40dbf370d0c4cc33f1fdab4cba3da554e8efd5b24cde8；148编译输入与 R481 exact baseline 核对，唯一旧路径差异 site/city2d-streets.js 已重新编译并逐字节一致。
- 保护入口 /api/world/world63/pop-retail-pilot、页面 /open-world?pop-retail-pilot=1；新独立 D1 POP_RETAIL_PILOT_DB，不得与XILE_DB、教师、医生、保洁、生命周期、劳动市场共用物理ID；ACTIVE=isolated-nonplayer-v1，ID=trial-retail-city1，EPOCH=synthetic.pop.retail.city1.v1，独立UID最小权限门禁。
- composable host patch against R481 prior SHA45dd490469a693364a6011ee6ef1bf92b8a0af9ae9e640fdad81b0d985e7f54a produced SHAce39a8c264969e953a6e3e91c0164aa601e44bfdef089350ea0061923f72f02e；184→185 assets，181 unchanged，旧资产仅HTML/city2d/society的精确缓存和独立保护挂载；正式发布前核对最新版本再组合。
- 未改动正式玩家/正式NPC数据、真实资产、正式工资和时钟。未发布，不冒充官网验收。根代理统一发布时须对最新正式源码补同样三处 host/cache token，保留既有成果；回滚旧 Worker 不清空独立数据库。

- 精确组合 Worker host 进一步通过真实 Workerd Cookie 授权、4组页面 marker/CSP、3个缓存链路资产、27次原生HTTP动作、2条服务回执、普通账号拒绝、正式夹具余额不变。测试采用独立本机服务真实 Origin，不接触生产库。输出 `{"exactHost":true,"markerAndCsp":4,"cacheAssets":3,"realCookie":true,"actualNativePosts":27,"receipts":2,"ordinaryDenied":true,"formalFixtureBalanceUnchanged":true}`。

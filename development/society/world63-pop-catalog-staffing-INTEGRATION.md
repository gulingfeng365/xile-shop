# 独立招聘市场 #29 / #32
依赖 #524。仅为经批准的独立非玩家合成招聘试点；不创建正式岗位或更改正式数据，不发工资、不模拟已实际到岗。12 个行业每类一个批准样例岗位，含 1 个预算不足的岗位；其余 204 职业目录不是招聘授权。14 个合成人员的 map resident ID 来自现有地图住宅和日程证据；其年龄、劳动籍、资格、偏好均明确合成而非正式档案。

## 接线（由唯一正式集成者完成）
1. 最终基线包含 #524 与本分支。不修改共享入口的其他功能。
2. 使用单独且物理 ID 明确不同的 D1（不得等同 XILE_DB、现有 POP、其他任何试点库），先核查已授权的专用环境，配置绑定 POP_CATALOG_STAFFING_DB，WORLD63_POP_CATALOG_ACTIVE=isolated-nonplayer-v1，WORLD63_POP_CATALOG_ID=catalog-staffing，WORLD63_POP_CATALOG_EPOCH=synthetic.catalog-staffing.v1，WORLD63_POP_CATALOG_UID=专用低权限测试UID（服务端秘密配置，不入仓），沿用 WORLD63_OWNER_ROLLOUT、SOCIETY 正式门禁。源代码物理库不同不能单凭 JS 对象不相等判断，应查 Cloudflare binding ID 和结构。
3. 初始种子由 native.test.mjs 的 XILE_CATALOG_SEED_DUMP 参数生成；只在确认该全新独立库为空时，逐条执行 schema，然后严格按 rows 顺序插入；不要改任何正式表。声明授权、回退点和测试账号。
4. 现有服务端真实会话授权回调接入 createProtectedCatalogStaffing({authorize})，仅在路径 catalogStaffingPath 时调用；不要用浏览器提交的账号来实现 authorize。GET /open-world?pop-catalog-staffing=1 由 catalogStaffingPage(url,env,uid) 通过后才发 data-world63-pop-catalog-staffing="1"，与其他 pop-* 试点互斥。其他用户不可见。
5. 在现有城市生活面板中，检查服务端 admission data attribute 和唯一 query，动态导入 /world63-pop-catalog-staffing-ui.js，仅创建一个持久 host；复用同一 DOM 容器和 mountCatalogStaffing(host,{admitted:true}) 返回的实例，普通 society 刷新不得重建此节点或重复发起招聘请求。现有项目的 marketHostHook 可参考。
6. 实际官网验证：先用普通/未授权登录查看 404/不显示。然后指定专用试点号，点击“申请岗位”：居民10（不足预算）与居民14（无资格）均拒；居民1与居民13争同一岗位，只一人录用；其余有资质居民可申请不同职业，刷新保留各自任职、薪资报价、排班；11人任职，工资0。正式全国职业人数等不受影响。
7. 回滚：禁用 WORLD63_POP_CATALOG_ACTIVE，卸载精确路由和展示（其他 POP 不变）；保留该独立 D1 试点审计历史。不可重置正式账号。

## 可复核的本机测试
`CITY_NATIONAL=1 XILE_POP_NATIVE_D1_MODULE=<miniflare>/dist/src/index.js XILE_POP_ESBUILD_MODULE=<esbuild>/lib/main.js XILE_CATALOG_SEED_DUMP=/tmp/catalog-seed.json node --test development/society/world63-pop-catalog-staffing-native.test.mjs`
实际 Workerd HTTP / native D1 使用两个不同本机数据库，未经授权请求/错误模式/混用页面参数/伪造 wage 被拒；跨行业招聘、末位并发、重播冲突、11 位人员持久任职与排班、14 位唯一身份、工资0均通过；名册和费用不写入名为 XILE_DB 的独立假正式数据库。原 #524 的 204 种合成雇佣回归证据仍有效。此测试不宣称生产部署或官网验收。


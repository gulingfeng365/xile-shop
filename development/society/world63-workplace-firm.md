# 已开业企业的室内恢复

适用于原有 front-* 总店和分店。接线只使用原公司列表、地图、楼梯和碰撞检查，不写角色、地图、资格、工资或账本。当前公司、归属门店、行政区、门牌、营业状态、脚点或楼层不符时不恢复。命名干道须同时命中街道和城市信息。旧版室内记录没有企业历史版本，无法区分同址同业同名的历史更替，因此恢复仅用于显示，不能作为到岗凭证。

## 交接

1. 当前基线必须已经装有楼层图和 resumeWorkplace 或 workplaceContinuity。对可信的本地完整制品运行 `node tools/xl32-g09-firm.mjs OLD MAIN_SHA256 CITY_SHA256 PAGE_SHA256 NEW`。校验原三个摘要，确认只有 city2d.js 和 open-world.html 改变，回退原版本。不得把本机重建的 Owner 用于上线。
2. `CITY_NATIONAL=1 node development/society/world63-workplace-firm.test.mjs` 和 `CITY_NATIONAL=1 node development/society/world63-workplace-space.test.mjs` 合计 9 项。63 城 9 行业各一总店一分店的合成场景核对 1,134 个门牌、3,276 次楼层恢复，拒绝关店、歧义、错城、错误楼层及墙内脚点。未增加正式登记。
3. `CITY_NATIONAL=1 node tools/xl32-g09-browser.mjs NEW NEW_SHA256 TEMP_DIR front-0-2:390:branch front-0-0:320:firm`。仅内存库，原模型首班开业，并用独立经营者提交 found 和 expand。访客从核验的人行位置入门，逐层步行到服务点并刷新，原楼梯返回街道。没有点击计薪动作。此例不测试跨城导航。

## R594 源码重建实测

Git c5cce415。原图清单缺少 7 个已有依赖，采用 G07 临时副本补依赖的 200 项本地测试资源。基线 9f8808757763d879be7078c57d35ef5b26a5f80da61e6261a0df13e99970decf，旧版面包房展示台刷新退至门外。新主件 807bad707a9ec0c4ac3863dad931689dcbf12bc6a6a052aa9faf6e81ae298017，保留 198 项静态资源。两例 13 段完成，3 楼新闻编辑室、2 楼值班台均能原位恢复，访客余额 100 不变。官网和生产制品待统一接线验收。

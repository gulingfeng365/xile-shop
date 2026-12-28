# #528 独立招聘试点 · 缓存链补充交接（不占发布槽）
基础 PR #524 40f4649 + #528 66a379a13ee4938d2dd879a8942dc291724eceed。正式独立库已完成三阶段初始化，#528 comment 8084480415，14 合成身份、seedDigest 4402095380670d6f8f30816ba6e399a2be469c37a10850d8bfa62d3af94d1b87，初始化时 ready=1、经济回执0、未录用。**不得重建、重新种子或把本地测试库当成正式。** 当前仍待专用账号安全登录与统一正式发布；本文不执行任何云绑定、D1写入或流量变更。

## 修复
原 #528 packer 只修改 city2d-society.js、加入新招聘 UI。G11 #528 comment 8083472532 已指出：如果 HTML→city 模块→society 模块尚使用旧的缓存 URL，返回旧浏览器缓存的 common module 就不会执行招聘 host。新 wrapper 保留原 packer 的所有服务端精确锚，使用输入制品 SHA-256 强制核对实际基线；对三层引用各自保留旧版本串并追加子件实际内容 SHA 前12位；旧资产183/186压缩字段逐字节一致，仅三个父资源变更及一个新 panel。三处逆向检查恢复原 #528 provisional packer 制品；现有未受影响模块、服务端访问控制、农场和交易逻辑不被重新打包。正式专用账号仍需从实际登录的普通测试会话访问受保护页面，混合 flag、普通号均拒绝；必须刷新原页面，不能声称一个早已打开且不刷新的旧 JS 会自行更新。

## 精确复算
请唯一发布者从正式活跃版本核实**完整**五个旧辅助模块、服务端 bindings、当前 main 哈希及唯一槽；只在授权范围再执行。
```
python development/society/world63-pop-catalog-staffing-exact-cache.py \
  ACTIVE_MAIN.mjs /tmp/catalog-candidate.mjs site/world63-pop-catalog-staffing-ui.js \
  --sha ACTIVE_MAIN_SHA256 --manifest /tmp/catalog-candidate.json
node --check /tmp/catalog-candidate.mjs
```
实际已验证两基线：
- R501 main d4ac6a06251dcda1eca8c09a6b3c26a42ac482ba88f38d25a3a45f2d08abbc5d → candidate 49dd63ee46bc61937d16c938ec9f25683380690384b2bb355a4ac67709c4c389（精确 compose、3+1静态链、逆向检查、语法）。
- R502 装修组合 main 253d2ffca3eaed85d55eec6148277d541fc72c2b6f163c5e42892c56f7b94da1 → candidate 801c8866aa995becd5ec477914d268a5a62145e4877a8b9fe05975e813b4eccc（完整原生测试，下方）。若正式版本更进一步，用相同 wrapper 重算，不覆盖其他组制品。

R502 静态哈希：
- open-world.html 19c3cf2553e645bf322761821a07ba39e9eea6e5911015c188f413ef204cade7
- city2d.js 1c5a291c672a620ece58aeea5eddd7a40cb9f005a8570592da918ab88673e0a1
- city2d-society.js 75bdbdabe099f7bf7d87f9c2232d62d785e4b0d28942a8cd5f9128930cb4be95
- world63-pop-catalog-staffing-ui.js aea82c8ee879fc519b6efb5be43068af18504cd3efdf3cea738c231996608388

本次 runtime 从实际 #528 gateway 源使用 esbuild 0.28.2 构建，e3a1c58b79e755005786161e8d2b3d71a85831fe69dda7e7b6690a25b51359e0（与 R489/G11 已验版本一致；R494 另一次 esbuild 产物653d3576... 不冒充此次测试）。实际本机七模块与旧五个官方组件哈希核对：teacher 0c523b87806b466bb3d2266887cfeb465db5e31d1a041a83c877ab2ba3f56803；service b75ab454bd50ba5b6de41c10469e416e1abba01686db0af837e9c45f3ed34eb5；lifecycle c74c373a3909955635659e242eb1e3794d31e7b5c725e42ee78a0c1c8fdfb035；named market 385ebef1ae9becbf3b7e5f912eff68d6734640e552c9e23468395d2d06a8baf8；retail bafb9515349e165291d41c397690e87177c732599d7ed5d600b0fecf584f141c。
```
# 仅本机原生D1，合成 cookie、身份，distinct UUID
XILE_POP_NATIVE_D1_MODULE=PATH_TO_MINIFLARE_4/dist/src/index.js \
   node development/society/world63-pop-catalog-staffing-r492-main.qa.mjs \
   /tmp/catalog-candidate.mjs EXACT_FIVE_OLD_MODULES_DIR \
   /tmp/pop-catalog-staffing-runtime.mjs \
   development/society/world63-pop-catalog-staffing-initial.json ACTIVE_MAIN.mjs
```
最后一个参数仅为新缓存测试开启参数，旧回归命令仍兼容。实测结果：
```json
{"actualCompiledMain":true,"moduleCount":7,"actualA2HashedCookie":true,"expiredAndOrdinaryDenied":true,"mixedFlagsDenied":true,"cspOnlyAuthorized":true,"packedSceneAndUI":true,"existingRoutesHiddenWithoutBinding":true,"nativeD1Appointment":1,"wagesPaid":0,"formalWrites":0,"cacheGraph":{"warmOldModules":2,"graph":[{"label":"returning","htmlCacheControl":"private, no-store","fetched":3},{"label":"fresh","htmlCacheControl":"private, no-store","fetched":3}],"actualBrowser":false}}
```
测试返回版缓存预装精确旧 Worker 压缩前的两模块及旧 URL，随后使用真 Workerd HTTP 的授权页面及新版本的真实三个模块，其 URL 不命中旧缓存，每个内容SHA一致、缓存版本SHA匹配。新会话用不同合成 token 授同一合成账号，真 HTTP 结果相同。浏览器渲染没有重跑，环境 Chromium 包装器指向的二进制不存在，不冒充官网验收。合成 native 录用1、零工资；本机隔离 seed 回放零写入（3批不重跑），正式数据库模拟库 POP写0。真实 D1 未读取或修改。

发布后专用低权限账号的真实页面验证：从已打开旧城市页面导航或刷新 protected query，再新会话访问；检查打开招聘板、查报价/排班、按已有#528验收许可操作（勿用正式玩家身份/资金，不主动重复录用）。正式已初始化专库只读核对当下标记，不重建；若真实专用登录仍无法进行，不激活候选。回退用上一已核实 Worker，保留独立D1审计历史。

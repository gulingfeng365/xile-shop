# R510 独立招聘试点：正式源交付候选（#524 + #528 + #608）
正式父提交 cfb0c3944ff29c8bca3d181911a1b6178bf0171f；此 PR 仅叠加三份既有候选 20 个独立源/测试/UI 文件 + 动态精确构建器与本文、构建证明。无旧共享入口覆盖，不新建或初始化云数据库，不占发布槽。R510 官方 main SHA 08ca5e6e16f9172b03ad1aeab7c005365466971eac49ecd958e5312f9dd64620。

精确动态构建（独立目录，实际官方主和原5辅助模块必须先核实）：
```sh
XILE_POP_ESBUILD_MODULE=PATH_TO_ESBUILD_0.28.2/lib/main.js \
 node development/society/world63-pop-catalog-staffing-exact-build.mjs \
  ACTIVE_MAIN.mjs ACTIVE_MAIN_SHA256 FIVE_OLD_MODULES_DIR NEW_OUTPUT_DIR
```
实际 R510 候选主 8584ed543f11e8e4a8019633de254ca2360c8c7ff4ada3e75c599bed18179e0e，原187资产184字节完全保留、3父+1新panel，R499农场/R500扩招守卫和后续所有服务端文本仅被原#528精确唯一锚接线。保留现有5辅助模块的SHA；新增招聘 runtime SHA 1a1675838d34b998dec827d0a0d6ba6be958d26f10a8998fd1cdb30e74196bcc。由于 R510 的铁路/地图共6个传递依赖实际不同，已使用最新源重建 runtime，不混用旧  e3a1c58b…；release-hashes.json 记录59个输入SHA。两个制品语法均通过，原R504真实7模块native与缓存验收见 #608 comment8086952354；针对新runtime的必要专项复验随后另附实际结果，未部署。

## 已初始化正式独立库及最低权限
实际#528 comment8084480415 记录独立 D1 一次性完成3阶段、ready=1、14合成身份、经济回执0（当时）；禁止重建或重复 seed。统一发布者应只读核对本库和完整现有物理绑定，确保 UUID 与 XILE_DB/其他试点全不同；实际专用测试号已由用户授权的主代理安全登录 QA2（本组不接管该会话、不读取UID或凭据）。
本批仅需以下五新增绑定，原有全部保留：
- POP_CATALOG_STAFFING_DB · d1 · 物理 UUID 4dca22d3-01a8-4a2f-9ab4-d12699108246，库 xile-pop-catalog-role-staffing-pilot。
- WORLD63_POP_CATALOG_ACTIVE · plain_text · isolated-nonplayer-v1。
- WORLD63_POP_CATALOG_ID · plain_text · catalog-staffing。
- WORLD63_POP_CATALOG_EPOCH · plain_text · synthetic.catalog-staffing.v1。
- WORLD63_POP_CATALOG_UID · secret_text · QA2 已验证的内部 UID，由唯一发布者按授权安全绑定，本文件不记录原值。
保留现有 WORLD63_OWNER_ROLLOUT、SOCIETY；仅窄门禁，不给普通号提供招聘试点，不改变正式角色/钱包/岗位/工资数据。

## 正式浏览器最短验收
仅使用根代理当前已核实的低权限 QA2，按统一发布槽与回退版本。发布后网址 https://xn--fjqs1p.shop/open-world?pop-catalog-staffing=1 ，如旧页面已打开须重新导航/刷新。用正常游戏 UI（无需走到某建筑）点击按钮「城市生活」，在默认首轮「本市 · 就业与经营」卡片中往下找到「全职业招聘独立试点」（不是既有普通“招聘”目录），稍等正常面板加载。
1. 只读确认：可搜索职业204、获准岗位类别12、14试点居民、当前任职0和工资0（若已有记录，按真实数值核验，不重置）；本组数据明确是独立合成社会，不是正式任职。
2. 点击「试点居民 1」这一行的「申请岗位」一次，预计录用成功，任职0→1，该岗位空位1→0，居民1显示已任职、08:00／240分钟排班、明确工资报价（报价非发薪）。不要用其他人的账号或用 POST 手工模拟玩家点击。
3. 浏览器刷新后再次打开同一功能；任职1、居民1在岗资格与排班保持，已付工资0；正常刷新不应产生新的经济回执。随后点居民13（同一岗位竞争）应失败，点居民10（预算不足）与居民14（无资质）应失败，任职数不变，工资仍0。根据原本实际扫码状态选择未完成场景，不重复已确认成功动作。
4. 正式完整11人任职路径若由站长要求，可继续对居民2–12除10逐一点击一次；同一岗位只录用1名（1与13竞争），14人中最终11任职、11条唯一 market-hire receipt、14个独立身份、工资0。如执行这一步，不再声称空库，保留合成预约。已有 native 全11分支仍为隔离，不冒充实际官网。
5. 发布后真实独立 D1 的只读对账应看 pop_pilot_economy_receipts 总数和任职显示是否一致；首次成功1条，拒绝、刷新、重放均无新增。不要人工重播生产请求、不要改正式QA2资产；回退为前一正式Worker且保留独立D1历史。

QA2是专用观察/操作帐号，不是被录用的角色；测试现在由主代理实际进行，不把专号登录当作招聘功能验收。

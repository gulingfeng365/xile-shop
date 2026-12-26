# 独立实名劳动市场候选验收（R475）

本候选仍是独立合成试点；不是正式人口普遍任用或工资系统。当前尚未生产部署。

- #479 + #485 逻辑保留，隔离现有教/医/保洁及人口生命周期所有者。固定两个合成居民、两个实际地图相邻门牌（独立合成登记经营状态），批准报价24/12联邦币，自愿离职与原子转岗。
- SQLite实际21项（15经济所有者、6市场）通过。原生Miniflare 5.20261217.1/Cloudflare Workerd D1实际5项通过；含并发一席、预算不足、部分活跃所有者拒绝及受保护五阶段。
- Exact initial capture SHA256 `a382d6a23d7d10543f9383648689e5a7c934dd70ff196e5cc43a95dca92a10ef`；22 schema statements，7个表逐行一致回放（FK ON）。初始化顺序：meta → identity proofs → identity records → identity receipts → economy head。
- esbuild 0.28.2、browser ESM / es2022 / minify，CITY_NATIONAL=1。R475街道源重新编译，runtime SHA256 `385ebef1ae9becbf3b7e5f912eff68d6734640e552c9e23468395d2d06a8baf8`，与先前编译完全一致。
- 实际编译Worker HTTP 5/5操作，5唯一收据、普通UID拒绝、工资0。随后真实Chromium + 同一实盘Workerd D1验收，用UI实际逐项点击：甲求职→乙求职→甲自愿离职→乙转岗→甲再求职；全页面刷新保留5/5；390×844、844×390、768×1024、1440×900四视口无横向溢出；混合试点查询和未授权UID不挂载。输出 `{"actualChromium":true,"nativeWorkerd":true,"stages":5,"viewports":4,"refreshPersistent":true,"unauthorizedHidden":true,"mixedPageFlagsRejected":true,"receipts":5}`。
- 生产入口需独立物理 D1，绑定 POP_MARKET_PILOT_DB（不得与正式库、教师、医生、保洁或生命周期库同一ID），显式私有UID、mode=isolated-nonplayer-v1，固定 ID=named-shop-market，epoch=synthetic.pop.shopmarket.v1。API /api/world/world63/pop-named-market；页面 /open-world?pop-market-pilot=1；owner-only + ordinary dedicated test account。
- host patch 参数化精确上一版 main/society hashes，实际验证R475与独立生命周期候选的组合主文件；后者183→184资产，182不变，唯一旧变更city2d-society.js。部署前用实际当前版本重新生成；形式Git里合并对应society hook。
- 回退仅回滚发布的Worker版本，不合并任何正式或其它试点库。必须以真实官网按钮及远端独立D1回执完成最终验收；本地证据不冒充正式网站结果。

## R478 再渲染修复复验

正式基线 `205a293d8ee8a99bc0394079440b4dc62ad51f25`，继承 #497 已测核心。修复 society 异步同步时重复替换 DOM 的问题：只持有一个稳定挂载容器、一个加载承诺及一个控制器，受保护区加载及请求失败具有可见提示。发布工具精准替换本版 open-world.html→city2d.js 和 city2d.js→society.js 的缓存版本符，兼容生命周期随后版本。实际 Chromium + native Workerd D1 完整五阶段，开启20次连续真实 DOM 替换并人为延迟 GET/POST 600ms：GET只一次，五次POST期间反复挂回原禁用按钮、重复点击零写入；最终5唯一回执，刷新5/5，四视口无横向溢出。仍未正式发布。

# 第10组：正式游戏货币显示修复（R812）

站长要求喜乐.shop 游戏内统一「联邦币」，不是「元」。R810 实际官网城市生活、企业/工资/最近消费入口存在旧单位；R811又核实车队计价/日租文案。仅修确认的正式客户端显示，不修改金额、费率、价格、货币数值/币种数据库、账本、支付授权、权限、银行品牌、后端或数据。旧 R810 39个社会入口、16个企业、1个招聘、7个生活预算、6个交通罚款、1个个人日志、7个主界面，共77个唯一文字锚；实际原 `city2d-fleet.js` 对22个车辆报价调用输出旧单位，在 society 本地用原 formatter 的末尾单位纯适配，仍使用原数值/千分格式。不改变 fleet 源。

## 精确制品

- R812 active/latest: 0fe1b7a5-58e9-4c30-8cf2-6abeea9b93a0，deployment 4006a439-c1b9-4384-a270-a8597bef12d4，main 9610b86cb273d00aac46024f84ba1043cd426134738a020c9c59747b28868a48；
- 实际只读内存合成候选 main 0b5b4156a09ed9a015966bbb01b3d584a2b138e09110dc9eadfb7acfc9c32083；8/267 packed gzip 键变更，其中七个客户端JS、一个 HTML 仅缓存引用。旧 R811 回库UI额外变更已经在父源中继承，旧文字锚唯一且原回库内容不覆盖。
- 六叶子/主界面均不在 #1206 静态地图66闭包，**66个静态摘要输入字节不动**；所有其他 packed keys、后台模块、绑定未修改。逆回逐字等于完整原 main。
- #996/#1229等共享宿主 cargo/其他代码不得覆盖，composer 只认唯一旧文字上下文及当前精确 asset SHA；当父版变化须重新 pin、独立 #32 队列，actual/latest 不同或锚冲突即拒绝。无源码整包覆盖。
- `city2d-jobs.js` 的旧单位确有3处，但其属于66静态地图闭包，修改本体还会影响24个 import 消费者含 roam。此次**明确未改该处**，以及同类其它静态闭包字符串；需要不改静态本体的消费侧显示适配或专项静态迁移。其它不在本批的市场、小组件非全部币名完成，不夸大全项目覆盖。

## 验收与回退

工具只导出 `composeCurrencyDisplayAssets` 与 `composeCurrencyDisplayPacked`，均要求明确父 pin、哈希和精确旧锚；不调用 API、不发布。CF 受保护进程内先核对同一100% active/latest、实际父 main 与8个 asset SHA，解压/替换/重压，确认8槽外逐字不变、所有66闭包不变，逆回完整原 main。gzip 内外需原样正逆验证，正式串行发布与正式真实QA由统一发布人负责。实际R812 CF 内存生成的新SHA见 proof。无需生产写、变更绑定、改变金额或取得新的玩家权限。

本地原生 Node 对真实8公共资产以原父 SHA 核验并运行同一 composer，8/8新未压缩SHA与CF相同；原/新7 JS模块语法 native parse 14/14；移除新增cache token后所有数字 token 序列原样；世界纪元保留；旧 formatter 数值0、2、12、21、100、999999和千分位不变；不匹配父 SHA 拒绝。另一个实际原生 Node ESM 回归用原/新小模块与**明确虚构**的最小DOM、按钮和数据。经营9按钮、购买21、工资12、进货48、审批23、追加60、返还30、交通罚款60、预算21、个人日志60均换显示且模拟交易/罚款请求 payload 完全相同、预算/周估计算术返回完全相同、0生产请求。**本机真实 Chromium 在启动前阻塞：已装 wrapper 的二进制目标缺失，Playwright无本地浏览器 bundle。不能冒充正式官网或移动端实测。** 正式上线后使用专号正常打开相关界面和已有单价，不为验收执行业务交易。

本地复现仅使用获授权的 R812 public client gzip 文件，不能提交完整 Worker/任何数据。准备独立临时目录：

- 原8个公开文件解压后存 `old/<basename>`，建空 `next/`。
- `tools/world63-g10-federal-coin-display-packed.mjs` 复制为 `compose.mjs`，`tools/fixtures/world63-g10-federal-coin-display-r812-proof.json` 复制为 `proof.json`。
- `tools/fixtures/world63-g10-federal-coin-display-native.fixture.mjs` → `native-check.mjs`；`tools/fixtures/world63-g10-federal-coin-display-dom.fixture.mjs` → `native-dom.mjs`。
- 在该临时目录执行 `node native-check.mjs && node native-dom.mjs`。前者校验精确SHA并生成 next；后者只为测试创建明确假的独立 imports，不可覆盖真实文件，重复需新的临时目录。
- 回退为原8槽 gzip 值，候选工具的 `inverse` 保证准确恢复原整包。未保存或公开任何生产整包，仅精确源差异和公开资产的SHA。

本 PR 仅申请可独立交付的显示层补丁，源合并不是网站验收，当前未部署。

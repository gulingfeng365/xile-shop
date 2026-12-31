# 普通休息按钮：仅与实际当前班次互斥

现役新地图和原地图5个安置点、租住和自有住房休息入口的按钮仅检查 `me.work / me.rested / me.energy`。原 `rest` 业务还明确拒绝 `me.assignment`（当前正在执行公共勤务）和 `me.tram`（当前正在值乘），因此这两个真实状态中按钮显示可点，原业务却拒绝。之前 `work` 已被禁用。本补丁仅在原有 UI 依据当前这三个实际班次状态禁用并显示原因，同时显示本班已休息、体力充足、世界暂停的原原因。仅有工作/职业/队籍、没有实际正在运行的班次时仍能按原资格休息。租约、产权、安置点、价格、体力恢复、瘾力恢复、世界时钟、费用、正式权限和服务器完全不变，不自造安置资格、不增加定时或写请求，不把同一个班次其他动作禁掉。

现役 R1109 新图 active / 源仓库 `city2d-society.js` SHA256 ec55da8e…→973e54c912dfaca935b589b094ab91abbc1ad6ef4c78ce7f9e1c4d3aafc39ec0；legacy 8a870b29…→2061e380b31624dcf231be2a1267fd0d7de22e68418338077753824e64453650，七处唯一正逆并完整复原；两个实际JS Node语法绿。源仓库 `9fe37e430649cb05ea4f3f7fbe63cdefd0bc91be` 与现役 active 字节相同。与 #2107 医疗独立两资产原锚两种顺序字节相同，组合 二修后 active28fb1c4487afb92747e74c54e16aee3607c1ed0609ef99444916aa2b9ab62bb9 / legacy 45d1d2499573346f3b98fad54fd49fd6a381d1e6d99b1b14a612e56c99d1cbe5，原逆可复。未部署，实际发布须基于统一当前制品唯一锚重算，不整文件覆盖其他开发组。

## 实际隔离回归
- Node24.24 原认证游戏 owner + SQLite 内存合成账号原合法租住两套，虚构本地世界；A 原正规 `enlist→reportIn`，B 原正规 `takeLine`，确实建立不同真实业务的现有班次状态。此时双方通过原 `rest` 都被拒绝，体力、账户与原休息回执数量不变。正规 `cancelDuty/releaseLine` 后，两人休息均按原规则恢复30点体力（上限100），各仅1条原零收费回执；A仍有队籍，未正在勤务可休息；同班二次原业务拒绝。未访问、修改任何实际账号、正式时钟或生产存档；该内存测试不宣称官网现实业务。
- 实际 Chromium158 390×844，采用两个实际发布前端精确五处原呼叫和新函数、DOM。原两个活动班次所有五按钮均显示可用；新所有五处正确禁用并显示对应公共勤务/值乘原因。已加入队伍但非勤务、正规结束班次、有效休息仍可用；普通未开班任职不被误认为正在执行班次。现有本班已休息、体力满、普通正在工作、世界暂停原禁用不变且附精确原因。实际浏览器0正式请求，无正式写；测试fixture中仅生成原旧按钮本地事件用以证明前端错误，原认证owner分开真实核实被拒和恢复。

复验：
```sh
CITY_NATIONAL=1 XILE_REST_ACTIVE_BEFORE=/path/to/exact/active.js \
 XILE_REST_LEGACY_BEFORE=/path/to/exact/legacy.js XILE_CHROMIUM=/path/to/chromium \
 node tools/test-world63-ordinary-rest-ui.mjs
```
默认原 owner 取所在工作区源码。可提供独立授权的原 owner 源码 `XILE_REST_OWNER_FIXTURE`；若现有 Playwright 未在默认目录，指定 `XILE_REST_PLAYWRIGHT_PACKAGE`。不联网、不新建生产角色。官方验收需独立授权测试号在正规住所和班次中实际操作，隔离不等于官网验收。本补丁不修改出行、正式数据、权限、资产或其他UI。

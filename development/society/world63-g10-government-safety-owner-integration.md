# 第10组｜政府治安的真实只读接续（组合候选，仍未启用）

任务 [#29](https://github.com/gulingfeng365/xile-shop/issues/29#issuecomment-8121727356) / [#32](https://github.com/gulingfeng365/xile-shop/issues/32)。已核实当前集成基线 `2191e91a5d4ae3b6574e5533fc45bd3667e2afcb`，较第一轮基线包含后续 policeCall 范围保护等变化。继承 #1092（现存警情只读）、#1115（政府只读适配与面板）、#1127（匿名现场完成历史）已有成果，在同一最新基线上复测，组合形成一个独立接续 PR。**三份旧候选不应再与本组合候选重复合并 / 发布。**

本次只改第10组自己的适配器、面板、测试、文档，并新增独立的真实 owner 入口适配器和专属市政 UI 槽。未修改九组/集成组的共享政府入口、Worker、model、legal、presence、municipalPanel、地图、数据库结构、人口、资产、权限或正式部署；不占发布槽。保留 #1061/#654/#1069 的过滤与当前 #1100／后续警情逻辑。

## 真实授权与只读

- 原 `development/society/world63-auth-entry.mjs` 确有导出的 `authorizeWorld63(request,env)`，用已有 `__Host-xile_session` 的 hash 和 sessions/users 查询；原 `authority-read.mjs` 确有导出的 `readAuthority(env,uid)`，复用真实世界时钟合同和正式头部。独立 `world63-g10-government-safety-owner-feed.mjs` 实际导入这两个原有函数，不能以任意用户传入的 UID、角色标签或 scope 取代它们。测试真正执行原两个函数、原时钟解析、原 `municipalView`、原 `legalAction` / storage / SQLite schema，而非仅用模拟 auth 回调。
- 继承 #1115 既有同城正式市政办事员/审核员角色1、2，当前真实任职、在岗、未停职/失能、本人原工作位新鲜步行位置、同代身份、正式世界和会话双重核验。现有办件权限**不自动授予政府治安读取权限**；服务端候选仍需站长确认此用途及共享 owner 实际启用门禁。精确 `WORLD63_G10_GOVERNMENT_SAFETY_READ=owner-approved-current-city-municipal-read-v1` 未设置。只读 GET 固定 API、本城、服务端内部 capability、原 owner rollout，缺任一必要条件依然关闭/拒绝。正式时钟/资料服务故障返回 503，不把系统故障伪报“无案件”。
- 合并读取 #1092 现存每人最后一笔保留警情与 #1127 已采集的结案统计，两者各自必须是**同一版本快照**；会话、角色、CID/代次、岗位、世界版本在两份读取后再次核证。历史源损坏/缺业务证据时保持未知；本次保留记录与历史累计不能相加。未启动历史采集、遗漏、老角色、停用间隙仍不声称覆盖全部。政府统计缩小至宽5计数及5游戏分钟时间桶，少于五份隐藏。历史响应时间取第50百分位近似桶，60分钟尾桶显示“至少60游戏分钟”。现时在岗总量、完整司法统计和公共安全满意度没有权威证据，都保持未知。原始个人信息、轨迹、案号、私有回执、原始计数、历史版本边界不出响应。
- 本模块**只读**：原 #1127 写入候选 `begin/stagePublicSafetyClosure` 不接共享 Worker，不启用 `WORLD63_G10_FIELD_CLOSURE_HISTORY`，也不回填旧案。实际取数据库快照前后无写入、无支付、无新 schema。读路由与未来历史写入是不同的审批对象；本地夹具中的结案累计只测试既有候选。

## 已准备的共享 owner 最小接线（需要原持有人）

在原 `world63AuthEntry(...).fetch` 中，仍然只走已有正式 API，且由原 owner 确认该服务实际启用。GET、ownerVisualReturn 与现有 rollout 门禁继续保留。对**包含本 feed 值**的 query 必须截获，即使重复或其他参数错误也交给严格适配器拒绝，而不能落回通用响应：

```js
// 原共享入口 holder 操作；本 PR 不写进现有文件。
if (url.searchParams.getAll('feed').includes('government-public-safety')) {
  if (!ownerVisualReturn) return /* 原入口 404，无统计 */;
  const M=await import('./world63-g10-government-safety-owner-feed.mjs');
  return M.readGovernmentSafetyOwnerFeed(request,env,M.governmentSafetyOwnerAuthority);
}
```

注意现有正式路径须为 `/api/world/world63/society`，默认 legacy `/api/world/society` 不可作为政府统计入口。动态 import 在原入口模块初始化完成后；不会通过 HTTP 暴露 capability。必须由正式制品负责人按现有打包器把新模块纳入真实 Worker（无新增公开路由）、配置在专项批准后才打开对应开关，并经 #32 确认互斥发布。关闭就拒绝，不用现有通用读视图作为假统计回退。

## 市政专属 UI 槽

第10组新增 `site/city2d-g10-municipal-safety-slot.js`（依赖原自己已有 `site/city2d-g10-government-safety-panel.js`）负责独立显示槽。原市政面板/全局世界视图持有人拥有挂载位置、会话以及世界数据生命周期；本提交不改其文件。原正式世界 GET 输出 `readOnly:true,preview:false,paused,me,municipal,visualReturnScope,worldVersion,now`，本槽直接使用这些真实字段，单独收到原宿主的 `signedIn`/ `live` 和当前城市。如政务窗口没有实际权限，不生成按钮；加载默认关闭。用户点击才请求，无定时或自动聚合读。

```js
// 仅实际共享 UI 接入并取得批准后 mount；root 是独占子容器。
const slot=mountMunicipalSafetySlot({
 root:DedicatedMunicipalSafetySlot,
 ownerEnabled: approvedAndMounted,
 readWorld:()=>({data: latestOfficialWorldView,city: selectedMunicipalCity,
                signedIn: actualSessionValid,live: actualCurrentWorldIsLive}),
 subscribeWorld:onCurrentOfficialWorldOrSessionChange
});
// subscribeWorld 必须在世界版本、current data、角色/登录/城市及工作状态变化时
// 触发 callback 并返回 unsubscribe；关闭页面/组件必 dispose()。
```

槽使用真正的当前城和既有正式只读门禁，不保存角色 CID、代次或 scope 于展示 DOM、URL 或 localStorage。只发送同源现有正式 scope 头作为拒绝旧界面的辅助（不认证）。只接受当前已核验正式视图完全同版同时间的统计快照；发送非身份字段 `X-Xile-World-Version`，服务端在聚合前拒绝过期上下文（409），即使旧 scope 与同代新 CID 相同。服务端及客户端要求明确 CID/代际，不把缺代际视作第一代。不将统计和其他旧世界指标混合。世界上下文变化、退出、失联、浏览器隐藏或来得太迟的应答清除旧报告，能立即再次查询；关闭时取消进行中的请求。历史小样本时间即使响应附上，也不会被 UI 误显示。

## 实际证据与未完成事项

- 在上述最新基线先实跑三份旧候选 36/36，随后加入实际 owner auth + SQLite 原 schema（包括 CAS/bank guard）、合法合成报警→派遣→出发→到场→完成五次以及真实覆盖前后（与独立捕获历史分离）、实际 GET 请求／响应、另一城市与普通会话拒绝、历史查询后会话和版本变化、时钟服务故障、实际源损坏 unknown、同一真实 owner GET 响应接入专属 DOM 槽、迟到结果及无自动请求等集成回归。
- 运行：
```sh
CITY_NATIONAL=1 node --test --test-concurrency=1 \
 development/society/world63-g10-public-safety-statistics.test.mjs \
 development/society/world63-g10-public-safety-closure-history.test.mjs \
 development/society/world63-g10-public-safety-government.test.mjs \
 development/society/world63-g10-government-safety-owner-feed.test.mjs \
 site/city2d-g10-municipal-safety-slot.test.mjs
```
- 本轮新云电脑 Chromium 只有包装程序、其实际二进制缺失（调用失败）；所运行的 DOM 合约不是 Chromium、手机或官网。本候选不启动额外预览站，也不虚报 Cloudflare D1/官网已经验收。原 owner 挂载并合法启用后，正式政府专号/普通专号、同城／异地、真实离岗/会话变换、窄屏及原市政、个人接警不回归是正式发布前后验收条件。
- 回退：未激活前撤销本次组合 PR；保留三份旧候选的 Git 证据。未来实际接线后先关闭政府只读专属门禁、卸载槽、按 #32 回退对应制品，同时保留原共享功能和数据。未来结案捕获授权另案，不随读取门禁启用；绝不擅自删除已累计的统计或恢复整库。

复测记录：组合专属用例 46/46（继承36＋实际 owner 6＋专属槽4）。现有市政办件、原警情范围、市政面板9项通过；补齐稀疏检出的 `database/schema.sql` 和 `database/migrations/youdan-bank.sql` 后原 authority-read 4/4 通过，合计59项成功。旧全量 `world63-auth-entry.test.mjs` 首次无法运行其原打包步骤（稀疏检出未包含 `tools/build-city2d-worker.py`）；本轮不修改或挂载共享打包入口，不能报该项通过。正式挂载者须重跑其完整打包与真实部署前后验证。

## R757 后接续（正式仍关闭）
当前 integration 基线 `c086cacd047ce47c6655b09402059a4c99265a7f`。R757 实际 Worker 35 模块、263/263 打包客户端均无该候选接线；已有市政办件权限不等于治安读取授权。本版本仅收紧同版和明确代际门禁，保留原源及隐私阈值、历史写入关闭、共享入口归属；正式接线和启用仍须确切授权。旧证据不冒充新版本实测。

本次在只读云电脑内存加载当前精确 Git 树（`git show c086cacd…:<path>`，不修改其他组工作目录），仅覆入本候选独立源码；实际 Node v24 原生 SQLite、原 CAS、原 auth/clock、原 municipalView、原 legalAction、DOM 合约：原统计/结案23/23，政府读/真实 owner/专属槽24/24，共47/47。新回归包括同代 CID 改变旧世界版本409且未读聚合、缺代际拒绝、超范围版本头、晚于当前视图的数据和不同时间戳拒绝、原有效同版读成功。零正式数据写入、无浏览器/官网/部署证据，不开启读或历史写入门禁。

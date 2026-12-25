# 受保护独立非玩家 POP 试点 UI

仅通过正式 owner 页面明确请求 `/open-world?pop-pilot=1`，然后打开城市生活「全国」总览，才尝试同源受保护 `GET /api/world/world63/pop-pilot`。普通地图没有额外 GET 或新按钮；即使显式请求，未授权、关闭试点、请求失败或响应 schema 不全均不显示入口。授权判定始终由 #450 网关/服务端执行，不在客户端创建、修改任何角色与权限。

- 只有服务端 `ok:true, formal:false, synthetic:true, scope:'isolated-nonplayer-v1'` 且返回 1–4 个不同且合法 localId 的非玩家记录才显示已折叠的「隔离职业试点」。以实际服务器角色名、状态、报价和已结算值为准；试点金额不是玩家余额，不展示 CID 或任何身份及账本内部字段。
- 仅有显式 `capabilities:['seek-work']`、可核验 eligible-offer 的 actor 卡片可点击「找工作」。只由点击触发 POST `{action:'seek-work', requestId, selection:localId}`；不传金额、任务、角色、身份、位置、资格证明或时钟。提交后总是重新 GET 确认状态，不将 POST 回执当持久状态。结果模糊时重试同一请求，暂锁其他卡片；刷新及重新进网页不自动 POST。
- 工具 `patchOccupationPilotSociety(currentSociety)` 从现行真实变换资产添加显式入口，保留原路径、缓存版本与所有既有地图 header。新增独立 `city2d-occupation-pilot.js` 进入静态清单。不能以候选 raw Git 资源覆盖实际线上变换制品。普通玩法不承担试点 GET 开销；不自动打开弹窗。部署、专用身份、数据库、绑定及试点开关仍须独立确认授权。
- Node `XILE_PUBLIC_R468_SOCIETY=/path/to/exact-R468-society.js node --test tools/world63-occupation-pilot-ui.test.mjs`。Chromium 验收脚本 `tools/verify-world63-browser-occupation-pilot.mjs` 需 #450 真实隔离网关文件及上述变量、`CITY_NATIONAL=1`、可运行 `CHROMIUM_PATH`。该 UI 验收使用完全独立 SQLite 与模拟 actor 动作，不等于真实 coordinator 或官网验收；正式运行需结合已确认试点实际身份与工资适配器复验。
- 官网按专项授权在专用测试账号使用上述 URL 查看授权入口、合适 actor 竞争岗位、显式点击及重新读取，验证同一真实服务端版本和隔离账本；普通账号无按钮且直接受保护路径不授予权限。回退为去除该独立静态 UI 与试点授权发布变更，不修改或重置正式玩家数据。

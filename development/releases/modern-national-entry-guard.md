# 全国新地图正式发布入口闸（R1246 根因回归）
  
2027-01-02 正式发布纠正：R1245 的 71 个模块含新地图全部制品，但误以 `worker.js` 挂载旧入口；主站普通 QA6 的实际 DOM 仍走旧版 script。R1246（bccfe4e4-ba4e-4e34-afdc-8765c4cdd642，历史部署 4755f143-0d22-4b7a-b79c-39180470aa67 100%）改回原已签全国入口后，主站普通 QA6 看到 `/world63-assets/national/xl-map-02-05f56dbbb7a3b6f9ac5af2f9/city2d.js?v=w63owner3-nation296` 与实际现代地图 HUD。旧入口的玩法结果不算新地图验收。此为该次正式结果，不是对以后版本的验收承诺；当前版本必须重新确认。

## 发布者必须使用两个闸

1. **上传前**：从实际准备上传的 Cloudflare multipart metadata 和真实 module 部件提取 `metadata.main_module` 与 `moduleNames`，从实际已签现代地图 bundle 提取 `bundle.pin.revision`、`bundle.browser.prefix`、`bundle.browser.links`（不能凭空拼造）。无须导出 secrets、账号数据、绑定值。执行：

   `node tools/verify-modern-national-release.mjs upload <source-envelope.json>`

   闸拒绝 `worker.js` 作为主入口，即使所有正确模块都存在；要求新地图入口、旧基础模块与新地图 runtime 均实际在包中。只从已准备上传的同一对象读取，不能另造正确的 metadata 供预检；上传对象必须与所检对象一致。保持现有资产绑定、版本、签名地图、授权、回退点及统一发布队列验证。

2. **上线后、玩法验收前**：用有授权的普通测试账号经主站正常登录打开 /open-world；读取真实响应 `X-World63-Map` 和 DOM 的 `nationalMapBinding.pin.revision`、script URL 及部署实际100%版本，填写同一证据文件 `evidence`。执行：

   `node tools/verify-modern-national-release.mjs official-entry <source-envelope.json>`

   必填 `evidence.pageUrl`、`expectedVersion`、`actualVersion`、`activePercent`、`mapHeader`、`bindingRevision`、`scriptUrls`。资源 revision 及浏览器入口 URL 来自本轮真实签图，可随合法新版本变化；不得硬接历史哈希、改DOM、伪造绑定、携带或转移会话。旧资源 `/world63-assets/city2d.js`、QA别名、非本轮现役版本或缺失/不匹配的正式地图头均拒绝。合法的常规辅助入口脚本不受影响。

   如果闸失败，标注“地图入口/版本未验”，停止该旧地图玩法验收；处理实际主入口或原账号资格前置后再重新验证，不绕过门禁。通过此闸只证明提供的公开入口证据一致，不等同于实际玩法、真实结算或全功能验收。

**源检查**：`node --test tools/verify-modern-national-release.test.mjs` 仅检查静态发布封套及证据，绝不运行游戏或替代官网。此工具不部署、不修改生产数据、不授权任何操作；发布及实际证明由统一发布者负责。

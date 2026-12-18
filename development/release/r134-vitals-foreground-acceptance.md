# 普通角色生命与护盾：回前台官网验收卡

候选来源 [58448ab](https://github.com/gulingfeng365/xile-shop/commit/58448ab616655bde19ef370e1381fcfff5bf7a92)。配合 [四资产预检](./r134-ordinary-vitals-resume-preflight.json)；不授予发布、账号操作或测试新权限。只有取得独立的官网候选验收授权时才执行下列步骤。当前官网回前台和读屏均未验。

## 用例 A：同一原标签切后台再返回

1. 只用已获授权、已登录的普通 QA 角色，停在街上。无工作或指派、租约续读、装备恢复、进行中动作或打开的角色编辑器。另一标签 B 放静态页，不发请求改变角色。地图标签 A 中只做查看。
2. 开 Chrome 开发者工具 Network，开启 Preserve log，保留默认缓存。查看地图入口实际加载的三段候选查询后缀及 JS 200；不从 #32 文本推定标签版本。等两个 meter 可读。按请求方法和 Initiator 记录首次 `/api/world/world63/society` 的普通 GET 一条；`/presence`、CSS、轮询或待处理动作分别归类。
3. 首次 GET 完成后尽早实际切到同一窗口的 B，再点回 A，避开首次定时轮询窗口；不要刷新、换角色、新开地图或触发模拟事件。确认 A 为同一打开的文档，真实可见性按 hidden → visible 转换。读该单一往返触发的请求：专用回读或与同期的既有普通读取共用，**只能有一次**；HUD 新增 POST 为零。只在必要且另获授权时做基线对照：同一条件下旧 R134 预期没有独立的即时 HUD 回读；不要把两份文档的请求总数相混。
4. 比对生命和护盾名称、值及上限。成功后不显示「生命与护盾暂未更新。」如果测试角色刚好满值，可验证操作路径和读数可见，不能证明非满值更新。若自然出现 503，记录旧确认数字保留、过时提示可见；不在官网注入失败、淘汰会话或改变角色来补这个分支。

## 用例 B：同标签真实 BFCache 恢复，单独记结果

从 A 用正常链接到另一份安全静态文档，再使用浏览器 Back。必须记录真实 `pageshow.persisted=true`，不能用普通 reload、只变 hash、`pagehide.persisted` 或 `navigationType=back_forward` 单独替代。返回后仍只一次恢复 GET、无新增 POST。若 false，先用 Chrome Application → Back/forward cache 定位首个原因；`notRestoredReasons` 可用时只抄原因名称，不导出响应、Cookie、URL 参数或身份数据。正式文档及普通读取现有私人 no-store 应原样保留，不为验收放宽。用例 A 与 B、人工实际读屏与 DOM 可达树，都分开标注。

#### 验收记录

```text
角色别名 / 候选版本 / 屏宽 / 本地时间：
A：首读 GET __，hidden→visible 已观察/未观察，恢复 GET __，HUD 新增 POST __。
生命 __ / __，护盾 __ / __，过时提示 显示/不显示。
B：persisted=true/false/不可观察；首个具体原因 __；恢复 GET __。
实际读屏：生命值 __，护盾值（含防具） __；未启用真实读屏则填 未验。
结论：通过 / 失败 / 未触达；只记这一次场景，不附 HAR、原始回复、凭据或账号标识。
```

无登录 Chrome 官方 [no-store 正控](https://chrome.dev/f/bfcache_no_store/) 实际跨页返回显示恢复；不是游戏 A 或 B 的证据。Chrome 关于 [HTML 与 Fetch 响应同时 no-store](https://developer.chrome.com/docs/web-platform/bfcache-ccns) 的说明用于诊断，不冒充游戏官网观测。
## 真机最短路线和是否拆分

- Android 真机：已授权的普通 Chrome 地图角色首读完成后，打开系统桌面或另一个应用，再从最近任务返回原标签。勿刷新、勿换账号；只下拉通知栏未必使原页隐藏。真桌面 Chrome 可直接点另一个标签再点回原地图。仅以设备 实际发生 的 hidden → visible 为触达；云端两张 tab 均见 visible 或切换快捷键无可观测改变，不能判为失败或通过。
- 有真机调试权限时，用同一设备连接的 Chrome 开发者工具记录 Network 计数，以及可选的临时 visibilitychange 监听（只记 visibilityState、isTrusted 和时间，不发网络请求、不改页面/玩家状态，测试后移除）。没有事件记录或 Network 可观测性，分别记未触达或只验证了肉眼看到的两条读数；不要导出 HAR、原始响应或身份字段。
- 不拆包：本补丁的过时提示只表示一次回前台读失败，不能单独上线并声称修好了 HUD；现有生命值、护盾值在冷开和单纯开包仍出现属于回归负控。正常前后台与 BFCache 分别验收；后一项受 no-store 保护不触达不等于前者失败，更不应阻塞其他可独立发布项目。

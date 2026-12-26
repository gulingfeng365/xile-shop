# 独立普通账号实测会话：仅本地复现

基线 Git 63d013243223f7ee19d225feadbbb1a369c00b5b（R493），`site/_worker.js` blob 02da90304714a328343b4369ff764690756204e7 与 R492 完全一致。
  
- 实际普通注册、登录、登出、会话查询：`/api/auth/register`、`/api/auth/login`、`/api/auth/logout`、`/api/session`。登录校验 PBKDF2 哈希后发新 `__Host-xile_session`，Secure/HttpOnly/SameSite=Lax/Path=/，无 Domain；服务器只保存 token hash 对应 UID，有效期7日。普通游戏入口同样由服务器 cookie 查 session/UID；不从 URL 或客户端指定账户。退出仅删除当前会话哈希并清空该 host cookie。相同 browser context 的同 host 标签共享一个 cookie jar，因此另一标签登录或退出会覆盖或移除当前会话（这是 Cookie 设计，并非某一职业的登录 bug）。
- 已有 `city2d-isolated-login-ui.js` 是 isolated-motion-v1 特定独立会话、2分钟一次性登录码，不替代官网普通账号，不适合通用角色 QA。现有 `tools/test-world63-auth-browser.py` 采用 browser.new_context；旧 fixture 用本地合成 cookie 注入，仅为鉴权渲染测试。本次证明改用真实普通 register/login/logout 路由，不注入 Cookie。
  
**优先零站点改动。** 自动化/本地验收一账号一独立 browser context，普通手动测试则隔离浏览器 profile（单开窗口不等于独立 profile）。每个角色走正常登入，使用已有获授权账号或正式登录机制；若需要凭据，使用正常的 Passwords/用户接管，不读取、复制或共享会话凭据，不导出 storageState 带 token。不支持持久 context 的浏览器不能保证自动跨会话维持登录；真实会话过期或用户退出后仍应合法登录并核对 `/api/session` UID。云浏览器的普通新标签/窗口未被证明提供隔离 jar。

**可选同一普通浏览器跨标签替代**：本机 `local-a.localhost` / `local-b.localhost` 两不同 host 使用同一个 BrowserContext，真实登录也独立。若以后确实要向同 profile 的正式网站标签提供同时多号，可在站长明确审批后仅为专用 QA 配置不同测试子域、有效 TLS 与精确 Worker route，保持原 host-only Cookie、原 auth、独立 role 绑定及 Origin 校验。不能使用 Domain 跨域 Cookie、query string token、localStorage/sessionStorage token 或生产 session 注入；须对正式页面相对 URL、路由、静态资源、所有鉴权及操作权限做新增 host 专项浏览器验收。该备选并未对正式 DNS/Cloudflare 做任何操作，也未证明完整游戏在子域已可用。

## 本地运行
在允许且已经准备好 Miniflare/Playwright/Chromium 的隔离开发环境，禁止外部服务访问、仅允许本地主机：

```sh
CHROMIUM=/path/to/chromium \
PLAYWRIGHT_PACKAGE=/path/to/playwright/index.mjs \
MINIFLARE_PACKAGE=/path/to/miniflare/dist/src/index.js \
node --test tools/xile-independent-login-contexts.test.mjs
```

脚本固定审查过的 Worker blob，使用仓库 schema，在本地随机生成两个临时用户的身份和密码，由浏览器实际普通注册/登录/登出。不会要求或读取真实用户密码、登录态、Cookie 值或生产 D1；测试只检查合成 cookie 安全属性，打印无密码/令牌。测试使用本机临时 D1；所有浏览器关闭，不保存状态。普通测试域名只在浏览器本地解析到 loopback，不改 DNS。

## 已观察到的证据
1. 原始版真 Workerd/D1 + Chromium 同 host 测试 1/1：相同 context 标签互相覆盖并共享退出；两个不同 context 同时保持两个真实合成登录、刷新独立，A 退出和再登入不影响 B；cookie HttpOnly/Secure/Lax，页面及浏览器存储未暴露凭据，跨 Origin 登出被拒。两个合成账号各只有一个欢迎流水。
2. 原始版真 Workerd/D1 + Chromium 单 context 不同 loopback host 测试 1/1：各自 host-only Cookie、独立登录/退出/刷新，通过同一实际 auth Worker。无生产 DNS。
3. 此归档将测试路径改为仓库相对路径，加入精确 auth blob pin，并为同 host context 增加本地网络拦截。加防护后的合跑因隔离环境安全审核阻断可能的外部 workers.cloudflare.com 网络访问而未获得完整结果；不声称新增 pin/额外拦截组合已复测，不应绕过审查。此前两条原始真实本地行为测试均完整通过。未实际官网验收、未做任何生产发布或权限改变。

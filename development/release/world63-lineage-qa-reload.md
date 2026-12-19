# 角色接续：断网浏览器刷新复验

只在本地回环与临时 SQLite `:memory:`。无需真实账号、密码或官网。依 [QA-only 签收卡](world63-lineage-qa-signoff.md)，这里只重验同账号刷新后旧预览不能再次执行，不重做钱包、资产或撤销验证。原 `077d814` 结果与 `cbd1918` 预览端点没有改动。

## 浏览器步骤

在具备可写临时目录、已装 Playwright 和 Chromium 的隔离电脑中：

```sh
CITY_NATIONAL=1 LINEAGE_QA_CHROMIUM=1 node --test tools/isolated-lineage-reload.test.mjs
```

脚本以 390×844 的新浏览器上下文运行，拦截所有非同一回环地址请求，不使用既有登录。默认使用 `/usr/bin/chromium`；已有其他本地安装时用 `ISOLATED_CHROMIUM` 指定执行文件，不自动下载。

1. 打开 `/__lineage_qa/options` 原页面，看到「本人新角色（第 3 代）」。测试驱动用同一会话从原只读预览取得这次旧角色的凭据；页面本身没有执行按钮或凭据展示。
2. 驱动按 b00 签收的同账号、同夹具模式调用原执行端点一次，应返回 201，跟随返回的状态链接打开结果。实际浏览器刷新，仍可看到「角色接续结果」。
3. 再打开 `/__lineage_qa/options` 并真实刷新。两次都显示「这次接续已有回执」，没有旧候选，仍有「返回开放世界」。
4. 驱动不换会话，将第 1 步原旧材料原样发送一次到同一执行端点；应 409，不得创建第二条接续回执，实际存储仍为同账号已接续的新角色。断言不打印旧材料、账号、资产或余额。

若本地无法启动 Chromium，可执行 **HTTP 端点回归**（不是浏览器证据）：

```sh
CITY_NATIONAL=1 node --test tools/isolated-lineage-reload.test.mjs
```

此方式同账号通过实际回环 HTTP 重新取 HTML，检查响应与旧执行拒绝；不验证浏览器缓存、历史/前后退或手机呈现。当前只读执行机的 Playwright 在创建临时 profile/artifacts 时返回 `EROFS`，未进入真实浏览器。这个断点不涉及官网或审批。

## 最小脱敏 JSON

```sh
CITY_NATIONAL=1 node tools/isolated-lineage-qa-evidence.mjs
```

一次隔离回环运行直接输出一行 JSON。三条 GET 对同一原测试会话重新解析服务端身份，使用每次运行独立随机键计算 HMAC；随机键及 UID 均不输出、不存储。输出只保留原端点无查询路径、HTTP 码、界面状态、运行内可比较的账号散列，以及原接续回执计数/金额增量。不会保存 Cookie、页面内容、旧凭据或钱包余额。相邻的 `world63-lineage-qa-evidence.sample.json` 来自一次成功实跑，不是浏览器证据。

之后真的用普通账号真机验收，必须另记实际正式版本、浏览器和视口；浏览器/视口为空和 `officialAcceptance:false` 的隔离记录不可改标官网通过。未有专项授权时不要为了产出此 JSON 特意改动正式角色。

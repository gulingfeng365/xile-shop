# 独立 QA 与发布入队预检（仅源码工具）

本组在原 #38 隔离草稿基础上恢复经过现行集成代码验证的本地测试和只读 Actions。遵循 [现行项目规则](../PROJECT_RULES.md)、[#29](https://github.com/gulingfeng365/xile-shop/issues/29)及[#32](https://github.com/gulingfeng365/xile-shop/issues/32)，不另建审批队列，不改变生产发布权限。历史 QA 主机入口、旧版本和权限描述保留在原草稿历史，不作为当前设置或授权；不恢复旧回退演习的定时等待。

## 使用方式

```sh
CITY_NATIONAL=1 node --test tools/release-intake.test.mjs tools/qa-local-lane.test.mjs tools/qa-local-lane-http.test.mjs tools/qa-local-lane-fleet-http.test.mjs tools/qa-host-cookie-isolation.test.mjs
node tools/release-intake.mjs /path/to/release-record.json
```

前者通过临时内存 SQLite、真实 Worker 请求形状和本机 HTTP/HTTPS 虚构账号验证独立会话、拒绝交叉访问、余额/权益隔离与幂等，不操作正式角色、服务器或凭据。三个 HTTPS host 的 cookie jar 是 Node 测试模型，不是官网 Chromium；正式验收使用获准专号，遵循 [实际验收记录](../qa/official-acceptance-record.md)。无相应验证不勾选完成。

后者仅从本地已核 Git 基线/候选差异检查风险下限、制品哈希、独立证据、回退版本和必要的浏览器/真机声明。结果 `queue-candidate` 仅表示可由人提交已存在的 #32 队列；`manual-owner-gate` 仍需专项核实，`blocked` 不能入队，`no-production-release` 仅表示有效纯文档记录不需生产发布。它不能核实证据作者的真实身份、制品是否已经上线、Git或生产权限，也没有任何上传、部署、数据写入或自动放行能力。

只读工作流仅针对相关文件改动或显式手动执行；禁止传入真实账号、Cookie、密钥、生产数据或部署凭据。保留测试由使用者自行真实运行，运行日志才是验证证据。

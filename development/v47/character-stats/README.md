# 角色数值 v1

为当前已有玩家角色增加私有、服务端校验、跨设备保存的加点。服装和捏脸继续走原接口。现在仍以现有账户角色为一对一定位；将来上线多角色 CID 时，应经迁移绑定当前角色，不应让一份数值自动传给所有世代。

暂定 v1 初始点规则：六项各 6 点，范围 2–10，总计 36 点。耐力上限、理货适性、学习适性和柜台服务适性为可复用的数值预估；不自动增减生命、工资、投票资格、道具或钱包。没有给真实玩家写入任何记录。实际玩法接入可复用 `gameplayStats` 并从已认证的角色记录读取，不应接受浏览器提交的评级。

## 接入

1. 在目标站点与其真实会话查询/绑定匹配后，按环境发布审批执行单一迁移 `database/migrations/character-stats-v1.sql`；不回填。
2. 从当前目标 Worker 生成候选（不可用仓库老 Worker 覆盖整个当前生产）：
   `node development/v47/character-stats/weave.mjs ACTUAL_WORKER NEW_FILE`。
   编译脚本故意不猜测异常会话函数或路由锚点。仅新增 `GET /api/character-stats`、`POST /api/character-stats`。
3. 发布独立的 `/character-stats-widget.mjs`、`/character-stats-widget.css` 文件；在角色页的内容区加 `<section data-xile-character-stats aria-label="角色数值"></section>`，并加载 `<script type="module" src="/character-stats-widget.mjs?v=1"></script>`。样式由模块仅在有挂载节点时加载，不改捏脸或银杏路。
4. 用隔离账号核验初始读取、分配保存和刷新；真实站游客请求应返回 JSON 401 及 `x-xile-character-stats: character-stats-v1`，而不是 Pages 兜底 HTML。
5. 回滚为撤下挂载和独立路由，保留加点表；不需要删除用户已保存的数据。

## 复现

- `node --test development/v47/character-stats/stats.test.mjs`
- 可选真实浏览器回归：`CHROMIUM_BIN=/path/to/chromium node --test development/v47/character-stats/stats.test.mjs`。采用合成账号、SQLite 和实际候选 Worker；安卓 390×844 保存后刷新回读，校验无横向溢出。当前执行环境中的 `/usr/bin/chromium` 缺少它指向的实际浏览器二进制，这一项不能冒称已通过。

六个接口回归覆盖实际拼装路由、匿名与错误方法、数据预算/范围及来源、玩家隔离、修订冲突、会话过期原子校验、缺失迁移与原服装/余额不变。

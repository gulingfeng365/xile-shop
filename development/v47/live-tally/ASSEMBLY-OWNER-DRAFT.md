# 站长联邦议会草案入口（不开放选举）

这是对已上线 `xile-assembly-structure` 原页叠加的极窄更新。继续沿用原 `/assembly` 及其四级切换、站点目录和旧议案；不改 `/elections`，不新增公共菜单。公开页面只带空挂载点；只有确认实际站长会话后，浏览器才渲染“全国议会选举 · 草案（仅站长）”。不提供正式发起按钮或接口。

## 管理员启用

1. 在 World D1 仅运行 `assembly-owner-draft.sql`。它只新增私有草案版本表和约束，不触碰政区审批、议会赛程、候选、投票、名册或公投。
2. 用 `assembly-owner-draft-edge.mjs` 更新已部署 `xile-assembly-structure` 的同一入口 `assembly.mjs`，保留现行 `/assembly*` 路由。添加 D1 `ACCOUNTS`（与本站已用的 Accounts D1 一致）、`CHAMBER_DRAFTS`（World D1）、现有超级管理员的 `OWNER_UID`（从正式公投 Worker 的同名已验证配置拷贝，勿输出值），以及 `CHAMBER_DRAFT_ENABLED=1`。保留部署前版本用于回滚。
3. 只新增精确路由 `xn--fjqs1p.shop/api/world/chamber-drafts` 指向同一 Worker。作用域仅喜乐.Shop 正式裸域，其他来源和普通账号返回 404。不要把新接口绑到 `/api/world/*` 或新导航。
4. 未登录检查 `GET /api/world/chamber-drafts` 为 404；`/assembly` 保持既有结构及目录，且公开 HTML 没有草案表单。由站长本人验证登录后查看/新建草案的行为；不要代发正式赛程或创建假候选、样票。关闭开关或仅移除新的精确 API 路由即可停用私有草案，不删除草案记录、不动既有页面。

每次编辑以不可变版本记录，用户可在原议会页面查看并从上一版本修改。北京市钟开始/截止可全部留空，或同时填写且结束晚于开始；只是拟议时间，绝不会被后台当做投票日程。保存成功明确提示“没有发起选举或开放投票”。无脏重试重复草案，版本冲突不会覆盖。

## 验证

`node development/v47/live-tally/assembly-owner-draft.test.mjs` 在真实 production Accounts 表结构及内存草案 SQLite 上使用合成会话，验证站主真实 cookie 散列/到期/撤销、伪造普通管理员拒绝、跨站拒绝、禁止发布操作、北京时区转换、不合理日期拒绝、幂等与并发过期版本、不可覆写和独立表。另用实际 Pages 原议会 HTML 比对，移除空挂载点和新 JS 链接即可逐字恢复现行发布内容。没有登录、读取、制造或使用生产会话，也没有写生产库或激活路由。

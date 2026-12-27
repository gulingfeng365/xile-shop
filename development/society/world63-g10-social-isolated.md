# G10 · 可运行的双专号显式自愿社会互动隔离接线
基线 `2191e91a5d4ae3b6574e5533fc45bd3667e2afcb`（#1142）；依赖 #1081 的精确候选 `f95e6e724303678ece4cc01a35c209431d7e1b9f`。本 PR 不复制该既有状态机/面板源码。#1122 的 NPC 主动意图仍缺真实行为所有者，本隔离接线不代替它。

## 真实闭环与责任边界
- 新增独立可执行 HTTP gateway，默认未挂载、未启用。它复用当前官网 `authorizeWorld63` 签名 cookie 会话和 `readFormalMotionContext/readVerifiedFormalObserver` 的正式角色/CID/代际、纪元与不可变运动回执。唯一隔离许可必须由可信基础设施所有者实时核对两个明确合成测试角色、版本/场景、有限时许可、正式库与独立隔离库物理身份及绑定；对象不等只是附加防御，不能替代实际 UUID/资源核验。本候选没有该生产许可、绑定或迁移。
- 只有固定两名合成测试角色通过独立签名会话显式点击，才由服务端签发 #1081 的精确 actor/peer 绑定决定。GET 只读；POST 同源 JSON、严格动作字段与有界请求。请求没有目标账号 ID、坐标、角色替换或同意证明输入。近距实际在场、合法连续步行街面验证仅决定是否可发起、同意和确认；离开后仍可以自愿拒绝、撤回或停止，未过期的邀约不会被代答。双方分别确认才结束。
- 隔离库单条 append-only receipt + SQLite CAS trigger 原子更新当前投影，绑定上一 offer/修订/摘要；跨会话同身份的全局 request 去重不因新互动周期而重置。头必须对应最新不可变回执；丢失响应只回查，不重新提交。提交前重新认证和核对同一世界/身份/持久位置、隔离许可及上一头。两个独立 D1 间不是正式事务（即使复读也不可视为跨库原子性）；不得接正式玩家、正式社会记录、警务、罚款或资产。正式接线需由统一集成者另行在同一已授权事务中校验真实所有者/数据及验收门禁。
- `world63-g10-social-isolated-client.mjs` 将现有 #1081 的 `mountCommunityRequest` 接至固定私有路径，同源 cookie 读取、只在明确点击时发送，收到错误后不自动重试。每次改变当前会话/角色/对象清空旧在场状态；响应只投影短期匿名邀请、状态、双方确认与本地是否靠近，不含 UID/CID、坐标、私有历史、令牌或内部回执。共享地图、Worker 入口没有修改。

## 运行测试（非官网）
仅在独立临时工作树中叠加原 #1081 的文件（原 PR 未合并时是明确依赖，不要覆盖现有正式文件）：
```sh
# obtain exact consent candidate ref;
git fetch origin refs/heads/feat/10-public-order/social-nearby-requests
git show f95e6e724303678ece4cc01a35c209431d7e1b9f:development/society/world63-g10-community-request.mjs > development/society/world63-g10-community-request.mjs
git show f95e6e724303678ece4cc01a35c209431d7e1b9f:site/city2d-g10-community-request.js > site/city2d-g10-community-request.js
CITY_NATIONAL=1 node --test development/society/world63-g10-social-isolated-store.test.mjs development/society/world63-g10-social-isolated-gateway.integration.mjs
```
若 #1081 已合并，使用对应已核实的精确源码，不重复叠加。独立 store 单元测试不依赖 #1081；gateway 集成测试文件单独显式运行（避免在原状态机还缺失的基础分支假报测试）。

7/7：两份真正的独立 Node 原生内存 SQLite，正式源连接只允许 SELECT。测试用仓库真实 users/sessions/银行、正式运动 guard/不可变回执；实际代码 `authorizeWorld63` 检查本地完全合成的 cookie 哈希；真实 `readVerifiedFormalObserver` 检查位置信息。地图及时钟上下文为明确合成 fixture，物理隔离准入为已明确合成的 verifier，而非声称已获得真实 Cloudflare 绑定或正式位置许可。签名 HTTP 请求真正完成双方独立邀请、拒绝、同意与确认、过期，错账号、跨域、伪目标、错物理绑定、过期/水域阻隔的在场证据、角色替换、重复请求与并发、丢失确认；正式源所有记录连同余额、背包、历史和位置保持逐行一致。最后使用项目原面板、实际 Node 回环 HTTP 和独立合成会话执行真实点击的 DOM 合同，确认没有自动代答，测试服务自动关闭。新7项叠加 #1081 原18项相关回归，在当前基线共25/25、无跳过。无正式玩家/NPC记录或生产写入，无浏览器/官网验收。

## 上线与回退
当前 `WORLD63_G10_SOCIAL_ISOLATED` 未开、共享入口未绑定，原 #1081/#1122 仍是候选。不创建上线测试站或替代官网验收。未来真正的官网测试需站长/统一集成者核验具体物理隔离和发布权，精确接入已授权 UI 与合法正式角色读源，且显式自愿事务设计专项审核；本候选不能代表正式玩法已经上线。回退只删除未挂载文件；如果未来经批准使用独立隔离绑定，按该许可保留测试回执并停用路由/绑定，不操作正式库。

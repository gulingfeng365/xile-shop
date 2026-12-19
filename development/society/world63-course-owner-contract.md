# 喜乐城湖畔公园：正式课程来源接入合同

**审批对象：只有一个湖岸入口和一项游戏内泳资课。当前仍关闭。** 这份合同不启用课程、不赋予签发权、不操作玩家。R139 已验的是水域提示与原辅助回岸；它没有登记正课、没有新的资质签发者，也没有生命、护盾或继承改动。

| 项目 | 已能核实 / 正式需要填写 |
| --- | --- |
| 地图资源 | 全国 63 城地图的喜乐城 `YD-XL-XLC`「湖畔公园」，位于格 `i=9338, j=11594`。核心区域运行时 `tile.key=121`；全国地块编号 `blockKey=241510764`，两者不是同一字段。湖的渲染几何来自 `parkLakeSurface=[420,343,212,119]`（游戏地图单位）。 |
| 现有场所 | 原地图「入口」「银杏坡」「湖心桥」「风铃亭」动作都是「欣赏湖景」；同一地块还附通用公交站 `stop121`，「查看公交站牌」。两类都不是现有教学设施。项目方必须为批准的浅岸入口分配明确 `venueId` 和 `lakeId`，不能把观景点或隔离 `mapped-lake:121` 自动当正式开课凭据。 |
| 课程与签发许可 | 项目方填写 `courseId, stageId, issuerId, venueId, lakeId, approvalRef`。服务端权限记录需核对同一审批引用与目标，且 `scope=world63:swim:verified-completion:issue`，带 `courseRevision, permissionRevision, notBefore, expiresAt`；无明确和仍有效的许可就不开邀约、不发证。仅平台管理员身份不满足签发条件。 |
| 当前身份与浅岸证据 | 读已经存在的 `UID/CID/generation/epoch/privateSession/expectedVersion`，对同一事务阶段、世界与移动时钟和会话重核。由可信脚点读源提供当前地图拓扑、地表区域、同一湖格、`frameRef/frameRevision/blockerRevision`；路线预览、旧位置、客户端坐标、公开视觉 scope 一律不当授权。岸位验证失败只关邀约，不影响原辅助回岸。 |
| 服务器内部完成证据 | 可信已完成事件提交 `eventId, enrollmentId, approvalId, actor, epoch, sessionBinding, stageId/issuerId, courseRevision, permissionRevision, completedAt, expectedQualificationRevision`。只接受同一角色完成同课且权限仍有效，未完成仍未知，重复不得重新签发。 |
| 事务和正式读取 | 合法提供者实现一次 `commitCompletionAtomically`：同事务复核身份/纪元/课与许可/修订 → 保证唯一事件回执 → 提交回执和资格修订；正式读沿 7ff 的 `readQualificationFence + readQualificationOutcome`，只对当前角色投影一个布尔值。撤销必须递增同一修订；重试只回原回执。不得连接隔离数据库或改正式 GET。 |

**证据与放行门**

- [R139 归档](https://github.com/gulingfeng365/xile-shop/blob/afc5a7d085476981b0533808cbe2d21cdc81a632/development/release/r139-lake-swim-certification.json) 明确当时仅发泳资证据 UI，浅岸/深水提示与原回岸有官网验收，不含正课或扣值。[地图网格](https://github.com/gulingfeng365/xile-shop/blob/afc5a7d085476981b0533808cbe2d21cdc81a632/site/city2d-grid.js)、[地物与湖岸](https://github.com/gulingfeng365/xile-shop/blob/afc5a7d085476981b0533808cbe2d21cdc81a632/site/city2d-region.js)、[移动/湖判定](https://github.com/gulingfeng365/xile-shop/blob/afc5a7d085476981b0533808cbe2d21cdc81a632/site/city2d-geometry.js) 固定于同一输入。
- `CITY_NATIONAL=1 node development/society/world63-course-lake-resource-check.mjs` 只加载上述真实归档地图源码和演算地物，不起课程、不访问正式会话；核实两个编号、同一湖的水域轮廓、四个原观景点和一条真实地图可到达的浅岸点：东侧（较大地图 x），从干岸 `[7844565, 8347863]` 向西进入第一处浅岸 `[7844551, 8347863]`。这是静态候选判定点，不是正式课程地址，也不代表正式服务已有可信移动读源。
- [隔离完课和回原岸](https://github.com/gulingfeng365/xile-shop/commit/4777f414157f8ed52d1c448a9f2a2137b498b0e5) 只证明链路；[默认关闭登记](https://github.com/gulingfeng365/xile-shop/commit/0e305b667910880487bcbad3604063a5efdcb0dc) 只证明未批准时正式 GET 不变。都不是官网正课验收。

**现在需要一项决策**：项目方先确认该湖畔公园的哪一处现有岸口承载试点，并指定真实课程/关卡/签发者及审批编号。若暂无合法签发与现场位置来源，维持 HOLD；不发布实际课程或状态修改。获得正式事务绑定后再做专用普通测试角色的受控官网验收。

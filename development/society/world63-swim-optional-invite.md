# 浅岸可选练习的一次性邀约（隔离，不部署）

仅本地验收启用：将服务端闭包持有的 `isolatedShoreSwimInvitePolicy` 交给既有岸边练习夹具。默认没有邀约和桥接权限，请求参数或同名字符串不能开门。正式网页、鉴权 GET、练习/签发权限开通规则都未动。

`/practice/lake/state` 在本次服务端可信浅岸帧才回 `practiceOffer: {offerId, expiresInMs}`，否则为 `null`。短时令牌默认最多 10 秒（独立模块只允许设置至多 15 秒），仅在私有的本会话响应，不在 URL、日志或公开场景；不得用位置、CID 或视觉 scope 发送或消费。显式按键发既有 `POST /practice/lake/action`，仅接受 `{action:"open",offerId}` 和原隔离 Cookie、同源请求。语义是打开已存在的练习面板，**不是开始课程或签发泳资**。成功为 `200 {ok:true,state:{open:true,practiceOffer:null,…}}`，过期、换代、移动改变脚点帧、同坐标绕回、无现场证据或受用凭证为 `409`，未认证为 `401`，错误来源为 `403`。

服务器私下把短时随机 ID 绑在同一会话/角色/世代/纪元及精确岸位、拓扑、阻挡和已提交脚点帧。第一次同会话消费先从内存取走，然后重新核对当前位置与身份；既有入口最后再核一次脚点和时效。无照片、公共 scope、客户端坐标或历史记录能代替脚点。竞争或重复不能启动两次，另一会话拒绝但不能替主人消耗。服务器重启时自然失效。

复验（Node 24，提供 c9125fdf1a61e4467e5da9a0caf26868fb904f3a Mobility worktree）：

    CITY_NATIONAL=1 node development/society/world63-swim-optional-invite.test.mjs /path/to/mobility-worktree

实际本机 HTTP 与原地图、原练习页联测；不等于真实手指操作或官网验收。没有新增现实训练内容、资产权限、正式课程或发布开关。手机 UI 可单独联装隔离的邀约呈现器。

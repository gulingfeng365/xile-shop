# 泳资只读模块：精确 R139 → 3fd 接续基线的安全装配边界

基线：`afc5a7d085476981b0533808cbe2d21cdc81a632` → `3fd69d90593c4c5702659b690c5206b1f29a3e9f`，一提交同源。本提交**不改** `world63-auth-entry.mjs`；基线该文件 Git blob 为 `93bc4811cc247284eb02c7f42395157a64049567`。可取本提交的两个独立泳资模块，不能用旧 `a9a7be4` 的完整入口文件覆盖热基线。

## 唯一共享热文件装配顺序

1. 由接续/泳资共享装配负责人使用这份精确热底稿。保留原授权函数、原关闭态 GET 分支、既有本人法院摘要、既有 owner 配置/CSP、`trafficClockProjection`、接续读和其他现有路径。关闭态不得新增登录补验或调用证据提供方。
2. 独立加入泳资模块 import。在 `world63AuthEntry(...readOwnContinuation=null...)` 追加 `privateSwimQualification=null` 与 `privateSwimQualificationEnabled=false`。只在 `privateSwimQualificationEnabled===true && hasWorld63SwimQualificationAdapter(privateSwimQualification)` 时装配。注册来源不等于批准启用；不得从 URL、客户端请求或字符串设置开门。
3. 在原 GET 路由的状态和方法门禁内，只有泳资双门启用才分支读取本次授权登录的私有绑定；原默认授权与 return 原样保留。公开 `visualReturnScope` 不是会话凭证（同 UID/代/纪元的两次登录可有同一个公开 scope）。只让私有真实会话绑定进入泳资来源，回执、资格修订和会话绑定不进公开响应。
4. `readWorldView(...,readOwnContinuation,privateSwim)` 保留接续读、法院等原投影和共用纪元。在原 `visualReturnScope` 算出后，仅用泳资适配器结果叠加本人原有 `me.sceneCondition.swimTrained`。泳资读无源、抛错、过期或跨会话时只回未知，不能吞掉接续，不能改生命护盾或交通时钟。
5. 联合回归按双关、各自开、双开、任一无源/故障、拒绝未授权/POST 验。双关同 JSON、同查询；分别核验读者上限与关闭时零额外调用。只有装配人保存经过测试的热文件；本包不推定其已提交或上线。

本包不配置任何正式签发者或数据源，不能由隔离练习证书直接打开正式泳资。独立模块的旧基线运行证据与热文件联合验收分别记录；此包只证明模块可装配及热文件未变，不重复执行已经通过的联合用例，也不倒填正式验收。

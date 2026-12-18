# 风险登记摘录与三个证据样例（仅用于审核）

优先级 P1 为潜在重大风险或跨模块障碍，P2 为可控局部风险/效率损耗；本次未证实已发生 P0。以下每项均为审计快照， 不是已实施对策。

| 编号 | 状态和证据 | 下一步、权限与关闭标准 |
|---|---|---|
| R01 / P1 | [main 与正式集成分叉](A1-REVIEW.md)，R127 可关联到 Git，但未独立重建全量制品。 | 发布责任人整理制品证明；分别审批任何正式分支改变。独立重建或逐项解释后才关闭。 |
| R02 / P1 | 审计时两个关键分支均未显示保护或必需检查。[main](https://api.github.com/repos/gulingfeng365/xile-shop/branches/main)／[集成线](https://api.github.com/repos/gulingfeng365/xile-shop/branches/integration/xl-63-single-signup-cutover)。 | 治理责任人先提草案，实际设置必须单独批准并验证旁路。 |
| R03 / P1 | [旧验收脚本](https://github.com/gulingfeng365/xile-shop/blob/8d82840/tools/verify-world63-browser-one-navigation.mjs#L88-L108)仍点击正式版本不存在的控件。 | QA 另批 PR，实际跑现入口，证明旧错误可被门禁拦截。 |
| R04 / P1 | 车内同页回前台并不等于冷刷新后恢复已验证座位，不能把客户端位置当首登凭据。 | 架构试点单线的服务端首登、同一旅段续乘与重复结算拒绝；接正式数据与发布分开审批。 |
| R08 / P2 | #29 部分条目混有“候选”“已部署”和“待验收”；[草稿 #28](https://github.com/gulingfeng365/xile-shop/pull/28)亦不能据标签判同一功能未发布。 | 证据按不同字段记录；无需改旧复选框，直到每一个验收语义与证据对齐。 |

## 样例（不新建 Issue，不改变原状态）

| 样例 | 源码/预检 | 官网及边界 |
|---|---|---|
| R127：地图选点时优先关闭背包 | [8d82840](https://github.com/gulingfeng365/xile-shop/commit/8d82840b2b795edb0446784d430b400d71cbf39c)，生产资产存在对应修改；不是全制品重建 | [已发布且桌面实测](https://github.com/gulingfeng365/xile-shop/issues/29#issuecomment-7838567334)：第一次 Esc 关背包，第二次退出选点。不能给 Android 实测代勾。 |
| 同一邻车持续接触重复通知 | [2789aec](https://github.com/gulingfeng365/xile-shop/commit/2789aec2a33493478f342492bd094dab4b898fb1)，合成对照四次降为一次，刹车保持 | 审计时未上线、未官网实测；不声称解决所有碰撞或伤势。 |
| 开放草稿 PR 不等于没有正式代码 | [#28](https://github.com/gulingfeng365/xile-shop/pull/28) 的头提交已在 R127 祖先中，部分路径同字节 | 仅证明部分代码进入正式树，不能据此标整份 PR 完成或所有玩法已验收。 |

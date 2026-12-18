# 首次角色出生脚点：拟议原子接线（仅隔离设计）

## 正式路径定位

1. 开放世界 R116 的 [cutover router](https://github.com/gulingfeng365/xile-shop/blob/0d2f90a18507aab63fe52455907743581724df1b/development/society/world63-cutover-router.mjs#L24-L28) 不承接 `/api/auth/register`。仓库中可核验的[注册发布形态](https://github.com/gulingfeng365/xile-shop/blob/0d2f90a18507aab63fe52455907743581724df1b/development/freedom/shark/single-signup-release/candidate.mjs#L254-L264) 一次 D1 批量写入账号、空白开放世界人物和欢迎账；随后才发会话，不记录物理出生或 CID。不要在注册时搬人物或要求社会模拟时钟可用。
2. [开放世界首次视图](https://github.com/gulingfeng365/xile-shop/blob/0d2f90a18507aab63fe52455907743581724df1b/development/society/world63-auth-entry.mjs#L39-L57) 只读。普通 [model.act](https://github.com/gulingfeng365/xile-shop/blob/0d2f90a18507aab63fe52455907743581724df1b/development/society/model.mjs#L344-L355) 会顺带建空壳，[头像保存](https://github.com/gulingfeng365/xile-shop/blob/0d2f90a18507aab63fe52455907743581724df1b/site/city2d-avatar.js#L44-L54) 可编辑多次，二者都不是正式确认新生。
3. 持久化接点应是将来明确的「完成首个新角色」命令，在现有 [worker 的动作持久化批次](https://github.com/gulingfeng365/xile-shop/blob/0d2f90a18507aab63fe52455907743581724df1b/development/society/worker.mjs#L174-L185) 内一次写清：新角色 CID/代次、消耗已批准的一次性新建标记、持久化真实初始脚点、更新世界版本。用 D1 现有 CAS 守卫一起提交，不能在公开读、heartbeat、头像保存、用户自行送坐标、会话刷新或第一个钱包动作里补写。

## 安全边界与证据

- 需要账户/角色服务可信签发新注册时的一次性未消费标记。预存普通空白行、已有头像与否、旧账户刚出现、空存档或 revision=0 都不能替代标记。活着的旧角色不动；当前实际预备版无签发器、无获批准出生区、无完整动态验证，不能把测试点/地图默认点变成正式可用位置。
- 请求只可表示用户确认的意图编号；账号、CID、首次代次、世界 epoch/版号、地图修订及真实行人净空必须来自可信服务。确认时再核活角色未变、意图未用、点位未失效、世界头未变；任何失败原子回滚。不得碰账户余额或重复发欢迎费。
- `node --test development/society/world63-first-birth-transaction.test.mjs` 是无账号的内存 SQLite 事务演算，不是生产 D1 脚本，不将 SQLite 的显式 `BEGIN` 搬进 D1。三项覆盖原子成功与无重复、旧空壳/客户端坐标/碰撞未知拒绝、竞争或写失败时人物/脚点/标记/世界版本全部不变。

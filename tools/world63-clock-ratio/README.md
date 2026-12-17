# 正式世界 3/2 双相位生产者候选（未部署）

已确认仓库有旧 D1 时钟实现 `development/v44/core/clock-worker.js`、`development/v40/kernel/g35/_world-clock.js` 与保存旧暂停语义的 `tools/world63-clock-resume/`；正式地图引用的是服务绑定 `WORLD_CLOCK`。仅凭 Git 无法确认目前生产绑定所指 Worker/数据库的精确部署版本。候选按已知旧 D1 模式隔离演算，没有触碰生产。

运营方按已有站点授权触发一次带预期版本的 `activate`。从同一 D1 快照复制旧世界时间、沿用 UTC+08:00，并以旧 `floor(worldMs/50)` 初始化物理运动相位。激活若在旧运行中直接连续切换；若原暂停则保持锁定，在随后显式恢复才运行。内部存两倍世界毫秒，运行每 1 毫秒加 3，`worldMs` 读值只在一次输出时向下取整；`motionMs` 保持每真实毫秒加一。暂停、恢复保留半毫秒余数。任务早先记录的世界时间戳、旧钟段、历史账本完全不更新；旧账期何时到达自然由新钟决定。

`readWorldClockR3` 是既有时钟 Worker 的候选读取模块，不提供 HTTP 写入口。上线前须确认并更新唯一正式生产者和所有依赖旧 `xile_world_now` 的 D1 任务/结算读者（以及游戏前端、交通和日历的双相位消费者），沿用旧正式 Worker 的操作员身份验证、持久时间下限检查点和日历元数据。此候选保持现网同样的日跨永久水位与重试语义，用新的生产者专属水位表；不能单独把不认识1.5的消费者连上候选。激活后旧时钟写工具被阻止，否则会形成两个时钟；不将删掉新段或重刊旧时刻作为回滚。可凭合法操作原子追加 restore-50，保留当前两个时间锚和剩余半毫秒（set-1.5 再切亦相同）；生产前仍需核对操作者入口、D1 业务读者及发布顺序。

隔离验证：`node --test tools/world63-clock-ratio/world-clock-r3.test.mjs`。旧账本使用现有银行/社会 SQLite schema；任务时间戳为测试夹具，没有重写。


## 精确部署源舞台包

`stage-exact-worker.py` 只接受已经验证的 rc ec1d07d8 精确 Worker 源码 SHA256（供发布方私下取得）。脚本只在原有 `publicWorldClock` 的 GET 中插入 active 分支和读取函数，保留原 URL、`WORLD` 绑定、官方 `GAME_CALENDAR_ERA` 处理、拒绝头、`/transit` 与 Pages 代理原代码；没有新增 URL。无激活段时同一 GET 仍发原包，激活后原公共字段照常提供，新增 protocol/motionMs；对读真实倍率的客户端不能伪造一个 50 倍包。不能同时支持使用真实现值却硬编码整数/50倍的未经迁移客户端，应使用能认识协议的部署，或在未激活时继续提供原包。直接读旧 D1 `xile_world_now` 的业务不是 HTTP 兼容读者，必须衔接同一新权威视图才适合继续执行；不在本候选中改无关选举数据。

以非生产注入 D1 和经验证部署源码重放：
`python3 tools/world63-clock-ratio/stage-exact-worker.py ORIGINAL.mjs > /tmp/clock-r3-exact.mjs`
`WORLD63_EXACT_CLOCK_WORKER=/tmp/clock-r3-exact.mjs node --test tools/world63-clock-ratio/world-clock-r3.test.mjs`

## 源码取回与回滚

此归档是单独的源码恢复分支，不是部署指令或授权。源码目录含没有任何运行时变量值、账户令牌或部署凭据的原正式 GET 文件，和由上面的脚本生成的精确候选文件。原公开服务的 WORLD 和 GAME_CALENDAR_ERA 名称只是绑定接口；部署时沿用现有绑定，不从归档推断或替换绑定。完整性校验：

- `source/public-worker-before-cutover.mjs` SHA256：d9679d66106cfe7c217fcf10c4963d3b6d4b025fecbbbb41c3194a319871e6cc
- `source/public-worker-r3.generated.mjs` SHA256：1ca6d9da7c63037dea16d4b77e23a1342d6ffca82a6cab7a04b404c9c39269a2
- 候选原始树提交：242be90c2dbc2d24ea9f15099ad14a85675cae30。

安全回滚只由经授权的生产操作员另行执行：从当前已验证修订快照向现有控制表提交唯一 `restore-50` 事件，保持同一个 WORLD、当前 worldMs、motionMs、半毫秒余数、暂停状态和官方日历。保持兼容双相位的公开读端，不退回切换前的旧 Worker 二进制或旧 D1 段；重新启用 1.5 时使用新的 `set-1.5` 事件。禁止删除/重写旧世界、角色或账本。原归档测试已完成；写入归档不执行任何生产或测试动作。

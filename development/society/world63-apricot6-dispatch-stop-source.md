# 杏花北苑 6 路：隔离服务端停靠证据

本候选默认关闭。线路、车辆、双方向右门位置沿用真实 `apricotBusAt/compileApricotBus`，无新线路、车、乘客或支付接口。Node 用原登乘/只读退出 SQL 和既有路线跑两个方向，仅得到 `door-open`，没有关闭乘客座位。

正式源当前仍缺：浏览器 `site/city2d.js` 的 `silverTraffic(apricotBus.key, phase)`、`renderedBuses` 以及定时表是用户看到的画帧/相位，不是服务端实际停止回执。已有 `verifyApricot6Exit` 的 `readAuthoritativeExitFrame(expected)` 注入点才是本模块唯一消费者；目前未部署 motion 生产者、事件、调度器或这个注入。本候选不要接公开 `presence` 或任意 JSON。

待有真正服务端运动所有者时：在同一受信调度 tick 的正式双时间与同区域交通/障碍快照提交后，按 `tick(owner)` 注入同一只读 clock+frame；`readSameTickTraffic` 只由该内部所有者供给完整覆盖、阻挡和版本，`readCommittedSeatedMotion` 只在原已验证会话的当前控制/座位来源仍为 seated 时读同次 frame。只有真正运行的服务器调度器及这三个来源具备后才谈接站，不可把本地可复算的狭窄模拟证明当作实服停车或玩家已到。

欠任何证据直接不应答：至少每段实际模拟运动应在前一个 500ms 稳定时钟批次可见，右门同一 pose 连续确认，证据 250ms 过期且读时重新核对正式钟。时钟跳过／暂停、覆盖未知、车身或右门阻挡、车辆班次或原乘客座不符均不产生可用 frame。

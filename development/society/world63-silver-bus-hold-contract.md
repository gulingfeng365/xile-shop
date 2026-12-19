# #29 | 银杏1路信号和原站门接缝（R136，无生产接线）

真实原东向交叉点 tile241469107，墙钟同步给定同一 motionMs。cycle0 同车
17125→17150 ms 从车体中心 x7845051.5→7845056 越过 x7845052，
y8346716、方向正东不变，东西灯画红（#ff684d），规则过线时也为东西红。
这是班次运动忽略红灯，不是画反。已存前次信号证据 5af5914。

## 唯一消费对象，三处共同读取
限定原银杏1路、原路段/原车、元数据：
`worldEpoch, layoutRevision, route, vehicleId, cycle, frameRevision, motionMs, cursorMs,
phase(approach|held|running|dwell), stop?, doorOpen?, pose, sceneClearance`。
这是设计契约，不等于已有接口。只有服务在原有足够提前的停车线按车体前沿
扫掠获得完整同相位路权/行人净空，才能落一个不退跳的 cursor；绿灯且净空
才继续，任何重读不快进积压步。新班不推前班、单调递增帧且每现实秒运动
沿现有 dual phase；1.5x 只按原游戏日历，信号继续用原同 motionMs 核对。
原站 dwell 及严格小于结束窗口、原右门与候车脚点、原同角色/世界/同班绑定均保留。

- `silverTraffic` 画图和采集碰撞只读最近可信同帧 pose，持停不是到站。
- `updateSilverBus` 随车读完全相同的 pose，不准用纯时钟重算越过持停。
- `canEnterSilver` 和乘客到站释放均要求同原车同次停站开门与原净空/脚点；
  拒绝保留旧开门帧，不能靠 `phase>=arrivalPhase` 或只比较站名获得下车。
- 候车 ETA 在持停后无法可信估算时不显示数字，不延长原开门有效期。
- 缺同帧/世代失配：不升权或补写，不伪造抵达与下车；隔离默认关闭。

## 第一个硬阻碍
R136 `society.trafficTime()` 是共享时钟，不签发该公交的 committed cursor、
实际停站开门与同帧障碍完整性。绘制已信任时钟不等于有权威班次结果。
`silverRightArrival` 是 in-page 旧上下车印章，不读当前物理停站；夹具证明
仅修公交画位会早下车。现无可合法接入的生产生产者；不发布候选，不改收费。

# 杏花6原车离车：R137 正式生产者门禁
已验证 R137 的 Worker 是 `cd920eb6…fad3`。服务器双钟 `worldMs, motionMs, revision` 和 presence 玩家上报的 `room,x,y` 存在；已编制的 `apricot-north-bus:06` 在静态浏览器物理模块。没有正式车班运动提交、同帧控制/障碍或杏花原座离车记录。脚本仅对固定版本断言，其他版本必须重新审，不能以找不到字符串推断所有未来实现。
  
现有消费点只一个：`closeApricot6SeatAtArrival` 的 `readAuthoritativeExitFrame(expected)`，已有隔离运行的 `d305500`、`5b17709` 和 `dbb89be`。同帧最小匹配字段为 `uid,cid,generation,worldEpoch,topologyVersion,receiptId,vehicleId,boardedCycle,arrivalCycle,stop,clockRevision,motionMs,worldMs`；权威原执行帧另带 `controlRevision,frameRevision,blockerRevision` 与完整覆盖及同帧阻挡列表。第一缺失：没有正式运行实例可提交同一仿真步的已停目标站、右门及原车班次。时钟、presence、客户端画帧和静态车站名不能补齐它。
  
可验语义：原趟运动进入目标停站窗、实际同一车停稳右门畅通才得当前退出帧；异班/异车、过窗及复用旧角色帧拒绝。重复已提交的退出只读原事件（不再写座或票）；原窗仅观测未提交，回前台不可补落点。公开默认关闭，不再加另一层接口、票或座。

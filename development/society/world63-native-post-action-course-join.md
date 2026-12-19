# 真实隔离动作后场景 → 东浅岸课程资格候选

联测固定 Mobility `1fb4e91967a897efecfbc672b3bcfd58e4b38ded`（冻结原动作 process/fence 的修正版）、Fleet `15fb5207f7d568708ac3a0c47b00f41cd587fb7e` 和 a7 的原消费者。旧 597e **不作正例**。只改联测；旧角色、课程、许可和实例仍是本机数据，未改正式环境。

从原 SQLite 已存角色脚点进行真实 restore/native action，再由独立 Fleet 发布和读取场景。旧 admission 本身不能显示邀约；实际角色移到干岸时拒；同一可信角色在东浅岸取得真正的后置场景后，仅允展示，不能签发或结算；延迟收到此前真实场景、当前换角都拒。同角色和会话换进程取得新 fence 的测试不借身份不同作为理由，必须不能补签未证明旧动作。未运行任何课程或写入泳资。

    CITY_NATIONAL=1 node development/society/world63-native-post-action-course-join.test.mjs /path/to/1fb4-worktree /path/to/15fb-worktree

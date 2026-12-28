# #627 实体出租车/网约车：R850 全车体与真实侧门
仅提交原 #627 后继隔离源码，不合并、不部署，不改变既有正式权限、车价、角色或账本。#29/#32。

## 已核实的问题
旧两个站点的候车标记均距真实轿车侧门8世界单位，原服务端只判步行脚点在候车标记29单位内，因此人在标记处即可扣费上车，实际并非车门。原道路证据只有中心线和采样点，不是整车转向扫掠。原 cabArrival.point 也是候车标记而非合法下车侧门。

## 改动
- 复用真实轿车规格、现有 vehicleDoor 和 clearDriveHull / sweptDriveGround，核定既有两条车道轨迹的全车体与相邻转向，找到同站合法侧门（不移动原站、地图或地址）。
- call 提供真实地面核过的 boardDoor/exitDoor。board 仍须原本人、原代际、原预约、原车、原报价及时钟，在原站实际步行脚点重核侧门/路线；旧候车标记拒绝，不扣费。原6/8联邦币价格、隔离原账本、同 request 重放和低余额原子拒绝不变。
- 到站仍须同一已结算行程及实际原出口可用，合法出口不可用时保留已付费行程；cabArrival.point 为已核出口，另保存 stationPoint 仅供展示。前端同身份/同回执、可见真实侧门/等待位置与合法出口检查；座位、导航、生产写入不由客户端授权。
- 待接其他真实权威：正式公司营运资格车队清单、车辆真实连续运动/排他预约、真实接驾与乘坐/下车回执；不能只从私家车权属、人口模型或客户端坐标推定正式车队。旧隔离候选拥有者、正式资金门禁不得绕开。未找到 R850 已部署出租车 owner/入口，保持关闭。不能把隔离用六/八联邦币实测冒称生产结算，不能将旧 #627 的整个共享 Worker/地图入口直接重放到正式版本。

## 复验
- 原精确 #627 基线 Node24：12/12（含真实内部 SQLite 独立 Worker 与私有 owner gate）；原公共地图证明实际两段119.44/119.90m。
- 后继源码同旧 owner stack：13/13、209 ESM 实际模块。当前 R850 地图与候选 cab 独立模块：11/11、79 ESM。两个实际侧门均距原标记8单位；旧站牌扣费被拒绝、可信隔离脚点到车门后仍只扣一次、实际合法目的侧门回执。测试使用真实 Node DatabaseSync 内存库、原 SQL 与实际 Worker 调用，非正式账号。
- 原 #627 独立源码 checkout 可复跑：
  CITY_NATIONAL=1 node --test tests/xl32-cab-registered-pilot.test.mjs tests/xl32-cab-registered-worker.test.mjs tests/xl32-cab-owner-gateway.test.mjs tests/xl32-cab-map-frame.test.mjs tests/xl32-cab-host-hold.test.mjs tests/xl32-cab-road-proof.test.mjs tests/xl32-cab-real-door.test.mjs
  本轮在只读环境通过实际 Node VM 载入精确 Git ESM 并运行同一测试回调、同一 SQLite/SQL、after cleanup；当前图另以 R850 df9f7d64ef055fa51ee71226381734b749f8b79e 为所有非 cab 依赖来源，仅把独立旧 cab 模块和本次改动加入内存模块图。
- [完整测试输出及 Git blob 证据](xl32-cab-r850-physical-door-proof.json)。实际 Chromium/正式官网验证未完成。回退本次12个独立文件及本证据，不触及已有正式版本或数据。

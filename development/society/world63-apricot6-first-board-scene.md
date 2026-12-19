# 杏花 6 路：首次实停观察与原座完整阶段（隔离）
正式首断点：R136 Worker 由正式角色和 world 双时间供消息，浏览器再用 `silverTraffic(apricotBus.key, phase)`、`renderedBuses` 判门并写自己的 `silverRide`。正式 Worker 不包含私有脚点、杏花 6 乘座/原登车回执表或活动座查询。玩家上传的 presence 和屏幕上的车均不具备写乘位权限。
  
最小接点：`completeApricot6Boarding` 先按正式身份查可信脚点（原来路径仍应验证），再调用 `readAuthoritativePlatformFrame`；后者应从同一已提交的本地运动帧读取实际车身、右门、脚点、障碍范围。现有 `isolatedWorldMotionScene` 仅覆盖隔离街面步行、登记停放车、障碍，不提供运行公交的可确认服务身份。不能把班表预测姿态当成这个帧的替代品。只有可信服务器控制器实际掌握当帧运营车辆，才能提供该接点；同一 Worker 请求的角色/世代、世界、班号和同帧脚位仍须正式验证。
  
本候选只为 `isolated-fixture` 启用，审计入口没有 HTTP/Web 关系、不读玩家来源、不发车、不读写支付。只读回调要求单一内部提供者绑定当前双钟、真实原班姿态字段、同脚点版本、右门、覆盖区与障碍；缺实际车体、异车、门前有车或帧被撤销都不发第一张乘位回执。实际几何和 SQLite 是原模块，动态交通及运动提交的输入明确是 synthetic。
  
阶段测试：`CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-apricot6-first-board-scene.mjs`。杏花北苑→杏花北苑西南站 cycle 0，原班实际模拟行进并停在原门；旧 SQLite writer 写一次，重复同证明只读原座；从只读入口读取 riding，原目的站停稳后为 awaiting-exit，明确退出的 SQLite 提交之后为 none。全程收费 0，隔离余额不变。
  
仍 HOLD：正式完整交通/脚点/乘座生产者、同事执行的跨帧车辆观测都未挂。后续正式首登必须在 INSERT 的事务围栏一起锁定当帧 blocker/control 版本并切原控制权到乘位（现在这个只读观察返回前重核，不能覆盖返回至写入间隔）；到站按原运动所有者关闭原座。不要借用旧数据库样本、浏览器坐标、时钟或此隔离证明代替。

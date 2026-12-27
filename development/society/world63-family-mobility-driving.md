# 家庭共用一辆车与到岗实测

本分支以 #997 的 667470b 为基线，依赖其中的民事家庭读取、车辆权属和停车核验。单独审查新增文件，集成顺序为 #997 后本分支。不注册公共路由、不改全国地图、人物、就业、时钟、银行或既有建设脚本。

## 服务端使用边界

- 持有方在身份、纪元、当前版本、时钟、地图拓扑和驾驶资格核实后，才可向 familyDriveCommand 提供内部帧与 familyDriveAuthority。不得把请求体展开为帧。只接受操作和幂等请求号，服务端选择已经确认的授权、成员序号、家庭、目的地和有效期。grant 由原车主明确同意，限原驾驶人、原家庭与原车一次。revoke 撤回未用授权。准备阶段可由任一方 cancel。授权过期后保留原车原位置，只有原车主核验同一主体并确认 renew 才能继续。失去资格、保险、成员身份或地形变更时保持现场待处理，不能把车送回车行。
- preparePickup 复用正式步行头。depart 复核原门、原许可、实际在场和提车时限。正式车辆仍在车主的 caravan 上，私有行程、授权和借车人的步行凭证保存在独立表。recordFamilyMotion 仅消费既有 presence 和驾驶采样，经车体、地面、速度、位移、转向及序号核验，在原实例的私有行程中推进。连续运动只查当前两名主体。resumeFamilyDrive 仅向原驾驶人提供核验通过的原地恢复位置，缺乏安全车门时保留行程，返回空位置。
- park 必须在同一位置停稳后调用。服务端从实际出口复用 findFootPath、footGait 与道路阻挡检测，familyArrival 只按前台时间沿已检查的路径步行。断线后先 hold，再逐步 advance。到门时重查实际单位，不自动进楼、打卡、领薪。非工作预约由服务端活动持有方验证接送乘员或目标场所。其他交通方式仅列明当前实际可用的选择。
- 下车后保留驾驶人私有位置。面板的 turnBack 交给 familyArrival，在相同位置转向后逐步走回。再次提车要求新授权、同一实例和车位版本、原门位置、现场与步行序号一致。停车凭证不挂到他人名下。handoff 仅在原步行服务已提交相同位置且真实头仍新鲜时交出私有位置，不能通过它写入或移动原步行头。无步道时保留下车位置，不能确认抵达。
- familyDriveCard 及 driving-panel 只显示当前阶段和可选动作。按钮不接收位置、账户或车辆实例号。车主确认前还需由可信界面显示选定成员和有效期。正式工作人员须接既有会话、驾驶资格来源、活动、停车库存和步行入口。原生 NPC 经济主体仍不允许借用玩家账户。

## 数据与回退

driving-schema 仅导出候选 SQL。键、在途排他记录、结束凭据和步行进度均以 world63_family_vehicle_ 命名。候选含家庭表达式索引和阻止旧接口在占用期间改写产权的触发器，需 #32 联合人口与存储持有方评估性能和授权。无自动建表、无正式 DDL。短交易沿用 #997 的 familyFleetSnapshot，仅加载当事人、所需单位、相关车号和车位及世界头，沿用原子版本提交，未在 60 万或 2,500 万规模实库压测。

生产启用前仍须统一原始步行头与停车步行位置，避免其他入口复用旧位置。跨家庭变动导致在途核验中断、车门阻塞或需救援时保留证据，由原停车与事故服务协调恢复。未改动共享入口，不宣称完成线上家庭共驾。撤回候选只需撤回文件。若后续经批准安装，先停新增授权、清点并处理在途车辆、保留历史和备份，不能直接删行解锁或覆盖旧存档。

## 隔离证据

在仓库根目录运行

```sh
node --test --test-concurrency=1 development/society/{world63-family-mobility,world63-family-mobility-driving,fleet}.test.mjs
CITY_NATIONAL=1 node --test --test-concurrency=1 development/society/{world63-family-mobility,world63-family-mobility-driving,world63-national-plates,world63-registered-vehicle-key}.test.mjs tools/xl32-registered-parking-secure.test.mjs
CITY_NATIONAL=1 node tools/world63-family-mobility-driving-browser.mjs
# #1019 合入后复验完整的标线车位回程和同处交接
CITY_NATIONAL=1 FAMILY_MOBILITY_INTEGRATION=1 node development/society/world63-family-mobility-driving.test.mjs
CITY_NATIONAL=1 FAMILY_MOBILITY_INTEGRATION=1 node tools/world63-family-mobility-driving-browser.mjs
```

原生 SQLite 普通地图 3/3 文件，全国 5/5 文件，驾驶用例普通及全国各 10/10。使用隔离既有车、测试步行锚点与测试驾驶资格，复用原始准入、家庭事件、登记、停车、岗位考核、入职、世界推进和上班处理。双连接同时提交同一授权或同一取车请求，按同一笔回执返回。不同申请人竞争借车及运动序号仅一份成功。阻止旧通道改车，不阻止体力更新。实际岗位通勤从标线街位出发，沿 145 段带朝向采样驶入货运站，途中五次世界推进，停稳到门后测试另发正常上班指令，现场成立，未自动发薪。

额外核对 Workerd D1。安装独立的 Miniflare 4.20260730.0 后将 MINIFLARE_MODULE 设为本地模块文件的绝对路径，执行 CITY_NATIONAL=1 node tools/world63-family-mobility-d1.mjs。只启用回环和易失数据库，启动数据由 sandbox 生成，排除会话表内容。不需要生产凭证。真实 D1 接口下冻结回滚、原地重新取得步行回执、购车同单并发只扣一次、授权仅一份、在用产权排他、同序号运动只通过一次、刷新同车均通过。隔离全国样本共 4,539 条实体，在购车前按 #997 的有界查询验证签发地最高号与停车位置，原世界和邻近车辆共两个语句，合计 rows_read=50、返回 5 行、序列化 13,612 字节。只覆盖该次快照，未含整个请求的其他核验。隔离库还验证了 300 条远处记录、重号与邻车压位，拒绝出库时保留预约，腾空后可用同一许可驶离。没有在正式 D1 运行。

Chromium 两个独立会话。320、640、1280 三宽度。真实按钮授权、提车、上车、提前停车失败、途中刷新、停回，按同一路线输入地图样本，全国步行 24 次到门、24 次沿原路回车，途中刷新。联合 #1019 后重新授权，车行倒出、分次掉头，175 次驾驶采样，按测试学校预约停回原标线车位，原车辆实例和车牌保留。独立分支的原生返程测试截止于驾驶到达街位，浏览器截止于步行返回车门。浏览器请求在 Playwright 内转给本地原生服务，地图采样由测试夹具输入，不代表线上手动驾驶或正式行政授权。

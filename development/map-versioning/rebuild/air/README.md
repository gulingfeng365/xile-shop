# 全国航空场景

开发基线 `d541b00ea6b82ee3674abfa3c93d822cc200ced8`，按 `rail-map` 的独立版本凭据核对实图。机坪与通航候选设施独立编译，原站台、门牌和地图包保持不变。场景的访问控制、并发提交、版本切换由原持有人服务处理。

## 主机接口

```js
const air = await airStep({
  view, original, pin, ground, tick, nowMs:clock.motionMs, clock,
  subject, scope, record:prior?.air??null, body, rights, tickets, journeyBusy
})
```

- `subject` 是原服务核验过的 `{epochId,epochAt,cid,generation}`。`ground` 是已提交的步行姿态。`tick` 是世界业务轮次。`nowMs` 是连续的交通毫秒。显示日历、浏览器时间和点击次数都不推进航程。
- `body=null` 读取，写入示例为 `{id:'enter',seq:0,siteId:site.id}`。后续只能使用响应中允许的操作。拒绝客户端传入身份、时间、坐标、授权、余额或费率。
- `rights` 只读，字段为 `branch`、`assigned`、`vehicle`、`work`。军救值勤、原包机业务仍由既有服务核定。免费教学和岗位训练不签发已付乘机凭证，不给账户或人物发放工资及新产权。
- `tickets.quote({mode,from,to,km,service})` 和 `tickets.authorize(...)` 由主机提供。未核实票据时不开放付费登机。模式采用 `air` 或 `helicopter`。
- 结果为 `{ok,reason?,state,reply,land?}`。`reply` 才可交给浏览器，包含 `ok,pin,seq,nowMs,pose,actions` 等。`state` 是私有行程记录，与步行和其他交通状态一次提交。`state?.trip` 存在时禁止提交其他移动与上下车。
- 最终出舱和步行到地面均已完成时才返回 `land`。主机调用 `await pose.handoff(scope,ground.seq,land)`，仅在交接通过且原持有人事务成功后确认到达。冲突时重新读取，不能重发可能已经提交的动作。
- 主机的 `GET pose` 应从同一条已提交记录返回 `air` 的公开响应。浏览器用 `scene/air` 读写，地面行程与空中行程不能分开初始化。回退前处理在途记录或保留只读恢复路径，不清空原记录。

## 屋顶与地面

- `survey.mjs` 在 296 个区各选一栋无旧产权映射、两层以上且有独立公共电梯的已建公共建筑。先找文化馆，再找综合医院。候选结果包含 253 座文化馆和 43 座医院。213 座还通过了通往 800 米内轨道出入口的步行复核。地面入口始终使用原楼门牌。
- 游戏新增工程按公共直升机坪结构加固、电梯延伸一站、设备移至机房的方案建模，不修改原建筑层数、室内面积、地块和产权。这是虚构游戏内的设施设计。现有资料没有逐楼承重检测、实测气象或厘米级地形。地坪标高采用同区最近的 4 公里地貌样点，屋面高度采用原楼层高之和。
- 通航点有净直径 18 米的独立圆形起降区，设计机型的旋翼半径 5.25 米，尾部离轴 6.25 米。医院另留不与公众路线相交的救援专用坪。通航和民航旅客不能进入病房、救援坪，或取得军警、医疗专属飞机。乘员从原楼门经公共走廊到实测电梯，以 1.4 米每秒步行，电梯 2 米每秒，另计 4 秒开关门，屋顶等候点在起降区外。
- 俯视与斜俯视在绘制实测屋顶前调用 `drawAirRoof(c,lot)`。原点位于实测外框左上角，保留世界坐标方向。返回 true 时该模块已画完全部屋面和入口牌，不再叠加通用天窗和机房。

### 单核离线复核

在仓库根目录运行以下命令。首次或改动选址规则后，先执行 `survey.mjs --write`，并连同源码一起核对生成的 `site/city2d-rebuild-air-catalog.js` 和 `sites.json`。日常复核无需写文件。

```sh
CITY_NATIONAL=1 node development/map-versioning/rebuild/air/survey.mjs
CITY_NATIONAL=1 node development/map-versioning/rebuild/air/sites.test.mjs
```

## 通航飞控

`terrain.mjs` 从同一版 4 公里地形样点向上取整成每格 16 米的净空底表。原图最高实测楼 120.75 米，保留区高层按 36 层、每层 3.45 米计。上方设备和楼体合计按 140 米保护，另留至少 60 米。路线取直线两侧各 500 米及两端半圆组成的完整区域，含机尾扫掠余量，逐格连续相交取最高值，向上对齐到 25 米飞行层。起降区低空活动限于机坪中心半径 2 米以内，离开净空层后只能沿两端受保护的竖向空间进离场。没有已核实高度的独立山峰、临时空域管制和天气不由本层模拟。

通航采用单段 85 公里的游戏内服务半径，296 个点间 5,292 个有向选择构成连通网络，每点至少可至 4 个邻区。这些是可申请的航段，没有预设已开航班或可出售机位。训练机从静止开始，水平最高 235 公里每小时，爬升不超过 6 米每秒，下降不超过 4 米每秒，最后接地不超过 0.88 米每秒。沿用城际交通 `serviceRate` 把物理时长换算为运行毫秒。手动航向将平滑转动，前进、后退、横向修正与悬停按实际加减速推进。转交教练前先沿原运动方向制动，安全返场也需完成相同的飞行。靠近楼顶后仍需对正、着陆和关车。

```sh
CITY_NATIONAL=1 node development/map-versioning/rebuild/air/terrain.mjs
CITY_NATIONAL=1 node development/map-versioning/rebuild/air/flight.test.mjs
```

需要重建高度表时运行 `terrain.mjs --write`，核对并提交同版 `site/city2d-rebuild-air-grid.js`。

## 直升机训练和恢复

`airStep` 对每次操作重读原持有人已经提交的姿态、角色、地图和时钟。主机将原系统中尚未结束的出租车、包机、轨道和其他出行计入 `journeyBusy`，不要把当前航空记录本身重复计入。正在驾驶或值勤的角色须先返回原界面办理结束。起飞后资格发生变化时，只提供教练返场、进近、关车和离场等安全操作。公共教学无权调度军救飞机，不改变原调度流程。

一次正常训练可按下面的顺序复核。每步请求都要从最新返回值取 `seq`，进入的 `siteId`、转场的 `siteId` 均取相应动作的 `fields`。运行时的动作和顺序以服务端 `actions` 为准。

1. 在实测楼门 1.5 米内提交 `enter`。行走、电梯、候机坪、登机和到达由连续运动时钟推进。在抵达安全线前不能登机。
2. `lesson`、`yield`、`inspect`、`board`、`secure`、`start`，完成调度、安全问答、实测舱门登机、系带和启动。首次带飞在原机坪练习。
3. `lift`、`hover`、`left`、`forward`、`align`、`land`、`stop`、`alight`、`finish`。提前退出可安全离场，未完成的训练不给进度。
4. 训练完成后可 `practice` 申请邻区转场。起飞后可用 `depart`、`course`、`fast`、`approach` 手动执行爬升、指向、飞行和进近。也可让教练 `navigate`，空中执行 `return` 会先减速再沿安全航路返场。两种方式均须实际落地后关车、离机。
5. 在等候区选 `exit`，到达门外后选 `ack`。最后这个操作才会将 `land:[x,y]` 返回给私有主机。

训练使用已停在公众机坪的陪飞机，在每个持有人独立的练习场景内做登机和调度。没有全服共享机位或其它玩家实况。教学进度只用于解锁后续游戏内带飞任务，不构成执照、正式雇佣、工资、产权或已付费记录。读取、重复请求、断线重连不产生奖励。私有检查点保存最后一次操纵、当时的位置和速度，按服务器运行时间重算，恢复后航段至多推进到下一处待操作状态。

```sh
CITY_NATIONAL=1 node development/map-versioning/rebuild/air/host.test.mjs
```

## 客户端

`createAirGame({session,context,act,read,navigate,controls,readout,sync})` 返回 `open()`、`active()`、`step(time)`、`draw(ctx,{width,height})`、`close()` 和 `dispose()`。使用原地图视口、独立控制条和信息栏。`city2d-rebuild-air-ui.css` 由初始化函数从当前资源版本加载。服务端投影是唯一有效进度，客户端只在已确认运行时间上短暂插值，临近阶段结束主动复核。写入结果不确定时只读回，不重试原指令。

地面面板可以查区、查真实楼门并使用原导览。场景提供触屏按钮。飞行时还可用 T 起飞、方向键左右转向和上下调高度、W/S 微移、空格悬停、R 对正、L 着陆、N 教练领航、H 返场。键盘和按钮只能提交当前已开放的操作。在途不能关闭场景跳回街道。离线测试覆盖重连、丢失响应、重复动作、触屏操作与多种画布比例。空中航图按地图坐标显示机位与净空范围，机型符号适度放大用于识别。近地外视图按真实机身尺寸、旋翼和机坪绘制。

```sh
CITY_NATIONAL=1 node development/map-versioning/rebuild/air/game.test.mjs
```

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

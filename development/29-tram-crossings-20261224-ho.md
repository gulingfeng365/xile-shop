# #29 电车路口、乘车与接触提示

本次候选分支从 `integration/xl-63-single-signup-cutover` 的 `6b392aab` 分出。代码截至 `c6a6018d`。公交联调 PR #334 的头提交为 `13ae5faf`。两组改动已在隔离目录用共同基线合并过，线上未部署。清单中的实际碰撞伤势仍待验收。

## 可复现的问题

- 车组中心和上车点混用，会导致乘客离站台过远。现在用同一个车厢位置计算绘制、车体、车门和乘客位置，端点车体受轨道边界裁剪。保持既有站点、发车周期和世界时钟。
- 纵向慢车刚通过第一条轨道时，第二条轨道可能来车。旧的 1.6 秒预留在地图列 10603、外侧北向、起始相位 16000 毫秒、速度每毫秒 0.12 单位、车距 195 的货车场景中出现重叠。统一延长预留又会造成部分车道长时间等候。现在按目标位移和追赶距离决定是否额外检查 3 秒范围。
- NPC 上下车曾按独立动画周期运行。现在用原有线路时间和相邻站点识别同一乘客，车门开到位才显示上下车动作。
- 玩家上车前检查身份与运行状态，清除旧步行导航，车上禁止切换自驾和保存轨道上的步行位置。站台被挡时只在同侧找可通行的落点，全被挡住就继续等待。
- 自驾停在轨道上时，连续帧中同一列车首次进入车身会触发本地刹停和提示。时钟跳变、刚进入画面和地下通行不会单独产生这类提示。这里没有向服务器提交伤势、扣费、处罚或死亡事件。

## 隔离复测

从仓库根目录用 Node.js 24 运行。脚本使用隔离的页面函数和内存对象，不连接账号。实时回放依靠本机经过时间推进样本，耗时较长。

```sh
export CITY_NATIONAL=1
node --test tools/test-tram-road-space.mjs tools/test-tram-resume.mjs
node tools/verify-tram-passengers.mjs
node tools/verify-tram-riders.mjs
node tools/verify-tram-crossings.mjs --all --queues --phases=3
node tools/verify-tram-crossings.mjs --queues --step=16 --phases=32
node tools/verify-tram-crossings.mjs --queues --step=100 --phases=32
node tools/verify-tram-crossings.mjs --all --step=100 --phases=16
node tools/verify-tram-passengers.mjs --realtime
node tools/verify-tram-riders.mjs --realtime
```

路口使用道路生成、车体、信号及两阶段移动函数。测试在选定路口注入直行单车或双向四车道车队，不包含整个城市同时运行的所有行为。每个车队包含 12 辆车，检查车身重叠、倒跳、越速、闯灯、消失和超时。帧数、上下车动作采样数与实际行程数量分开统计。

| 检查 | 隔离结果 |
| --- | --- |
| 本分支电车测试 | 13 项通过 |
| 与 #334 合并后的相关测试 | 43 项通过 |
| 乘客站间回放 | 63 城、2,646 段全部抵达，途中核对 801,738 次 |
| 227 个路口的车队，40 毫秒步长 | 65,376 辆全部通过，最慢车队 34.88 秒 |
| 三类路口的车队，16 和 100 毫秒步长 | 各 9,216 辆全部通过 |
| 227 个路口的单车，100 毫秒步长 | 43,584 辆全部通过 |

## 与 #334 的联合回归

在隔离目录中，仅合并共同基线上的改动。以下命令需要同时包含 PR #334 的公交脚本。

```sh
export CITY_NATIONAL=1
node tools/verify-tram-crossings.mjs --all --step=16 --phases=8
node tools/verify-tram-crossings.mjs --all --step=40 --phases=32
node tools/verify-tram-passengers.mjs --realtime
node tools/verify-bus-through-reload.mjs
node tools/verify-bus-through-reload.mjs --realtime
node tools/verify-through-stops.mjs
```

- 合并后的 227 个路口，两个步长分别通过 21,792 和 87,168 次单车测试。乘客实时回放 2,646 段全部到站，途中核对 693,000 次。
- NPC 逐城实时回放覆盖 63 城的 2,646 个有方向相邻站对，核对上下车时的乘客身份、列车身份、开门状态与站台位置。
- 公交加速回放 3,626 趟全部到站，模拟恢复 87,060 次。经过站替代方案检查覆盖 1,813 条线路和 83,434 个场景，全部找到替代方案。
- 公交实时抽样覆盖 63 城，126 趟全部到站，2,980 次模拟恢复和 2,854 次续乘转换通过。

## 仍需实机和服务端验收

1. 在隔离账号中从两侧站台上车，切换视角、后台挂起并恢复，检查同一班次、目的站、手动下车和自动下车。复核下车点被占用时的镜头、提示和恢复。
2. 在真实路口测试并排行驶、玩家堵轨、转向、紧急制动和进入画面时的遮挡，确认实际帧率下不穿车。核对手机上的乘车按钮与站台落点。
3. 正式伤势必须依据服务器可核验的参与者、速度、接触时刻和事件去重规则另行验证。本地车体与提示不提供结算依据。
4. 本分支未改数据结构。未合并时可撤下候选，若合并后需回滚则单独撤销该分支的合并提交，保留 #334 的独立改动。

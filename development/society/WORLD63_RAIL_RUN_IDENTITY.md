# R118 正式铁路：班次身份的只读约束（#29）

本文件只记录边界和可复现的源码反例；不引入生产引用、支付、座位、车票或时刻表。基准 `a37cbdb4bc2c44e43a20cd744e84c0f282ab1d93`。

## 现有事实

- `site/city2d-hubs.js:64–104`：线路模板、模式、端点和运行时长，没有实际发车实例、时刻表修订、停运/改期记录。
- `development/society/rail-life.mjs:25–51,101–134`：同行 NPC 排班 ID 会复用。正式行程 id 是检票请求号，运行起点为检票时 motion 时间，不是调度实例时间。
- `site/city2d-society.js:1005`：普通命令请求编号由客户端按请求随机产生。
- `development/society/worker.mjs:148–179`：旧检票回执仅证明既有零费乘车，不证明已购票；`site/_worker.js:1160–1186,1201–1215,1263–1325` 的四站预约没有正式 G/K 运营关联。
- `development/society/world-clock-contract.mjs:11–25` 的 `revision` 是运行时钟修订；`tools/world63-clock-resume/world-clock-resume-v1.sql:23–37` 证明暂停恢复操作可推进它。同一班次与否不可由时钟 revision 判定。未找到正式铁路 schedule revision 的发行源；下文另述已核实的 World63 世代。

## 未来只读协议：缺任何发行事实即不上屏

服务端必须从正式调度持久记录读取 `worldScope`（世界标识）、`worldIncarnation`（同世界重建/重置时换值，不使用当前时间戳充当）、`runId`（服务端生成且不能复用）及调度自己发布的不可变 `scheduleRevision`，并返回实际 `lineId, direction, fromStationId, toStationId, plannedDepartureMs, state`。时间戳注明时间域；首发与改期均从相同权威表读取。目录模板键可使用 `(line, from, to)`，绝不可冒充 run id。独立只读响应未接到真实发行源之前保持关闭/不可用，不能输出猜测样本。

只读关联以 `(worldScope, worldIncarnation, runId)` 为唯一身份；客户端不得自行拼接时间或名字发号。调整展示文案不换 runId；调度改期至少显式推进 scheduleRevision 并保留原版本，原已发行凭证不得静默指向新计划。取消/重开保留清晰前后关系，也不复用旧实例。角色 CID/generation、actor 和权限是票/检票未来的乘客侧作用域，不放进多乘客共享的班次键中。以上不是已实现的 API。

## R118 源码反例（5 项，不读数据、不用真账号、不构造票）

从 R118 仓库根目录执行下面 JS（Node 仅需标准库）；它提取实际 `passengerPlan` 与 `railJourney` 赋值，使用两个真实端点的最小线路模板及纯内存态。行程时间值测试身份键，**不是生产时刻表**。

```js
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync('development/society/rail-life.mjs','utf8');
const plan=source.match(/const hour=3600000;[\s\S]+?(?=export function commuter)/)?.[0]?.replace('export function','function');
const assign=source.match(/p\.railJourney=\{line:line\.name,[\s\S]+?(?=\n  return \[0,p\.railJourney\.scene\])/ )?.[0];
assert.ok(plan && assign,'基线源码已变，请重新核对提取点');
const exercise=new Function(`
 const second=50000,railMotionProtocol='test-motion';
 const from='喜乐西站',to='松泽湖站',line={name:'G102',mode:'高铁',path:[from,to],seconds:42};
 const terminals=[from,to].map(name=>({name,mode:'高铁'})),trains=[line];
 ${plan}
 const now=3600000;
 const a=passengerPlan(now,line,from),b=passengerPlan(now+2*86400000,line,from);
 const record=(request,epoch)=>{
  const p={generation:1},a={request,from,to},s={now},dual=true,clock={rate:1.5,motionMs:8000,epoch};
  const plan=passengerPlan(now,line,from),route=plan.id,greeting='',scene='',n={name:plan.name},seen={};
  ${assign}
  return p.railJourney;
 };
 return [a,b,record('request-A','incarnation-1'),record('request-B','incarnation-1'),record('request-A','incarnation-2')];
`);
const [a,b,x,y,z]=exercise();
assert.equal(a.id,b.id,'NPC id recurs');
assert.notEqual(a.outbound,b.outbound,'recurrence is a different date');
assert.equal(x.departMotion,y.departMotion,'same motion time may be shared');
assert.notEqual(x.id,y.id,'request ids differ despite same line, direction and motion');
assert.deepEqual(x,z,'legacy payload does not bind a world incarnation');
```

最后一项只证明记录结构未绑定该字段；不能据此断言线上世界重置后实际可重放。

## 已核实的正式 World63 世代与最小迁移前置

`readWorld63Epoch(db)`（`development/society/world63-visual-return.mjs:7–16`）读取 `society_receipts` 的特定零费系统初始化记录，识别 v1（version=1）和 v2（version=2），返回包含 `request_id`、`world_ms` 的原始世代证明。`WORLD63_DEVELOPMENT_REBUILD_V2.md` 记录正式 v2 发行；`tools/capture-world63-reset-batch.mjs:9–26` 证明初始化回执与地图状态在原子重建批次写入。铁路可以独立复用原始记录，不应复用已混入个人 UID 和 generation 的 visual-return hash。单一生产绑定内已验证 v1/v2，不以社会世界状态 version、时钟 revision、历法 origin 或演员世代替代。

reader 当前只认识这两次历史发行，出现未知的 v3 时会返回旧的 v2；因此未来重建不能只靠读取旧白名单。最窄前置是由正式世界重建操作生成一个权威世代登记：每个正式 worldScope 有唯一当前期，持久化不可复用的 incarnation + 已验证系统初始化回执引用；切换当前期必须和新世界状态在同一原子事务，保留旧期及其凭证即可。以已验证 v2 回执作为首次登记输入，不根据时间、git 版本或客户端重建字段猜测。正式目录 read 可关闭待迁移；票、座席、订单和任何扣费完全不属于该前置。尚未发现铁路 scheduleRevision 发行源。

### 独立合成读取检查

对真实 `readWorld63Epoch` 注入内存 D1 适配器，检查它发出的条件（系统 actor、零金额、固定 request/version、最新优先），覆盖 9 项：v2 优先；玩家仿造被排除；非零系统记录被排除；错误 version 被排除；被选中的 v2 的 command 或时间不合法时空结果（两项）；DB 报错/无记录均空（两项）；额外未知 v3 被忽略，reader 仍返回 v2。这里是查询形状和 JavaScript 边界的合成检查，不是 SQL 引擎或对生产 D1 的实查。

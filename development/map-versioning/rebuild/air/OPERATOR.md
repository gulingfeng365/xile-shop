# 客运与机组接线约定

此页约定私有场景主机与运营、票务服务的交接。所有输入均须从当前已校验的持有人会话和已登记的运营版本取得。原通航派发、部门权限、机场门牌和款项凭据继续保留。候选排班表本身不能启用官方售票。

## 机组

```js
import {airQualifications,mayServe} from './crew.mjs';
const qualified=mayServe(prior?.air,role);
const menu=airQualifications(prior?.air);
```

| 岗位代码 | 岗位 | 上岗前的游戏内要求 |
| --- | --- | --- |
| captain | 机长 | 先通过副驾驶，再完成机长原地实操 |
| first-officer | 副驾驶 | 通过副驾驶实操 |
| cabin | 空乘 | 通过客舱实操 |
| ground | 地勤 | 通过地面保障实操 |

`menu` 按岗位代码索引，各项仅有 `role,label,lessons,duties,qualified`。资格函数只处理同版游戏内训练进度，原持有人服务另核本次访问者、原记录所属角色、值勤或其它行程冲突、运营授权和班次时效。没有可核的进度时不可签入。只有实际通过考核或完成任务后才增加相应进度。免费训练不产生普通航班座位、证照、工资或乘机票据。

## 客运供给与座位

主机向 `airStep` 传 `airServices={approved,revision,staff,confirm,reserve,reserveDuty}` 和统一 `tickets`。以下回调由主机绑定实名主体，不接受客户端传入的身份、时钟或库存。确认表中的航站楼为原实地航站楼，不能用同号的城市候机厅替代。

- `approved` 必须明确为 true，`revision` 必须是已登记、已核准的当前运营版本。未登记或失效时不售票。
- `run` 使用 `{revision,service,runId,aircraftId,from,to,capacity,boardOpenMs,boardCloseMs,departMs,arriveMs,km}`，全部时间为服务端 `motionMs`，距离单位为公里。服务号沿用 XL 航路，班次号唯一。起讫站是原机场的 `metro-…` 门牌。
- `await airServices.confirm(run)` 只读，返回 `{ok:true,runId,remaining,nextSeat,roles}`。座号由服务端从 1 到容量分配，售罄时 `remaining=0,nextSeat=null`。可选 `roles` 为可签入的岗位代码数组。
- `tickets.quote({mode:'air',service,runId,from,to,km})` 返回 `{amount,currency:'联邦币',payable,free,notice?}`。金额必须可核验。零价也必须有明确的免费授权。机票的提交动作应附原报价的 `offer`，金额变化先重新展示并由本人确认。
- `tickets.authorize(...)` 用同一笔输入返回 `{ok:true,amount,free,receipt:{id,amount,mode,service,runId,from,to}}`。此时只登记待提交的意图，仍不得实际扣款。
- `await airServices.reserve({...run,seat,receiptId})` 在登机窗口且本人已到登机点时预约座位，返回 `{ok:true,runId,seat}`。
- `await airServices.reserveDuty({...run,role,employerId,contractId,wage})` 在值勤窗口内从现场签入，返回 `{ok:true,runId,role}`。签入前取消不占岗位。签入后保持到该班任务结束，断线恢复原任务，不提前清空岗位。

主机仅在 `owner.finish` 重新核对同版、同人、时钟、班次、资格和价格后，一次性条件提交实名乘机或值勤名额、必要的支付凭据及场景记录。座位、岗位分别按运营版本加班次加座号或岗位唯一，两者另按运营版本加班次加主体合用一个互斥键。任何冲突整单回退，已超时的写入先只读确认结果。客户端看不到他人的名字、账户、岗位凭据或登记数据。

## 排班、交接和供给登记

```js
import {airSupply,airScheduleRevision,airRun,dutyClose} from './schedule.mjs';
const supply=airSupply();
const run=airRun('air/XL101/0/a');
const dutyCutoff=dutyClose(run);
```

- `airScheduleRevision` 绑定地图版本、机型、座位、航路、轨迹、场站、运行时分和分隔规则。登记时使用 `airSupply()`，返回 `{revision,cycleMs,capacity,routes,aircraft,runs}`。每条 `routes` 含 `{service,a,b}`，`aircraft` 含 `{aircraftId,service}`。每个 `runs` 模板含 `{service,direction,aircraftId,from,to,capacity,boardOpenMs,boardCloseMs,departMs,arriveMs,km}`。
- 每趟有指定原机场、航路、机位和机号。27 架客机各执飞一对航段。每轮 7,200,000 交通毫秒，54 个方向，共 432 个可登记乘客席位。模板按登机窗口的开启时刻分轮次，起飞或到达可跨轮。计划中的游戏载具不写入旧资产目录。轮转表须由实际运营方另行核准，未核准时不能作为开放客运或上岗依据。
- `airRun(runId)` 只接受标准 `air/<XL航线号>/<十进制轮次>/<a或b>`，如 `air/XL101/0/a`。轮次从 0 起，a 表示从 a 端开往 b 端，b 相反。无效输入返回 `null`。输出绝对时间，机位撤轮挡时为 `departMs`，到达停妥时为 `arriveMs`。座位可售时段为 `boardOpenMs <= nowMs < boardCloseMs`，即撤轮挡前 5 分至前 45 秒。值勤签入截止为 `nowMs < dutyClose(run)`，即撤轮挡前 90 秒。
- 运营版本须显式确认。收费或免费座位、四种岗位均在机坪登机口现场签入。没有先扣款的远程预约。航站楼选择只保留个人行程意向，计算所选机位的到站时间和最迟出发提醒，并另预留 15 秒交互时间。错过最后一班可接续的捷运时改看下一班。窗口截止、供给或报价变动不可扣费。
- 每架客机先停场再出发，上一班停妥至下一班开窗有至少 120 秒周转余量。地面机动、两端 6.5 公里起降走廊与前后各 12 秒的保护时段不与其他客机共用。对同时移动的客机按整段速度上界递归检查，要求游戏内横向 900 米或垂直 150 米间隔。任意时刻可用 `scheduledJet(aircraftId,nowMs)` 还原真实停泊机位或运动位置。是否展示运营班次由主机核准状态决定。

```sh
CITY_NATIONAL=1 node development/map-versioning/rebuild/air/rotation-survey.mjs
CITY_NATIONAL=1 node development/map-versioning/rebuild/air/schedule.test.mjs
```

首条命令重编比对，另加 `--write` 才更新候选排班。编译器不开放运营。第二条核对首末班、跨轮飞行、机号周转、全部登机口、双重截止时间和无效班次拒绝。

## 原地岗位实操

`airStep` 在原机场门外 1.5 米且同一区的可走位置才返回 `enter-airport`。现场按原室内走廊走到航空服务台后，可选 `train-first-officer`、`train-captain`、`train-cabin` 或 `train-ground`。机场同号城市候机厅和别的机坪不能直接开始训练。

训练使用原地模拟器，界面会把模拟航机与角色所在地分开。模拟飞过目的地不改变持有人街道记录。每次按键由原持有人记录的服务器毫秒与既有阶段约束，重新连接会回放已接受的操作。当演示到达操作点时暂停等待，可用触控与键盘继续。三次错误后必须重做训练。训练通过后还需本人确认登记，服务端才增加所选岗位的 `lessons`。本次训练可随时退出，不产生客票、工资、排班身份、正式执照或街道跨城移交。

| 职位 | 游戏内实操 |
| --- | --- |
| 副驾驶 | 配载复核、跑道复诵、速度监控、收放轮及脱离跑道确认 |
| 机长 | 重量签派、油门、决断点拒绝起飞、抬轮、正爬升、侧向与垂直修正、复飞、拉平制动 |
| 空乘 | 出口广播、按实际排号走到告警座位、巡检、预位、巡航呼叫及落地解除预位 |
| 地勤 | 轮挡、核对签派燃油、装载与卸载、安全退让、引导滑出、机位交接 |

机长练习可通过左、右、抬高和压低调整预计轨迹，实际飞行段按杆量生成平滑曲线。未达到稳定进近要求时须复飞。每条模拟指令只接受当前 `reply.actions` 所列的 `id` 和 `fields`。资格读取见上文。服务器可独立运行下列离线回归。

```sh
CITY_NATIONAL=1 node development/map-versioning/rebuild/air/training.test.mjs
```

### 客户端操作与复位

`createAirGame` 的街道面板可切换直升机、机场与机组。输入区号、机场名称或 XL 航路可搜索最近的实体机场，导航目标为 `station/<机场编号>`。进入后，手指可使用屏幕下侧操作区，手机上其余按钮在“更多操纵”中。机长模拟可用 T 加油门、R 抬轮、G 收起落架、方向键修正、F 拉平、B 制动。仅当该按钮已可用时响应，按住不连发。键盘事件限游戏窗口，文字与列表输入不拦截。

读档后由 `createAirGame.step` 接收服务器确认快照，`draw` 绘制实际走廊、站位、训练舱、跑道透视或机位。右下角显示本轮失误次数。时钟暂停时不作推演。响应丢失只重读，不重复提交。画面估算最多跟进 30 秒，且不写入持有人记录。运行下列命令可在无网络的合成身份下用同一场景依次验证路径、触屏、键盘、重连与绘制。

```sh
CITY_NATIONAL=1 node development/map-versioning/rebuild/air/game.test.mjs
```

## 登机、机上位置和恢复

同一机号的一班只有八个乘客座位，以及机长、副驾驶与空乘各一个座位。地勤在机位旁作业，随后从原机位返回。核验通过后先在登机口排队，机组先行，旅客按后排至前排分时合流。最晚一名旅客在发车前 15 秒以上入座。实际航机的位置、俯仰和坡度共同决定每个座位的世界坐标和高度。空乘离席检查时沿中央过道走动。飞机停妥后前排先行，旅客及机组在一分钟内按序下机，依次乘所在机场捷运，步行离开原航站楼。

公共投影 `airJourney`、`projectAirport` 仅按已确认行程、班次和交通时钟计算动作，不能核发资格或入场。长时间断网后按原班次重建，禁止根据该机号后续班次推断目的地。未签入就退出候机区也须经原捷运返回。出发口进队为各人独立的验票过程，共用的候机位、合流线、登机梯、过道和离机路径对应固定先后次序。离线测试覆盖全部 54 个航段的 648 个乘客或岗位位置，并在共享通道的每个分段求同时运动时的最小间距。

```sh
CITY_NATIONAL=1 node --test --test-concurrency=1 development/map-versioning/rebuild/air/{carriage,journey}.test.mjs
```

## 实班操作和考勤回执

服务器在服务台提供 `flight-list` 及通过考核并已签入职合同的 `duty-list {role}`。选择 `select-flight {runId}` 获得行程，`to-apron {runId}` 才按当前捷运发车时刻前往登机口。旅客到达且处于开放时间时，`admit {runId,offer}` 确认本次座位和报价。岗位使用 `sign-duty {runId,role}`，不签发普通乘客客票。报价摘要绑定主体、地图、服务端序号、运营版本、航段、分配座位、币种、金额及免费授权。服务端按实际报价重新生成摘要。任一项改变，须由本人再次确认。

- 已签入的私有记录保留 `trip={kind:'air',stage:'aboard',revision,from,runId,role,at,transferAt,seat,receipt,events}`，正式机组另含 `job` 和 `trial:false`。乘客的 `role` 为空，机组的 `seat` 和 `receipt` 为空。签入时刻为 `at`，原始捷运出发请求时刻为 `transferAt`。这些时间由交通时钟生成。浏览器不能设置或回填。
- 机组在服务台选择本班及到达登机口时，`reply.dutyPlan[]` 提供各项工作的 `title,openMs,closeMs,state`。签入前为 `preview`。签入后按服务器当前时间和已确认事件区分 `waiting,active,done,missed,relieved`，最后两项分别表示超时和操作错误后接替。表内不含未来操作键或答案。显示与收起均为本地动作，不提交意图，不修改 `record.anchor` 或计薪边界。新任务经主机确认为开放时，界面自动收起值勤表。断线后仍按原时窗和事件重建。
- 每项工作在相应机位、客舱、驾驶舱和飞行阶段开放。服务器按真实时窗验收按键，每个时窗至少 10 秒。本班各岗位由安全系统接替任何错过或错误的操作，保持航机和客票的正常行程。接替不增加玩家完勤次数。采用标准场况，不读取未授权的实况气象。机长参与操纵确认，不能改变其他旅客的时刻表。自由操纵和中断起飞练习使用服务台模拟器。
- 上岗后应预留岗位至任务结束。训练或值勤均不能产生正式执照。班次签入、出勤回执和实际工资由不同状态表示。地图模块不能自行计薪或宣称入账。

```js
import {airDutyResult} from './mission.mjs';
const priorResult=airDutyResult(prior?.air,clock.motionMs);
const step=await airStep(context);
if(step.ok&&step.reply.settled&&step.land&&step.dutyResult){
  // Compare this authenticated prior and admission, then stage exactly
  // one attendance row in the same owner transaction as the street pose.
  const result=step.dutyResult;
}
```

`airDutyResult(record,nowMs)` 的输入为已通过持有人认证的原始私有 `record`。尚未离机、地勤尚未完成退出机位、无实班岗位或记录无法复核时返回 `null`。到时返回 `{id,revision,runId,service,aircraftId,from,to,role,checkInMs,finishMs,total,accepted,missed,passed}`。岗位号为 `air-duty/<XL航线>/<轮次>/<a|b>/<岗位>`，由原班次生成。抵达并确认 `ack` 时，私有 `step.dutyResult` 一并给主机。正式持有人应以运营版本、班次、岗位及已签入的主体核对，落库成功和未通过两种结果，按版本加岗位号幂等。只有 `passed===true` 可登记完勤和参与正式结算。每次 `missed` 包括答错、遗漏或接替，不可由用户提交。已核准签入的原班次若恢复时售票入口关闭，仍按原记录送达，不再尝试锁座或扣款。

```sh
CITY_NATIONAL=1 node --test --test-concurrency=1 development/map-versioning/rebuild/air/{commercial,duty}.test.mjs
```

上述测试只使用合成身份与隔离回调，覆盖首末可接班、最迟捷运、价格或座位变化、售罄、实名互斥前置校验、储存前拒绝、已登机冷启动、全部四职实操与任务、未完成接替、过期与重复确认。测试中的金额和库存不作为发布参数。

## 人事、岗位与工资

`air/workforce.mjs` 的 `airWorkforce` 使用交通物流业 `sector=8`，每项含 `{sector,key,title,duty,proposed:true}`，符合 #431 原 `occupationRole(employer,key,additionalRoles)` 接口。保留 `role`、`label`、`industry`、`referenceShiftMs` 及 `currency` 供服务台和主机使用。四项均不带工资、档位、编制和授薪资格。

| 岗位 | 岗位号 | 工作内容 | 每班实操项 |
| --- | --- | --- | ---: |
| 机长 | `extra:air-captain` | 签派复核，起飞、进近与着陆 | 7 |
| 副驾驶 | `extra:air-first-officer` | 载重、速度、爬升和进场复核 | 6 |
| 空乘 | `extra:air-cabin` | 安全广播、巡检、离机值守 | 6 |
| 地勤 | `extra:air-ground` | 油单、行李、机位净空和滑出引导 | 4 |

本轮用户核准的标准为地勤 20、空乘 26、副驾驶 38、机长 52 联邦币，每项均为 4 游戏小时的费率。运营主机负责把经核准的报价注入对应承运企业。服务台不内置这些数字，报价缺失时继续显示未核价。

原目录和预算的核对依据如下。

- #431、#439、#562 使用稳定岗位号、雇主认可名单与个人资格。以 `80f025b1` 的 `site/city2d-jobs.js`、`site/city2d-occupation-catalog.js` 为原目录，12 个行业共 60 个基础岗位和 144 个扩展岗位。交通业原有的列车乘务员、站务员、售票员、调度员继续保留。航空四项通过相同角色接口查询，是否纳入雇主目录及实际空缺须另查。原 `base:0..4` 和其他扩展岗位的工资不适用于航空。
- #441、#528、#566 规定按已核实的雇主、预算、空缺、资格和岗位工资确认。#441 的交通行业旧试点服务凭据为 `bus-run`，只用于该服务。#1660 的旧预留候选只验证企业门面五个基础岗位的意向金额，不能据此签入机组或发放工资。分支 1、2 的军用、救援飞行仍走原调度。
- #1653 中 `current-economic-events/events.mjs` 按实际工时折算 4 小时工资率并保留余数。其匿名模型工资不作为正式合同、收入、预算或支付凭据。航空费率只能由已核准的原雇主提供。

### 持有人传入

```js
// Read only the active actor, actual departure carrier and approved terms.
const staff={
  revision:airScheduleRevision,
  employerId:operator.id,
  employerName:operator.name,
  contractId:approvedContract.id,
  wages:approvedContract.wages,
  openings:approvedContract.openRoles,
  eligible:personnel.permitsAirDuty,
  notice:personnel.publicNotice,
  last:lastVerifiedAttendance
};
const airServices={approved,revision:airScheduleRevision,staff,confirm,reserve,reserveDuty};
const step=await airStep({...ownerContext,airServices,tickets});
```

- `employerId` 为原雇主键，支持非负安全整数或不超过 160 字符的标识。合同标识 `contractId` 使用字母、数字、点、下划线、冒号、斜杠或连字符，长度 1 至 160。雇主名不超过 80 字。合同内容发生变化应另发新合同号。
- `wages` 是本雇主每 4 游戏小时的合同报价表，键为 `captain`、`first-officer`、`cabin`、`ground`。实价须为 1 至 100 的整数联邦币。未核价的岗位填 `null` 或省略该键，仍显示岗位和训练状态。对应报价未核定时，即使 `openings` 包含该岗位也不能签约或上岗。其他已核价岗位可分别办理。
- `openings` 是允许应聘的岗位代码数组。已持约角色上岗还须满足 `eligible===true`、本雇主、本合同、本费率、本人已通过实操，且 `confirm(run).roles` 包含该空岗。原有军警、救援、出租、驾驶、其他当班及人事限制由主机按可信记录核对。签约不会自动解除旧职。
- 缺少或无效的人事授权时不办理新签约或正式上岗。只有隔离夹具明确给出 `trial:true` 且不含 `staff` 字段时可演练无薪试岗。传 `staff:null` 即可显式封闭岗位。试岗不写正式考勤，不生成核销凭证。
- `staff.last` 按实名主体跨城读取最近的已登记结果，可省略。岗位卡保留本人的原雇主和最近一次可核实的考勤。缺少有效入账凭证时不会显示已入账。
- 现场 `jobs` 打开岗位卡。`apply-<role>` 核对合同，再由 `accept-job` 确认。实际离职分两步，先 `review-leave` 再 `leave-job`。在异地仍显示原雇主并允许核对原合同办理离职。本次出发承运方与已签合约不同，不能自动调岗。

### 已核实的单班考勤与结算

```js
// Private read of the result already matched to this actor and original contract.
const last={
  id,runId,role,passed,
  status,amount,workedMs,rate,priorCarry,carry,
  ...(status==='paid'?{receiptId}:{})
};
```

`id,runId,role,passed` 对应 `record.log.airAttendance` 的原结果。过时、错班、错岗和不匹配的回执只保留可核实的考勤状态。未通过的班次固定为未计薪。通过时，`rate` 必须与签入时合同 `job.wage` 一致，`workedMs` 为主机核定的该班游戏工时，正安全整数。计时以原时钟 `worldMs` 的正式签到和最后一个已确认任务为边界，由主机核定有效工作区间，扣除未工作的时间。不能用交通时间、浏览器秒数、退场时间、两次显示日期、班次标称时长或固定速率倍数代替。机组端只校验已签结果。

分母 `D = 14_400_000` 来自 `shiftMs`。上次结转分子 `priorCarry` 首次为零，本次分子为 `carry`，两者必须在 0 至 14,399,999 之间。对同一份原始签入记录、费率和单班结果，用精确整数核对下式。

```
priorCarry + workedMs × rate = amount × D + carry
```

| 状态 | 核对条件 | 画面 |
| --- | --- | --- |
| `paid` | 正整数实付额，另有同笔有效 `receiptId` | 已入账金额和工时 |
| `pending` | 正整数应付额，尚无支付凭据 | 待领取金额和工时 |
| `accrued` | 应付整币数为 0，尚无支付凭据 | 不足 1 联邦币，已结转，显示工时 |
| `not-earned` | 原考勤未通过 | 接替项数，未计薪 |

前一班的零头可与本班工时合并。应付金额和本次结转由同一笔账务决定。回执号、合同号和角色身份不下发给客户端。没有核准报价时岗位仍可训练，训练和试岗不产生上述结算。测试夹具中的票价和合同数字只用于验证分支。

### 确定承运方

```js
import {airOperatorSite,airAirport} from '../../../../site/city2d-rebuild-air-airport.js';
const origin = airOperatorSite(prior?.air?.trip, ground);
const city = origin?.city ?? null;
const shown = airAirport(step.reply.pose?.siteId);
```

`ground` 来自服务端街道记录，`city` 为原交通网中的城市整数索引，0 有效。未进站时只识别本区航站楼实体正门 1.5 米范围，城市候机厅和机坪电梯井不能代替正门。大厅、服务台、训练、捷运与登机口持续使用出发机场。机组到达异地核销仍认原承运方，成功交还街道后再按新门口取当地用人单位。画面中的 `shown` 仅供显示。位置查询本身不授予进站、签约和核销权限。

### 条件提交与核销

1. 私有 `record.log.airJob` 保存 `{revision,employerId,employerName,contractId,role,wage,hiredMs}`，其中 `wage` 为每四游戏小时的合同费率。确认签约或离职时才有 `step.jobChange={action:'hire'|'leave',...airJob}`。主机以原实名记录核对。签约检查岗位空缺、未占其他合同、在场、有效培训和预算，离职检查同一旧约及无在途岗位，不能随异地服务台覆盖原雇主。失败时整单保留原记录。
2. 登机口的 `reserveDuty` 在单班岗位和实名互斥键上核查空缺，按同一份授权合同预留所需资金，申请体包括班次以及 `role,employerId,contractId,wage`。乘客 `reserve` 使用相同实名互斥键，另有席位和真实客票号，不能兼任该班付薪岗位。正式机组的私有 `trip.job` 固定签入时合同，异地承运方或后续报价不能改动它。
3. 实班的唯一完工编号是 `step.dutyResult.id`。主机对比 `airDutyResult(prior.air,clock.motionMs)` 和本次结果，匹配原实名、原班次、角色、原合同和岗位占用，成功到达时保存结果。已完成及有接替这两种结果都保留在 `step.state.log.airAttendance`，其中 `job` 为原合约。若 `passed` 为假则工资为零，释放对应预留，拒绝补报、重复发薪、提前退出领薪。答错、缺项和超时均不能由后续重连补签。
4. 工资与营运成本由统一账务主机处理。真实入账走原余额和条件提交机制，避免双重增加余额。沿用 `database/migrations/city2d-society.sql` 时，`society_guard` 校验下一世界版本、银行开户、冻结和存款安全范围，`society_post` 已按 `society_receipts.delta` 更新银行存款。该路径不可再直接增加同笔存款，不复用隔离工资演练的证据。支付没有有效凭据时不得把完勤显示为已付。

```sh
CITY_NATIONAL=1 node --test --test-concurrency=1 development/map-versioning/rebuild/air/{workforce,duty,commercial}.test.mjs
```

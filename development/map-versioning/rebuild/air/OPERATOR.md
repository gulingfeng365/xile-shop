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
| captain | 机长 | 先通过副驾驶，再完成机长带飞 |
| first-officer | 副驾驶 | 通过副驾驶实操 |
| cabin | 空乘 | 通过客舱实操 |
| ground | 地勤 | 通过地面保障实操 |

`menu` 按岗位代码索引，各项仅有 `role,label,lessons,duties,qualified`。资格函数只处理同版游戏内训练进度，原持有人服务另核本次访问者、原记录所属角色、值勤或其它行程冲突、运营授权和班次时效。没有可核的进度时不可签入。只有实际通过考核或完成任务后才增加相应进度。免费训练不产生普通航班座位、证照、工资或乘机票据。

## 客运供给与座位

主机向 `airStep` 传 `airServices={approved,revision,confirm,reserve,reserveDuty}` 和统一 `tickets`。以下回调由主机绑定实名主体，不接受客户端传入的身份、时钟或库存。确认表中的航站楼为原实地航站楼，不能用同号的城市候机厅替代。

- `approved` 必须明确为 true，`revision` 必须是已登记、已核准的当前运营版本。未登记或失效时不售票。
- `run` 使用 `{revision,service,runId,aircraftId,from,to,capacity,boardOpenMs,boardCloseMs,departMs,arriveMs,km}`，全部时间为服务端 `motionMs`，距离单位为公里。服务号沿用 XL 航路，班次号唯一。起讫站是原机场的 `metro-…` 门牌。
- `await airServices.confirm(run)` 只读，返回 `{ok:true,runId,remaining,nextSeat,roles}`。座号由服务端从 1 到容量分配，售罄时 `remaining=0,nextSeat=null`。可选 `roles` 为可签入的岗位代码数组。
- `tickets.quote({mode:'air',service,runId,from,to,km})` 返回 `{amount,currency:'联邦币',payable,free,notice?}`。金额必须可核验。零价也必须有明确的免费授权。机票的提交动作应附原报价的 `offer`，金额变化先重新展示并由本人确认。
- `tickets.authorize(...)` 用同一笔输入返回 `{ok:true,amount,free,receipt:{id,amount,mode,service,runId,from,to}}`。此时只登记待提交的意图，仍不得实际扣款。
- `await airServices.reserve({...run,seat,receiptId})` 在登机窗口且本人已到登机点时预约座位，返回 `{ok:true,runId,seat}`。
- `await airServices.reserveDuty({...run,role})` 在值勤窗口内从现场签入，返回 `{ok:true,runId,role}`。签入前取消不占岗位。签入后保持到该班任务结束，断线恢复原任务，不提前清空岗位。

主机仅在 `owner.finish` 重新核对同版、同人、时钟、班次、资格和价格后，一次性条件提交实名乘机或值勤名额、必要的支付凭据及场景记录。座位、岗位分别按运营版本加班次加座号或岗位唯一，两者另按运营版本加班次加主体合用一个互斥键。任何冲突整单回退，已超时的写入先只读确认结果。客户端看不到他人的名字、账户、岗位凭据或登记数据。

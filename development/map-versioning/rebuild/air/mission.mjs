// A duty belongs to a single scheduled aircraft. Independent passengers
// cannot be held by a disconnected pilot. The shared safety programme
// completes a missed or refused item, but cannot award the player credit.
import {airCarriage} from '../../../../site/city2d-rebuild-air-carriage.js';
import {airJourney} from '../../../../site/city2d-rebuild-air-journey.js';
import {nextAirConnection,scheduledJet} from '../../../../site/city2d-rebuild-air-connection.js';
import {validAdmission} from './admission.mjs';
import {airRun,dutyClose} from './schedule.mjs';
import {airQualifications} from './crew.mjs';
import {requireAir as check,whole} from './guard.mjs';

const roleSeat='first-officer';
const actionFor=(code,key,label)=>({id:'duty-'+code+'-'+key,label});
export function dutyTasks(air){
  const {flight:p,run,id,patrol,flow}=air;
  const {from,to,dispatch:d,marks:m}=p;
  const start=run.departMs,end=p.durationMs;
  const rows=[];
  function task(code,a,b,title,prompt,key,correct,other){
    check(whole(start+a)&&whole(start+b)&&b-a>=10000&&start+a>=air.at&&
      (!rows.length||start+a>=rows.at(-1).closeMs)&&start+b<=air.endMs,'record-unavailable');
    const no=key==='a'?'b':'a';
    const first=actionFor(code,key,correct),second=actionFor(code,no,other);
    const choices=[first,second];
    if((from.city+to.city+rows.length+code.length)%2)choices.reverse();
    rows.push({code,title,prompt,choices,answer:first.id,openMs:start+a,closeMs:start+b});
  }
  const load=()=>['签派复核','核对本班满载签派单。计划燃油 '+d.fuelKg+' kg，起飞重量 '+d.startKg+' kg。',
    'a','核签 '+d.startKg+' kg','核签 '+d.landingKg+' kg'];
  const runway=(site,where)=>[where+'跑道','标准场况，核对'+site.name+'使用的 '+site.designator+' 跑道。',
    'b','复诵 '+site.designator,'复诵 '+(site.designator==='09'?'27':'09')];
  if(id==='ground'){
    task('fuel',-74000,-57000,'加油复核','在本机位复核加油单，本班计划 '+d.fuelKg+' kg。',
      'b','确认 '+d.fuelKg+' kg','确认 '+(d.fuelKg+180)+' kg');
    task('cargo',-55000,-31000,'机位交接','检查拖车是否已在停放线外锁止，确认设备清场。',
      'a','锁止并报告','再推进机坪');
    task('clear',-26500,-12500,'退让确认','已退至安全线外。向机组确认机位通道净空。',
      'a','发送净空确认','进入滑行线');
    task('guide',-11000,8500,'滑出引导','沿机位外侧引导航机前往 '+from.designator+' 跑道，保持退出通道畅通。',
      'b','引导至 '+from.designator,'回到机翼下');
    check(start-74000>=air.at+flow.enter.durationMs&&start-26500>=flow.clearMs+flow.clear.durationMs,
      'record-unavailable');
  }else if(id==='captain'){
    task('release',-59000,-35000,...load());
    task('secure',-15200,-1300,'关舱核对','按登机顺序完成落座，起动前复核客舱及舱门状态。',
      'b','确认客舱安全','解除滑梯预位');
    task('power',m.runwayInMs-14500,m.rollMs,'起飞准备','标准场况。跑道可用 '+d.usableM+
      ' m，中断起飞预留 '+d.stopM+' m。确认本次起飞性能。',
      'a','确认起飞推力','加装额外载荷');
    task('rotate',m.rollMs,m.liftMs,'抬轮许可','飞机开始加速。请确认达到 49 m/s 后执行抬轮。',
      'b','49 m/s 抬轮','提前抬轮');
    task('approach',m.approachMs,m.touchMs-17500,'稳定进近','对正 '+to.designator+' 跑道，触地后可用 '+
      d.afterTouchM+' m，标准场况需 '+d.landingM+' m。复核着陆裕度。',
      'a','裕度 '+d.landingSpareM+' m','裕度 '+d.afterTouchM+' m');
    task('flare',m.touchMs-16000,m.touchMs-400,'落地操纵','接近跑道。确认保持航向、拉平后再接地。',
      'b','对正并拉平','提前收轮');
    task('brake',m.touchMs+1000,m.runwayOutMs-2000,'制动监控','已接地。指令沿中线减速，按原方向脱离跑道。',
      'a','确认制动','再次推起飞油门');
  }else if(id===roleSeat){
    task('load',-58000,-34500,...load());
    task('readback',-32500,-9000,...runway(from,'出发'));
    task('v1',m.rollMs-12000,m.liftMs,'速度监控','准备报告决断速度 43 m/s 及抬轮速度 49 m/s。',
      'a','先报 43，再报 49','先报 49，再报 43');
    task('climb',m.liftMs+2500,m.clearMs-5000,'爬升复核','离地后核对正爬升，再确认起落架收妥。',
      'b','确认正爬升','报告已接地');
    task('arrival',m.approachMs-30000,m.touchMs-20000,...runway(to,'到达'));
    task('vacate',m.runwayOutMs+700,end-1300,'脱离跑道','已进入滑行道，按计划复诵到达机位。',
      'a','前往 G'+p.b.code,'返回出发地');
  }else if(id==='cabin'){
    task('brief',-59000,-36000,'登机准备','巡查客舱出口，播放本次安全须知。不得占用中央过道。',
      'a','检查出口并广播','把行李放进过道');
    task('arm',-15200,-1100,'起飞前确认','已完成登机。复核旅客落座和舱门预位。',
      'b','报告客舱安全','开放舱门');
    task('round',patrol.first+patrol.walkMs-start,patrol.back-patrol.walkMs-start,
      '航中巡检','已到第 '+patrol.row+' 排过道，检查该排行李和安全带。',
      'a','登记第 '+patrol.row+' 排','登记第 '+(patrol.row%4+1)+' 排');
    task('stow',patrol.back-start,m.lastTurnMs-5000,'着陆准备','已沿过道返回乘务席，请固定物品并系紧安全带。',
      'b','确认就座','再次离座');
    task('landing',end-16000,end-1400,'到达广播','飞机正在滑回机位。提醒旅客在停妥前保持就座。',
      'a','提醒保持就座','允许提前离座');
    task('exit',end+5000,end+35500,'离机巡查','旅客正从前排依次离开。请留意过道畅通并最后离机。',
      'b','值守出口','先行离机');
  }
  check(rows.length>0&&(id==='ground'||flow.seatedMs<=rows[0].openMs),'record-unavailable');
  return rows;
}

// The same windows apply to every legal check-in for this role and run.
// Never send future prompts, action IDs or the answer key to the screen.
function sheet(tasks,answers,nowMs){
  return tasks.map(({title,openMs,closeMs,code})=>{
    const state=!answers?'preview':answers.get(code)?'done':answers.has(code)?'relieved':
      closeMs<=nowMs?'missed':openMs<=nowMs?'active':'waiting';
    return {title,openMs,closeMs,state};
  });
}
export function dutyPreview(run,role){
  const latest=airCarriage(run.runId,role,dutyClose(run)-1);
  return sheet(dutyTasks(latest),null,null);
}

export function dutyStatus(record,carriage,nowMs){
  const {role,events}=record.trip;
  const tasks=dutyTasks(carriage);
  check(Array.isArray(events)&&events.length<=tasks.length,'record-unavailable');
  const answers=new Map();
  let prior=carriage.at;
  for(const e of events){
    check(Array.isArray(e)&&e.length===2&&typeof e[0]==='string'&&whole(e[1])&&
      e[1]>=prior&&e[1]<=record.anchor.motionMs,'record-unavailable');
    const [command,time]=e,q=tasks.find(k=>k.openMs<=time&&k.closeMs>time);
    check(q&&q.choices.some(a=>a.id===command)&&!answers.has(q.code),'record-unavailable');
    answers.set(q.code,q.answer===command);prior=time;
  }
  const accepted=tasks.filter(q=>answers.get(q.code)===true).length;
  const skipped=tasks.filter(q=>answers.get(q.code)===false||!answers.has(q.code)&&q.closeMs<=nowMs).length;
  const next=tasks.find(q=>!answers.has(q.code)&&q.closeMs>nowMs);
  const active=!!next&&next.openMs<=nowMs;
  const title=next?.title??null;
  const refreshMs=next?(active?next.closeMs:next.openMs):null;
  const label=airQualifications(record)[role].label;
  const duty={role,label,accepted,skipped,total:tasks.length,title,active,refreshMs,
    passed:accepted===tasks.length,finished:!next};
  if(role==='cabin'&&next?.code==='round')duty.attention=2*carriage.patrol.row-1;
  const notice=active?next.prompt:next?'下一项 · '+title+'。到时请按提示操作。':
    record.trip.trial?'试岗操作已结束，不登记完勤或工资。':
    duty.passed?'全部值勤操作已核实。离场时登记本次完勤。':
    '本班有操作由安全系统接替，不登记完勤。请按原行程离场。';
  return {duty,notice,actions:active?next.choices:[],dutyPlan:sheet(tasks,answers,nowMs)};
}

// Private attendance result for the authenticated owner. One application
// per (revision, run, role), including a non-passing result. This is not
// cash, an entitlement, or a client-supplied completion certificate.
export function airDutyResult(record,nowMs){
  try{
    const q=record?.trip,anchor=record?.anchor;
    if(!q||q.kind!=='air'||q.stage!=='aboard'||!q.role||q.trial!==false||!whole(nowMs)||
      !whole(anchor?.motionMs)||anchor.motionMs>nowMs||!whole(q.at)||q.at>anchor.motionMs)return null;
    const run=airRun(q.runId);
    if(!run||!validAdmission(record,run))return null;
    const link=nextAirConnection(run.service,q.from,q.transferAt,true);
    const parked=scheduledJet(run.aircraftId,q.at);
    if(!link?.canReach||link.run.runId!==run.runId||link.transfer.endMs>q.at||
      parked?.nextRunId!==run.runId||parked.station!==q.from||parked.speedMps!==0)return null;
    const {carriage}=airJourney(q);
    if(nowMs<carriage.endMs)return null;
    const {duty}=dutyStatus(record,carriage,nowMs);
    if(!duty.finished||duty.total!==duty.skipped+duty.accepted)return null;
    const {runId,revision,service,aircraftId,from,to}=run;
    const id='air-duty/'+runId.slice(4)+'/'+q.role;
    return {id,revision,runId,service,aircraftId,from,to,role:q.role,checkInMs:q.at,
      finishMs:carriage.endMs,total:duty.total,accepted:duty.accepted,missed:duty.skipped,passed:duty.passed};
  }catch{return null}
}

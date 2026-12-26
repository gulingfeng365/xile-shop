import {expressPlan,expressJourney} from '../../site/city2d-rail-express.js';
import {expressDeparture} from '../../site/city2d-rail-timetable.js';
import {railMotionProtocol} from '../../site/city2d-rail-resume.js';

// Continuations derive exclusively from the previously accepted ticket.
// Neither client clocks nor client-supplied routes may open a platform.
export function expressBoarding(p,a,clock,check){
 const generation=p.generation??0;
 check(clock?.protocol===railMotionProtocol&&clock.paused===false&&Number.isSafeInteger(clock.motionMs)&&
  clock.motionMs>=0&&a.generation===generation&&typeof a.request==='string'&&a.request.length>0,'请重新核对乘车人和铁路时钟');
 if(a.op==='board'){
  check(!p.tram&&!p.flight&&!p.ride&&!p.metro2Journey&&p.cabJourney?.state!=='riding','请先结束当前交通行程');
  const plan=expressPlan(a.from,a.terminal,a.service);
  check(plan&&(a.useTimetable||plan.legs.length>1)&&plan.service===a.service&&plan.legs[0].line.name===a.line&&
   plan.legs[0].to===a.to&&Number.isSafeInteger(clock.motionMs+plan.duration),'贯通车起讫站不匹配');
  const {origin,terminal,service}=plan;
  const run=a.useTimetable?expressDeparture(service,origin,clock.motionMs):null;
  if(a.useTimetable)check(run?.boarding&&run.id===a.departureId,'未到检票时间或本班车已发车');
  const depart=run?.depart??clock.motionMs;
  return {express:{origin,terminal,service,index:0,start:depart,run:a.request,
   ...(run?{departureId:run.id}:{})},depart};
 }
 const prior=p.railJourney,plan=expressJourney(prior,generation);
 check(a.op==='onward'&&plan?.next&&!prior.stopRequested&&a.journey===prior.id&&clock.motionMs>=prior.arriveMotion&&
  !p.metro2Journey&&!p.tram&&!p.flight&&!p.ride&&p.cabJourney?.state!=='riding','尚不能续乘');
 const {next}=plan;
 return {express:{...prior.express,index:plan.index+1},depart:plan.start+next.depart,
  command:{...a,op:'board',from:next.from,to:next.to,line:next.line.name}};
}

export function requestExpressStop(p,a,clock,check){
 const q=p.railJourney;
 check(clock?.protocol===railMotionProtocol&&clock.paused===false&&Number.isSafeInteger(clock.motionMs)&&
  clock.motionMs>=0&&a.generation===(p.generation??0)&&expressJourney(q,a.generation)?.next&&
  q.id===a.journey&&clock.motionMs<q.arriveMotion&&typeof a.stop==='boolean','下车请求已过期');
 q.stopRequested=a.stop;
 return [0,a.stop?'将在 '+q.to+' 下车':'已取消下车，继续乘坐'];
}

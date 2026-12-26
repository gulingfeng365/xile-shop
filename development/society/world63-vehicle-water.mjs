// Formal vehicle water incidents use the registered title and the same
// mapped water/solid footprint as the ordinary driving guard.
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {models} from '../../site/city2d-vehicles.js';
import {fleet,permitted} from '../../site/city2d-fleet.js';
import {waterHullClear,driveWater,clearWaterAdmissionHull,waterSweepClear} from '../../site/city2d-drive-ground.js';
let map;
export const wetVehicle=car=>car?.waterIncident&&['wading','stalled','rescue-requested'].includes(car.waterIncident.stage)?car.waterIncident:null;
export const waterPose=(value)=>value&&Number.isSafeInteger(value.x)&&Number.isSafeInteger(value.y)&&Number.isFinite(value.angle)&&Math.abs(value.angle)<=Math.PI*4?{x:value.x,y:value.y,angle:value.angle}:null;
const same=(a,b,limit=2)=>a&&b&&Math.hypot(a.x-b.x,a.y-b.y)<=limit;
const turn=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const natural=n=>Number.isSafeInteger(n)&&n>=0;
// Only authorizes the exact persisted pose. Other wet vehicle presence
// remains rejected; no client can grant its own water permission.
export function permittedWaterPose(car,style,pose){
 const q=car?.waterIncident;
 if(!q||!same(q.pose,pose,2)||Math.abs(turn(q.pose.angle,pose.angle))>.06)return false;
 return !!fleet[car.model]&&fleet[car.model][4]===style&&['wading','stalled','rescue-requested','cleared'].includes(q.stage)
}
export function waterIncidentAction(s,p,a,spot,check,world){
 const car=p.caravan;
 check(car&&car.plate===a.plate&&car.purchased===a.purchased&&(a.op==='requestRescue'||permitted(car.model,p,s.firms[p.firm]))&&!p.ride&&!p.highwayJourney,
  '请核对现有正式车辆登记与驾驶资格');
 const model=models[fleet[car.model]?.[4]],old=wetVehicle(car),prior=car.waterIncident;
 check(model&&natural(s.now)&&natural(car.condition)&&car.condition<=100&&a.revision===(prior?.revision??0),'车辆涉水状态已变化，请刷新');
 world??=map??=expand(region(simulate(0)),0,()=>{});
 const store=(next,loss)=>{car.condition=Math.max(0,car.condition-loss);car.waterIncident={...next,revision:(prior?.revision??0)+1,at:s.now};return car.waterIncident};
 if(a.op==='requestRescue'){
  check(old&&old.stage!=='rescue-requested'&&spot?.room==='street'&&!spot.vehicle&&
    same(spot,old.entry,180)&&!driveWater(world.at(spot.x,spot.y),spot.x,spot.y),'请先离车并到入水点干岸附近申请救援');
  store({...old,stage:'rescue-requested',requestedAt:s.now},0);
  return '已登记车辆涉水救援申请 · 车辆仍在原水域，等待实际救援';
 }
 check(['enter','step','stop'].includes(a.op)&&spot?.room==='street'&&!!spot.vehicle&&spot.style===fleet[car.model][4],
   '请驾驶当前登记车辆，等待位置同步');
 if(a.op==='stop'){
  check(old?.stage==='wading'&&same(old.pose,spot,3),'没有可停止的涉水行车');
  store({...old,stage:'stalled'},5);return '涉水车辆熄火 · 请安全下车并到干岸申请救援'
 }
 const from=waterPose(a.op==='enter'?a.from:old?.pose),to=waterPose(a.to);
 check(from&&to&&same(from,spot,3)&&Math.abs(turn(from.angle,Number(spot.angle)))<=.12&&
    (!car.rentedUntil||car.rentedUntil>s.now)&&(!car.insuredUntil||car.insuredUntil>s.now),'真实车辆位置、租期或保险待核对');
 const d=Math.hypot(to.x-from.x,to.y-from.y),yaw=turn(to.angle,from.angle);
 check(d>0&&d<=(a.op==='enter'?12:28)&&Math.abs(yaw)<=.20,'只允许连续的小步涉水移动');
 check(a.op==='enter'?!old&&car.condition>0&&waterHullClear(world,model,from.x,from.y,from.angle)&&!waterHullClear(world,model,to.x,to.y,to.angle):
    old?.stage==='wading'&&s.now>=old.at+120,'车辆已熄火，或请勿重复提交涉水操作');
 const n=Math.max(1,Math.ceil(d/3),Math.ceil(Math.abs(yaw)/.025));
 for(let i=1;i<=n;i++){const f=i/n;check(clearWaterAdmissionHull(world,model,from.x+(to.x-from.x)*f,from.y+(to.y-from.y)*f,from.angle+yaw*f),'水岸或其他固定障碍阻挡')}
 const dry=waterHullClear(world,model,to.x,to.y,to.angle),depth=driveWater(world.at(to.x,to.y),to.x,to.y)?'center':'hull';
 const distance=(old?.distance??0)+Math.round(d);
 const stalled=!dry&&(depth==='center'||distance>=60||car.condition<=4);
 const stage=dry?'cleared':stalled?'stalled':'wading';
 const loss=dry?0:stalled?18:2;
 store({stage,pose:to,entry:old?.entry??from,depth:dry?'dry':depth,distance,since:old?.since??s.now},loss);
 return dry?'车辆已沿实际动作退出水边，保留已产生的耐久损失':stalled?
  '水已进入车体，发动机熄火 · 可安全下车，车况下降并留在此处':
  '车体已涉水 · 速度受限，继续入水会熄火'
}


// A rescue order is requested by the affected owner; a separately authenticated
// transport worker must bring an existing registered flatbed to the dry shore.
// This stage does not move, repair, charge for or declare recovery of the wet car.
const dispatchActive=(q,now)=>q?.responder&&q.expiresAt>now;
const dispatchProjection=(q,mine=false)=>q?{stage:q.stage,claimedAt:q.claimedAt,expiresAt:q.expiresAt,
 ...(mine?{checkpoints:q.checkpoints,travelled:q.travelled}:{}),...(q.arrivedAt?{arrivedAt:q.arrivedAt}:{})}:undefined;
export function publicVehicleIncident(q,now){
 if(!q)return q;
 const {dispatch,...visible}=q;
 return {...visible,...(dispatchActive(dispatch,now)?{dispatch:dispatchProjection(dispatch)}:{})}
}
function rescueEligible(s,p){
 const car=p?.caravan,style=fleet[car?.model]?.[4];
 return !!(style==='v-tow'&&car.condition>0&&!wetVehicle(car)&&!p.ride&&!p.highwayJourney&&
 (!car.rentedUntil||car.rentedUntil>s.now)&&(!car.insuredUntil||car.insuredUntil>s.now)&&permitted(car.model,p,s.firms[p.firm]));
}
function rescueTarget(s,plate,purchased){
 return Object.entries(s.people).find(([,p])=>p.caravan?.plate===plate&&p.caravan.purchased===purchased&&p.caravan.waterIncident?.stage==='rescue-requested')
}
export function vehicleRescueBoard(s,id){
 const own=s.people[id];if(!rescueEligible(s,own))return [];
 return Object.entries(s.people).flatMap(([uid,p])=>{
  const c=p.caravan,q=c?.waterIncident,d=q?.dispatch;
  if(uid===id||q?.stage!=='rescue-requested'||!q.entry||!q.pose)return [];
  const active=dispatchActive(d,s.now),mine=active&&d.responder===id&&d.generation===(own.generation??1)&&d.plate===own.caravan.plate&&d.purchased===own.caravan.purchased;
  if(active&&!mine)return [];
  return [{plate:c.plate,purchased:c.purchased,revision:q.revision,model:c.model,entry:q.entry,
   stage:mine?d.stage:'waiting',...(mine?{dispatch:dispatchProjection(d,true)}:{})}]
 }).sort((a,b)=>Number(!!b.dispatch)-Number(!!a.dispatch)).slice(0,30)
}
export function vehicleRescueAction(s,id,p,a,spot,check,world){
 const target=rescueTarget(s,a.plate,a.purchased);
 check(target&&target[0]!==id,'没有待处理的其他车辆救援单');
 const [uid,owner]=target,car=owner.caravan,q=car.waterIncident;
 check(q.revision===a.revision,'救援记录发生变化，请刷新');
 const d=q.dispatch,assigned=dispatchActive(d,s.now)&&d.responder===id&&d.generation===(p.generation??1);
 const store=dispatch=>{car.waterIncident={...q,dispatch,revision:q.revision+1}};
 if(a.op==='releaseRescue'){
  check(assigned,'没有本人已认领的救援单');
  store(null);return '已退回救援单，待其他具备资格的清障人员接手'
 }
 const tow=p.caravan,style=fleet[tow?.model]?.[4],model=models[style],pose=waterPose(spot);
 check(rescueEligible(s,p)&&model&&pose&&spot.room==='street'&&!!spot.vehicle&&spot.style===style&&natural(spot.seen),'须由实际驾驶登记平板清障车的交通物流职工办理');
 world??=map??=expand(region(simulate(0)),0,()=>{});
 check(waterHullClear(world,model,pose.x,pose.y,pose.angle)&&clearWaterAdmissionHull(world,model,pose.x,pose.y,pose.angle),'清障车应停在可通行的干燥地面');
 const expiresAt=s.now+3600000;
 if(a.op==='claimRescue'){
  check(!dispatchActive(d,s.now)&&!Object.values(s.people).some(v=>dispatchActive(v.caravan?.waterIncident?.dispatch,s.now)&&v.caravan.waterIncident.dispatch.responder===id),'此救援单或本人清障任务已被认领');
  store({stage:'claimed',responder:id,generation:p.generation??1,plate:tow.plate,purchased:tow.purchased,
   claimedAt:s.now,expiresAt,last:pose,lastSeen:spot.seen,checkpoints:0,travelled:0});
  return '已认领：请驾驶当前清障车沿干燥道路到干岸，途中逐段确认实际行驶'
 }
 check(assigned&&d.plate===tow.plate&&d.purchased===tow.purchased&&d.stage!=='arrived'&&['rescueCheckpoint','arriveRescue'].includes(a.op),'请使用认领时的同一角色和清障车辆');
 const elapsed=spot.seen-d.lastSeen,dist=Math.hypot(pose.x-d.last.x,pose.y-d.last.y);
 check(elapsed>=150&&dist<=Math.min(1200,elapsed*1.1+12)&&waterSweepClear(world,model,d.last,pose),'须提交连续有效的实际行车位置，不能跳跃到场');
 const yaw=turn(pose.angle,d.last.angle),n=Math.max(1,Math.ceil(dist/4),Math.ceil(Math.abs(yaw)/.025));
 for(let i=1;i<n;i++){const f=i/n;check(clearWaterAdmissionHull(world,model,d.last.x+(pose.x-d.last.x)*f,d.last.y+(pose.y-d.last.y)*f,d.last.angle+yaw*f),'清障车行驶路径与固定障碍冲突')}
 if(a.op==='arriveRescue'){
  check(same(pose,q.entry,240)&&(d.checkpoints>0||same(d.last,q.entry,240)),'清障车尚未到真实入水干岸');
  store({...d,stage:'arrived',last:pose,lastSeen:spot.seen,travelled:d.travelled+Math.round(dist),expiresAt,arrivedAt:s.now});
  return '清障车已报告到达干岸；车辆仍在水域，须进行后续实际回收'
 }
 check(dist>=5,'清障车未实际移动');
 store({...d,stage:'enroute',last:pose,lastSeen:spot.seen,checkpoints:d.checkpoints+1,travelled:d.travelled+Math.round(dist),expiresAt});
 return '已记录清障车行驶位置；未宣告救援完成'
}

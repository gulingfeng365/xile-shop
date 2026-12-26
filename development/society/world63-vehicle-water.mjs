// Formal vehicle water incidents use the registered title and the same
// mapped water/solid footprint as the ordinary driving guard.
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {models} from '../../site/city2d-vehicles.js';
import {fleet,permitted} from '../../site/city2d-fleet.js';
import {waterHullClear,driveWater,clearWaterAdmissionHull} from '../../site/city2d-drive-ground.js';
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

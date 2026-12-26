// Formal road journeys: persisted, title-bound progress and existing
// society receipt/treasury settlement. No client points or new bank table.
import {motorway,verifiedRoadMouth} from '../../site/city2d-highway.js';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {permitted} from '../../site/city2d-fleet.js';
import {models} from '../../site/city2d-vehicles.js';
import {fleet} from '../../site/city2d-fleet.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {driveSurface,clearDriveHull} from '../../site/city2d-drive-ground.js';
import {pixelsPerKm} from '../../site/city2d-grid.js';

export const highwayFee=2; // Proposed tariff. Production is OFF without an explicit binding.
export const highwayEnabled=(env,formal)=>formal?env.WORLD63_HIGHWAY_TOLL==='authorized-v1':
 env.SOCIETY==='sandbox'&&env.WORLD63_HIGHWAY_TOLL==='isolated';
const routeOf=j=>motorway(j.x,j.y,j.to,{surveyOnly:true,expressId:j.expressId||undefined});
const validSide=side=>Number.isFinite(side)&&side>=44&&side<=300;
const atPoint=(route,a,spot)=>validSide(a.side)&&Number.isFinite(a.at)&&a.at>=0&&a.at<=route.length&&
 Math.hypot(route.point(a.at,a.side).x-spot.x,route.point(a.at,a.side).y-spot.y)<36;
export function roadJourneyAction(s,p,a,spot,check,{stamp=Date.now(),scope}={}){
 const title=activeDepotTitle({me:p,now:s.now},model=>permitted(model,p,s.firms[p.firm]));
 check(title?.plate&&typeof scope==='string'&&scope&&typeof a.vehicle==='string'&&a.vehicle===title.key,'请先核对正式车辆及当前角色');
 check(spot?.vehicle===1&&spot.room==='street'&&Number.isSafeInteger(spot.seen)&&stamp-spot.seen>=0&&stamp-spot.seen<5000,'请驾驶实际车辆到现场，等待位置同步');
 let j=p.highwayJourney;
 if(a.op==='begin'){
  check(!j||j.scope!==scope||j.vehicle!==title.key,'已有城际行程，请先恢复');
  check(Number.isInteger(a.to)&&(!a.expressId||typeof a.expressId==='string'),'无效城际路线');
  const route=routeOf({x:spot.x,y:spot.y,to:a.to,expressId:a.expressId});
  check(route,'没有有效道路');
  // Recheck the same surveyed ramp and clear hull on the current vehicle.
  const shape=models[fleet[title.model]?.[4]];
  check(shape,'当前车型没有核实道路尺寸');
  const map=expand(region(simulate(0)),0,()=>{});
  const canEnter=q=>driveSurface(map.at(q.x,q.y),q.x,q.y)==='paved'&&clearDriveHull(map,shape,q.x,q.y,q.heading);
  const clear=(from,to)=>{
   const steps=Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.y-from.y)/4));
   for(let i=0;i<=steps;i++)if(!canEnter({x:from.x+(to.x-from.x)*i/steps,y:from.y+(to.y-from.y)*i/steps,heading:to.heading}))return false;
   return true;
  };
  const mouth=verifiedRoadMouth(route,{...spot,heading:spot.heading},clear,{canEnter});
  check(mouth.state==='ready'&&Math.abs(mouth.at-a.at)<1,'请到已核实的真实高速入口');
  p.highwayJourney={scope,vehicle:title.key,id:a.request,x:spot.x,y:spot.y,to:a.to,expressId:a.expressId||null,
   entryAt:mouth.at,at:mouth.at,side:route.side,last:stamp,paid:[],etc:a.etc===true,speed:0};
  return [0,'已驶入城际道路'];
 }
 check(j&&j.scope===scope&&j.vehicle===title.key&&a.journey===j.id,'当前车辆没有此已核实行程');
 const route=routeOf(j);check(route&&route.gates.every(g=>Number.isFinite(g.at)),'行程道路已变化');
 if(a.op==='etc'){
  check(typeof a.etc==='boolean','ETC状态无效');j.etc=a.etc;return [0,j.etc?'已启用本次ETC':'已关闭本次ETC'];
 }
 if(a.op==='checkpoint'||a.op==='finish'||a.op==='toll'||a.op==='abort'){
  check(atPoint(route,a,spot),'实际车辆不在本次道路位置');
  const elapsed=(stamp-j.last)/1000,delta=Math.abs(a.at-j.at);
  // A stale tab can resume from its recorded point but cannot spend idle
  // time as movement credit. Consecutive samples must be at most 8 seconds.
  check(elapsed>=0&&(delta<1||elapsed<=8&&elapsed>0&&delta<=elapsed*800+24),'道路位置不连续，不能瞬移通行');
  const gate=route.gates.find(g=>!j.paid.includes(g.id));
  check(!gate||a.at<=gate.at+0.001,'尚未缴纳当前收费站，不能通过');
  const observedSpeed=elapsed>0?delta/elapsed:delta<.01?0:Infinity;
  if(a.op==='toll'){
   check(gate&&a.gate===gate.id&&Math.abs(a.at-gate.at)<.001&&Math.abs(j.at-gate.at)<1,'请驶到当前未缴费收费口并完成同步');
   check(a.method==='人工'?observedSpeed<.1&&j.speed<.1:a.method==='ETC'&&j.etc&&j.speed<=pixelsPerKm*20/3600+1&&observedSpeed<=pixelsPerKm*20/3600+1,'请人工停车或ETC低速通过');
   j.paid.push(gate.id);j.at=a.at;j.side=a.side;j.last=stamp;j.speed=observedSpeed;
   s.treasury+=highwayFee;
   return [-highwayFee,gate.id+' · '+a.method+' · 已缴 '+highwayFee+' 联邦币'];
  }
  if(a.op==='abort'){
   check(a.at<=j.entryAt+1&&j.paid.length===0&&observedSpeed<.1&&j.speed<.1,'请退回实际入口、停车后退出');
   delete p.highwayJourney;return [0,'已在原入口退出城际行程'];
  }
  if(a.op==='finish'){
   check(a.at>=route.length-.001&&route.gates.every(g=>j.paid.includes(g.id)),'尚未抵达真实道路终点');
   delete p.highwayJourney;return [0,'已驶入目的城市'];
  }
  j.at=a.at;j.side=a.side;j.last=stamp;j.speed=observedSpeed;
  return [0,'城际行程位置已保存'];
 }
 check(false,'未知城际操作');
}

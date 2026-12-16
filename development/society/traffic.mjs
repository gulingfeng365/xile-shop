import {simulate,region} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {profile} from '../../site/city2d-reactions.js';
import {national,streetTop} from '../../site/city2d-grid.js';
import {inCustody} from '../../site/city2d-law.js';
import {cameraAt,crossing,instruction,overLine,vanPosition,departure} from '../../site/city2d-junction.js';
import {statute} from './statutes.mjs';
import {shiftMs,address,resident} from '../../site/city2d-jobs.js';

let streets;
export function junctionAt(x,y){
 streets??=expand(region(simulate(0)),0,()=>{});
 return crossing(streets.at(x,y))
}
export function capture(prev,next){
 if(!prev||!next||prev.style!==next.style)return;
 // Touch browsers can leave a presence request in flight long enough to
 // skip a few 240 ms heartbeats. Keep the crossing when the endpoints still
 // describe one plausible, unambiguous stop-line pass.
 const elapsed=(next.at-prev.at)/50;
 if(!(elapsed>0&&elapsed<=3000)||Math.hypot(next.x-prev.x,next.y-prev.y)>elapsed*.68+12)return;
 if(prev.x===next.x&&prev.y===next.y)return;
 let node=junctionAt(prev.x,prev.y);
 let hit=node&&overLine(node,prev,next);
 if(!hit){
  node=junctionAt(next.x,next.y);
  hit=node&&overLine(node,prev,next)
 }
 if(!hit)return;
 const angle=hit.dir*Math.PI/2;
 if(Math.cos(next.angle-angle)<.65)return;
 return {...hit,node,style:next.style,paint:next.paint,angle:next.angle,livery:next.livery||0,
  brake:!!next.brake,working:!!next.working,from:prev.at,to:next.at}
}
export function issue(s,p,event,now=s.now){
 const law=statute(s,'redLight');
 if(!law.enabled||law.at>event.at||event.to>now||now-event.to>250000)return;
 const query=t=>instruction(event.node,t,s.trafficOrders,s.assemblies);
 const state=query(event.at);
 // Treat a transition within the sampling window as inconclusive.
 if([state,query(event.from),query(event.to)].some(q=>q.lights[event.axis]!==0||q.mode!==state.mode))return;
 if((p.tickets||[]).some(t=>t.key===event.key&&t.dir===event.dir&&Math.abs(t.at-event.at)<250000))return;
 const id=s.ticketNumber=(s.ticketNumber||0)+1;
 // Capture a compact fixed-camera scene once, even with no browser present.
 const {nearby=[],...record}=event;
 const {x,y,angle,style,paint,brake,livery,working}=event;
 const mount=cameraAt(event.node,event.dir);
 const frame={version:1,mount,camera:mount.id,node:event.node,dir:event.dir,at:event.at,
  lights:state.lights,mode:state.mode,vehicles:[{x,y,angle,style,paint,brake,livery,working},...nearby]};
 const ticket={...record,frame,id,fine:60,mode:state.mode,revision:s.lawRevision||0};
 p.tickets=[ticket,...(p.tickets||[]).filter((t,i)=>!t.paid||i<19)];
 const control=s.trafficOrders?.find(o=>o.key===event.key&&o.at<=event.at&&o.until>event.at);
 const officer=s.people?.[control?.actor];
 if(officer){
  officer.cameraBook=[{id,frame,plate:event.plate,key:event.key,at:event.at,mode:state.mode,style:event.style,dir:event.dir,fine:ticket.fine},
   ...(officer.cameraBook||[]).slice(0,11)]
 }
 p.history??=[];
 p.history.unshift('交警抓拍 · 闯红灯，待缴 60 元');
 p.history.length=Math.min(p.history.length,12);
 return ticket
}
export function trafficAction(s,id,p,a,spot,check){
 if(a.op==='pay'){
  const ticket=p.tickets?.find(t=>t.id===a.ticket);
  check(ticket&&!ticket.paid,'罚单不存在或已经缴清');
  ticket.paid=s.now;s.treasury+=ticket.fine;
  return [-ticket.fine,'交通罚单 #'+ticket.id+' 已缴清 '+ticket.fine+' 元']
 }
 check(spot?.room==='street','请步行到路口执勤');
 const node=junctionAt(spot.x,spot.y);
 check(node&&Math.hypot(node.x-spot.x,node.y-spot.y)<=265,'请到普通信号灯路口旁');
 const unit=s.firms[p.firm];
 check(unit?.sector===1&&unit.owner==null&&p.work&&p.work.elapsed<shiftMs&&!p.suspended,'需要在岗的公共安全人员');
 check(['东西放行','南北放行','全向停止','恢复自动'].includes(a.op),'无效的交通指令');
 const orders=s.trafficOrders=(s.trafficOrders||[]).filter(o=>o.until>s.now-250000);
 const current=orders.find(o=>o.key===node.key&&o.until>s.now);
 if(current){
  check(current.actor===id,'已有同事在指挥');
  check(s.now-current.at>=100000,'请等待路口清空');
  current.scheduledEnd=current.until;current.until=s.now;
 }
 if(a.op!=='恢复自动')orders.push({...node,actor:id,mode:a.op,at:s.now,until:s.now+1500000});
 else check(current,'当前没有进行中的勤务');
 if(a.op!=='恢复自动'){
  p.work.post={...node,until:s.now+1500000};
  p.work.away=0
 }else delete p.work.post;
 return [0,'路口指挥 · '+a.op]
}
export const publicOrders=s=>(s.trafficOrders||[]).filter(o=>o.until>s.now).map(({actor,...o})=>o);

// Drivers are paid members of the existing freight company. Ambient cars
// without an economic identity never generate a fine or treasury income.
export function sendDriver(s,firm,role){
 if(!national||firm.sector!==8||![1,2].includes(role)||s.firms[firm.city*12+8]!==firm)return;
 const index=firm.city*60+40+role,n=s.npcs[index];
 if(!n||n.knockedOutUntil>s.tick*shiftMs||inCustody(n.armory?.case))return;
 const {i,j}=address(firm.city,8);
 const node=junctionAt(i*840+420,streetTop(j)+280);
 if(!node||node.road.avenue)return;
 const {impulse}=profile({id:'civic-'+index});
 const slot=(Math.imul(index+77,2654435761)^Math.imul(s.tick,2246822519))>>>0;
 const arrive=s.tick*shiftMs+(40+slot%190)*50000;
 const rush=impulse>.6&&(index*5+s.tick*13)%7<2&&!n.tickets?.some(t=>!t.paid||arrive-t.at<shiftMs*6);
 (s.couriers??=[]).push({node,index,city:firm.city,arrive,rush,style:role===1?'truck':'van',paint:index%6})
}
export function progressDrivers(s,now){
 if(!s.couriers?.length)return false;
 let changed=false;
 for(const run of s.couriers){
  const n=s.npcs[run.index];
  if(run.done||run.arrive>now)continue;
  const cancel=()=>{run.done=true;run.cancelled=true;changed=true};
  if(!n||inCustody(n.armory?.case)||n.knockedOutUntil>run.arrive){cancel();continue}
  if(!run.go){
   run.go=departure(run,now,s.trafficOrders,s.assemblies);
   if(run.go)changed=true;
   if(!run.go&&now>=run.arrive+1250000){cancel();n.memory='路口持续管制，改走其他道路'}
  }
  if(run.go&&now>=run.go+65000){
   run.done=true;changed=true;
   const before=vanPosition(run,run.go+55000),after=vanPosition(run,run.go+65000);
   const event=capture(before,after);
   if(!event)continue;
   const ticket=issue(s,n,{...event,plate:'civic-'+run.index},after.at);
   if(!ticket){n.memory=run.go>run.arrive?'等绿灯后安全通过':'顺利通过信号路口';continue}
   n.memory='送货闯红灯 · 待缴 '+ticket.fine+' 元';
   (s.trafficDebtors??=[]).push(run.index)
  }
 }
 if(s.couriers.some(r=>r.arrive+1800000<=now)){
  s.couriers=s.couriers.filter(r=>r.arrive+1800000>now);changed=true
 }
 return changed
}
export function settleDrivers(s){
 if(!s.trafficDebtors?.length)return;
 const due=new Set();
 for(const index of new Set(s.trafficDebtors)){
  const n=s.npcs[index];
  for(const ticket of n.tickets){
   if(ticket.paid)continue;
   if(n.funds<ticket.fine){due.add(index);continue}
   n.funds-=ticket.fine;s.treasury+=ticket.fine;ticket.paid=s.tick*shiftMs;
   n.memory='已缴清交通罚款 '+ticket.fine+' 元 · 下次要留意信号灯'
  }
 }
 s.trafficDebtors=[...due]
}


// Only duty staff see the local transport firm's citation register.
// Actor IDs and private player accounts do not leave the server.
export function localRegister(s,p){
 const unit=s.firms[p.firm];
 if(!p.work||p.suspended||unit?.sector!==1||unit.owner!=null)return [];
 const firm=unit.city*12+8;
 return [1,2].flatMap(role=>{
  const driver=s.npcs[firm*5+role];
  return (driver?.tickets||[]).map(({id,key,at,dir,mode,fine,paid,style,plate,frame})=>({
   id,key,at,dir,mode,fine,paid,style,plate,frame,name:resident(firm,role).name
  }))
 }).sort((a,b)=>b.at-a.at).slice(0,12)
}

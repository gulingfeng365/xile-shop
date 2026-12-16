import {simulate,region} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {crossing,instruction,overLine} from '../../site/city2d-junction.js';
import {statute} from './statutes.mjs';
import {shiftMs} from '../../site/city2d-jobs.js';

let streets;
export function junctionAt(x,y){
 streets??=expand(region(simulate(0)),0,()=>{});
 return crossing(streets.at(x,y))
}
export function capture(prev,next){
 if(!prev||!next||prev.style!==next.style)return;
 const elapsed=(next.at-prev.at)/50;
 if(!(elapsed>0&&elapsed<=1600)||Math.hypot(next.x-prev.x,next.y-prev.y)>elapsed*.68+12)return;
 if(prev.x===next.x&&prev.y===next.y)return;
 const node=junctionAt(prev.x,prev.y);
 if(!node)return;
 const hit=overLine(node,prev,next);
 if(!hit)return;
 const angle=hit.dir*Math.PI/2;
 if(Math.cos(next.angle-angle)<.65)return;
 return {...hit,node,style:next.style,paint:next.paint,from:prev.at,to:next.at}
}
export function issue(s,p,event){
 const law=statute(s,'redLight');
 if(!law.enabled||law.at>event.at||event.to>s.now||s.now-event.to>250000)return;
 const query=t=>instruction(event.node,t,s.trafficOrders,s.assemblies);
 const state=query(event.at);
 // Treat a transition within the sampling window as inconclusive.
 if([state,query(event.from),query(event.to)].some(q=>q.lights[event.axis]!==0||q.mode!==state.mode))return;
 if((p.tickets||[]).some(t=>t.key===event.key&&t.dir===event.dir&&Math.abs(t.at-event.at)<250000))return;
 const id=s.ticketNumber=(s.ticketNumber||0)+1;
 const ticket={...event,id,fine:60,mode:state.mode,revision:s.lawRevision||0};
 p.tickets=[ticket,...(p.tickets||[]).filter((t,i)=>!t.paid||i<19)];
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
  current.until=s.now;
 }
 if(a.op!=='恢复自动')orders.push({...node,actor:id,mode:a.op,at:s.now,until:s.now+1500000});
 else check(current,'当前没有进行中的勤务');
 if(a.op!=='恢复自动'){
  p.work.post={x:node.x,y:node.y,until:s.now+1500000};
  p.work.away=0
 }else delete p.work.post;
 return [0,'路口指挥 · '+a.op]
}
export const publicOrders=s=>(s.trafficOrders||[]).filter(o=>o.until>s.now).map(({actor,...o})=>o);

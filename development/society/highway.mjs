import {national,kmh} from '../../site/city2d-grid.js';
import {motorway} from '../../site/city2d-highway.js';
import {statute} from './statutes.mjs';

export function roadStop(s,p,a,spot,check){
 check(national&&spot?.room==='street','请在街面等候位置同步');
 if(a.op==='board'){
  const r=p.roadStop;
  check(r&&!spot.vehicle&&Math.hypot(r.x-spot.x,r.y-spot.y)<1800,'请回到停车处再上车');
  p.energy=Math.max(0,p.energy-3);delete p.roadStop;
  return [0,'高速路边上车 · 已消耗体力']
 }
 check(spot.vehicle===1&&['lane','shoulder'].includes(a.op),'请等候车辆位置同步');
 check([a.x,a.y,a.at,a.speed].every(Number.isFinite)&&a.speed>=0&&a.speed<=6000&&Number.isInteger(a.to),'行程参数无效');
 const q=motorway(a.x,a.y,a.to);
 check(q&&a.at>=0&&a.at<=q.length,'请核对城际行程');
 const node=q.point(a.at);
 check(node.edge.level===3&&Math.hypot(node.x-spot.x,node.y-spot.y)<1200,'未在当前高速路段');
 const lane=a.op==='lane';
 const risk=lane?Math.min(35,6+Math.round(kmh(a.speed)/4)):0;
 const fine=lane&&statute(s,'motorwayStop').enabled?30:0;
 p.energy=Math.max(0,p.energy-(lane?12:2));
 p.health=Math.max(Math.min(1,p.health??100),(p.health??100)-risk);
 p.roadStop={x:spot.x,y:spot.y,at:s.now,lane};
 if(fine){
  s.treasury+=fine;
  p.roadFines=(p.roadFines||0)+1
 }
 return [fine?-fine:0,lane?'车道下车 · 健康 -'+risk+(fine?' · 违规停车罚款 30 元':''):'已应急靠边 · 请注意来车']
}

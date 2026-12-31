// Historical candidate only. No local replay or authority to publish a timetable.
import test from 'node:test';
import assert from 'node:assert/strict';
import {national} from '../site/city2d-grid.js';
import {instruction,installation} from '../site/city2d-junction.js';
import {apricotBus,surveyBusBerth} from '../site/city2d-physical-bus.js';
import {apricotShortSpecs} from '../site/city2d-apricot-short-bus.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {roadVehicleFootprint,stationaryRoadOverlap,streetBusStandingPoint} from '../site/city2d-traffic.js';
import {build,candidate,loop} from './city2d-apricot-grid.mjs';
import {crossings,crossingBox,compatible,signalPeriod,timetable} from './city2d-bus-slot.mjs';
import {departures,rebook,requestSlot} from './city2d-apricot-rebook.mjs';
import {replay,passed} from './city2d-apricot-replay.mjs';
import {report} from './city2d-apricot-report.mjs';
import {extraFleet} from './city2d-apricot-extra.mjs';
import {recover} from './city2d-apricot-recover.mjs';

const check=(name,fn)=>test(name,{skip:!national},fn);
const specs=[apricotBus,...apricotShortSpecs],before=JSON.stringify(specs);
const {plans,all,world}=national?build():{};
const routes=national?candidate(plans):[];
const six=routes.find(q=>q.name==='杏花北苑 6 路');
const slot=six?.windows.find(w=>w.from===37070);
const frame={at:slot?.from,bodies:[],orders:[],events:[]};
const node=all?.get(slot?.key);
const close=(a,b)=>assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.angle-b.angle)<.0001);
check('九个候选站均有路外站位且车尾不压路口，原表不变',()=>{
 const places=new Map();
 for(const [k,p] of plans.entries()){
  assert.ok(Math.abs(p.service.dwell-9000)<.001);
  for(const [j,s] of p.copy.stops.entries()){
   assert.notEqual(s,specs[k].stops[j]);
   const berth=surveyBusBerth(world,s);
   const b={...berth,bus:true,route:p.copy.key,stopped:true,atStop:s.name};
   const foot=streetBusStandingPoint(b);
   assert.ok(foot);
   if(places.has(s.name))assert.deepEqual(foot,places.get(s.name));
   places.set(s.name,foot);
   const tile=world.at(foot.x,foot.y);
   assert.equal(pedestrianRoadPlace(tile,foot.x,foot.y),null);
   assert.ok(!stationaryRoadOverlap(crossingBox(installation(tile)),roadVehicleFootprint(b)))
  }
 }
 assert.equal(places.size,9);
 assert.equal(JSON.stringify(specs),before)
});
check('实际灯周期与仅检查起止两帧的反例',()=>{
 const lights=t=>instruction(all.get('7899360-8364080'),t*50).lights[1];
 assert.equal(signalPeriod,4000);
 let green=0;
 for(let t=0;t<4000;t++){
  assert.equal(lights(t),lights(t+4000));
  if(lights(t)===2)green++
 }
 assert.equal(green,1604);
 assert.equal(lights(30220),2);
 assert.equal(lights(33000),2);
 assert.equal(lights(32000),0)
});
check('重新搜索复现八线全部发车时刻和路口窗口',()=>{
 const summary=q=>[q.name,q.offset,q.period,q.windows,q.stops];
 assert.deepEqual(candidate(plans,true).map(summary),routes.map(summary));
 assert.equal(routes.reduce((n,q)=>n+q.windows.length,0),238);
 assert.throws(()=>candidate(plans.slice(1)));
 assert.throws(()=>candidate([...plans.slice(1),plans[1]]))
});
check('共同周期内逐帧核对车头、相机、速度和两两间距',()=>{
 const r=replay(routes,all,10);
 assert.equal(r.signals,81);
 assert.equal(r.entries,541);
 assert.equal(r.centers,541);
 assert.equal(r.pairs,28);
 assert.ok(passed(r,8),JSON.stringify(r));
 for(const k of ['bad','centerBad','shared','motion','overlaps','shortDwell','unmatched']){
  for(const invalid of [1,undefined,NaN])assert.ok(!passed({...r,[k]:invalid},8));
 }
 for(const max of [-1,Infinity,NaN,.2])assert.ok(!passed({...r,max},8));
 assert.ok(!compatible(six,six))
});
check('无效的采样间隔、周期或过短的班距不能通过',()=>{
 for(const d of [0,-1,NaN,Infinity,2.5,100]){
  assert.throws(()=>crossings(six.service,[],d));
  assert.throws(()=>replay(routes,all,d))
 }
 assert.throws(()=>compatible(six,{...six,period:0}));
 assert.throws(()=>departures(six,loop+1));
 assert.equal(timetable(plans[0],4000,0),null)
});
check('过时快照、人工指挥、行人和车身路径上的占位均阻止申请',()=>{
 const ask=changes=>requestSlot(six,slot,node,{...frame,...changes});
 assert.equal(ask({}).until,slot.to);
 const body={x:node.x,y:node.y,c:1,s:0,level:'surface',halfWidth:8.25,halfLength:8.25};
 assert.equal(ask({bodies:[body]}),null);
 assert.ok(ask({bodies:[{...body,level:'underpass'}]}));
 assert.equal(ask({bodies:[{...body,...six.sample(slot.to)}]}),null);
 for(const invalid of [{at:slot.from-1},{at:slot.from+1},{bodies:[null]},{bodies:[{...body,x:NaN}]},
  {orders:null},{events:[{}]},{bodies:Array(1)},{orders:[{key:node.key,mode:'东西放行',at:slot.center*50,until:slot.to*50+10000}]}])
  assert.equal(ask(invalid),null);
 for(const at of [slot.from,slot.from+1,slot.to]){
  for(const wrong of [null,{...six.sample(at),route:'another'},{...six.sample(at),bus:false}]){
   const q={...six,sample:t=>t===at?wrong:six.sample(t)};
   assert.equal(requestSlot(q,slot,node,frame),null);
  }
 }
 assert.equal(ask({orders:[{key:node.key,at:slot.from*50+1,until:slot.from*50+49,mode:'东西放行'}]}),null);
 assert.equal(requestSlot({...six,sample:()=>six.sample(slot.from)},slot,node,frame),null);
 assert.equal(requestSlot(six,slot,{...node,x:node.x+10000},frame),null);
 assert.equal(requestSlot(six,{...slot},node,frame),null);
 assert.equal(requestSlot(six,slot,{...node,key:'other'},frame),null)
});
check('晚一拍先停车，消耗折返余量后复原，不能重复授权',()=>{
 const moved=rebook(routes,six,slot,4000);
 assert.ok(moved);
 for(const dt of [0,1,2000,3999,4000])close(moved.sample(slot.from+dt),six.sample(slot.from));
 close(moved.sample(slot.from+4500),six.sample(slot.from+500));
 const {until}=moved.rebooked;
 close(moved.sample(until),six.sample(until));
 close(moved.sample(until+10000),six.sample(until+10000));
 assert.equal(rebook(routes,six,six.windows[0],4000),null);
 for(const d of [-4000,0,3999,60000])assert.equal(rebook(routes,six,slot,d),null);
 assert.equal(rebook(routes,six,{...slot},4000),null);
 assert.equal(rebook([moved],moved,moved.windows[0],4000),null);
 assert.ok(passed(replay(routes.map(q=>q===six?moved:q),all),8))
});
check('单次晚点不能复制到后一班，原始时刻表保持不变',()=>{
 const expanded=routes.map(q=>departures(q,loop)),q=expanded[routes.indexOf(six)];
 assert.equal(q.windows.length,six.windows.length*3);
 const moved=rebook(expanded,q,q.windows[six.windows.indexOf(slot)],4000);
 assert.ok(moved);
 close(moved.sample(slot.from+2000),six.sample(slot.from));
 close(moved.sample(slot.from+2000+six.period),six.sample(slot.from+2000));
 assert.equal(slot.from,37070);
 assert.ok(passed(replay(expanded.map(r=>r===q?moved:r),all),8))
});
check('八路重排保留站停并逐次复查调整后的路口',()=>{
 const expanded=routes.map(r=>departures(r,loop)),q=expanded.find(r=>r.name==='杏花北苑 8 路');
 const w=q.windows.find(v=>Math.abs(v.from-479867.4294)<.001);
 assert.ok(w);
 for(let d=4000;d<=60000;d+=4000)assert.equal(rebook(expanded,q,w,d),null);
 const m=recover(expanded,q,w,all);
 assert.equal(m.rebooked.delay,4000);
 assert.equal(m.rebooked.terminalDelay,0);
 assert.equal(recover(expanded,q,w,all,0),null);
 assert.equal(recover(expanded,q,w,all,64000),null);
 assert.equal(recover(expanded,q,w,new Map()),null);
 assert.equal(recover(expanded,q,{...w},all),null);
 assert.equal(recover(routes,six,slot,all),null);
 for(const [i,u] of m.windows.entries()){
  if(q.windows[i]===u)continue;
  const n=all.get(u.key),now={...frame,at:u.from};
  assert.ok(requestSlot(m,u,n,now));
  assert.equal(requestSlot(m,u,n,{...now,orders:[{key:u.key,mode:'南北放行',at:u.from*50-1,until:u.to*50+1}]}),null)
 }
 const updated=expanded.map(r=>r===q?m:r);
 const audit=replay(updated,all,4);
 assert.equal(audit.dwells,38);
 assert.ok(passed(audit,8),JSON.stringify(audit))
});
check('同样的总次数不能掩盖路口错配或站停不足',()=>{
 const wrong={...six,windows:six.windows.map(w=>w===slot?{...w,key:'other'}:w)};
 const checkLine=q=>replay([q],all,10);
 const r=checkLine(wrong);
 assert.equal(r.entries,r.expected);
 assert.ok(r.unmatched>0);
 assert.ok(!passed(r,1));
 const short=checkLine({...six,service:{...six.service,dwell:9100}});
 assert.ok(short.shortDwell>0);
 assert.ok(!passed(short,1))
});

check('六路双车试算只使用独立模拟编号，重新搜索可复现 132 秒间隔',()=>{
 const fleet=extraFleet(plans);
 const rows=list=>list.map(q=>[q.service.route.key,q.period,q.offset]).sort();
 assert.deepEqual(rows(extraFleet(plans,true)),rows(fleet));
 assert.equal(new Set(fleet.map(q=>q.sample(0).route)).size,9);
 assert.ok(fleet.every(q=>q.sample(0).route.startsWith('simulation/')));
 const [a,b]=fleet.filter(q=>q.name===six.name);
 assert.equal(b.offset-a.offset,132000);
 assert.equal(a.period,264000);
 assert.equal(b.period,264000);
 for(let t=0;t<loop;t+=1000)close(a.sample(t),b.sample(t+132000));
 assert.notEqual(a.service.route.key,b.service.route.key);
 assert.equal(JSON.stringify(specs),before);
 assert.throws(()=>extraFleet(plans.slice(1)));
 const r=replay(fleet,all,10);
 assert.ok(passed(r,9),JSON.stringify(r));
 assert.equal(r.pairs,36);
 assert.equal(r.entries,568);
 assert.equal(r.dwells,40)
});
check('六路双车不共用通行申请或班次窗口',()=>{
 const [a,b]=extraFleet(plans);
 const w=a.windows[0],n=all.get(w.key),now={...frame,at:w.from};
 assert.equal(requestSlot(a,w,n,now).route,a.service.route.key);
 assert.equal(requestSlot(b,w,n,now),null);
 assert.equal(rebook([a,b],b,w,4000),null)
});

check('分段日志按实际时刻表核对，不把等待、截断、重复或错车计作通过',()=>{
 const rows=routes.flatMap(q=>q.windows.map(w=>({route:q.name,vehicle:q.service.route.key,junction:w.key,from:w.from,status:'hold'})));
 const logs=[1,2].map(part=>{
  const data=rows.filter((_,k)=>k%2===part-1);
  return [...data,{part,count:2,dt:10,extra:false,adaptive:false,singleTrip:false,
   total:data.length,replayed:0,failed:0,adjusted:0,idle:data.length}]
 });
 const r=report(plans,[logs[1],logs[0]]);
 assert.equal(r.total,238);
 assert.equal(r.verified,0);
 assert.equal(r.hold,238);
 assert.throws(()=>report(plans,[logs[0]]));
 assert.throws(()=>report(plans,[logs[0],logs[0]]));
 assert.throws(()=>report(plans,[logs[0],logs[1].slice(0,-1)]));
 for(const change of [{vehicle:'unknown'},{status:'verified'},{status:'failed'},{delay:4000},{terminalDelay:0}]){
  const altered=structuredClone(logs);
  Object.assign(altered[0][0],change);
  assert.throws(()=>report(plans,altered))
 }
});

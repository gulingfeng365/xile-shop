import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {metre,national} from '../site/city2d-grid.js';
import {apricotLines} from '../site/city2d-apricot-lines.js';
import {apricotTiming} from '../site/city2d-apricot-timing.js';
import {apricotNetwork,surveyLine,cityRunAt} from '../site/city2d-apricot-network.js';
import {compilePhysicalBus} from '../site/city2d-physical-bus.js';
import {transferTable,transferSpec} from '../site/city2d-apricot-transfer.js';
import {xuelinBus,certifyXuelinSchedule} from '../site/city2d-xuelin-bus.js';
const check=(s,f)=>test(s,{skip:!national},f);
const finish=gen=>{let p;do p=gen.next();while(!p.done);return p.value};
function fixture(){
 const w=region(simulate(0));
 w.at(...streetStops.home.slice(0,2)).stops=streetStops;
 expand(w,0,()=>{});return w
}
const world=national?fixture():null,cache=new Map();
const tables=national?apricotLines.map(line=>finish(surveyLine(world,line,cache))):[];
const service=apricotNetwork({now:()=>0});
const origin={x:9403*840,y:11617*720};
check('新线路双向使用实际站点和车道，未复用旧站间距',()=>{
 assert.equal(tables.length,8);
 assert.equal(metre,24);
 for(const table of tables){
  const {runs,line}=table;
  assert.ok(line.stops.length>=4);
  assert.equal(new Set(line.stops.map(s=>s.name)).size,line.stops.length);
  assert.equal(line.stops[0].name,'杏花北苑');
  assert.ok(line.stops.slice(1).every(s=>!s.name.startsWith('杏花北苑')));
  for(const dir of [0,1]){
   const legs=runs.filter(s=>s.dir===dir);
   assert.ok(legs.reduce((n,r)=>n+r.leg.length,0)>=12000*metre);
   const seen=new Map();let length=0;
   for(const run of legs){
    const p=table.points.get(run.from),q=table.points.get(run.to);
    assert.ok(Math.hypot(p.x-q.x,p.y-q.y)>=400*metre);
    assert.ok(run.leg.length>=400*metre);
    let prev;
    for(const v of run.leg.poses){
     if(prev){
      const d=Math.hypot(v.x-prev.x,v.y-prev.y);
      assert.ok(d<=(v.travel-prev.travel)*.180001);
      length+=d
     }
     const id=[Math.round(v.x/40),Math.round(v.y/40),Math.round(Math.cos(v.angle)),Math.round(Math.sin(v.angle))].join();
     if(!seen.has(id))seen.set(id,length);
     assert.ok(length-seen.get(id)<300,'repeated lane '+line.name);
     prev=v
    }
   }
  }
 }
});
check('未校验前不显示班次，核验后开放全部双向车段',()=>{
 assert.deepEqual(service.services(world),[]);
 assert.equal(service.requestFinderStop(world,'杏花北苑北站'),null);
 assert.equal(service.requestFinderStop(world,'朱雀北苑'),'validating');
 assert.equal(service.pump(world,{...origin,maxSteps:1}),false);
 assert.deepEqual(service.services(world),[]);
 for(let n=0;n<24000&&service.state(world,origin.x,origin.y)==='validating';n++)service.pump(world,origin);
 assert.equal(service.state(world,origin.x,origin.y),'operating');
 assert.equal(service.services(world).length,324);
 assert.equal(service.requestFinderStop(world,'朱雀北苑'),'ready')
});
check('车门开放、离站、到达、同车续乘及折返按站序连续',()=>{
 for(const table of tables){
  const {runs,policy,line}=table;
  const base=policy.offset+policy.period*1500000;
  for(const [i,r] of runs.entries()){
   const exact=service.nextArrival(world,1800000000000,r.r.key,r.from);
   assert.equal(service.at(world,exact,r.r.key)?.atStop,r.from);
   assert.equal(service.nextArrival(world,exact,r.r.key,r.from),exact);
   // Arrival braking and departure acceleration do not count as open-door time.
   const t=base+r.open+1,b=service.at(world,t,r.r.key);
   assert.ok(r.open>=r.board&&r.close>r.open&&r.close<=r.board+9000);
   if(r.open>r.board)assert.equal(service.nextArrival(world,base+r.open-1,r.r.key,r.from),base+r.open);
   assert.equal(service.nextArrival(world,base+r.close-1,r.r.key,r.from),base+r.close-1);
   assert.ok(service.nextArrival(world,base+r.close,r.r.key,r.from)>base+r.close);
   assert.equal(b.vehicleId,line.key);
   assert.equal(b.atStop,r.from);
   assert.equal(b.nextStop,r.to);
   assert.equal(service.nextArrival(world,t,r.r.key,r.from),t);
   assert.equal(service.at(world,t+9000,r.r.key).stopped,false);
   const ride={key:b.route,from:r.from,to:r.to,arrivalPhase:b.arrivalPhase,serviceRevision:b.groundRevision};
   assert.equal(service.arrived(world,b.arrivalPhase-1,ride),null);
   assert.equal(service.arrived(world,b.arrivalPhase,{...ride,to:r.from}),null);
   assert.equal(service.arrived(world,b.arrivalPhase,{...ride,serviceRevision:-1}),null);
   assert.deepEqual(service.arrived(world,b.arrivalPhase,ride),table.points.get(r.to));
   const before=cityRunAt(table,b.arrivalPhase-1),after=cityRunAt(table,b.arrivalPhase+1);
   assert.ok(Math.hypot(before.x-after.x,before.y-after.y)<.4);
   assert.equal(after.vehicleId,b.vehicleId);
   const next=runs[i+1];
   if(next?.dir===r.dir){
    assert.equal(after.atStop,r.to);
    assert.equal(after.route,next.r.key)
   }
  }
 }
});
check('显示的全程距离等于沿路逐点积分，计时不含等车和终点折返',()=>{
 for(const {runs,line} of tables)for(const dir of [0,1]){
  const steps=runs.filter(r=>r.dir===dir),a=steps[0],b=steps.at(-1);
  const info=service.journey(world,a.r.key,a.from,b.to);
  assert.equal(info.count,steps.length);
  const distance=steps.reduce((n,s)=>n+s.leg.poses.slice(1).reduce((m,p,k)=>m+Math.hypot(p.x-s.leg.poses[k].x,p.y-s.leg.poses[k].y),0),0);
  assert.ok(Math.abs(info.metres-distance/metre)<.01);
  assert.equal(info.seconds,Math.ceil((b.end+b.settle-a.board-9000+a.launch)/1000));
  assert.equal(info.seconds,Math.ceil((b.arrival-a.close)/1000));
  assert.equal(service.journey(world,a.r.key,a.from,a.from),null);
  assert.equal(service.journey(world,a.r.key,a.from,'不存在'),null)
 }
});
check('市政厅接驳停同一站位，学林线路仍通过联合占用校验',()=>{
 const c=transferTable(compilePhysicalBus(world,transferSpec));
 assert.ok(c);
 const p=c.route.stations[1],q=tables[0].runs[0].r.stations[0];
 assert.equal(p.x,q.x);assert.equal(p.y,q.y);
 assert.ok(finish(certifyXuelinSchedule(compilePhysicalBus(world,xuelinBus),c)))
});
check('道路版本变化清除旧表，过期验线拒绝发车',()=>{
 const bad=structuredClone(apricotTiming[0]);bad.runs[0][0]='wrong';
 assert.equal(finish(surveyLine(world,apricotLines[0],cache,bad)),null);
 const key=apricotLines[0].runs[0].key;
 assert.ok(service.at(world,1,key));
 world.busGroundRevision=()=>123456;
 assert.equal(service.at(world,1,key),null);
 assert.equal(service.pendingRoute(world,key),true)
});
check('异地查询指定线路优先验该线，同站其他线路不能代替查询结果',()=>{
 const w=fixture(),finder=apricotNetwork({now:()=>0});
 const plan=apricotLines[7],key=plan.runs[0].key;
 const remote={finder:true,x:0,y:0};
 assert.equal(finder.requestFinderStop(w,key),'validating');
 for(let n=0;n<2000&&!finder.pump(w,remote);n++){}
 assert.equal(finder.requestFinderStop(w,key),'ready');
 assert.equal(finder.services(w).length,2*plan.runs.length);
 assert.ok(finder.services(w).every(s=>s.line.route.startsWith(plan.key+'/')));
 assert.equal(finder.requestFinderStop(w,apricotLines[0].runs[0].key),'validating')
});

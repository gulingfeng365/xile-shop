import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {trackScene,tramPriority} from '../site/city2d-boulevard.js';
import {railY,avenues,corridor} from '../site/city2d-corridors.js';
import {tramLength,tramSpacing} from '../site/city2d-vehicles.js';
import {ordinaryApproachGuard,createTramApproachContact,createRoadContactEpisodes,createRoadClearance,roadVehicleFootprint,stationaryRoadOverlap} from '../site/city2d-traffic.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';

const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const start=src.indexOf('const queueSolids=[...obstacles,...crossers,...combatSolids');
const end=src.indexOf('const busPriority=',start);
assert.ok(start>0&&end>start);
const solids=runInNewContext('(actors,world63OwnerPlay=true)=>{const obstacles=[],crossers=[],combatSolids=[],localBuses=[],localRoadBody=v=>v;'+src.slice(start,end)+'return solid}');
const ctx=new Proxy({orbit:0},{get:(c,k)=>c[k]??(()=>{})});
const road=avenues[0];
function scene(t,dir,ns=[3,4,5]){
 const actors=[];
 for(const n of ns)trackScene(ctx,{x:840*n,y:0,avenue:corridor(road.left+n,road.j)},t,dir,actors);
 return actors
}
const footprint=v=>({...roadVehicleFootprint(v),level:v.level??'surface',kind:'car',route:v.route});
const car=(x,y,level='surface')=>({x,y,angle:Math.PI/2,route:'v1/tram-check',axis:1,d:1,style:'sedan',level});
test('scheduled trams reach ambient traffic in the same frame',()=>{
 const actors=scene(0,-1);
 const train=actors.find(a=>a.x===4*840+631+tramSpacing).tramBody;
 const solid=solids([{draw(){}},...actors]);
 assert.ok(solid.includes(train));
 assert.equal(solids(actors,false).length,0);
 assert.equal(solids(scene(0,1)).some(b=>b.c===1),false);
 const spawn=createAmbientMotion();
 const v=car(train.x,train.y);
 assert.equal(spawn([v],0,{solid,footprint}).length,0);
 assert.equal(spawn([car(v.x,v.y,'underpass')],40,{solid,footprint}).length,1);
});
test('a road car brakes for the painted tram and moves again when it leaves',()=>{
 const solid=solids(scene(0,-1));
 const clear=createRoadClearance(),x=4*840+631+tramSpacing;
 const train=scene(0,-1).find(a=>a.x===x).tramBody;
 let held;
 for(let t=0;t<=1400;t+=40){
  [held]=clear([car(x,railY(1)-150+t*.18)],solid,t,footprint);
  assert.ok(held);
  assert.ok(!stationaryRoadOverlap(footprint(held),train));
 }
 assert.ok(held.brake);
 let after;
 for(let t=1440;t<=4800;t+=40)[after]=clear([car(x,railY(1)+250)],[],t,footprint);
 assert.ok(after.y>railY(1)+70,JSON.stringify({held,after}));
});
test('one contact identity across tile and clock boundaries in either direction',()=>{
 for(const d of [-1,1]){
  const tracker=createRoadContactEpisodes();
  let prior;
  const offset=d===1?0:2800;
  for(let t=0;t<=6460;t+=20){
   const list=scene(t+6400-offset,-d,[2,3,4,5,6,7]).filter(a=>a.tramBody);
   const train=list.find(a=>Math.abs(a.x-(prior?.x??(4*840+631+tramSpacing)))<11);
   assert.ok(train,JSON.stringify({d,t,x:prior?.x,list:list.map(a=>a.x)}));
   assert.ok(Math.abs(train.tramBody.halfLength-tramLength/2)<1e-8);
   assert.equal(tracker.enter(train.tramBody),t===0);
   prior=train;
  }
  tracker.observe(footprint(car(prior.x,prior.y+300)),[prior.tramBody]);
  assert.equal(tracker.enter(prior.tramBody),true);
 }
});

test('swept reservation includes the whole train across a cycle boundary',()=>{
 const actors=scene(6200,-1),before=JSON.stringify(actors);
 const groups=tramPriority(actors,6200);
 assert.equal(groups.length,actors.filter(a=>a.tramBody).length);
 assert.deepEqual(tramPriority(actors,null),[]);
 for(const actor of actors){
  if(!actor.tramBody)continue;
  const [sweep]=groups.find(([b])=>b.id===actor.tramBody.id);
  for(let t=6200;t<=7800;t+=40){
   const later=scene(t,-1,[2,3,4,5,6,7]).find(a=>a.tramBody?.id===actor.tramBody.id);
   assert.ok(later);
   assert.ok(Math.abs(later.x-sweep.x)+tramLength/2<=sweep.halfLength+1e-7);
  }
 }
 assert.equal(JSON.stringify(actors),before);
});
test('no obstacle extends past a clipped corridor end',()=>{
 for(const n of [0,71])for(let t=0;t<6400;t+=80){
  const actors=scene(t,null,[n]);
  for(const b of [...solids(actors),...tramPriority(actors,t).flat()]){
   assert.ok(b.halfLength>0);
   assert.ok(b.x-b.halfLength>=840*n+(n===0?360:0)-1e-7);
   assert.ok(b.x+b.halfLength<=840*n+(n===0?840:480)+1e-7);
  }
 }
});

test('a moving tram contacts a stopped driver only on entry, in either direction',()=>{
 for(const d of [-1,1]){
  const probe=createTramApproachContact();
  const t=3400,actors=scene(t,-d,[2,3,4,5,6,7]);
  const train=actors.find(a=>a.tramBody?.c===d).tramBody;
  const driver={...train,x:train.x+d*(train.halfLength+26),halfLength:22,kind:'car'};
  let count=0;
  for(let ms=t;ms<t+750;ms+=16){
   const bodies=solids(scene(ms,-d,[2,3,4,5,6,7]));
   const body=probe(driver,bodies,ms,0);
   if(body){count++;assert.equal(body.id,train.id)}
  }
  assert.equal(count,1);
 }
});

test('a clock gap, changed trip, absent frame or tunnel creates no tram contact',()=>{
 const driver={x:0,y:0,c:1,s:0,halfLength:22,halfWidth:15,level:'surface'};
 const train={...driver,x:-46,kind:'tram',id:'train'};
 const hit={...train,x:-42};
 for(const [dt,epoch,prior,car] of [[0,0,[train],driver],[2500,0,[train],driver],
  [40,1,[train],driver],[40,0,[],driver],[40,0,[train],{...driver,level:'underpass'}],
  [40,0,[{...train,id:'other'}],driver],[40,0,[{...train,x:-400}],driver]]){
  const probe=createTramApproachContact();
  assert.equal(probe(car,prior,100,0),null);
  assert.equal(probe(car,[hit],100+dt,epoch),null);
 }
});

test('one local braking cue per train, rearmed after physical separation',()=>{
 const events=[],notes=[];
 const page={IMPACT_CRAWL_SPEED:28,roadContactEpisodes:createRoadContactEpisodes(),throttle:200,yawRate:1,brakeUntil:0,contactUntil:0,
  trafficContact:null,contactSequence:0,performance:{now:()=>100},tell:s=>notes.push(s),
  canvas:{dispatchEvent:e=>events.push(e)},CustomEvent};
 runInNewContext(src.slice(src.indexOf('function stopOnVehicleContact('),src.indexOf('function manualLakeFooting(')),page);
 const body=scene(0,-1).find(a=>a.tramBody).tramBody;
 const driver={...body,kind:'car',halfLength:44};
 page.stopOnVehicleContact(body);
 assert.equal(page.throttle,0);
 assert.equal(page.yawRate,0);
 assert.equal(page.brakeUntil,520);
 assert.equal(events.length,1);
 assert.equal(events[0].type,'xile:local-vehicle-contact');
 assert.match(notes[0],/有轨电车/);
 page.roadContactEpisodes.observe(driver,[]);
 page.stopOnVehicleContact({...body});
 assert.equal(events.length,1);
 page.roadContactEpisodes.observe(driver,[{...body,x:body.x+400}]);
 page.stopOnVehicleContact(body);
 assert.equal(events.length,2);
});

test('tram passengers cannot drive, walk or overwrite their safe street pose',()=>{
 const calls=[];
 const scope={canvas:{dataset:{}},autoTrip:{},cancelAutoTrip:()=>false,
  watching:true,tell(){},stopWatching:()=>calls.push('follow'),
  transitGuide:{cancel:()=>calls.push('guide')},stop:()=>calls.push('walk'),
  clearInput:()=>calls.push('keys'),setWaypoint:v=>calls.push(v),passengerClock:()=>ms=>ms,
  rememberStreetView:()=>calls.push('pose'),streetTramRide:null};
 runInNewContext(src.slice(src.indexOf('function enterStreetTram('),src.indexOf('function updateStreetTramRide(')),scope);
 const tram={dir:1,x:60,y:100,departure:800};
 scope.enterStreetTram(tram);
 assert.equal(scope.streetTramRide,null);
 assert.deepEqual(calls,[]);
 scope.autoTrip=null;
 scope.enterStreetTram(tram);
 assert.deepEqual(calls,['pose','follow','guide','walk','keys',null]);
 assert.equal(scope.canvas.dataset.passenger,'有轨电车');
 assert.equal(scope.streetTramRide.departure,800);
 // Real page entry points must return before touching any movement
 // dependency, even while the traffic clock cannot provide another tick.
 for(const name of ['update','rememberStreetView','setCar']){
  const start=src.indexOf('function '+name+'(');
  assert.ok(start>0);
  const end=src.indexOf('\n}',start);
  runInNewContext(src.slice(start,end+2),scope);
 }
 scope.silverRide=null;
 scope.update(.016);scope.setCar(true);scope.rememberStreetView(true);
 assert.equal(scope.streetTramRide.departure,800);
});

test('long vehicle reservations track each rail and keep the early far-rail gap',()=>{
 for(const dir of [-1,1]){
  const t=3100;
  const actors=scene(t,-dir,[6,7,8]);
  const group=tramPriority(actors,t)[0];
  const trainAt=offset=>scene(t+offset,-dir,[3,4,5,6,7,8,9,10,11])
   .find(a=>a.tramBody?.id===group[0].id).tramBody;
  for(const [name,start,end] of [['near',0,1820],['far',400,2260],['farFromStop',550,2260],['slowLong',0,5000]]){
   const box=group.find(b=>b.tramWindow===name);
   assert.ok(box.extended);
   const from=trainAt(start),to=trainAt(end);
   assert.ok(Math.abs(box.x-(from.x+to.x)/2)<1e-6);
   assert.ok(Math.abs(box.halfLength-from.halfLength-Math.abs(to.x-from.x)/2)<1e-6);
   assert.ok(Math.abs(box.y-from.y)+from.halfWidth<=box.halfWidth);
  }
  const far=group.find(b=>b.tramWindow==='far');
  assert.ok(Math.abs(trainAt(0).x-far.x)+tramLength/2>far.halfLength);
 }
});

test('a newly blocked exit stops entry without trapping cars already on the rails',()=>{
 const tile={avenue:{tram:true},network:{spine:true}};
 const node={x:0,y:0,widths:[240,144],bars:[181,294],signal:true};
 const guard=ordinaryApproachGuard(new Map([[tile,{node,lights:[2,0]}]]));
 for(const d of [-1,1]){
  const vehicle={...car(-36*d,0),d,angle:d*Math.PI/2,route:'v1/0/'+d};
  const at=nose=>footprint({...vehicle,y:d*(nose-43)});
  const before=at(-78),enter=at(-72);
  const parked={...at(210),parked:true};
  assert.equal(guard(vehicle,before,enter,[parked]),false);
  assert.equal(guard(vehicle,before,enter,[],[{to:parked}]),false);
  assert.equal(guard(vehicle,before,enter,[{...parked,level:'underpass'}]),true);
  assert.equal(guard(vehicle,before,enter,[{...parked,x:-108*d}]),true);
  assert.equal(guard(vehicle,before,enter,[at(420)]),true);
  assert.equal(guard(vehicle,before,enter,[]),true);
  assert.equal(guard(vehicle,enter,at(-64),[parked]),true);
 }
});

test('a crossing car cannot enter through the departing tram tail between frames',()=>{
 const move=createAmbientMotion(),world={at:()=>null};
 const train={kind:'tram',id:'tram/1/1/2',x:218,y:0,c:1,s:0,halfLength:204,halfWidth:23,level:'surface'};
 const next={...train,x:230};
 const start=car(0,-66.01),target=car(0,-58);
 const frame=(v,t,b)=>move([v],t,{world,solid:[b],footprint})[0];
 assert.equal(stationaryRoadOverlap(footprint(start),train),false);
 assert.equal(stationaryRoadOverlap(footprint(target),next),false);
 frame(start,0,train);
 const guarded=frame(target,40,next);
 assert.ok(guarded.y< -65.95);
 assert.ok(frame(target,80,{...next,x:242}).y>guarded.y);
 // During catch-up, 200 ms of rail motion can span 230 visual ms.
 // The train is still a consecutive sample on its own clock.
 const catchUp=createAmbientMotion();
 catchUp([start],0,{world,solid:[train],footprint,roadTime:0});
 const [slow]=catchUp([target],230,{world,solid:[next],footprint,roadTime:200});
 assert.ok(slow.y< -65.95);
 // A previous view cannot block a new world.
 const reset=createAmbientMotion();
 reset([start],0,{world,solid:[train],footprint});
 assert.equal(reset([target],40,{world:{},solid:[next],footprint})[0].y,target.y);
});

test('departed vehicles cannot exhaust new notices during a long drive',()=>{
 const episodes=createRoadContactEpisodes();
 const driver=footprint(car(500,200)),near={...driver,kind:'tram',id:'near',route:null};
 assert.equal(episodes.enter(near),true);
 for(let i=0;i<256;i++){
  episodes.observe(driver,[near]);
  const passing={...near,id:'service/'+i};
  assert.equal(episodes.enter(passing),true);
  episodes.observe(driver,[]);
  assert.equal(episodes.enter(passing),false);
 }
 assert.equal(episodes.enter(near),false);
 episodes.observe(driver,[{...near,x:1000}]);
 assert.equal(episodes.enter(near),true);
 assert.equal(episodes.enter({}),null);
 episodes.reset();
 assert.equal(episodes.enter(near),true);
});

test('a visual clock correction delays entry only until ordinary traffic catches up',()=>{
 const run=(lag,coach)=>{
  const move=createAmbientMotion(),world={at:()=>null};
  const train={kind:'tram',tramWindow:'slowLong',extended:true,c:1,s:0,
   halfLength:204,halfWidth:73,level:'surface',x:0,y:0};
  const start={...car(0,coach?-205.01:-127.01),style:coach?'v-coach':'truck'};
  const frame=(t,roadTime,y)=>move([{...start,y}],t,
   {world,footprint,busPriority:[[train]],roadTime})[0];
  frame(0,0,start.y);
  const next=frame(34,lag?40:34,300);
  const released=frame(74,lag?80:74,310);
  assert.ok(released.y>next.y);
  return next.y
 };
 for(const coach of [false,true]){
  const edge=coach?-205:-127;
  assert.ok(run(true,coach)<=edge);
  assert.ok(run(false,coach)>edge);
 }
});

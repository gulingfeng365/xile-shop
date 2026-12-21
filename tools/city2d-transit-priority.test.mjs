import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createTransitPriority,createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {roadVehicleFootprint,stationaryRoadOverlap} from '../site/city2d-traffic.js';
const foot=roadVehicleFootprint;
const bus=(x,extra={})=>({x,y:0,angle:0,route:'verified:201',bus:true,vehicleId:'local-circuit:201',...extra});
const ordinary=(y,extra={})=>({x:0,y,angle:-Math.PI/2,route:'ordinary:69',shape:'compact',...extra});
const trajectory=(key,t)=>bus(-380+t*.18,{route:key});
const env={world:{},sample:trajectory,footprint:foot};

test('actual schedule and initial pose stay unchanged; gaps and wrong vehicle IDs fail closed',()=>{
 const f=createTransitPriority(2500),b=bus(-380);
 const [g]=f([b],0,env);
 assert.ok(g.length>=10);assert.ok(g.at(-1).x>0);assert.equal(b.x,-380);
 assert.deepEqual(f([b],null,env),[]);
 const jump=()=>bus(250);
 assert.deepEqual(f([b],0,{...env,world:{},sample:jump}),[]);
 const wrong=()=>bus(-350,{vehicleId:'others'});
 assert.deepEqual(f([b],0,{...env,world:{},sample:wrong}),[]);
 assert.deepEqual(f([b],0,{...env,world:{},sample:()=>bus(-380)}),[]);
});
test('an ordinary driver approaching holds outside the real busy crossing and resumes when it clears',()=>{
 const f=createTransitPriority(2500),m=createAmbientMotion(),base=createAmbientMotion(),b=bus(-380);
 const opts={world:env.world,footprint:foot,solid:[foot(b)]},priority=f([b],0,env);
 assert.ok(priority[0].some(q=>stationaryRoadOverlap(q,foot(ordinary(60)))));
 assert.equal(m([ordinary(100)],0,{...opts,busPriority:priority})[0].y,100);
 assert.equal(base([ordinary(100)],0,opts)[0].y,100);
 let legacy,held;
 for(let step=1;step<=20;step++){
  const t=step*50,actor=ordinary(100-step*6);
  legacy=base([actor],t,opts)[0];held=m([actor],t,{...opts,busPriority:priority})[0];
 }
 assert.ok(held.y>60&&held.brake,JSON.stringify(held));assert.ok(legacy.y<0,JSON.stringify(legacy));
 const again=m([ordinary(-25)],1050,opts)[0];
 assert.ok(again.y<held.y&&again.y>=held.y-32.01);
});
test('new conflicting nominal entries cannot spawn into the corridor; an already observed body may leave it',()=>{
 const f=createTransitPriority(2500),m=createAmbientMotion(),b=bus(-380);
 const opts={world:env.world,footprint:foot,solid:[foot(b)]};
 const priority=f([b],0,env);
 assert.deepEqual(createAmbientMotion()([ordinary(10)],0,{...opts,busPriority:priority}),[]);
 assert.equal(m([ordinary(10)],0,opts)[0].y,10);
 const moved=m([ordinary(1)],50,{...opts,busPriority:priority})[0];
 assert.equal(moved.y,1);
});
test('future body crossing another level does not delay the existing surface driver',()=>{
 const f=createTransitPriority(2500),m=createAmbientMotion(),b=bus(-380);
 const footprint=p=>p?{...foot(p),level:p.bus?'express':'surface'}:null;
 const opts={world:env.world,footprint,solid:[footprint(b)]};
 const priority=f([b],0,{...env,footprint});
 assert.ok(priority.length);
 assert.equal(m([ordinary(10)],0,{...opts,busPriority:priority})[0].y,10);
});


test('parallel conflict defers a new spawn but never freezes a previously observed driver',()=>{
 const f=createTransitPriority(2500),b=bus(-380);
 const opts={world:env.world,footprint:foot,solid:[foot(b)]};
 const priority=f([b],0,env);
 assert.ok(priority[0].some(q=>stationaryRoadOverlap(q,foot(ordinary(5,{angle:0})))));
 for(const angle of [0,Math.PI]){
  const m=createAmbientMotion(),road=(x)=>({x,y:5,angle,route:'parallel',shape:'compact'});
  assert.deepEqual(createAmbientMotion()([road(0)],0,{...opts,busPriority:priority}),[]);
  // The car was already visible before the certified forecast became available.
  assert.equal(m([road(0)],0,opts)[0].x,0);
  const x=angle===0?9:-9;
  assert.equal(m([road(x)],50,{...opts,busPriority:priority})[0].x,x);
 }
});

import test from 'node:test';import assert from 'node:assert/strict';
import {cabLegs} from '../site/city2d-cab-route.js';
import {cabMapFrame,cabExitPath} from '../site/city2d-cab-map-frame.js';
const scope='a'.repeat(64),id='12345678-1234-4234-8234-123456789abc',depart=33000000000;
function fixture(state='riding'){
 const leg=cabLegs[state==='riding'?0:1],q={id:'trip',mode:'出租车',city:0,index:0,from:cabLegs[0].name,to:cabLegs[1].name,generation:2,vehicleId:id,state,quoteId:'trip',fare:6,
 boardDoor:{x:7843617,y:8346762},exitDoor:{x:7844228,y:8347161},
 plan:{start:0,waits:[],depart,until:depart+leg.duration},expires:depart+leg.duration+90000};
 const receipt={...q,receiptId:'board',status:'settled'};
 const clock={protocol:'world63-dual-phase-v1',revision:3,motionMs:depart,worldMs:1700000000000,paused:false,rate:1.5};
 const f={journey:q,receipt,generation:2,scope,currentScope:scope,clock};return f;
}
test('authentic vehicle follows actual physical lane on each motion frame; waiting passenger remains at curb',()=>{
 const f=fixture('waiting');const a=cabMapFrame(f);assert.equal(a.passenger,null);assert.equal(a.vehicle.x,cabLegs[1].path[0][1]);
 f.clock.motionMs+=2000;const b=cabMapFrame({...f,previous:a});assert.ok(Math.hypot(a.vehicle.x-b.vehicle.x,a.vehicle.y-b.vehicle.y)>100);
 assert.equal(b.passenger,null);
});
test('accepted passenger render follows exact vehicle; refresh restores same sample, no early door exit',()=>{
 const f=fixture();f.clock.motionMs+=5000;const a=cabMapFrame(f),b=cabMapFrame(f);
 assert.deepEqual(a,b);assert.equal(a.passenger.x,a.vehicle.x);assert.equal(a.exit,null);
 for(const wrong of [{journey:{...f.journey,exitDoor:cabLegs[1].point}},{currentScope:'b'.repeat(64)},{generation:3},{receipt:{...f.receipt,fare:0}},{clock:{...f.clock,paused:true,rate:0}},{journey:{...f.journey,vehicleId:'invented'}}])assert.equal(cabMapFrame({...f,...wrong}),null);
 f.clock.motionMs=f.journey.plan.until;const e=cabMapFrame({...f,previous:a});assert.equal(e.ready,true);assert.deepEqual(e.exit.to,[f.journey.exitDoor.x,f.journey.exitDoor.y]);
 assert.equal(cabExitPath(e,()=>false),null);assert.deepEqual(cabExitPath(e,()=>true),[e.exit.to]);
});
test('fake plan, background rewind or impossible wait fail closed',()=>{
 const f=fixture();const r=cabMapFrame(f);f.clock.motionMs+=1000;
 assert.equal(cabMapFrame({...f,journey:{...f.journey,plan:{...f.journey.plan,until:depart+1}}}),null);
 assert.equal(cabMapFrame({...f,previous:{...r,motionMs:depart+99999}}),null);
 assert.equal(cabMapFrame({...f,journey:{...f.journey,plan:{...f.journey.plan,waits:[{at:40,arrival:40,until:80}]}}}),null);
});

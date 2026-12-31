// Exact candidate Worker only; disposable SQLite, no network/live writes.
import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {sandbox,guest} from '../development/society/preview.mjs';
import {processWorld} from '../development/society/worker.mjs';
import {readState} from '../development/society/storage.mjs';
import {fleet,quoteCar} from '../site/city2d-fleet.js';
import {models} from '../site/city2d-vehicles.js';
import {vehicleWaterExitPoint} from '../site/city2d-drive-ground.js';
const candidate=process.env.VEHICLE_WATER_CANDIDATE;
test('exact Worker HTTP formal rental: water entry, durable damage, stall, separate adjacent driver exit and rescue pending',{skip:!candidate},async t=>{
 const {default:app}=await import(pathToFileURL(candidate));
 const env=sandbox();t.after(()=>env.db.close());
 const a=await guest(env.db,1000),b=await guest(env.db,1000),model=fleet.findIndex(x=>x[4]==='v-bean');
 const style=fleet[model][4],dim=models[style];let now=3600000,motion=0;
 env.WORLD63_DUAL_PHASE='isolated-v1';env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:motion});
 for(const who of [a,b])await processWorld(env,who.id,{type:'stride',request:crypto.randomUUID(),run:false});
 env.db.prepare("UPDATE society_receipts SET request_id='national-initial-world.formal.v1',command='initial-national-world',actor='' WHERE version=1").run();
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_VEHICLE_INSTANCE:'new-issues-v1',WORLD63_HIGHWAY_TOLL:'authorized-v1'});
 const origin='https://vehicle-water-proof.invalid',price=quoteCar(model).daily;
 async function call(who,body,status=200,suffix=''){
  const r=await app.fetch(new Request(origin+'/api/world/world63/society'+suffix,{headers:{origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+who.token},...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env);
  const data=await r.json();assert.equal(r.status,status,JSON.stringify(data.error));return data;
 }
 const request=()=>crypto.randomUUID();
 const rented=await call(a,{type:'rentCar',model,city:0,price,request:request()});
 const bank=rented.account.deposit,car=rented.me.caravan,scope=(await call(a)).visualReturnScope;
 assert.equal(bank,1000-price);assert.equal(car.condition,100);assert.ok(scope);
 const x=7843920+420,y=8347520+343,angle=Math.PI/2,from={x,y:y-119-dim[0]-2,angle},to={...from,y:from.y+4};
 const presence=(who,pos,vehicle=true,status=200)=>call(who,{room:'street',...pos,vehicle,style,driving:true},status,'/presence');
 const command=(op,rev,more={})=>({type:'vehicleWater',op,revision:rev,plate:car.plate,purchased:car.purchased,scope,request:request(),...more});
 await presence(b,to,true,409);await presence(a,from);
 await call(a,{...command('enter',0,{from,to}),scope:'wrong'},409);
 await call(a,command('enter',0,{from,to:{...to,y:y+30}}),409);
 const entry=await call(a,command('enter',0,{from,to}));
 assert.equal(entry.me.caravan.waterIncident.stage,'wading');assert.equal(entry.me.caravan.condition,98);
 assert.equal(entry.account.deposit,bank);await presence(a,to);
 await presence(a,{...to,y:to.y+10},true,409);
 let current=entry.me.caravan.waterIncident;
 await call(a,command('step',current.revision,{to:{...current.pose,y:current.pose.y+20}}),409);
 for(let n=0;n<3&&current.stage==='wading';n++){
  now+=300;motion+=10000;
  const step=await call(a,command('step',current.revision,{to:{...current.pose,y:current.pose.y+20}}));
  current=step.me.caravan.waterIncident;await presence(a,current.pose);
 }
 assert.equal(current.stage,'stalled');
 let stored=(await readState(env.XILE_DB)).state.people[a.id].caravan;
 assert.ok(stored.condition<98);const wet=structuredClone(stored.waterIncident.pose),damage=stored.condition;
 now+=300;motion+=10000;
 await call(a,command('step',current.revision,{to:{...wet,y:wet.y+20}}),409);
 await call(a,{type:'returnCar',plate:car.plate,request:request()},409);
 const seen=await call(a);assert.deepEqual(seen.me.caravan.waterIncident.pose,wet);assert.equal(seen.me.caravan.condition,damage);
 const door=vehicleWaterExitPoint({x:wet.x,y:wet.y,heading:wet.angle},dim,()=>true,from);
 assert.ok(door&&Math.hypot(door.x-wet.x,door.y-wet.y)<=Math.max(35,dim[1]+9)+.001);
 await presence(a,{x:Math.round(door.x),y:Math.round(door.y),angle},false);
 // Fixture walking presence at the original dry entry, not a browser/teleport claim.
 await presence(a,from,false);
 const requested=await call(a,command('requestRescue',current.revision));
 assert.equal(requested.me.caravan.waterIncident.stage,'rescue-requested');
 assert.deepEqual(requested.me.caravan.waterIncident.pose,wet);assert.equal(requested.me.caravan.condition,damage);
 assert.equal(requested.account.deposit,bank);stored=(await readState(env.XILE_DB)).state.people[a.id].caravan;
 assert.deepEqual(stored.waterIncident.pose,wet);assert.equal(stored.condition,damage);
 const fresh=await call(a);assert.equal(fresh.me.caravan.waterIncident.stage,'rescue-requested');
 assert.equal(fresh.me.caravan.condition,damage);assert.deepEqual(fresh.me.caravan.waterIncident.pose,wet);
 await call(a,command('requestRescue',current.revision),409);
 assert.equal((await call(b)).account.deposit,1000);
 // Genuine mapped canal bridge remains dry and ordinary vehicle presence accepted.
 await presence(b,{x:8922480+420,y:7689600+44,angle},true);
});

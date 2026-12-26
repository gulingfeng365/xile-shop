import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from '../development/society/preview.mjs';
import app,{processWorld} from '../development/society/worker.mjs';
import {existingWorld63} from '../development/society/world63-boundary.mjs';
import {world63VisualReturnScope} from '../development/society/world63-visual-return.mjs';
import {readState} from '../development/society/storage.mjs';
import {fleet,quoteCar} from '../site/city2d-fleet.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {chooseRegisteredDepotBay} from '../site/city2d-depot-bays.js';
import {legalRegisteredPark,registeredParkingMotion} from '../development/society/world63-vehicle-parking.mjs';
test('signed actual registered parking: no coordinate commands, continuous pose, stop, durable same title, occupied bay',async t=>{
 const env=sandbox();t.after(()=>env.db.close());const a=await guest(env.db,5000),b=await guest(env.db,5000);let now=3600000,motion=0;
 env.WORLD63_DUAL_PHASE='isolated-v1';env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:motion});
 for(const who of [a,b])await processWorld(env,who.id,{type:'stride',request:crypto.randomUUID(),run:false});
 env.db.prepare("UPDATE society_receipts SET request_id='national-initial-world.formal.v1',command='initial-national-world',actor='' WHERE version=1").run();
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_VEHICLE_INSTANCE:'new-issues-v1'});env[existingWorld63]=true;
 const origin='https://registered-parking-proof.invalid';
 async function call(who,body,status=200,suffix=''){
  const r=await app.fetch(new Request(origin+'/api/world/society'+suffix,{headers:{origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+who.token},...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env);
  const data=await r.json();assert.equal(r.status,status,JSON.stringify(data.error)+' command='+body?.op);return data
 }
 const model=fleet.findIndex(m=>m[4]==='v-bean'),rent=who=>call(who,{type:'rentCar',model,city:0,price:quoteCar(model).daily,request:crypto.randomUUID()});
 const ar=await rent(a),br=await rent(b),car=ar.me.caravan,other=br.me.caravan;assert.notEqual(car.plate,other.plate);
 const scope=async who=>world63VisualReturnScope(env.XILE_DB,who.id,(await readState(env.XILE_DB)).state.people[who.id]);
 const as=await scope(a),bs=await scope(b);
 const world=expand(region(simulate(0)),0,()=>{}),bay=chooseRegisteredDepotBay(world,{city:0,model}).pickup,p={x:Math.round(bay.x),y:Math.round(bay.y),angle:bay.heading};
 const q={x:Math.round(p.x+8*Math.cos(p.angle)),y:Math.round(p.y+8*Math.sin(p.angle)),angle:p.angle};
 assert.ok(legalRegisteredPark(world,{city:0,model},q));
 const action=(who,sc,c,op,status=200,extra={})=>call(who,{type:'vehicleParking',op,scope:sc,plate:c.plate,purchased:c.purchased,request:crypto.randomUUID(),...extra},status);
 const fresh=async(who,pos)=>{now+=300;motion+=10000;return call(who,{room:'street',...pos,vehicle:true,style:'v-bean',driving:true,parkingDriving:true},200,'/presence')};
 await action(a,as,car,'depart',409);
 await fresh(a,q);await action(a,as,car,'depart',409);
 await fresh(a,p);await action(a,as,car,'depart',409,{x:p.x,y:p.y});
 let dep=await action(a,as,car,'depart');assert.equal(dep.me.caravan.vehicleParking.status,'driving');
 await fresh(a,p);await new Promise(r=>setTimeout(r,180));await fresh(a,q);
 await action(a,as,car,'park',409);
 await new Promise(r=>setTimeout(r,350));await fresh(a,q);
 await action(a,as,car,'park',409,{x:q.x,y:q.y});
 let result=await action(a,as,car,'park');assert.equal(result.me.caravan.vehicleParking.status,'parked');assert.deepEqual(result.me.caravan.vehicleParking.pose,q);assert.equal(result.me.caravan.vehicleParking.revision,2);
 assert.equal(result.me.caravan.plate,car.plate);assert.equal(result.me.caravan.vehicleInstanceId,car.vehicleInstanceId);assert.equal(result.account.deposit,ar.account.deposit);
 const reread=await call(a);assert.deepEqual(reread.me.caravan.vehicleParking.pose,q);assert.deepEqual((await readState(env.XILE_DB)).state.people[a.id].caravan.vehicleParking.pose,q);
 await call(a,{room:'street',...q,vehicle:false,style:'',driving:false},200,'/presence');
 await fresh(b,p);await action(b,bs,other,'depart',409);assert.equal((await call(b)).account.deposit,br.account.deposit);
 console.log('registered parking saved',JSON.stringify({start:p,parked:q,revision:result.me.caravan.vehicleParking.revision,plateSame:true,balanceUnchanged:true,occupiedRejected:true}));
});

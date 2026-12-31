import test from 'node:test';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';
import {sandbox,guest} from '../development/society/preview.mjs';import {processWorld} from '../development/society/worker.mjs';
import {fleet,quoteCar} from '../site/city2d-fleet.js';import {models} from '../site/city2d-vehicles.js';
import {region,simulate} from '../site/city2d-region.js';import {expand} from '../site/city2d-roam.js';
import {chooseRegisteredDepotBay} from '../site/city2d-depot-bays.js';import {clearWaterAdmissionHull,waterHullClear} from '../site/city2d-drive-ground.js';
const file=process.argv[2]||process.env.AUTO_RESCUE_CANDIDATE;
test('signed actual Worker blocks obstructed initial dry-shore victim before hauling, unchanged state',async t=>{
 assert.ok(file);const {default:app}=await import(pathToFileURL(file).href),env=sandbox();t.after(()=>env.db.close());
 const a=await guest(env.db,500000),v=await guest(env.db,500000),city=12;let now=3*3600000,motion=0;
 env.WORLD63_DUAL_PHASE='isolated-v1';env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:motion});
 for(const who of [a,v])await processWorld(env,who.id,{type:'stride',request:crypto.randomUUID(),run:false});
 env.db.prepare("UPDATE society_receipts SET request_id='national-initial-world.formal.v1',command='initial-national-world',actor='' WHERE version=1").run();
 assert.equal(env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.firm',?,'$.role',0) WHERE kind='people' AND entity_id=?").run(city*12+8,a.id).changes,1);
 assert.equal(env.db.prepare("UPDATE society_entities SET body=json_insert(body,'$.staff[#]',?) WHERE kind='firms' AND entity_id=?").run(a.id,String(city*12+8)).changes,1);
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_VEHICLE_INSTANCE:'new-issues-v1',WORLD63_HIGHWAY_TOLL:'authorized-v1'});
 const origin='https://rescue-admission-proof.invalid',api='/api/world/world63/society';
 async function call(who,body,status=200,suffix=''){const r=await app.fetch(new Request(origin+api+suffix,{headers:{origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+who.token},...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env);const data=await r.json();assert.equal(r.status,status,JSON.stringify(data.error)+' '+body?.op);return data}
 const tow=fleet.findIndex(q=>q[4]==='v-tow'),victim=fleet.findIndex(q=>q[4]==='v-bean');
 const tit=await call(a,{type:'rentCar',model:tow,city,price:quoteCar(tow).daily,request:crypto.randomUUID()});const victimTit=await call(v,{type:'rentCar',model:victim,city,price:quoteCar(victim).daily,request:crypto.randomUUID()});
 const w=expand(region(simulate(0)),0,()=>{}),bay=chooseRegisteredDepotBay(w,{city,model:tow}).pickup,pose={x:bay.x,y:bay.y,angle:bay.heading},target={x:bay.x-150,y:bay.y,angle:bay.heading};
 assert.ok(waterHullClear(w,models['v-bean'],target.x,target.y,target.angle));assert.equal(clearWaterAdmissionHull(w,models['v-bean'],target.x,target.y,target.angle),false);
 const incident={stage:'rescue-requested',revision:4,entry:target,pose:target,shoreRecoveredAt:now};
 assert.equal(env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.caravan.condition',78,'$.caravan.waterIncident',json(?)) WHERE kind='people' AND entity_id=?").run(JSON.stringify(incident),v.id).changes,1);
 let board=(await call(a)).vehicleRescueBoard[0],scope=(await call(a)).visualReturnScope;
 async function presence(){await new Promise(r=>setTimeout(r,180));now+=300;motion+=10000;await call(a,{room:'street',...pose,vehicle:true,style:'v-tow',driving:true},200,'/presence')}
 const op=(op,status=200)=>call(a,{type:'vehicleWater',op,scope,plate:victimTit.me.caravan.plate,purchased:victimTit.me.caravan.purchased,revision:board.revision,request:crypto.randomUUID()},status);
 await presence();board=(await op('claimRescue')).vehicleRescueBoard[0];await presence();board=(await op('arriveRescue')).vehicleRescueBoard[0];assert.equal(board.stage,'arrived');
 await presence();const denied=await op('beginHaul',409);assert.match(denied.error,/固定障碍/);
 const final=await call(v),view=await call(a);assert.equal(view.vehicleRescueBoard[0].stage,'arrived');assert.deepEqual(final.me.caravan.waterIncident.pose,target);assert.equal(final.me.caravan.condition,78);assert.equal(final.account.deposit,victimTit.account.deposit);assert.equal(view.account.deposit,tit.account.deposit);
});

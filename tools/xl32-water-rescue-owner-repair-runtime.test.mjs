
import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {sandbox,guest} from '../development/society/preview.mjs';
import sourceApp,{processWorld} from '../development/society/worker.mjs';
import {existingWorld63} from '../development/society/world63-boundary.mjs';
import {world63VisualReturnScope} from '../development/society/world63-visual-return.mjs';
import {readState} from '../development/society/storage.mjs';
import {fleet,quoteCar} from '../site/city2d-fleet.js';
import {models} from '../site/city2d-vehicles.js';
import {chooseRegisteredDepotBay} from '../site/city2d-depot-bays.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {waterHullClear,clearWaterAdmissionHull,waterSweepClear} from '../site/city2d-drive-ground.js';
const candidate=process.env.VEHICLE_RESCUE_REPAIR_CANDIDATE;
test('signed Worker HTTP: actual recovered depot owner uses original repair and return ledger only',async t=>{
 const app=candidate?(await import(pathToFileURL(candidate))).default:sourceApp;
 const env=sandbox();t.after(()=>env.db.close());
 const a=await guest(env.db,500000),b=await guest(env.db,1000),c=await guest(env.db,1000);
 let now=3600000,motion=0;
 env.WORLD63_DUAL_PHASE='isolated-v1';env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:motion});
 for(const who of [a,b,c])await processWorld(env,who.id,{type:'stride',request:crypto.randomUUID(),run:false});
 env.db.prepare("UPDATE society_receipts SET request_id='national-initial-world.formal.v1',command='initial-national-world',actor='' WHERE version=1").run();
 // Isolated role fixture only: assign a real existing transport firm and
 // role, including the firm staffing row. No live employment or account write.
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_VEHICLE_INSTANCE:'new-issues-v1',WORLD63_HIGHWAY_TOLL:'authorized-v1'});
 if(!candidate)env[existingWorld63]=true;
 const origin='https://vehicle-rescue-proof.invalid',endpoint=candidate?'/api/world/world63/society':'/api/world/society';
 const request=()=>crypto.randomUUID();
 async function call(who,body,status=200,suffix=''){
  const r=await app.fetch(new Request(origin+endpoint+suffix,{headers:{origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+who.token},...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env);
  const data=await r.json();assert.equal(r.status,status,JSON.stringify(data.error)+' command='+body?.op);return data;
 }
 const roleScope=async who=>candidate?(await call(who)).visualReturnScope:world63VisualReturnScope(env.XILE_DB,who.id,(await readState(env.XILE_DB)).state.people[who.id]);

 const model=fleet.findIndex(m=>m[4]==='v-bean'),quote=quoteCar(model);
 const owned=await call(a,{type:'registerCar',model,city:0,price:quote.total,request:request()});
 const rental=await call(b,{type:'rentCar',model,city:0,price:quote.daily,request:request()});
 const ordinary=await call(c,{type:'rentCar',model,city:0,price:quote.daily,request:request()});
 const world=expand(region(simulate(0)),0,()=>{}),choice=chooseRegisteredDepotBay(world,{city:0,model});assert.ok(choice.ok);
 const p=choice.pickup,pose={x:p.x,y:p.y,angle:p.heading},depot={key:p.key,city:0,...pose,length:p.length,width:p.width,source:p.source};
 const car=owned.me.caravan,rented=rental.me.caravan;
 // Isolated settled tow fixture at an actual map-validated receiving bay.
 const fixture={stage:'rescue-requested',revision:8,entry:pose,pose,shoreRecoveredAt:now,depotRecoveredAt:now,recoveryDepot:depot};
 for(const who of [a,b])assert.equal(env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.caravan.condition',78,'$.caravan.waterIncident',json(?)) WHERE kind='people' AND entity_id=?").run(JSON.stringify(fixture),who.id).changes,1);
 const presence=(who,pos,vehicle=false,status=200)=>call(who,{room:'street',...pos,vehicle,style:'v-bean',driving:vehicle},status,'/presence');
 const far={...pose,x:pose.x+2000};
 const service=()=>({type:'serviceCar',price:quote.service,plate:car.plate,request:request()});
 await presence(a,far);await call(a,service(),409);
 let current=await call(a);assert.equal(current.me.caravan.condition,78);assert.equal(current.account.deposit,owned.account.deposit);
 await presence(b,far);await call(b,{type:'returnCar',plate:rented.plate,request:request()},409);
 await presence(a,{x:Math.round(p.door.x),y:Math.round(p.door.y),angle:pose.angle});
 const wrongPrice={...service(),price:quote.service-1};await call(a,wrongPrice,409);
 const before=(await readState(env.XILE_DB)).state.firms[7].stock;
 const repaired=await call(a,service());
 assert.equal(repaired.me.caravan.condition,100);assert.equal(repaired.account.deposit,owned.account.deposit-quote.service);
 assert.equal((await readState(env.XILE_DB)).state.firms[7].stock,before-1);
 assert.ok(repaired.me.caravan.waterIncident.recoveryDeparturePending);
 assert.deepEqual(repaired.me.caravan.waterIncident.pose,pose);
 await call(a,service(),409);
 const scope=await roleScope(a);
 const cmd=()=>({type:'vehicleWater',op:'departRecovered',plate:car.plate,purchased:car.purchased,revision:repaired.me.caravan.waterIncident.revision,scope,request:request()});
 await call(a,cmd(),409); // walking actor has not entered the actual vehicle
 await presence(a,pose,true);
 const departed=await call(a,cmd());assert.equal(departed.me.caravan.waterIncident.recoveryDeparturePending,false);
 assert.equal(departed.account.deposit,repaired.account.deposit);
 await presence(b,{x:Math.round(p.door.x),y:Math.round(p.door.y),angle:pose.angle});
 const returned=await call(b,{type:'returnCar',plate:rented.plate,request:request()});
 assert.ok(!returned.me.caravan);assert.equal(returned.account.deposit,rental.account.deposit);
 const old=await call(c,{type:'returnCar',plate:ordinary.me.caravan.plate,request:request()});
 assert.ok(!old.me.caravan);assert.equal(old.account.deposit,ordinary.account.deposit);

});

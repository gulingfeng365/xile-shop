import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from '../development/society/preview.mjs';
import {processWorld} from '../development/society/worker.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
const app=world63OwnerEntry({});
import {existingWorld63} from '../development/society/world63-boundary.mjs';
import {world63VisualReturnScope} from '../development/society/world63-visual-return.mjs';
import {readState} from '../development/society/storage.mjs';
import {readAuthority} from '../development/society/authority-read.mjs';
import {readFormalMotionContext,formalMotionContextAuthority} from '../development/society/world63-pop-formal-local-scene-feed.mjs';
import {initializeFormalPlayerMotion,stepFormalPlayerMotion,formalMotionEncounterAuthority} from '../development/society/world63-formal-motion-encounter.mjs';
import {parkingHeadFence,readParkingFootProof} from '../development/society/world63-parking-foot-proof.mjs';
import {fleet,quoteCar} from '../site/city2d-fleet.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {chooseRegisteredDepotBay} from '../site/city2d-depot-bays.js';
import {legalRegisteredPark,registeredParkingMotion,verifiedParkingResume} from '../development/society/world63-vehicle-parking.mjs';
import {waterIncidentAction} from '../development/society/world63-vehicle-water.mjs';
import {connections,terminals} from '../site/city2d-hubs.js';
import {blockKey} from '../site/city2d-grid.js';
import {metro2Gate} from '../site/city2d-corridors.js';
for(const oldDual of [false,true])test('ordinary real rail arrival '+(oldDual?'old unbound dual-phase ticket':'bound new ticket')+', legitimate station departure foot origin, no manual proof or gate expansion',async t=>{
 const env=sandbox();t.after(()=>env.db.close());const a=await guest(env.db,5000),b=await guest(env.db,5000);let now=3600000,motion=0;
 env.WORLD63_DUAL_PHASE='isolated-v1';env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:motion});
 for(const who of [a,b])await processWorld(env,who.id,{type:'stride',request:crypto.randomUUID(),run:false});
 env.db.prepare("UPDATE society_receipts SET request_id='national-initial-world.formal.v1',command='initial-national-world',actor='' WHERE version=1").run();
 // Explicit disposable local identities only; the real source motion ledger
 // and triggers—not a fake observer response—issue the legitimate proof.
 for(const [who,cid]of [[a,'fixture-a-cid'],[b,'fixture-b-cid']])assert.equal(env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.cid',?,'$.generation',1) WHERE kind='people' AND entity_id=?").run(cid,who.id).changes,1);
 env.db.exec(readFileSync(new URL('../development/society/world63-pop-formal-durable-candidate.sql',import.meta.url),'utf8'));
 env.db.exec(readFileSync(new URL('../development/society/world63-pop-formal-generated-admission-candidate.sql',import.meta.url),'utf8'));
 env.db.exec(readFileSync(new URL('../development/society/world63-c38-formal-allocation-candidate.sql',import.meta.url),'utf8'));
 env.db.exec(readFileSync(new URL('../development/society/world63-formal-motion-encounter-candidate.sql',import.meta.url),'utf8'));
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_VEHICLE_INSTANCE:'new-issues-v1'});env[existingWorld63]=true;
 const origin='https://registered-parking-proof.invalid';
 const call=async(who,body,status=200,suffix='')=>{
  const r=await app.fetch(new Request(origin+'/api/world/world63/society'+suffix,{headers:{origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+who.token},...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env);
  const data=await r.json();assert.equal(r.status,status,JSON.stringify({error:data.error,op:body?.op}));return data
 };
 const model=fleet.findIndex(m=>m[4]==='v-bean'),rent=who=>call(who,{type:'rentCar',model,city:0,price:quoteCar(model).daily,request:crypto.randomUUID()});
 const ar=await rent(a),br=await rent(b),car=ar.me.caravan,other=br.me.caravan;
 const own=async who=>(await readState(env.XILE_DB)).state.people[who.id],scope=async who=>world63VisualReturnScope(env.XILE_DB,who.id,await own(who));
 const as=await scope(a),bs=await scope(b),identity=await own(a),originalTitle=identity.caravan;
 const world=expand(region(simulate(0)),0,()=>{}),bay=chooseRegisteredDepotBay(world,{city:0,model}).pickup,p={x:Math.round(bay.x),y:Math.round(bay.y),angle:bay.heading};

 const action=(who,sc,c,op,status=200,extra={})=>call(who,{type:'vehicleParking',op,scope:sc,plate:c.plate,purchased:c.purchased,request:crypto.randomUUID(),...extra},status);
 const line=connections.find(q=>q.name==='G102'),from='松泽湖站',to='喜乐西站',station=terminals.find(q=>q.name===from),arrivalStation=terminals.find(q=>q.name===to);
 const feed=(who,room,x,y)=>call(who,{room,x,y,vehicle:false,style:'',driving:false},200,'/presence');
 const room='metro-'+blockKey(arrivalStation.i,arrivalStation.j)+':1';
 await feed(b,room,420,499);await action(b,bs,other,'startArrivalFoot',409);
 await feed(a,'metro-'+blockKey(station.i,station.j)+':1',metro2Gate.x,metro2Gate.y);
 const board=await call(a,{type:'railLife',op:'board',line:line.name,from,to,request:crypto.randomUUID()});
 assert.ok(board.me.railJourney.id);
 assert.equal(board.me.railJourney.cid,identity.cid);assert.equal(board.me.railJourney.worldScope,as);
 if(oldDual)assert.equal(env.db.prepare("UPDATE society_entities SET body=json_remove(body,'$.railJourney.cid','$.railJourney.worldScope') WHERE kind='people' AND entity_id=?").run(a.id).changes,1);
 motion=board.me.railJourney.arriveMotion+2000;now+=Math.round(line.seconds*1500)+5000;
 const arrived=await call(a,{type:'railLife',op:'arrive',line:line.name,journey:board.me.railJourney.id,request:crypto.randomUUID()});
 assert.ok(arrived.me.railHistory[0].id);assert.equal(arrived.me.railJourney,undefined);
 await feed(a,room,420,440);await action(a,as,car,'startArrivalFoot',409);
 await feed(a,room,420,499);
 const setHistory=entry=>env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.railHistory[0]',json(?)) WHERE kind='people' AND entity_id=?").run(JSON.stringify(entry),a.id);
 const receipt=arrived.me.railHistory[0],count=()=>env.db.prepare('SELECT count(*) AS n FROM society_receipts WHERE actor=?').get(a.id).n;
 if(!oldDual){
  const originalCount=count();
  for(const extra of [{cid:'not-original-cid'},{cid:null},{worldScope:'a'.repeat(64)},{confirmedMotion:-1}]){
   setHistory({...receipt,...extra});
   await action(a,as,car,'startArrivalFoot',409);
   assert.equal(count(),originalCount);
   assert.equal((await own(a)).caravan.vehicleParking?.footHead,undefined);
  }
  setHistory(receipt);
 }else{assert.equal(Object.hasOwn(receipt,'cid'),false);assert.equal(Object.hasOwn(receipt,'worldScope'),false);}
 const saved=await action(a,as,car,'startArrivalFoot');
 assert.ok(saved.me.caravan.vehicleParking.footHead);const pos=saved.me.caravan.vehicleParking.footHead.position;
 assert.deepEqual(saved.me.caravan.vehicleParking.pose,p);assert.equal(saved.me.balance,arrived.me.balance);
 await action(a,as,car,'startArrivalFoot',409);assert.equal((await own(a)).caravan.vehicleInstanceId,originalTitle.vehicleInstanceId);
 assert.equal(env.WORLD63_FORMAL_ENCOUNTER_ACTIVE,undefined);
 console.log('real rail arrival parking origin',JSON.stringify({pos,parked:p,identity:true,noScopeExpansion:true,rawHistoryRejected:true,wrongDoorRejected:true,oneUse:true}));
});

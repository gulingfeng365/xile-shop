import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {sandbox,guest} from '../development/society/preview.mjs';
import {processWorld} from '../development/society/worker.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {existingWorld63} from '../development/society/world63-boundary.mjs';
import {readState} from '../development/society/storage.mjs';
import {fleet,quoteCar} from '../site/city2d-fleet.js';
import {coreX,coreY,streetRow} from '../site/city2d-grid.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {openMapSnapshot} from '../site/city2d-map-reader.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {liveActor} from '../development/map-versioning/rebuild/official/actor.mjs';
import {createOwnerScene} from '../development/map-versioning/rebuild/owner-scene.mjs';
const app=world63OwnerEntry({}),origin='https://ordinary-native-entry.invalid',
path='../development/map-versioning/rebuild/',read=p=>readFile(new URL(path+'rail-map/'+p,import.meta.url));
const pin=JSON.parse(await read('pin.json')),view=await openMapSnapshot({pin,read,acceptCandidate:true});
assert.equal(pin.manifestDigest,'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27');
const native=nativeProjection(view).streets(expand(region(simulate(0)),0,()=>{}));
const road=[7895509,8349693],next=[7895511,8349693],oldPhysical=[coreX+150,coreY+80],ordinary=[coreX+160,coreY+200],district=view.districtAt(...road);
const area=await view.district(district,pin),ground=streetGround(area,native),anchor=area.blocks().next().value.lots[0];
assert.equal(pedestrianRoadPlace(native.at(...road),...road),'road');assert.equal(ground.lookup(Math.floor(road[0]/840),streetRow(road[1])).changed,false);
assert.equal(ground.clear(road,road,8),false);assert.equal(ground.clear(oldPhysical,oldPhysical,8),false);assert.equal(ground.clear(ordinary,ordinary,8),true);
const active='a'.repeat(64),redirects=new Map([[district,[null,null,null,anchor.id,null,[]]]]);
for(const mode of ['roadside-no-marker','ordinary-native','accepted-coordinate-now-solid','presence-race','role-race','prior-life-at-first-read','firstlife-seen0','handoff-life-race'])test('original ordinary presence first map entry: '+mode,async t=>{
 const env=sandbox();t.after(()=>env.db.close());const user=await guest(env.db,5000);let now=3600000,motion=0;
 env.WORLD63_DUAL_PHASE='isolated-v1';env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:motion});
 await processWorld(env,user.id,{type:'stride',request:crypto.randomUUID(),run:false});
 env.db.prepare("UPDATE society_receipts SET request_id='national-initial-world.formal.v1',command='initial-national-world',actor='' WHERE version=1").run();
 assert.equal(env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.cid','fixture-ordinary-unregistered-cid','$.generation',1) WHERE kind='people' AND entity_id=?").run(user.id).changes,1);
 for(const sql of ['world63-pop-formal-durable-candidate.sql','world63-pop-formal-generated-admission-candidate.sql','world63-c38-formal-allocation-candidate.sql','world63-formal-motion-encounter-candidate.sql'])
  env.db.exec(readFileSync(new URL('../development/society/'+sql,import.meta.url),'utf8'));
 env.db.exec(readFileSync(new URL(path+'official/journeys.sql',import.meta.url),'utf8'));
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_VEHICLE_INSTANCE:'new-issues-v1'});env[existingWorld63]=true;
 const call=async(body,suffix='')=>{
  const r=await app.fetch(new Request(origin+'/api/world/world63/society'+suffix,{headers:{origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+user.token},...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env);
  const d=await r.json();assert.equal(r.status,200,JSON.stringify(d));return d;
 };
 const model=fleet.findIndex(m=>m[4]==='v-bean');
 const rent=await call({type:'rentCar',model,city:0,price:quoteCar(model).daily,request:crypto.randomUUID()});
 assert.ok(rent.me.caravan);assert.equal(rent.me.caravan.vehicleParking,undefined);
 const owner=async()=>(await readState(env.XILE_DB)).state.people[user.id];
 const identity=await owner(),beforeMoney=rent.account.deposit;
 const pos=mode==='ordinary-native'?ordinary:mode==='accepted-coordinate-now-solid'?oldPhysical:road;
 const present=async(p)=>{now+=300;motion+=1000;await call({room:'street',x:p[0],y:p[1],vehicle:false,style:'',driving:false,parkingDriving:false},'/presence');assert.deepEqual(Object.values(env.db.prepare('SELECT x,y,vehicle FROM society_presence WHERE actor=?').get(user.id)),[...p,0])};
 await present(pos);
 if(mode==='prior-life-at-first-read')env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.cid','fixture-new-cid','$.generation',2) WHERE kind='people' AND entity_id=?").run(user.id);
 if(mode==='firstlife-seen0')await call({leave:true},'/presence');
 assert.equal(env.db.prepare('SELECT count(*) n FROM world63_map_journeys_v1').get().n,0);
 assert.equal(env.db.prepare('SELECT count(*) n FROM world63_formal_motion_heads WHERE subject_key=?').get(user.id).n,0);
 const base=liveActor({view,original:native,readClock:async()=>await(await env.WORLD_CLOCK.fetch()).json(),activeRelease:()=>active,redirects});
 let raced=false,opens=0;
 const openActor=async(e,c)=>{
  const a=await base(e,c);opens++;
  if(!raced&&['presence-race','role-race'].includes(mode)){
   const finish=a.finish;
   a.finish=async change=>{
    if(!raced){
     raced=true;
     if(mode==='presence-race')await present(next);
     else env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.cid','fixture-new-cid','$.generation',2) WHERE kind='people' AND entity_id=?").run(user.id);
    }
    return finish(change)
   }
  }
  return a
 };
 const host=createOwnerScene({view,original:native,openActor});
 const get=async()=>{const r=await host(new Request(origin+'/scene/pose',{headers:{'If-Match':'"'+pin.manifestDigest+'"',Origin:origin,'Content-Type':'application/json'}}),env,{user:user.id,pin,action:'pose',bundleDigest:'b'.repeat(64),releaseDigest:active});return {status:r.status,...await r.json()}};
 const first=await get();
 if(mode==='role-race'){
  assert.equal(first.status,409);assert.equal(env.db.prepare('SELECT count(*) n FROM world63_map_journeys_v1').get().n,0);
  assert.ok(raced);return;
 }
 assert.equal(first.status,200,JSON.stringify(first));
 const wanted=mode==='presence-race'?next:pos;
 assert.equal(first.pose.scene,'street');
 if(mode==='prior-life-at-first-read'){assert.notDeepEqual(first.pose.point,pos);assert.notDeepEqual(first.pose.point,ordinary);return}
 assert.deepEqual(first.pose.point,wanted,'retain exact already accepted original coordinate, not a nearer doorway');
 assert.notEqual(first.parkArrivalPending,true);assert.equal(first.journey.pose,null);
 assert.equal(env.db.prepare('SELECT count(*) n FROM world63_map_journeys_v1').get().n,1);
 if(mode==='handoff-life-race'){
  const prior=env.db.prepare('SELECT state_json FROM world63_map_journeys_v1').get().state_json;
  env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.cid','fixture-handoff-new-cid','$.generation',2) WHERE kind='people' AND entity_id=?").run(user.id);
  const r=await host(new Request(origin+'/scene/pose',{method:'POST',headers:{'If-Match':'"'+pin.manifestDigest+'"',Origin:origin,'Content-Type':'application/json','X-Map-Local-Life':first.ordinaryLocalLife},body:JSON.stringify({pin,action:'handoff',seq:first.pose.seq,points:[]})}),env,{user:user.id,pin,action:'pose',bundleDigest:'b'.repeat(64),releaseDigest:active});
  assert.equal(r.status,409);assert.equal((await r.json()).reason,'actor-life-changed');
  assert.equal(env.db.prepare('SELECT count(*) n FROM world63_map_journeys_v1').get().n,1);
  assert.equal(env.db.prepare('SELECT state_json FROM world63_map_journeys_v1').get().state_json,prior);return;
 }
 if(mode==='presence-race')assert.equal(opens,2,'one known not-committed same-life reread');
 // Once this original map owner has durable ground, old presence cannot
 // subsequently overwrite its verified coordinates or create a new receipt.
 await present([ordinary[0]+2,ordinary[1]]);
 const cold=await get();assert.equal(cold.status,200);assert.deepEqual(cold.pose,first.pose);
 if(mode==='roadside-no-marker'){
  // Persist the next ordinary legal step from the actual confirmed road
  // contact, then cold-read again. No vehicle receipt is invented.
  await present(wanted);now+=1500;motion+=1000;
  const r=await host(new Request(origin+'/scene/pose',{method:'POST',headers:{'If-Match':'"'+pin.manifestDigest+'"',Origin:origin,'Content-Type':'application/json','X-Map-Local-Life':cold.ordinaryLocalLife},body:JSON.stringify({pin,action:'move',seq:cold.pose.seq,points:[next]})}),env,{user:user.id,pin,action:'pose',bundleDigest:'b'.repeat(64),releaseDigest:active});
  const d=await r.json();assert.equal(r.status,200,JSON.stringify(d));assert.deepEqual(d.pose.point,next);
  const again=await get();assert.deepEqual(again.pose.point,next);assert.equal(again.pose.seq,cold.pose.seq+1);
 }
 const snap=await call(null);assert.equal(snap.account.deposit,beforeMoney);
 const who=await owner();assert.equal(who.caravan.vehicleInstanceId,identity.caravan.vehicleInstanceId);
 assert.equal(who.caravan.vehicleParking,undefined);
 assert.equal(env.db.prepare('SELECT count(*) n FROM world63_formal_motion_heads WHERE subject_key=?').get(user.id).n,0);
 console.info({mode,first:wanted,cold:cold.pose.point,seq:cold.pose.seq,formalMotion:0});
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {sandbox,guest} from '../development/society/preview.mjs';
import {processWorld} from '../development/society/worker.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {existingWorld63} from '../development/society/world63-boundary.mjs';
import {readState} from '../development/society/storage.mjs';
import {fleet,quoteCar} from '../site/city2d-fleet.js';
import {models} from '../site/city2d-vehicles.js';
import {pickupDoorPoint,clearDriveHull} from '../site/city2d-drive-ground.js';
import {blocker} from '../site/city2d-geometry.js';
import {chooseRegisteredDepotBay} from '../site/city2d-depot-bays.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {openMapSnapshot} from '../site/city2d-map-reader.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
const {chromium}=createRequire('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json')('playwright');
import {liveActor} from '../development/map-versioning/rebuild/official/actor.mjs';
import {createOwnerScene} from '../development/map-versioning/rebuild/owner-scene.mjs';
import {installRegisteredParkMap} from '../development/map-versioning/rebuild/official/registered-park-handoff.mjs';
const app=world63OwnerEntry({}),origin='https://ordinary-native-alight.invalid',
path='../development/map-versioning/rebuild/',read=p=>readFile(new URL(path+'rail-map/'+p,import.meta.url));
const pin=JSON.parse(await read('pin.json')),view=await openMapSnapshot({pin,read,acceptCandidate:true});
assert.equal(pin.manifestDigest,'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27');
const oldWorld=expand(region(simulate(0)),0,()=>{}),world=nativeProjection(view).streets(oldWorld);
const model=fleet.findIndex(m=>m[4]==='v-bean'),shape=models[fleet[model][4]],
bay=chooseRegisteredDepotBay(oldWorld,{city:0,model}).pickup;
const startPoint=[bay.door.x,bay.door.y],carPoint=[bay.x-80,bay.y],angle=bay.heading;
const district=view.districtAt(...carPoint),area=await view.district(district,pin),ground=streetGround(area,world);
const anchor=area.blocks().next().value.lots[0];
assert.equal(angle,0);
assert.ok(ground.clear(startPoint,startPoint,8));assert.ok(clearDriveHull(world,shape,...carPoint,angle));
const actualSide=[carPoint[0],carPoint[1]+36],nextPoint=[actualSide[0]-2,actualSide[1]];
assert.ok(!blocker('street',...actualSide,world,true));
assert.ok(ground.clear(actualSide,actualSide,8));assert.ok(ground.clear(actualSide,nextPoint,8));
assert.notDeepEqual(actualSide,startPoint);
for(let dx=0;dx>=-80;dx-=2)assert.ok(clearDriveHull(world,shape,bay.x+dx,bay.y,angle));
const active='a'.repeat(64),redirects=new Map([[district,[null,null,null,anchor.id,null,[]]]]);
const binding={pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest};
async function start(t,mode){
 const env=sandbox();t.after(()=>env.db.close());
 // Actual SQLite ordered transaction with the Workers D1 result envelope.
 const db=env.db,stmt=(q,args=[])=>({q,args,bind:(...a)=>stmt(q,a),first:()=>db.prepare(q).get(...args)??null,all:()=>({results:db.prepare(q).all(...args)}),run:()=>db.prepare(q).run(...args)});
 env.XILE_DB={prepare:q=>stmt(q),batch(stmts){db.exec('BEGIN IMMEDIATE');try{const out=stmts.map(s=>/RETURNING\b/i.test(s.q)?{success:true,results:db.prepare(s.q).all(...s.args)}:{success:true,meta:db.prepare(s.q).run(...s.args),results:[]});db.exec('COMMIT');return out}catch(e){db.exec('ROLLBACK');throw e}}};
 const user=await guest(env.db,5000);let now=3600000,motion=0;
 env.WORLD63_DUAL_PHASE='isolated-v1';env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:motion});
 await processWorld(env,user.id,{type:'stride',request:crypto.randomUUID(),run:false});
 env.db.prepare("UPDATE society_receipts SET request_id='national-initial-world.formal.v1',command='initial-national-world',actor='' WHERE version=1").run();
 assert.equal(env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.cid','independent-local-driver-life','$.generation',1) WHERE kind='people' AND entity_id=?").run(user.id).changes,1);
 for(const sql of ['world63-pop-formal-durable-candidate.sql','world63-pop-formal-generated-admission-candidate.sql','world63-c38-formal-allocation-candidate.sql','world63-formal-motion-encounter-candidate.sql'])env.db.exec(readFileSync(new URL('../development/society/'+sql,import.meta.url),'utf8'));
 env.db.exec(readFileSync(new URL(path+'official/journeys.sql',import.meta.url),'utf8'));
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_VEHICLE_INSTANCE:'new-issues-v1'});env[existingWorld63]=true;
 const call=async(body,suffix='')=>{
  const r=await app.fetch(new Request(origin+'/api/world/world63/society'+suffix,{headers:{origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+user.token},...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env);
  const data=await r.json();assert.equal(r.status,200,JSON.stringify(data.error));return data;
 };
 const advance=(ms=1000)=>{now+=300;motion+=ms};
 const rent=await call({type:'rentCar',model,city:0,price:quoteCar(model).daily,request:crypto.randomUUID()});assert.ok(rent.me.caravan);assert.equal(rent.me.caravan.vehicleParking,undefined);
 const fresh=async(p,isCar=false,extras={})=>{advance();const q=await call({room:'street',x:p[0],y:p[1],vehicle:isCar,angle,style:isCar?'v-bean':'',driving:isCar,parkingDriving:isCar,...extras},'/presence');assert.ok(q);assert.deepEqual(Object.values(env.db.prepare('SELECT x,y,vehicle FROM society_presence WHERE actor=?').get(user.id)),[...p,isCar?1:0]);return q};
 await fresh(startPoint);
 const before=await call(null);
 const actor=liveActor({view,original:world,readClock:async()=>await(await env.WORLD_CLOCK.fetch()).json(),activeRelease:()=>active,redirects});
 const host=createOwnerScene({view,original:world,openActor:actor});
 const owner=async(body=null,headers={})=>{
  const h=new Headers({'If-Match':'"'+pin.manifestDigest+'"',Origin:origin,'Content-Type':'application/json'});for(const [k,v]of new Headers(headers))h.set(k,v);
  const r=await host(new Request(origin+'/scene/pose',{headers:h,...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env,{user:user.id,pin,action:'pose',bundleDigest:'b'.repeat(64),releaseDigest:active});
  return {status:r.status,...await r.json()};
 };
 const initial=await owner();assert.deepEqual(initial.pose.point,startPoint);
 installRegisteredParkMap(env.XILE_DB,async(e,uid)=>(await actor(e,{user:uid,pin,bundleDigest:'b'.repeat(64),releaseDigest:active,action:'pose'})).parkingCheckpoint());
 const own=()=>readState(env.XILE_DB).then(r=>r.state.people[user.id]);
 assert.equal(env.db.prepare('SELECT count(*) n FROM world63_formal_motion_heads WHERE subject_key=?').get(user.id).n,0);
 let count={get:0,post:0,allNative:0};let tail=null;
 return {env,user,own,owner,call,before,advance,initial,count,mode,
  drive:async()=>{for(let dx=0;dx>=-80;dx-=2){await fresh([bay.x+dx,bay.y],true);count.allNative++}return carPoint},
  alight:async()=>{if(!tail){tail=await fresh(actualSide,false);count.allNative++;}return actualSide},
  next:async p=>fresh(p,false),fresh
 }
}

const proof=(f)=>JSON.parse(f.env.db.prepare('SELECT detail FROM society_outfits WHERE actor=?').get(f.user.id)?.detail??'{}');
for(const mode of ['real-normal','remote-start','changed-role','newer-owner','foreign-driver-payload','expiry','wrong-side'])test('native ordinary position only: '+mode,async t=>{
 const f=await start(t,mode);
 const initial=f.initial.pose;
 if(mode==='remote-start'){
  await f.fresh(carPoint,true);assert.equal(proof(f).nativePositionDrive,undefined);
  await f.alight();assert.deepEqual((await f.owner()).pose,initial);return;
 }
 if(mode==='foreign-driver-payload'){
  await f.fresh(carPoint,true,{nativePositionDrive:{v:1,seq:initial.seq}});
  assert.equal(proof(f).nativePositionDrive,undefined);await f.alight();assert.deepEqual((await f.owner()).pose,initial);return;
 }
 await f.drive();
 const observed=proof(f).nativePositionDrive;
 console.info('native observation',mode,observed?{seq:observed.seq,pose:observed.pose}:null);
 assert.ok(observed,'existing original normal drive should generate real private continuity witness');
 assert.deepEqual(observed.pose,carPoint);
 if(mode==='changed-role'){
  f.env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.cid','independent-second-life','$.generation',2) WHERE kind='people' AND entity_id=?").run(f.user.id);
  await f.alight();assert.equal(proof(f).nativePositionArrival,undefined);
  assert.equal(f.env.db.prepare('SELECT count(*) n FROM world63_map_journeys_v1 WHERE state_json LIKE ?').get('%'+actualSide[0]+','+actualSide[1]+'%').n,0);return;
 }
 if(mode==='newer-owner'){
  // The independently verified original owner may move only under its
  // usual rules. Switch raw presence to foot at the previous actual ground,
  // then a genuine distinct map step, and replay the old private observation;
  // its old map head must not override the already accepted one.
  await f.fresh(startPoint,false);
  f.advance(3000);const next=[startPoint[0]+2,startPoint[1]];
  const res=await f.owner({pin,action:'move',seq:initial.seq,points:[next]});
  assert.equal(res.status,200);assert.deepEqual(res.pose.point,next);
  await f.fresh(actualSide,false);assert.deepEqual((await f.owner()).pose.point,next);return;
 }
 if(mode==='expiry'){
  f.env.db.prepare('UPDATE society_presence SET seen=seen-6000 WHERE actor=?').run(f.user.id);
  await f.alight();assert.deepEqual((await f.owner()).pose,initial);return;
 }
 if(mode==='wrong-side'){
  const wrong=[carPoint[0]+700,carPoint[1]+700];await f.fresh(wrong,false,{nativeArrivalFoot:wrong});assert.deepEqual((await f.owner()).pose,initial);return;
 }
 const first=await f.alight(),saved=(await f.owner()).pose;
 console.info('native true alight',first,saved.point,saved.seq,proof(f).nativePositionArrival);
 assert.deepEqual(saved.point,actualSide);assert.equal(saved.seq,initial.seq+1);
 assert.equal((await f.own()).caravan.vehicleParking,undefined);
 assert.equal((await f.own()).caravan.plate,f.before.me.caravan.plate);
 assert.equal((await f.own()).money,f.before.me.money);
 assert.equal(f.env.db.prepare('SELECT count(*) n FROM world63_formal_motion_heads WHERE subject_key=?').get(f.user.id).n,0);
 f.advance(3000);const step=await f.owner({pin,action:'move',seq:saved.seq,points:[nextPoint]});
 assert.equal(step.status,200);assert.equal(step.ok,true);assert.deepEqual(step.pose.point,nextPoint);
 assert.deepEqual((await f.owner()).pose.point,nextPoint);
 await f.fresh(nextPoint,false);assert.deepEqual((await f.owner()).pose.point,nextPoint);
});

import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFileSync} from 'node:fs';import {readFile} from 'node:fs/promises';import {createHash} from 'node:crypto';import {join} from 'node:path';
import {createRebuildWorld} from '../../site/city2d-rebuild-world.js';
import {openMapSnapshot} from '../../site/city2d-map-reader.js';
import {region,simulate} from '../../site/city2d-region.js';import {expand} from '../../site/city2d-roam.js';import {pedestrianRoadPlace} from '../../site/city2d-streets.js';import {models} from '../../site/city2d-vehicles.js';import {clearDriveHull,sweptDriveGround} from '../../site/city2d-drive-ground.js';
import {liveActor} from '../map-versioning/rebuild/official/actor.mjs';
import {createOwnerScene} from '../map-versioning/rebuild/owner-scene.mjs';
import {createRegisteredParkingRegionCAS} from './world63-registered-presence-cas.mjs';
import {registeredParkingMotion} from './world63-vehicle-parking.mjs';
import {collisionDurabilityLoss} from '../../site/city2d-vehicle-durability.js';
import {civilRoadContactSourceAuthority as A,createCivilRoadContactSource} from './world63-civil-contact-source-candidate.mjs';
const MAP=process.env.XILE_VERIFIED_GROUND_MAP,sha=b=>createHash('sha256').update(b).digest('hex');
const schema=JSON.parse(readFileSync(new URL('./fixtures/world63-regional-r850-native-schema.json',import.meta.url),'utf8')),core=readFileSync(new URL('./fixtures/r860-registered-original-region-core.sql',import.meta.url),'utf8'),parkFence=readFileSync(new URL('./fixtures/r860-registered-original-parked-fence.sql',import.meta.url),'utf8');
const point=[7888790,8452278],a={x:7888850,y:8452278,angle:Math.PI},b={x:7888825,y:8452278,angle:Math.PI};
const door='xlb-yd-xl-xlc-main-0001-12u0',district='YD-XL-XLC-YX',driverUid='isolated-d',victimUid='isolated-v',release='a'.repeat(64),bundle='b'.repeat(64),epochId='national-initial-world.formal.v1',epochAt=1802479753842,worldMs=1805046630409,clockRevision=1;
const url='https://city.invalid';
function d1adapter(db){const stmt=(q,args=[])=>({q,args,bind:(...a)=>stmt(q,a),first:async()=>db.prepare(q).get(...args)??null,all:async()=>({results:db.prepare(q).all(...args)}),run:async()=>({success:true,meta:db.prepare(q).run(...args),results:[]})});return {prepare:q=>stmt(q),async batch(stmts){db.exec('BEGIN IMMEDIATE');try{const out=stmts.map(s=>/RETURNING\b/i.test(s.q)?{success:true,results:db.prepare(s.q).all(...s.args)}:{success:true,meta:db.prepare(s.q).run(...s.args),results:[]});db.exec('COMMIT');return out}catch(err){db.exec('ROLLBACK');throw err}}}}
async function setup(){
 const manifestBytes=readFileSync(join(MAP,'manifest.json')),pin=JSON.parse(readFileSync(join(MAP,'pin.json')));assert.equal(sha(manifestBytes),'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27');assert.equal(sha(manifestBytes),pin.manifestDigest);
 const view=await openMapSnapshot({pin,read:path=>readFile(join(MAP,path)),limit:3,acceptCandidate:true});
 const lot=await view.locate(door,pin);assert.deepEqual(lot.point,[7888668,8452408]);assert.deepEqual(lot.sidewalk,[7888704,8452408]);
 const map=createRebuildWorld({pin:()=>pin,view:()=>view,district:async id=>view.district(id,pin),subscribe(){}});
 const original=expand(region(simulate(0)),0,()=>{}),world=map.install(original,()=>{});world.ground=()=>map.ground();await map.ensure(...lot.sidewalk);
 assert.equal(pedestrianRoadPlace(world.at(...point),...point),'road');
 assert.ok(world.ground().clear(lot.point,lot.sidewalk,8)&&world.ground().clear(lot.sidewalk,point,8));
 assert.ok(clearDriveHull(world,models.sedan,a.x,a.y,a.angle)&&sweptDriveGround({...a,heading:a.angle},{...b,heading:b.angle},(x,y,h)=>clearDriveHull(world,models.sedan,x,y,h)));
 const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');for(const type of ['table','index','trigger'])for(const row of schema.rows.filter(x=>x.type===type))db.exec(row.sql);db.exec(core);db.exec(parkFence);db.exec(readFileSync(new URL('../map-versioning/rebuild/official/journeys.sql',import.meta.url),'utf8'));const d1=d1adapter(db),env={XILE_DB:d1};
 const piece=(key,durability,max=30)=>({key,durability,max}),driver={cid:'isolated-cid-d',generation:1,health:100,wallet:77,
  caravan:{vehicleInstanceId:'isolated-vehicle',plate:'fixture-00001',purchased:worldMs-100000,model:0,city:0,condition:93,insuredUntil:worldMs+60000,vehicleParking:{revision:5,status:'driving',at:worldMs-1000,pose:a}}};
 const victim={cid:'isolated-cid-v',generation:1,health:98,wallet:5,vitals:{natural:15,armor:{head:piece('head',27),torso:piece('torso',5),legs:piece('legs',10)},protection:{...piece('legacy-head',11),slot:'head'},riotShield:piece('held',17)}};
 for(const uid of [driverUid,victimUid])db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').run(uid,uid,'fixture','fixture',0,'2000-01-01');
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epochId,'initial-national-world',0,1,epochAt);
 const worldBody=JSON.stringify({format:2,now:worldMs-60000,tick:0,districts:[]});
 db.prepare('INSERT INTO society_world VALUES(?,?,?)').run(1,1,worldBody);
 for(const [uid,p] of [[driverUid,driver],[victimUid,victim]])db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('people',uid,1,JSON.stringify(p));
 // The two test identities and original registered driving title are explicitly isolated.
 // Nothing below relies on an external account or any production database.
 let motionMs=1000,now=worldMs-50000;
 const clock=()=>({protocol:'world63-dual-phase-v1',motionMs,worldMs:now,revision:clockRevision,rate:50,paused:false});
 const raw=(p,stamp)=>db.prepare("INSERT INTO society_presence VALUES(?,?,?,?,?,?,?) ON CONFLICT(actor) DO UPDATE SET room=excluded.room,x=excluded.x,y=excluded.y,vehicle=excluded.vehicle,seen=excluded.seen").run(victimUid,'victim-alias','street',Math.round(p[0]),Math.round(p[1]),0,stamp);
 raw(lot.point,Date.now());
 const redirects=new Map([[district,[null,null,null,door,null,[]]]]);
 const open=liveActor({view,original,readClock:async()=>clock(),activeRelease:()=>release,redirects,onJourneyHold:code=>{throw Error(code)}});
 let accepted=null,source=null,currentRequest=null,footHandle=null;
 const traceOpen=async(env,context)=>{
  const o=await open(env,context),finish=o.finish;
  if(source&&currentRequest&&context.ordinaryFootCandidate===true){footHandle=source.wrapAcceptedFootOwner(o,currentRequest,A);assert.ok(footHandle);return footHandle.owner;}
  return {...o,async finish(change){const ok=await finish(change);if(ok===true&&change.ordinaryFoot)accepted={tick:change.tick,ordinaryFoot:true,committed:true,actorScope:change.scope,pose:change.record.ground.pose};return ok}}
 };
 const bind={user:victimUid,action:'pose',pin,releaseDigest:release,bundleDigest:bundle};
 async function req(body=null){
  currentRequest=body;
  const owner=createOwnerScene({view,original,openActor:traceOpen});
  const r=await owner(new Request(url+'/world63-map/'+pin.revision+'/scene/pose',{method:body?'POST':'GET',headers:{'If-Match':'"'+pin.manifestDigest+'"',Origin:url,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}),env,bind);
  const result=await r.json();assert.equal(r.status,200,JSON.stringify(result));assert.ok(result.ok,JSON.stringify(result));return result
 }
 // The existing ordinary signed owner actually creates the initial position,
 // traverses the real entrance and then accepts a single stationary road
 // step in the same synthetic synchronized frame as the registered car.
 let initial=await req();assert.ok(initial.pose&&initial.pose.scene==='street');
 now=worldMs;motionMs=2000;
 const walk=await req({pin,seq:initial.pose.seq,action:'move',points:[lot.sidewalk,point]});
 assert.deepEqual(walk.pose.point,point);assert.ok(accepted?.committed);
 const cas=createRegisteredParkingRegionCAS();
 const ownerBefore=await open(env,bind);assert.ok(ownerBefore.parkingCheckpoint());
 const beforeReal=Date.now()-200,afterReal=beforeReal+200;
 let frame={source:'internal-synchronized-ordinary-motion-frame-v1',epochId,epochAt,worldVersion:1,topologyHash:pin.manifestDigest,releaseDigest:release,rate:50,paused:false,clockRevision,realMs:beforeReal,motionMs:2000,worldMs};
 raw(point,beforeReal);
 const first=registeredParkingMotion(driver.caravan,driver,null,{...a,room:'street',vehicle:true,driving:true,style:'sedan',seen:beforeReal,worldMs},world);assert.ok(first);
 const writeMotion=async m=>cas.write(d1,driverUid,await d1.prepare(cas.snapshotSelect).bind(driverUid).first(),{room:'street',x:m.pose.x,y:m.pose.y,vehicle:1,seen:m.seen},{style:'sedan',angle:m.pose.angle,registeredMotion:m},'driver-alias');
 await writeMotion(first);
 source=createCivilRoadContactSource({db:d1,world,pin,activeRelease:()=>release,readFrame:async()=>frame,admitPair:async(d,v)=>d===driverUid&&v===victimUid});
 const before=await source.capture(driverUid,ownerBefore,A);assert.ok(before,'actual previous signed private foot head and actual registered motion mark');
 motionMs=2200;now=worldMs+10000;frame={...frame,motionMs,worldMs:now,realMs:afterReal};
 const footRequest={pin,seq:walk.pose.seq,action:'move',points:[point]};
 const response=await req(footRequest);assert.ok(footHandle?.evidence());assert.deepEqual(response.pose.point,point);raw(point,afterReal);
 const next=registeredParkingMotion(driver.caravan,driver,first,{...b,room:'street',vehicle:true,driving:true,style:'sedan',seen:afterReal,worldMs:now},world);assert.ok(next&&next!==first);await writeMotion(next);
 const ownerAfter=await open(env,bind),after=await source.capture(driverUid,ownerAfter,A);assert.ok(after,'actual committed next registered and original signed foot owner samples');
 const authorization=footHandle.evidence();
 const inspect=()=>Object.fromEntries(['society_entities','society_presence','society_outfits','society_world','society_receipts','world63_map_journeys_v1'].map(n=>[n,db.prepare('SELECT * FROM '+n).all()]));
 return {db,d1,source,before,after,authorization,frame,inspect,driver,victim,worldBody}
}
test('original signed ordinary-foot owner and original registered-car owner agree on actual civilian contact, one zero-delta original society receipt and atomic injury and car condition',{skip:!MAP,timeout:60000},async t=>{
 const f=await setup();t.after(()=>f.db.close());
 const base=JSON.stringify(f.inspect());
 assert.equal((await f.source.prepare(f.before,f.after,{...f.authorization,committed:false},A)).reason,'ordinary-foot-action-unverified');
 assert.equal((await f.source.prepare(f.before,f.after,{...f.authorization,request:{action:'move',points:[[point[0]+1,point[1]],point]}},A)).reason,'ordinary-foot-action-unverified');
 assert.equal((await f.source.prepare(f.before,f.after,f.authorization,Symbol('external'))).reason,'owner-required');
 assert.equal(JSON.stringify(f.inspect()),base);
 const plan=await f.source.prepare(f.before,f.after,f.authorization,A);
 assert.ok(plan.ok,JSON.stringify(plan));assert.equal(plan.writes,0);
 assert.equal(plan.vehicleConditionLoss,Math.ceil(collisionDurabilityLoss(125)));
 const batch=await f.source.buildCommit(plan,A);assert.ok(batch);
 const outcome=await f.d1.batch(batch);assert.ok(outcome.every(x=>x.success===true));
 const person=uid=>JSON.parse(f.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(uid).body);
 const d=person(driverUid),v=person(victimUid);
 assert.equal(d.caravan.condition,93-Math.ceil(collisionDurabilityLoss(125)));assert.deepEqual(d.caravan.vehicleParking,f.driver.caravan.vehicleParking);assert.equal(d.wallet,77);assert.equal(v.wallet,5);
 assert.equal(v.health,91);assert.equal(v.vitals.natural,0);assert.equal(v.vitals.armor.torso.durability,0);assert.deepEqual(v.vitals.armor.head,f.victim.vitals.armor.head);assert.deepEqual(v.vitals.armor.legs,f.victim.vitals.armor.legs);assert.equal(v.deceased,undefined);
 assert.equal(f.db.prepare('SELECT version FROM society_world').get().version,2);assert.equal(f.db.prepare('SELECT body FROM society_world').get().body,f.worldBody);
 assert.equal(f.db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=? AND request_id=? AND delta=0').get(driverUid,'civil-contact:'+plan.eventId).n,1);
 const saved=JSON.stringify(f.inspect());await assert.rejects(()=>f.d1.batch(batch),/society_conflict|UNIQUE/);assert.equal(JSON.stringify(f.inspect()),saved);
 console.log(JSON.stringify({source:'isolated actual original motion owners + current signed physical road + original society_guard',road:point,driver:[a,b],footPath:[point,point],sameMotionMs:200,noBlood:true,vehicle:[93,d.caravan.condition],victimHealth:[98,v.health],natural:[15,v.vitals.natural],torso:[5,v.vitals.armor.torso.durability],worldTimeNotSettled:true,receipts:1,replayWrites:0,formalProductionWrites:0}));
});


// Atomic owner-source invalidation is tested against the same original
// schema and actual accepted movement; no fixture damage or extra events
// are inserted while the candidate is being generated.
test('stale exact actor, original journey, and old registered-car marker abort every original write',{skip:!MAP,timeout:60000},async t=>{
 for(const stale of ['driver','victim','journey','registered-marker']){
  const f=await setup();try{
   const plan=await f.source.prepare(f.before,f.after,f.authorization,A);assert.ok(plan.ok,JSON.stringify(plan));
   const batch=await f.source.buildCommit(plan,A);assert.ok(batch);
   if(stale==='driver')f.db.prepare("UPDATE society_entities SET body=json_set(body,'$.caravan.condition',92) WHERE kind='people' AND entity_id=?").run(driverUid);
   if(stale==='victim')f.db.prepare("UPDATE society_entities SET body=json_set(body,'$.generation',2) WHERE kind='people' AND entity_id=?").run(victimUid);
   if(stale==='journey')f.db.prepare("UPDATE world63_map_journeys_v1 SET seq=seq+1").run();
   if(stale==='registered-marker')f.db.prepare("UPDATE society_outfits SET detail=json_set(detail,'$.registeredMotion.seen',json_extract(detail,'$.registeredMotion.seen')+1) WHERE actor=?").run(driverUid);
   const before=JSON.stringify(f.inspect());
   const real=f.db.prepare("SELECT CAST(unixepoch('subsec')*1000 AS INTEGER) ms").get().ms;assert.ok(real>=f.frame.realMs&&real<=f.frame.realMs+2000,'not an expiry-based negative');
   await assert.rejects(()=>f.d1.batch(batch),/society_conflict/);
   assert.equal(JSON.stringify(f.inspect()),before,stale);
  }finally{f.db.close()}
 }
});

test('cloned, denied or incorrect source receipts and expired synchronized frame cannot issue original writes',{skip:!MAP,timeout:60000},async t=>{
 const f=await setup();t.after(()=>f.db.close());
 const base=JSON.stringify(f.inspect());
 assert.equal((await f.source.prepare({...f.before},f.after,f.authorization,A)).reason,'original-owner-source-required');
 assert.equal((await f.source.prepare(f.before,f.after,{...f.authorization,actorScope:'other'},A)).reason,'ordinary-foot-action-unverified');
 assert.equal((await f.source.prepare(f.before,f.after,{...f.authorization,tick:{motionMs:1}},A)).reason,'ordinary-foot-action-unverified');
 assert.equal((await f.source.prepare(f.before,f.after,{...f.authorization,response:{pose:{point:[point[0]+1,point[1]]}}},A)).reason,'ordinary-foot-action-unverified');
 const plan=await f.source.prepare(f.before,f.after,f.authorization,A);assert.ok(plan.ok);
 const batch=await f.source.buildCommit(plan,A);assert.ok(batch);
 await new Promise(r=>setTimeout(r,2100));
 await assert.rejects(()=>f.d1.batch(batch),/society_conflict/);assert.equal(JSON.stringify(f.inspect()),base);
});

// An overlapping original regional authority lease, issued by the
// original table/trigger schema after the two accepted owner samples,
// must cause the old atomic batch to fail instead of mutating its region.
test('existing active regional lease remains exclusive to its original owner',{skip:!MAP,timeout:60000},async t=>{
 const f=await setup();t.after(()=>f.db.close());
 const plan=await f.source.prepare(f.before,f.after,f.authorization,A);assert.ok(plan.ok);
 const batch=await f.source.buildCommit(plan,A);assert.ok(batch);
 const db=f.db,epAt=epochAt,ep=epochId,top=f.frame.topologyHash,worldNow=JSON.parse(f.worldBody).now,nowReal=Date.now();
 const from=nowReal-100,through=nowReal,cell='isolated-contact-cell',categories=['formal-motion','ordinary-street','private-commercial-moving','public-transit','registered-parked','closures-signals'];
 const bounds=[point[0]-300,point[0]+300,point[1]-300,point[1]+300],sum='c'.repeat(64);
 for(const category of categories)db.prepare('INSERT INTO world63_region_source_watermark_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(ep,epAt,cell,category,'fixture-original-owner',1,'fixture-'+category,sum,1,...bounds,0,top,1,worldNow,1,from,through,2000,2100);
 const sources=categories.map(category=>({complete:true,category,sourceOwner:'fixture-original-owner',sourceRevision:1,receiptId:'fixture-'+category,sourceDigest:sum}));
 db.prepare('INSERT INTO world63_region_frame_event_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(ep,epAt,cell,0,top,...bounds,1,worldNow,1,from,through,2000,2100,0,1,'d'.repeat(64),JSON.stringify({sources}));
 const claim={epochId:ep,epochAt:epAt,worldVersion:1,worldMs:worldNow,clockRevision:1,topologyHash:top,city:0,fromRealMs:from,throughRealMs:through};
 db.prepare('INSERT INTO world63_region_lease_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?)').run('isolated-lease',ep,epAt,'e'.repeat(64),'f'.repeat(64),JSON.stringify(claim),JSON.stringify([[cell,1,'d'.repeat(64)]]),JSON.stringify(bounds),'1'.repeat(64),nowReal,nowReal+1900);
 const before=JSON.stringify(f.inspect());const real=db.prepare("SELECT CAST(unixepoch('subsec')*1000 AS INTEGER) ms").get().ms;assert.ok(real>=f.frame.realMs&&real<=f.frame.realMs+2000,'not an expiry-based negative');
 await assert.rejects(()=>f.d1.batch(batch),/society_conflict/);assert.equal(JSON.stringify(f.inspect()),before);
});


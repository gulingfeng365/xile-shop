import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {sandbox} from './preview.mjs';
import {create} from './model.mjs';
import {writeState} from './storage.mjs';
import {readFormalSceneTopology,formalMotionContextAuthority} from './world63-pop-formal-local-scene-feed.mjs';
import {formalDistrictAtScene} from './world63-pop-formal-local-scene.mjs';
import {chooseRegisteredDepotBay,freightApron} from '../../site/city2d-depot-bays.js';
import societyOwner from './worker.mjs';
import {resolveGeneratedPopulation,populationIndexInfo} from './world63-pop-generated-index.mjs';
import {formalPopDurableAuthority,formalPopAdmissionProofDescriptor,formalPopEventProofDescriptor,materializeFormalPopMember,appendFormalPopEvent} from './world63-pop-formal-durable.mjs';
import {openGameDrivingExam,gameDrivingExamAuthority,gameDrivingExamSchema,gameDrivingExamMode,gameDrivingExamPath} from './world63-game-driving-exam.mjs';
import {existingWorld63} from './world63-boundary.mjs';
import {sweptDriveGround,clearDriveHull} from '../../site/city2d-drive-ground.js';
import {fleet,fleetPlate} from '../../site/city2d-fleet.js';
import {models} from '../../site/city2d-vehicles.js';
import {world63VisualReturnScope} from './world63-visual-return.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),day=86400000;
test('actual authenticated registered driving checkpoints persist and complete the separate in-game exam',async t=>{
 const e=sandbox(),{db,XILE_DB:store}=e;
 t.after(()=>db.close());
 const epochId='national-initial-world.formal.v2',epochAt=1800000000000,originalMs=1810000000000,worldVersion=2;
 const state=create(originalMs);
 await store.batch(writeState(store,state,1));
 await store.batch([store.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('',epochId,'initial-national-world',0,2,epochAt),...writeState(store,state,2)]);
 for(const name of ['pop-formal-durable','formal-motion-encounter'])db.exec(readFileSync(new URL('./world63-'+name+'-candidate.sql',import.meta.url),'utf8'));
 db.prepare('INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)').run(epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',XILE_DB:store,WORLD_CLOCK:{async fetch(){const {ms}=await store.prepare("SELECT json_extract(body,'$.now') ms FROM society_world").first();return Response.json({protocol:'world63-dual-phase-v1',worldMs:ms+125,motionMs:ms,revision:3,paused:false,rate:1.5})}}};
 const uid='fixture-exam-player',cid='fixture-exam-cid',generation=1,ordinal=populationIndexInfo().districts[0].ordinalLast;
 db.prepare("INSERT INTO users VALUES(?,?,'','',0,'')").run(uid,uid);
 db.prepare("INSERT INTO bank_accounts(user_id,deposit,card_token,frozen,created_at) VALUES(?,?,?,0,'')").run(uid,500000,'fixture-exam-card');
 db.prepare("INSERT INTO society_entities(kind,entity_id,revision,body) VALUES('people',?,?,?)").run(uid,worldVersion,JSON.stringify({cid,generation,bag:{},energy:70,caravan:null,firm:null,role:null,xp:{},work:null,review:[],history:[],suspended:false}));
 const token=crypto.randomUUID();db.prepare("INSERT INTO sessions VALUES(?,?,'2099-12-01','')").run(sha(token),uid);
 const populationReference=resolveGeneratedPopulation(ordinal,{epochId,epochAt}).populationReference;
 const subject={epochId,epochAt,ordinal,cid,generation,populationReference,worldVersion};
 const proof=p=>{assert.ok(p);db.prepare('INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(p.epochId,p.epochAt,p.proofId,p.kind,p.ordinal,p.cid,p.generation,p.expectedRevision,p.worldVersion,p.payloadHash,p.authorityDomain)};
 const admission={...subject,sourceKind:'player',sourceKey:uid,sourceRevision:worldVersion,proofId:'fixture-exam-admit-proof',requestId:'fixture-exam-admit'};
 proof(await formalPopAdmissionProofDescriptor(admission,formalPopDurableAuthority));
 assert.equal((await materializeFormalPopMember(store,admission,formalPopDurableAuthority)).ok,true);
 const q={...subject,type:'life-state',data:{lifeState:'active',age:30},worldMs:originalMs,expectedRevision:1,proofId:'fixture-exam-civil-proof',requestId:'fixture-exam-civil'};
 proof(await formalPopEventProofDescriptor(q,formalPopDurableAuthority));assert.equal((await appendFormalPopEvent(store,q,formalPopDurableAuthority)).ok,true);
 env[existingWorld63]=true;env.WORLD63_VEHICLE_INSTANCE='new-issues-v1';env.WORLD63_DRIVING_EXAM=gameDrivingExamMode;
 for(const sql of gameDrivingExamSchema)db.exec(sql);
 const pin={epochId,epochAt,worldVersion,worldMs:originalMs};
 const topology=await readFormalSceneTopology(env,pin,formalMotionContextAuthority);assert.ok(topology);
 const model=1,style=fleet[model][4],dim=models[style],map=topology.map;
 let points=null;
 const check=(x,y,a)=>clearDriveHull(map,dim,x,y,a);


 const depot=chooseRegisteredDepotBay(map,{city:0,model}).pickup,apron=freightApron(map,0);
 console.log('depot geometry',depot&&{x:depot.x,y:depot.y,angle:depot.heading,source:depot.source},apron&&{x:apron.x,y:apron.y,heading:apron.heading,access:apron.access});
 for(const picked of [apron?{pose:{x:Math.round(apron.x),y:Math.round(apron.y),angle:apron.heading},access:apron.access}:null,depot?{pose:{x:Math.round(depot.x),y:Math.round(depot.y),angle:depot.heading},access:depot.access}:null].filter(Boolean)){
  const a=picked.pose;
  const dir=picked.access?Math.sign((picked.access.x-a.x)*Math.cos(a.angle)+(picked.access.y-a.y)*Math.sin(a.angle)):1;
  for(const sign of [dir,-dir]){
   for(const step of [120,90,72,60,48,36,24]){
    const offsets=[0,step,2*step,step,0,step,2*step,step,0];
    if(8*step<240)continue;
    const ps=offsets.map(o=>({x:Math.round(a.x+sign*o*Math.cos(a.angle)),y:Math.round(a.y+sign*o*Math.sin(a.angle)),angle:a.angle}));
    if(ps.every(p=>check(p.x,p.y,p.angle)&&populationIndexInfo().districts.some(d=>d.city===0&&d.district===formalDistrictAtScene(p.x,p.y)))&&
     ps.slice(1).every((b,i)=>sweptDriveGround({x:ps[i].x,y:ps[i].y,heading:ps[i].angle},{x:b.x,y:b.y,heading:b.angle},check))){points=ps;break}
   }if(points)break
  }if(points)break
 }
 assert.ok(points,'mapped real course');console.log('mapped game course',points);

 const car={vehicleInstanceId:crypto.randomUUID(),model,city:0,plate:fleetPlate(0,123),purchased:originalMs,insuredUntil:originalMs+day,condition:100,deliveries:0,vehicleParking:{status:'driving',pose:points[0],revision:2,at:originalMs}};
 const person=JSON.parse(db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(uid).body);
 person.caravan=car;
 // Authorized isolated starting title and map pose, not a claim of actual travel.
 db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(JSON.stringify(person),uid);
 let lastCourseScope;const courseProvider=async(_,q)=>{lastCourseScope=q;return {verified:true,approved:true,...q,city:0,courseId:'fixture-mapped-driving-course',schoolRef:'fixture-authorized-school',receipt:'fixture-approved-school-course',until:originalMs+day,qualificationValidUntil:originalMs+365*day,points}};
 const exam=openGameDrivingExam({readApprovedCourse:courseProvider},gameDrivingExamAuthority);assert.ok(exam);
 const origin='https://isolated.invalid';
 const req=(path,body,other={})=>new Request(origin+path,{headers:{cookie:'__Host-xile_session='+token,'X-Xile-Map-Mode':'national-63',...(body?{origin,'Content-Type':'application/json'}:{}),...other},...(body?{method:'POST',body:JSON.stringify(body)}:{})});
 const call=(body,other)=>exam.handle(req(gameDrivingExamPath,body,other),env);
 const checkR=async(r,status=200)=>{const data=await r.json();assert.equal(r.status,status,JSON.stringify(data));return data};
 const count=()=>db.prepare('SELECT count(*) n FROM world63_driving_exam_event_v1').get().n;
 const fresh=async(p)=>{const r=await societyOwner.fetch(req('/api/world/society/presence',{room:'street',...p,vehicle:true,style,driving:true,parkingDriving:true}),env);return checkR(r)};
 const marker=()=>JSON.parse(db.prepare('SELECT detail FROM society_outfits WHERE actor=?').get(uid).detail).registeredMotion;
 const sleep=ms=>new Promise(res=>setTimeout(res,ms));
 assert.equal((await call(undefined,{cookie:''})).status,401);
 assert.equal((await call({actionRef:'a'.repeat(64)},{origin:'https://other.invalid'})).status,403);
 assert.equal((await call({actionRef:'a'.repeat(64),x:1})).status,400);
 assert.equal(count(),0);
 await fresh(points[0]);await sleep(450);await fresh(points[0]);assert.deepEqual(marker().pose,points[0]);
 const begin=await checkR(await call());assert.equal(begin.ready,true,JSON.stringify(begin));
 assert.equal(count(),0);
 const yes=await checkR(await call({actionRef:begin.action.actionRef}));assert.equal(yes.checkpoint,0);assert.equal(count(),1);
 assert.equal((await checkR(await call({actionRef:begin.action.actionRef}))).replayed,true);assert.equal(count(),1);
 assert.equal((await checkR(await call())).progress.checkpoint,0);
 await sleep(300);await fresh(points[2]);const skipped=await call();assert.ok([200,409].includes(skipped.status));assert.equal((await skipped.json()).ready,false);assert.equal(count(),1);
 let last=marker().pose;
 for(let i=1;i<points.length;i++){
  const p=points[i];
  const d=Math.hypot(p.x-last.x,p.y-last.y);
  const travelMs=Math.ceil(d/(fleet[model][1]*1.15+20)*1000)+100;
  await sleep(travelMs);await fresh(p);
  if(i===points.length-1){await sleep(450);await fresh(p)}
  assert.deepEqual(marker().pose,p);
  const review=await checkR(await call());assert.equal(review.ready,true,JSON.stringify(review));assert.equal(review.action.checkpoint,i);
  const accepted=await checkR(await call({actionRef:review.action.actionRef}));assert.equal(accepted.checkpoint,i);assert.equal(count(),i+1);
  last=p;
 }
 const missingPark=await checkR(await call());assert.equal(missingPark.ready,false);
 const scope=await world63VisualReturnScope(store,uid,person);
 const park=await societyOwner.fetch(req('/api/world/society',{type:'vehicleParking',op:'park',scope,request:crypto.randomUUID(),plate:car.plate,purchased:car.purchased}),env);
 const parked=await checkR(park);console.log('actual parked',parked.me?.caravan?.vehicleParking);
 assert.equal(parked.me.caravan.vehicleParking.status,'parked');
 const complete=await checkR(await call());assert.equal(complete.ready,true,JSON.stringify(complete));assert.equal(complete.action.kind,'complete');
 assert.equal((await checkR(await call({actionRef:complete.action.actionRef}))).completed,true);assert.equal(count(),points.length+1);
 assert.equal((await checkR(await call({actionRef:complete.action.actionRef}))).replayed,true);
 assert.equal((await checkR(await call())).progress.completed,true);
 const qualificationScope={...lastCourseScope,memberRevision:lastCourseScope.civilRevision,stateHash:lastCourseScope.civilHash};
 const qualification=await exam.readCompleted(env,qualificationScope,{until:lastCourseScope.worldMs+day});
 assert.equal(qualification?.result,'passed');assert.equal(qualification?.qualificationSource,'completed-in-game-driving-exam');
 assert.equal(await exam.readCompleted(env,{...qualificationScope,cid:'wrong-cid'},{until:lastCourseScope.worldMs+day}),null);
 assert.equal(await exam.readCompleted(env,qualificationScope,{until:lastCourseScope.worldMs+366*day}),null);
 assert.equal(db.prepare("SELECT count(*) n FROM sqlite_master WHERE name='world63_family_vehicle_rights_v1'").get().n,0);
 assert.equal(db.prepare("SELECT deposit FROM bank_accounts WHERE user_id=?").get(uid).deposit,500000);
 assert.throws(()=>db.prepare('UPDATE world63_driving_exam_event_v1 SET world_ms=0').run(),/exam-history/);
 let originalMode=env.WORLD63_DRIVING_EXAM;env.WORLD63_DRIVING_EXAM='off';assert.equal((await call()).status,404);env.WORLD63_DRIVING_EXAM=originalMode;
});

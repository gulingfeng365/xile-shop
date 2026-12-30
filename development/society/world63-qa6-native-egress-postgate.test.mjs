import test from 'node:test';import assert from 'node:assert/strict';
import {sandbox,guest}from './preview.mjs';import {processWorld}from './worker.mjs';import {existingWorld63}from './world63-boundary.mjs';import {world63OwnerEntry}from './world63-owner-entry.mjs';import {readFileSync}from'node:fs';
const root=new URL('../../',import.meta.url);
test('actual original owner readClock after successful QA6 entry guard may not publish old pose to a replacement CID',async t=>{
 const seed=sandbox();t.after(()=>seed.db.close());
 const a=await guest(seed.db,5000),clock=()=>Response.json({worldMs:3600000,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:0});
 seed.WORLD63_DUAL_PHASE='isolated-v1';seed.WORLD_CLOCK.fetch=clock;
 await processWorld(seed,a.id,{type:'stride',request:crypto.randomUUID(),run:false});
 seed.db.prepare("UPDATE society_receipts SET request_id='national-initial-world.formal.v1',command='initial-national-world',actor='' WHERE version=1").run();
 seed.db.prepare("UPDATE society_entities SET body=json_set(body,'$.cid',?,'$.generation',1) WHERE kind='people' AND entity_id=?").run('initial-cid',a.id);
 for(const file of ['world63-pop-formal-durable-candidate.sql','world63-pop-formal-generated-admission-candidate.sql','world63-c38-formal-allocation-candidate.sql','world63-formal-motion-encounter-candidate.sql'])seed.db.exec(readFileSync(new URL('development/society/'+file,root),'utf8'));
 seed.db.exec(readFileSync(new URL('development/map-versioning/rebuild/official/journeys.sql',root),'utf8'));
 seed.db.exec(readFileSync(new URL('database/migrations/account-tools.sql',root),'utf8'));
 seed.db.prepare("UPDATE users SET username='xile_qa_06' WHERE id=?").run(a.id);
 const origin='https://qa6.xn--fjqs1p.shop';let rotated=false;
 const env={...seed,SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',[existingWorld63]:true,XILE_OWNER_UID:'isolated-admin',WORLD63_QA6_EGRESS_ACTIVE:'qa6-native-egress-v1',WORLD63_SIGNED_ORDINARY_EGRESS_SCOPE:JSON.stringify({v:1,uid:a.id,cid:'initial-cid',generation:1,expiresAt:Date.now()+600000}),WORLD_CLOCK:{fetch:()=>{if(!rotated){rotated=true;seed.db.prepare("UPDATE society_entities SET body=json_set(body,'$.cid','replacement-cid','$.generation',2) WHERE kind='people' AND entity_id=?").run(a.id)}return clock()}}};
 const app=world63OwnerEntry({});
 const req=new Request(origin+'/api/world/world63/society/presence',{method:'POST',headers:{Origin:origin,Cookie:'__Host-xile_session='+a.token,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},body:JSON.stringify({room:'street',x:7895417,y:8349693,item:'',playing:false,vehicle:false,driving:false,directing:false,parkingDriving:true,emote:null})});
 const snapshot=()=>({
  presence:seed.db.prepare("SELECT * FROM society_presence WHERE actor=?").get(a.id)??null,
  outfit:seed.db.prepare("SELECT * FROM society_outfits WHERE actor=?").get(a.id)??null,
  receipts:seed.db.prepare("SELECT count(*) n FROM society_receipts").get().n
 });
 const before=snapshot(),result=await app.fetch(req,env),current=seed.db.prepare("SELECT json_extract(body,'$.cid') cid,json_extract(body,'$.generation') generation FROM society_entities WHERE kind='people' AND entity_id=?").get(a.id);
 assert.equal(rotated,true);assert.equal(current.cid,'replacement-cid');assert.equal(current.generation,2);assert.ok([409,503].includes(result.status));assert.deepEqual(snapshot(),before)
});

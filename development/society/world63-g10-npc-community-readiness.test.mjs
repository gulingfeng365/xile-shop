import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {ACTIVITY_POLICY,ACTIVITY_STATE_POLICY,createFormalPopulationActivityScheduler,formalPopulationActivityAuthority,formalPopulationActivityApprovalHash,modelDailyActivity} from './world63-pop-national-daily-activity.mjs';
import {createNpcCommunityReadiness,npcCommunityReadinessAuthority} from './world63-g10-npc-community-readiness.mjs';

// Entirely fabricated in-memory native SQLite subjects. Exercise the existing
// production source scheduler / real schema guards, not generated test DTOs as
// a substitute for an actual approved persisted activity/motion receipt.
async function fixture(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 const defs=[
  'CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)',
  'CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER)',
  'CREATE TABLE users(id TEXT PRIMARY KEY)','CREATE TABLE society_entities(kind TEXT,entity_id TEXT,body TEXT)',
  'CREATE TABLE society_pop_generated_ranges(epoch_id TEXT,epoch_at INTEGER,ranges_json TEXT)',
  'CREATE TABLE society_pop_generated_policy(epoch_id TEXT,epoch_at INTEGER,plan_hash TEXT,generated_count INTEGER,linked_old_count INTEGER,world_version INTEGER)',
  'CREATE TABLE world63_c38_allocation_manifest(manifest_id TEXT PRIMARY KEY,epoch_id TEXT,epoch_at INTEGER,range_plan_hash TEXT,allocation_hash TEXT,district_ranges_hash TEXT,manifest_json TEXT)',
  'CREATE TABLE world63_c38_allocation_revocations(manifest_id TEXT PRIMARY KEY)',
  'CREATE TABLE society_pop_append_tranche_scope(tranche_id TEXT PRIMARY KEY,epoch_id TEXT,epoch_at INTEGER,old_range_hash TEXT,c38_manifest_id TEXT,old_allocation_hash TEXT,old_range_plan_hash TEXT,scope_kind TEXT,selected_count INTEGER,total_admitted INTEGER)',
  'CREATE TABLE society_pop_append_tranche_approvals(approval_id TEXT PRIMARY KEY,tranche_id TEXT,expected_world_version INTEGER)',
  'CREATE TABLE society_pop_append_tranche_activations(tranche_id TEXT,epoch_id TEXT,epoch_at INTEGER,approval_id TEXT,world_version INTEGER)',
  'CREATE TABLE society_pop_append_tranche_revocations(approval_id TEXT PRIMARY KEY,tranche_id TEXT)',
  'CREATE TABLE society_pop_append_tranche_shards(tranche_id TEXT,origin_district TEXT,ordinal_first INTEGER,ordinal_last INTEGER,PRIMARY KEY(tranche_id,origin_district))',
  'CREATE TABLE society_pop_members(cid TEXT PRIMARY KEY,epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,generation INTEGER,revision INTEGER,state_hash TEXT,source_kind TEXT)'
 ];
 for(const sql of defs)db.exec(sql);
 for(const file of ['world63-pop-compact-identity-review-candidate.sql','world63-pop-compact-simulation-admission-candidate.sql','world63-pop-initial-simulation-state-candidate.sql','world63-pop-national-daily-activity-candidate.sql','world63-formal-motion-encounter-candidate.sql'])
  db.exec(readFileSync(new URL(file,import.meta.url),'utf8'));
 const hash=x=>x.repeat(64),epochAt=Date.UTC(1995,0,1),p={epochId:'national-initial-world.formal.v2',epochAt,manifestId:hash('a'),
  sourceIdentityRoot:hash('b'),allocationHash:hash('c'),baseRangePlanHash:hash('d'),appendTrancheId:hash('e')};
 const d=populationIndexInfo().districts[0],first=d.ordinalFirst,last=first+511;
 // Choose the existing scheduler's actual fixture social period, not a
 // fabricated yes/no response. Use an overlapping social interval for two.
 let world=epochAt+18*86400000;
 while(world<epochAt+20*86400000&&[first,first+1].some(ordinal=>modelDailyActivity(ordinal,true,epochAt,world).activity!=='social'))world+=60000;
 assert.ok(world<epochAt+20*86400000);
 const init=world-3600000,real=Date.now(),vals=Object.values(p),receiptId=hash('2'),stateId=hash('8'),top=hash('f'),full=new Uint8Array(64).fill(255),zero=new Uint8Array(64),cid=o=>'fixture-cid-'+o;
 const insert=(table,...values)=>db.prepare('INSERT INTO '+table+' VALUES('+values.map(()=>'?').join(',')+')').run(...values);
 insert('society_world',1,3,JSON.stringify({format:2,now:init}));insert('society_receipts','',p.epochId,'initial-national-world',0,2,epochAt);
 insert('society_pop_generated_policy',p.epochId,epochAt,p.baseRangePlanHash,600000,0,2);
 insert('society_pop_generated_ranges',p.epochId,epochAt,JSON.stringify([[first,last]]));
 insert('world63_c38_allocation_manifest',p.manifestId,p.epochId,epochAt,p.baseRangePlanHash,p.allocationHash,hash('f'),JSON.stringify({sourceIdentityRoot:p.sourceIdentityRoot}));
 insert('society_pop_append_tranche_scope',p.appendTrancheId,p.epochId,epochAt,hash('f'),p.manifestId,p.allocationHash,p.baseRangePlanHash,'all-complement',24400000,25000000);
 insert('society_pop_append_tranche_approvals','S',p.appendTrancheId,2);insert('society_pop_append_tranche_activations',p.appendTrancheId,p.epochId,epochAt,'S',2);insert('society_pop_append_tranche_shards',p.appendTrancheId,d.district,d.ordinalFirst,d.ordinalLast);
 insert('world63_pop_compact_review_campaign_v1','campaign',...vals,d.district,first,last,'review',hash('1'));
 insert('world63_pop_compact_identity_review_v1',receiptId,'campaign',hash('1'),hash('3'),...vals,d.district,first,last,512,full,3,init,hash('4'),hash('5'));
 insert('world63_pop_simulation_admission_approval_v1','elig','campaign',hash('1'),d.district,first,last,'admission',...vals,hash('6'));
 insert('world63_pop_simulation_admission_v1',receiptId,'elig',hash('6'),3,init);
 insert('world63_pop_initial_simulation_approval_v1','init',receiptId,'initapproval',ACTIVITY_STATE_POLICY,'explicit-approved-national-range',full,512,hash('7'));
 insert('world63_pop_initial_simulation_partition_v1',stateId,receiptId,'init',hash('7'),ACTIVITY_STATE_POLICY,hash('9'),hash('0'),3,init,3,init,full,full,zero,512,512,0);
 const approval={activityApprovalId:'activity',initializationApprovalId:'init',approvalReceipt:'fixture',policyId:ACTIVITY_POLICY,...p,originDistrict:d.district,firstOrdinal:first,lastOrdinal:last,startWorldMs:init,endWorldMs:world+7200000,issuedRealMs:real-1000,expiresRealMs:real+3600000};
 approval.approvalHash=await formalPopulationActivityApprovalHash(approval);approval.verified=true;
 insert('world63_pop_activity_approval_v1',approval.activityApprovalId,approval.initializationApprovalId,approval.approvalReceipt,approval.policyId,...vals,approval.originDistrict,first,last,approval.startWorldMs,approval.endWorldMs,approval.issuedRealMs,approval.expiresRealMs,approval.approvalHash);
 db.prepare('UPDATE society_world SET version=4,body=?').run(JSON.stringify({format:2,now:world}));
 const realDB={prepare(sql){let args=[];return {bind(...a){args=a;return this},first:async()=>db.prepare(sql).get(...args),all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>{const {changes}=db.prepare(sql).run(...args);return {success:true,meta:{changes}}}}},async batch(stmts){db.exec('BEGIN');try{const out=[];for(const s of stmts)out.push(await s.run());db.exec('COMMIT');return out}catch(e){db.exec('ROLLBACK');throw e}}};
 const readDB={prepare(sql){assert.match(sql,/^SELECT\s/i);let args=[];return {bind(...a){args=a;return this},first:async()=>db.prepare(sql).get(...args),all:async()=>({results:db.prepare(sql).all(...args)})}}};
 const reader=async()=>{
  const w=db.prepare('SELECT * FROM society_world').get(),mask=new Uint8Array(64);const overlays=db.prepare('SELECT ordinal FROM society_pop_members ORDER BY ordinal').all().map(row=>row.ordinal);
  for(const o of overlays){const offset=o-first;mask[offset>>3]|=1<<(offset&7)}
  return {ok:true,...p,receiptId,stateId,stateHash:hash('0'),sourceDigest:hash('9'),initializationApprovalId:'init',initializationApprovalHash:hash('7'),policyId:ACTIVITY_STATE_POLICY,originDistrict:d.district,baselineCity:d.city,firstOrdinal:first,lastOrdinal:last,count:512,initializedBitmap:full,adultBitmap:full,reservedOverlayBitmap:zero,currentOverlayBitmap:mask,currentOverlayDigest:hash(overlays.length?'1':'2'),currentOverlayOrdinals:overlays,initializationWorldMs:init,sourceObservedWorldMs:init,worldVersion:w.version,processedWorldMs:JSON.parse(w.body).now,rightsAuthority:false}
 };
 const scheduler=createFormalPopulationActivityScheduler({readInitializedPartition:reader,readPopulationState:async(_env,q)=>({ok:true,receiptId,stateId,sourceDigest:hash('9'),ordinal:q.ordinal,cid:cid(q.ordinal),generation:1,allowActivityPlanning:true}),readApprovedActivityScope:async()=>approval,readClock:async()=>({protocol:'world63-dual-phase-v1',worldMs:world,motionMs:world,paused:false,rate:1.5,revision:1})});
 const saved=await scheduler.advanceWave({XILE_DB:realDB},[{...p,receiptId,activityApprovalId:'activity',expectedSequence:0}],formalPopulationActivityAuthority);
 assert.equal(saved.ok,true,JSON.stringify(saved));assert.equal(saved.confirmedNewTicks,1);
 const a=first,b=first+1,c=first+2,far=first+3;
 const npc=ordinal=>({kind:'generated-npc',ordinal,cid:cid(ordinal),generation:1,routine:{...p,receiptId}});
 const human={kind:'player',key:'fixture-human',cid:'fixture-player-cid',generation:1};
 insert('users',human.key);insert('society_entities','people',human.key,JSON.stringify({cid:human.cid,generation:1,history:['private-fixture-marker'],health:100}));
 const anchor=(type,key,cid,x,y,when,kind)=>insert('world63_formal_motion_receipts',p.epochId,epochAt,type,String(key),cid,1,'fixture-anchor-'+key,-1,kind,4,world,when,top,x,y,x,y,'fixture-authorized-anchor',hash('3'));
 anchor('generated-npc',a,cid(a),100,100,real-1000,'generated-scene-anchor');
 anchor('generated-npc',b,cid(b),120,100,real-1000,'generated-scene-anchor');
 anchor('generated-npc',far,cid(far),600,100,real-1000,'generated-scene-anchor');
 anchor('player',human.key,human.cid,140,100,real-1000,'verified-arrival-anchor');
 const env={XILE_DB:readDB};
 for(const ordinal of [a,b])assert.equal((await scheduler.readIndividualActivity(env,{...p,receiptId,ordinal,worldMs:world},formalPopulationActivityAuthority)).activity,'social');
 let scope={epochId:p.epochId,epochAt,worldVersion:4,worldMs:world,realMs:real,topologyHash:top,paused:false,readyForActualActivities:true,map:{top:0,w:840,h:600,at(){return {key:'fixture-tile',lots:[],boxes:[],stops:{},x:0,y:0}}}};
 const read=(from,to,auth=npcCommunityReadinessAuthority,readScope=async()=>scope)=>createNpcCommunityReadiness({activityScheduler:scheduler,readScope}).inspect(env,{from,to},auth);
 const preview=(input,intentOwners=null,auth=npcCommunityReadinessAuthority,readScope=async()=>scope)=>
  createNpcCommunityReadiness({activityScheduler:scheduler,readScope,intentOwners}).preview(env,input,auth);
 const counts=()=>['world63_formal_motion_heads','world63_formal_motion_receipts','world63_formal_encounter_receipts','world63_pop_activity_tick_v1','society_receipts','society_entities'].map(table=>db.prepare('SELECT count(*) n FROM '+table).get().n);
 return {db,env,p,world,npc,human,a,b,c,far,real,counts,read,preview,scope,getScope:()=>scope,setScope:q=>{scope=q},insert};
}
const denyAll=r=>{assert.equal(r.npcDecisionVerified,false);assert.equal(r.canCreateOffer,false);assert.equal(r.canAnswerOffer,false);assert.equal(r.canConfirmOffer,false);assert.equal(r.writes,0)};
test('committed social-time NPCs and actual anchors are contact only in all three directions',async t=>{
 const f=await fixture(t),before=f.counts();
 for(const [a,b] of [[f.npc(f.a),f.npc(f.b)],[f.npc(f.a),f.human],[f.human,f.npc(f.a)]]){
  const r=await f.read(a,b);assert.equal(r.contactVerified,true,JSON.stringify(r));assert.equal(r.code,'specific-npc-intent-owner-unavailable');denyAll(r);
  assert.doesNotMatch(JSON.stringify(r),/fixture|position|receipt|ordinal|social/i);
 }
 assert.deepEqual(f.counts(),before);assert.equal(f.db.prepare('SELECT COUNT(*) n FROM world63_formal_encounter_receipts').get().n,0);
});
test('no contact from model-only NPC or out of reach / blocked street / wrong topology',async t=>{
 const f=await fixture(t),before=f.counts(),a=f.npc(f.a);
 for(const b of [f.npc(f.c),f.npc(f.far)]){const r=await f.read(a,b);assert.equal(r.contactVerified,false);denyAll(r)}
 const original=f.getScope();f.setScope({...original,map:{...original.map,at(x,y){return {...original.map.at(x,y),lake:x>=108&&x<=111}}}});
 const obstructed=await f.read(a,f.npc(f.b));assert.equal(obstructed.code,'actual-nearby-contact-unverified');denyAll(obstructed);
 f.setScope({...original,topologyHash:'1'.repeat(64)});assert.equal((await f.read(a,f.npc(f.b))).contactVerified,false);
 assert.deepEqual(f.counts(),before);
});
test('stale real-time and changed world routine fence cannot activate an offer or answer',async t=>{
 const f=await fixture(t),a=f.npc(f.a),b=f.npc(f.b),q=f.getScope(),before=f.counts();
 f.setScope({...q,realMs:q.realMs+3500});const stale=await f.read(a,b);assert.equal(stale.contactVerified,false);denyAll(stale);
 f.setScope({...q,paused:true});assert.equal((await f.read(a,b)).contactVerified,false);
 f.setScope({...q,worldMs:q.worldMs+1});
 f.db.prepare('UPDATE society_world SET body=?').run(JSON.stringify({format:2,now:q.worldMs+1}));
 const invalid=await f.read(a,b);assert.equal(invalid.contactVerified,false);denyAll(invalid);
 assert.deepEqual(f.counts(),before);
});
test('replacement or canonical NPC takeover between read fences rejects old subject',async t=>{
 const f=await fixture(t),a=f.npc(f.a),b=f.npc(f.b),before=f.counts(),q=f.getScope();
 let reads=0;const rs=async()=>{if(++reads===2)f.db.prepare('UPDATE society_entities SET body=? WHERE entity_id=?').run(JSON.stringify({cid:'fixture-replaced-cid',generation:2,health:100}),f.human.key);return q};
 const old=await f.read(a,f.human,npcCommunityReadinessAuthority,rs);assert.equal(old.code,'contact-scope-changed');denyAll(old);
 assert.equal((await f.read(f.human,a)).contactVerified,false);
 f.insert('society_pop_members','fixture-promoted-cid',f.p.epochId,f.p.epochAt,f.a,2,1,'1'.repeat(64),'generated-npc');
 assert.equal((await f.read(a,b)).contactVerified,false);assert.deepEqual(f.counts(),before);
});
test('nonowner, caller decision hint or formal manifest revocation never opens route',async t=>{
 const f=await fixture(t),a=f.npc(f.a),b=f.npc(f.b),before=f.counts();
 assert.equal((await f.read(a,b,Symbol('foreign'))).code,'authority-required');
 assert.equal((await f.read({...a,decision:{op:'accept',verified:true}},b)).code,'identities-unverified');
 f.insert('world63_c38_allocation_revocations',f.p.manifestId);
 const revoked=await f.read(a,b);assert.equal(revoked.contactVerified,false);denyAll(revoked);
 assert.deepEqual(f.counts(),before);
});

// Explicitly synthetic OWNER-side future evidence. Current formal owners have
// not been authorized/implemented to issue these proofs. Nothing here supplies
// #1081's verified decision from the preview, and no formal case is written.
function futureOwners(changes={}){
 const proof=(source,c,values)=>({verified:true,source,...c,receiptId:'fixture-proof-'+source,revision:1,
  observedRealMs:c.realMs,validUntilRealMs:c.realMs+5000,...values,...(changes[source]??{})});
 return {
  readRelationship:async(_e,c)=>proof('verified-current-relationship',c,{status:'known'}),
  readNeed:async(_e,c)=>proof('verified-specific-community-need',c,{status:'active',nonCoercive:true,
   needOwnerCid:c.operation==='offer'?c.actorCid:c.peerCid,needOwnerGeneration:c.operation==='offer'?c.actorGeneration:c.peerGeneration,
   requiredWorldMs:120000,untilWorldMs:c.worldMs+600000}),
  readAvailability:async(_e,c)=>proof('verified-npc-calendar',c,{status:'clear',freeUntilWorldMs:c.worldMs+300000}),
  readOfferState:async(_e,c)=>proof('verified-community-request-state',c,c.operation==='offer'?{stage:'clear'}:
   {stage:'pending',fromCid:c.peerCid,fromGeneration:c.peerGeneration,toCid:c.actorCid,toGeneration:c.actorGeneration,expiresRealMs:c.realMs+2000})
 };
}
const advisory=r=>{assert.equal(r.ok,false);assert.equal(r.candidateOnly,true);assert.equal(r.decisionVerified,false);assert.equal(r.canCommit,false);assert.equal(r.formalOfferCreated,false);assert.equal(r.formalResponseRecorded,false);assert.equal(r.writes,0);assert.doesNotMatch(JSON.stringify(r),/fixture|position|receipt|ordinal|generation/i)};
test('actual contact and committed social time plus all hypothetical specific owners can suggest a voluntary NPC offer or answer, never a human action',async t=>{
 const f=await fixture(t),n=f.npc(f.a),p=f.human,other=f.npc(f.b),before=f.counts();
 for(const peer of [p,other]){
  const ask={from:n,to:peer,operation:'offer',kind:'accompany',offerId:null};
  const missing=await f.preview(ask);assert.equal(missing.candidateDecision,'unknown');advisory(missing);
  const plan=await f.preview(ask,futureOwners());assert.equal(plan.candidateDecision,'offer',JSON.stringify(plan));advisory(plan);
  const reply={from:n,to:peer,operation:'answer',kind:'deescalate',offerId:'fixture-opaque-1'};
  const yes=await f.preview(reply,futureOwners());assert.equal(yes.candidateDecision,'accept',JSON.stringify(yes));advisory(yes);
 }
 const noActor=await f.preview({from:p,to:n,operation:'answer',kind:'accompany',offerId:'fixture-opaque-1'},futureOwners());
 assert.equal(noActor.candidateDecision,'unknown');advisory(noActor);assert.deepEqual(f.counts(),before);
});
test('known reluctance/busy calendar can suggest refusal; unknown or no concrete need never defaults to consent',async t=>{
 const f=await fixture(t),n=f.npc(f.a),p=f.human,before=f.counts(),ask={from:n,to:p,operation:'answer',kind:'accompany',offerId:'fixture-opaque-1'};
 for(const [source,patch] of [['verified-current-relationship',{status:'strained'}],['verified-current-relationship',{status:'blocked'}],['verified-npc-calendar',{status:'busy'}],['verified-npc-calendar',{freeUntilWorldMs:f.world+10}]]){
  const r=await f.preview(ask,futureOwners({[source]:patch}));assert.equal(r.candidateDecision,'decline',JSON.stringify(r));advisory(r);
 }
 for(const [source,patch] of [['verified-current-relationship',{status:'unknown'}],['verified-current-relationship',{verified:false}],
  ['verified-specific-community-need',{status:'closed'}],['verified-specific-community-need',{nonCoercive:false}],['verified-specific-community-need',{needOwnerCid:n.cid}],
  ['verified-specific-community-need',{untilWorldMs:f.world+10}],['verified-npc-calendar',{status:'unknown'}],['verified-community-request-state',{stage:'active'}],
  ['verified-community-request-state',{offerId:'fixture-different-1'}],['verified-community-request-state',{expiresRealMs:f.real}],
  ['verified-current-relationship',{actorGeneration:2}],['verified-npc-calendar',{observedRealMs:f.real-5001}],['verified-specific-community-need',{validUntilRealMs:f.real}]]){
  const r=await f.preview(ask,futureOwners({[source]:patch}));assert.equal(r.candidateDecision,'unknown',JSON.stringify(r));advisory(r);
 }
 const no=new Set(['strained','blocked']);
 for(const status of no){const r=await f.preview({...ask,operation:'offer',offerId:null},futureOwners({'verified-current-relationship':{status}}));assert.equal(r.candidateDecision,'unknown');}
 assert.deepEqual(f.counts(),before);
});
test('a model-only peer, replaced human, expired input or epoch race makes even fully supplied hypothetical intent unknown',async t=>{
 const f=await fixture(t),n=f.npc(f.a),p=f.human,before=f.counts(),request={from:n,to:p,operation:'offer',kind:'deescalate',offerId:null};
 const absent=await f.preview({...request,to:f.npc(f.c)},futureOwners());assert.equal(absent.candidateDecision,'unknown');advisory(absent);
 const foreign=await f.preview(request,futureOwners(),Symbol('foreign'));assert.equal(foreign.candidateDecision,'unknown');advisory(foreign);
 const owners=futureOwners(),read=owners.readRelationship;
 owners.readRelationship=async(...args)=>{
  f.db.prepare('UPDATE society_entities SET body=? WHERE entity_id=?').run(JSON.stringify({cid:'fixture-replaced',generation:2,health:100}),p.key);
  return read(...args);
 };
 const race=await f.preview(request,owners);assert.equal(race.code,'npc-preview-context-changed');assert.equal(race.candidateDecision,'unknown');advisory(race);
 assert.deepEqual(f.counts(),before);
});

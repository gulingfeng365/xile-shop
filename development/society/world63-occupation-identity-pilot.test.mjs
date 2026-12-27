import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createSyntheticNpcIdentityPilot} from './world63-occupation-identity-pilot.mjs';
import {proposeOccupationIdentityBackfill} from './world63-occupation-identity-backfill-preview.mjs';

const epochId='synthetic.civil01',authorization='synthetic-npc-identity-only',worldVersion=20;
const home='YD-XL-02-D01',work='YD-XL-XLC-YX',origin='YD-JH-01-D01';
function rig(t){
 const p=createSyntheticNpcIdentityPilot({authorization,epochId,worldVersion});t.after(()=>p.close());
 const enroll=(extra={})=>{const i=extra.index??5,c=Math.floor(i/60),firmId=Math.floor(i/5);
  return p.enrollNpc({source:'synthetic-fixture-npc',kind:'npc',epochId,index:i,id:'civic-'+i,city:c,sector:firmId%12,firmId,
   revision:7,workplaceDistrictId:work,...extra})};
 const evidence=(extra={})=>p.recordCivilEvidence({source:'synthetic-independent-civil-register',kind:'npc',epochId,
  index:5,id:'civic-5',proofId:'proof.5',proofRevision:1,npcRevision:7,generation:1,homeDistrictId:home,homeCity:1,
  residenceSource:'synthetic-residence-register',originDistrictId:origin,originCity:22,originSource:'synthetic-birth-register',...extra});
 const req=(extra={})=>p.activate({authorization,epochId,index:5,proofId:'proof.5',proofRevision:1,requestId:'req.5',
  expectedVersion:worldVersion,expectedNpcRevision:7,...extra});
 return {p,enroll,evidence,req};
}
test('explicit synthetic-only configuration, no production binding/path/epoch and no generated slot without verified NPC',t=>{
 for(const opt of [{},{authorization,epochId:'national-initial-world.formal.v2',worldVersion},
 {authorization,epochId,worldVersion,db:{}},{authorization,epochId,worldVersion,path:'world.db'}])
  assert.throws(()=>createSyntheticNpcIdentityPilot(opt));
 const {p,enroll,evidence,req}=rig(t);assert.equal(req().code,'missing-civil-evidence');
 assert.equal(evidence().code,'missing-roster-evidence');assert.equal(enroll({kind:'player'}).ok,false);
 assert.equal(enroll({uid:'fixture:player'}).ok,false);assert.equal(enroll({id:'civic-0005'}).ok,false);
 assert.equal(p.read(5),null);assert.equal(p.head().worldVersion,20);
});
test('single exact binding creates a synthetic-only CID; distinct birthplace, residence and workplace survive',t=>{
 const {p,enroll,evidence,req}=rig(t);assert.equal(enroll().ok,true);assert.equal(req().code,'missing-civil-evidence');
 assert.equal(evidence().ok,true);const r=req();assert.equal(r.ok,true);assert.equal(r.replay,false);
 const n=r.record;assert.equal(n.cid,'npc-pilot:synthetic.civil01:5:g1');assert.equal(n.generation,1);assert.equal(n.revision,8);
 assert.deepEqual([n.homeDistrictId,n.originDistrictId,n.workplace.districtId],[home,origin,work]);
 assert.equal(n.civilVerified,true);assert.equal(n.assignmentVerified,false);assert.equal(n.dispatchEligible,false);
 assert.equal(p.head().worldVersion,21);assert.deepEqual(req(),{...r,replay:true});
 assert.equal(req({requestId:'req.5-new'}).ok,false);assert.equal(p.head().worldVersion,21);
 assert.deepEqual(p.read(5),n);
});
test('preserves existing CID and generation >1, fails closed on generation replacement and missing independent residence',t=>{
 const {p,enroll,evidence,req}=rig(t);assert.equal(enroll({cid:'fixture:cid-existing',generation:3}).ok,true);
 assert.equal(evidence({generation:3,homeCity:0}).code,'civil-evidence-required');
 assert.equal(evidence({generation:3,residenceSource:'workplace-auto'}).code,'civil-evidence-required');
 assert.equal(evidence({generation:1,existingCid:'fixture:cid-existing'}).ok,true);
 assert.equal(req().code,'generation-conflict');assert.equal(p.read(5).revision,7);
 assert.equal(evidence({proofId:'p.2',existingCid:'fixture:replacement',generation:3}).ok,true);
 assert.equal(req({proofId:'p.2'}).code,'existing-cid-conflict');
 assert.equal(evidence({proofId:'p.3',existingCid:'fixture:cid-existing',generation:3,originDistrictId:null,originCity:null,originSource:null}).ok,true);
 const r=req({proofId:'p.3'});assert.equal(r.ok,true);assert.equal(r.record.generation,3);assert.equal(r.record.cid,'fixture:cid-existing');
 assert.equal(r.record.originDistrictId,null);assert.equal(p.head().worldVersion,21);
});
test('player CID and already-held NPC CID are never stolen; failed attempts change neither identity nor world version',t=>{
 const {p,enroll,evidence,req}=rig(t);
 assert.equal(p.reserveSyntheticPlayer({source:'synthetic-fixture-player',uid:'player.a',cid:'fixture:p'}).ok,true);
 assert.equal(enroll({cid:'fixture:p'}).code,'cid-conflict');
 assert.equal(enroll().ok,true);assert.equal(enroll({index:6,cid:'fixture:npc-six',generation:4}).ok,true);
 assert.equal(evidence({existingCid:'fixture:p'}).ok,true);assert.equal(req().code,'cid-conflict');
 assert.equal(evidence({proofId:'p.reuse',existingCid:'fixture:npc-six'}).ok,true);
 assert.equal(req({proofId:'p.reuse'}).code,'cid-conflict');assert.equal(p.read(6).cid,'fixture:npc-six');
 assert.equal(p.read(5).cid,null);assert.equal(p.head().worldVersion,20);
});
test('compare exact epoch, world/NPC/proof revisions; different actor or payload cannot replay somebody else’s receipt',t=>{
 const {p,enroll,evidence,req}=rig(t);enroll();enroll({index:6});evidence();
 assert.equal(evidence({homeDistrictId:work,homeCity:0}).code,'proof-conflict');assert.equal(evidence().replay,true);
 assert.equal(req({index:6}).code,'missing-civil-evidence');assert.equal(req({epochId:'synthetic.other'}).code,'invalid-grant');
 assert.equal(req({expectedNpcRevision:6}).code,'stale-revision');assert.equal(req({expectedVersion:19}).code,'stale-revision');
 assert.equal(req({proofRevision:2}).code,'missing-civil-evidence');
 assert.equal(p.head().worldVersion,20);const good=req();assert.equal(good.ok,true);
 assert.equal(req({expectedNpcRevision:8}).code,'receipt-conflict');
 evidence({proofId:'proof.6',index:6,id:'civic-6'});assert.equal(req({proofId:'proof.6',index:6}).code,'receipt-conflict');
 assert.equal(req({requestId:'req.6',proofId:'proof.6',index:6}).code,'stale-revision');
 assert.equal(p.read(6).cid,null);assert.equal(req({requestId:'req.6',proofId:'proof.6',index:6,expectedVersion:21}).ok,true);
});
test('malformed/absent age generation is not defaulted; independent birthplace optional, never filled from job or route',t=>{
 const {enroll,evidence,req}=rig(t);enroll();
 for(const generation of [null,0,-1,'1'])assert.equal(evidence({generation}).code,'civil-evidence-required');
 assert.equal(evidence({originSource:'synthetic-residence-register'}).code,'civil-evidence-required');
 assert.equal(evidence({originDistrictId:null}).code,'civil-evidence-required');
 assert.equal(evidence({originDistrictId:null,originSource:null,originCity:null}).ok,true);
 assert.equal(req().record.originDistrictId,null);
});
test('production-facing proposal is read-only and cannot generate a CID, write or assign a new character',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());db.exec(`
 CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
 INSERT INTO society_world VALUES(1,20,'{"format":2}');
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER);
 INSERT INTO society_receipts VALUES('','national-initial-world.formal.v2','initial-national-world',0,2,1234);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
 INSERT INTO society_entities VALUES('npcs','5',7,'{}'),('firms','1',2,'{"city":0,"sector":1,"open":true,"sealed":0}');`);
 const before=db.prepare('SELECT total_changes() n').get().n;
 const api={prepare(sql){assert.match(sql,/^WITH /);assert.doesNotMatch(sql,/\b(DELETE|INSERT|UPDATE|CREATE|users|people)\b/i);
   return {bind(ids){return {all:async()=>({results:db.prepare(sql).all({'1':ids})})}}}}};
 const scope={epochId:'national-initial-world.formal.v2',expectedVersion:20,index:5};
 const result=await proposeOccupationIdentityBackfill(api,scope);assert.equal(result.ok,true);assert.equal(result.canApply,false);
 assert.equal(result.generatedCid,null);assert.equal(result.writes,0);assert.equal(result.originDistrictId,null);
 assert.deepEqual(result.missing,['cid-unverified','generation-unverified','residence-unverified']);
 assert.equal((await proposeOccupationIdentityBackfill(api,{...scope,index:8})).ok,false);
 assert.equal(db.prepare('SELECT total_changes() n').get().n,before);
});

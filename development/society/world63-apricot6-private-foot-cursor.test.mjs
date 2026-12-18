import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {apricot6BoardingIsolatedDDL} from './world63-apricot6-boarding-schema.mjs';
import {makeApricot6PrivateFootCursor} from './world63-apricot6-private-foot-cursor.mjs';

const actor={uid:'u',cid:'c',generation:1,worldEpoch:'national-initial-world.formal.v2:500'};
const clock={protocol:'world63-dual-phase-v1',rate:1.5,paused:false,worldMs:1110,motionMs:300,revision:3};
const frame=(opts={})=>({...actor,source:'authoritative-world63-motion',topologyVersion:'apricot-v1',
 room:'street',locomotion:'foot',x:100,y:200,clockRevision:3,frameRevision:1,worldMs:1100,motionMs:290,...opts});
function setup(){
 const s=new DatabaseSync(':memory:');
 s.exec("CREATE TABLE users(id TEXT PRIMARY KEY); INSERT INTO users VALUES('u'); CREATE TABLE society_world(singleton,version,body); INSERT INTO society_world VALUES(1,3,'{\"format\":2}'); CREATE TABLE society_entities(kind,entity_id,revision,body); INSERT INTO society_entities VALUES('people','u',3,'{\"cid\":\"c\",\"generation\":1}'); CREATE TABLE society_receipts(actor,delta,request_id,command,version,world_ms); INSERT INTO society_receipts VALUES('',0,'national-initial-world.formal.v2','initial-national-world',2,500);");
 s.exec(apricot6BoardingIsolatedDDL);
 const db={prepare(sql){return {bind(...params){return {async first(){return s.prepare(sql).get(Object.fromEntries(params.map((v,i)=>['?'+String(i+1),v])))}}}}}};
 return {s,db,get:()=>s.prepare('select * from world63_apricot6_boarding_feet').get()};
}
test('mirrors the latest committed server frame; duplicate does not reissue proof',async()=>{
 const {db,get}=setup();
 const update=makeApricot6PrivateFootCursor({enabled:true,topologyVersion:'apricot-v1',readLatestCommittedFootFrame:async()=>frame()});
 const first=await update(db,actor,clock);
 assert.equal(first.state,'current');assert.equal(get().proof_id,first.proof);assert.equal(get().motion_ms,290);
 assert.equal((await update(db,actor,clock)).state,'unchanged');
 assert.equal(get().proof_id,first.proof);
});
test('late foot frame cannot restore after a newer transition off the street',async()=>{
 const {db,get}=setup();let f=frame();
 const update=makeApricot6PrivateFootCursor({enabled:true,topologyVersion:'apricot-v1',readLatestCommittedFootFrame:async()=>f});
 const first=await update(db,actor,clock);
 f=frame({frameRevision:2,room:'bus',locomotion:'seated',motionMs:300});
 assert.equal((await update(db,actor,clock)).state,'retired');
 assert.equal(get().x,-1);assert.notEqual(get().proof_id,first.proof);
 f=frame();
 assert.equal((await update(db,actor,clock)).state,'unchanged');assert.equal(get().foot_revision,2);
});
test('fails closed when disabled, unsigned source or caller data is not authoritative',async()=>{
 const {db,get}=setup();
 let f=frame({source:'presence'});const opts={topologyVersion:'apricot-v1',readLatestCommittedFootFrame:async()=>f};
 assert.equal((await makeApricot6PrivateFootCursor(opts)(db,actor,clock)).code,'motion-source-disabled');
 const update=makeApricot6PrivateFootCursor({...opts,enabled:true});
 assert.equal((await update(db,actor,clock,frame())).code,'stale-or-untrusted-frame');
 f=frame({cid:'other'});
 assert.equal((await update(db,actor,clock)).code,'stale-or-untrusted-frame');assert.equal(get(),undefined);
});
test('old identity races and a revision with reversed world time cannot advance the cursor',async()=>{
 const {s,db,get}=setup();let f=frame();
 const update=makeApricot6PrivateFootCursor({enabled:true,topologyVersion:'apricot-v1',readLatestCommittedFootFrame:async()=>f});
 await update(db,actor,clock);
 f=frame({frameRevision:2,motionMs:285,worldMs:1090});
 assert.equal((await update(db,actor,clock)).state,'unchanged');assert.equal(get().foot_revision,1);
 const before=get().proof_id;
 f=frame({frameRevision:3,motionMs:300,worldMs:1105});
 s.exec("UPDATE society_entities SET body='{\"cid\":\"new-c\",\"generation\":2}' WHERE entity_id='u'");
 assert.equal((await update(db,actor,clock)).state,'unchanged');assert.equal(get().proof_id,before);
});

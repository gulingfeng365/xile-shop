import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {guest,sandbox} from './preview.mjs';
import {create,act} from './model.mjs';
import {writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {readAuthorizedFormalRegistry,formalPopTarget} from './world63-pop-formal-registry.mjs';
import {proposeLegacyNpcCid} from './world63-pop-formal-npc-cid-preview.mjs';
const now=1700000000000,epoch='national-initial-world.formal.v2';
const opts={uid:'account-a',version:7,processedMs:now};
const body={city:0,sector:0,open:true,sealed:false,hiring:true,staff:['account-a'],owner:null,reputation:60};
const p={cid:'civil-a',generation:2,firm:0,role:0,xp:{},training:{},certificates:{'0-0':true}};
function fixture(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY);CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER);
 INSERT INTO society_receipts VALUES('','national-initial-world.formal.v2','initial-national-world',0,2,${now-1000});
 INSERT INTO users VALUES('account-a'),('account-b'),('account-c');`);
 db.prepare('INSERT INTO society_world VALUES(1,7,?)').run(JSON.stringify({now,format:2}));
 const put=(kind,id,v)=>db.prepare('INSERT OR REPLACE INTO society_entities VALUES(?,?,7,?)').run(kind,id,JSON.stringify(v));
 put('firms','0',body);put('firms','6',{...body,sector:6,owner:'account-a',staff:[],open:false});put('people','account-a',p);
 put('people','account-b',{cid:'civil-b',generation:1,firm:null,role:null});
 put('people','account-c',{firm:0,role:1});put('npcs','0',{activity:'在岗'});put('npcs','1',{cid:'civil-npc',generation:1,activity:'在岗'});
 put('npcs','2',{cid:'npc-pilot:fake',generation:1});put('npcs','30',{cid:'closed-npc',generation:1});put('npcs','32',{cid:'special',generation:1});
 const bridge={prepare(sql){assert.doesNotMatch(sql,/\b(?:INSERT|UPDATE|DELETE|REPLACE)\b/i);const st=db.prepare(sql);return {first:()=>st.get(),bind:(...a)=>({first:()=>st.get(...a),all:()=>({results:st.all(...a)})})}}};
 return {db,put,bridge,read:(target=null)=>readAuthorizedFormalRegistry(bridge,{...opts,target})};
}
test('native SQLite: formal count, bidirectional appointments, NPC economic slots vs civil IDs, anonymous envelope kept separate; zero writes',async t=>{
 const f=fixture(t),before=f.db.prepare('SELECT total_changes() n').get().n;
 const s=await f.read({firm:0,role:0});assert.ok(s);assert.equal(s.model.population,25000000);assert.equal(s.model.addedPopulation,0);assert.equal(s.model.registeredTotal,null);
 assert.deepEqual(s.formal.players,{records:3,verifiedCivilIdentity:2,identityUnverified:1,verifiedAppointments:1,noRecordedAppointment:1,assignmentUnverified:0});
 assert.deepEqual(s.formal.npcs,{records:5,knownEconomicSlots:4,activeEconomicSlots:3,unverifiedEconomicSlots:1,verifiedCivilIdentity:2,identityUnverified:3,verifiedCivilSlots:2});
 assert.equal(s.formal.knownUniqueCivilIdentity,4);assert.equal(s.formal.nationalEmploymentTotal,null);assert.equal(s.formal.actualDutyTotal,null);
 assert.equal(s.sectors[0].verifiedPlayerAppointments,1);assert.equal(s.formal.employers.ownerReferences.registeredAccountReference,1);
 assert.equal(s.own.appointment,'verified-appointment');assert.equal(s.own.eligibilityQuote.roleOccupied,true);assert.equal(s.own.eligibilityQuote.existingCertificate,true);assert.equal(s.own.eligibilityQuote.canApply,null);
 assert.doesNotMatch(JSON.stringify(s),/account-a|account-b|civil-npc|civil-a|npc-pilot:fake/);
 assert.equal(f.db.prepare('SELECT total_changes() n').get().n,before);
});
test('duplicate cids, duplicate seats, orphan refs and closed/missing employer do not create appointments',async t=>{
 const f=fixture(t);f.put('npcs','1',{cid:'civil-b',generation:1});f.put('people','account-c',{cid:'civil-c',generation:1,firm:0,role:0});
 f.put('firms','0',{...body,staff:['account-a','account-c','orphan']});
 const s=await f.read();assert.equal(s.formal.duplicateCidRecords,2);assert.equal(s.formal.players.verifiedAppointments,0);assert.equal(s.formal.players.assignmentUnverified,2);
 assert.equal(s.formal.employers.orphanStaffReferences,1);assert.equal(s.own.appointment,'assignment-unverified');
 f.put('firms','0',{...body,staff:['account-a','account-a']});const m=await f.read({firm:0,role:1});
 assert.equal(m.formal.employers.malformedStaff,1);assert.equal(m.own.eligibilityQuote.status,'identity-or-roster-unverified');
});
test('formal guard rejects stale version and reset epoch race; no character, no read',async t=>{
 const f=fixture(t);assert.equal(await readAuthorizedFormalRegistry(f.bridge,{...opts,version:6}),null);
 f.db.prepare("DELETE FROM society_entities WHERE kind='people' AND entity_id='account-a'").run();assert.equal(await f.read(),null);
 f.put('people','account-a',p);
 let triggered=false;const bridge={prepare(sql){const prep=f.bridge.prepare(sql);if(!sql.startsWith('WITH head AS MATERIALIZED'))return prep;
  return {bind(...args){return {all(){const r=prep.bind(...args).all();f.db.prepare("UPDATE society_receipts SET world_ms=world_ms+1 WHERE request_id=?").run(epoch);triggered=true;return r}}}}}};
 assert.equal(await readAuthorizedFormalRegistry(bridge,opts),null);assert.equal(triggered,true);
});
test('actual owner router: signed cookie + map header only, POST rejected, old read unaffected',async t=>{
 const env=sandbox();t.after(()=>env.db.close());const {db}=env,{id,token}=await guest(db);
 db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify({now,format:2}));
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epoch,'initial-national-world',0,2,now-1000);
 const state=create(now);state.labour={};state.seeking={};act(state,id,{type:'shop',firm:6,price:18});
 Object.assign(state.people[id],{cid:'own-formal-cid',generation:2,firm:0,role:0});state.firms[0].staff=[id];
 env.XILE_DB.batch(writeState(env.XILE_DB,state,7));
 const original=env.XILE_DB.prepare;env.XILE_DB.prepare=q=>{assert.doesNotMatch(q,/\b(?:INSERT|UPDATE|DELETE|REPLACE)\b/i);return original(q)};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now+1000,rate:50,revision:2})}});
 const app=world63OwnerEntry({}),base='https://fixture.invalid/api/world/world63/society?feed=occupation-formal';
 const get=(query='',method='GET',signed=true,map=true)=>app.fetch(new Request(base+query,{method,headers:{
 ...(signed?{Cookie:'__Host-xile_session='+token}:{}),...(map?{'X-Xile-Map-Mode':'national-63'}:{})}}),env);
 const before=db.prepare('SELECT total_changes() n').get().n;
 assert.equal((await get('','POST')).status,405);assert.equal((await get('','GET',false)).status,401);assert.equal((await get('','GET',true,false)).status,403);
 assert.equal((await get('&firm=0&role=0&feed=occupation')).status,400);assert.equal((await get('&firm=0')).status,400);
 assert.equal((await get('&firm=00&role=1')).status,400);assert.equal((await get('&city=0')).status,400);
 const r=await get('&firm=0&role=0');assert.equal(r.status,200);const s=(await r.json()).formalPopulationRegistry;
 assert.equal(s.own.appointment,'verified-appointment');assert.equal(s.formal.npcs.records,3780);assert.equal(s.formal.npcs.verifiedCivilIdentity,0);assert.equal(s.model.population,25000000);assert.equal(s.formal.players.verifiedAppointments,1);
 assert.doesNotMatch(JSON.stringify(s),/own-formal-cid|token|funds/);assert.equal(db.prepare('SELECT total_changes() n').get().n,before);
});
test('legacy NPC CID proposal stable across revisions, preserves existing, refuses duplicates, no assumed generation',async()=>{
 const q={epochId:epoch,epochAt:now-1000,expectedVersion:7,index:10,rowRevision:6,linkedEconomicSlot:true,knownCidOwners:[]};
 const a=await proposeLegacyNpcCid(q),b=await proposeLegacyNpcCid({...q,expectedVersion:9,rowRevision:8});
 assert.equal(a.candidateCid,b.candidateCid);assert.equal(a.generation,null);assert.equal(a.canApply,false);assert.equal(a.writes,0);
 const c=await proposeLegacyNpcCid({...q,existingCid:'keep-me',cidType:'text',existingGeneration:9,generationType:'integer',knownCidOwners:['keep-me']});
 assert.equal(c.candidateCid,null);assert.equal(c.existingCid,'keep-me');assert.equal(c.generation,9);
 assert.equal((await proposeLegacyNpcCid({...q,knownCidOwners:[a.candidateCid]})).ok,false);
 assert.equal((await proposeLegacyNpcCid({...q,index:32})).ok,false);
 assert.equal((await proposeLegacyNpcCid({...q,historyProof:{source:'formal-legacy-life-continuity',epochId:epoch,epochAt:q.epochAt,index:q.index,rowRevision:q.rowRevision,firstLifeVerified:true}})).generation,1);
});


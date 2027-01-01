// Run through tools/fixtures/r852-family-own-vehicle-read-native-runner.mjs with exact candidate.
// Actual R852 packed household owner module loaded through a native VM.
// Only schema DDL, synthetic fixture data and private in-memory DB.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import fixtures from '../../tools/fixtures/r852-family-own-vehicle-read-schema.json' with { type:'json' };
import {fetchFormalHouseholdEconomy} from 'actual-packed-household-owner';

const path='https://xn--fjqz94a.shop/api/world/world63/household-economy';
const epoch='national-initial-world.formal.v1',stamp=100,now=1000,version=10,
 H='a'.repeat(64),uid='fixture-user',cid='fixture-cid',
 car={model:1,city:0,plate:'杏·00001',vehicleInstanceId:'12345678-1234-4123-8123-123456789012',purchased:100,insuredUntil:2000};
const person=(vehicle=car)=>({cid,generation:1,caravan:vehicle});
const world=(stock=[])=>({format:2,tick:2,now,districts:Array.from({length:63},(_,n)=>n===0?{preowned:stock}:{})});
function setup(t){
 const db=new DatabaseSync(':memory:'),queries=[];
 t.after(()=>db.close());db.exec('PRAGMA foreign_keys=OFF');
 for(const r of fixtures.tables)db.exec(r.sql);
 db.prepare('INSERT INTO society_world VALUES(1,?,?)').run(version,JSON.stringify(world()));
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epoch,'initial-national-world',0,1,stamp);
 const insert=db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)');
 insert.run('people',uid,version,JSON.stringify(person()));
 db.prepare('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
 .run(epoch,stamp,1,'fixture-pop','player',uid,1,cid,1,'fixture-registration','fixture-admission',H,version,2,
  JSON.stringify({household:'fixture-household',lifeState:'active',age:30}),H,now,'fixture-household-event');
 db.prepare('INSERT INTO society_pop_events VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
 .run(epoch,stamp,1,cid,1,'fixture-household-event','fixture-proof','household',version,now,1,2,'{}',H,H,
  JSON.stringify({household:'fixture-household',lifeState:'active',age:30}),H);
 db.exec('PRAGMA foreign_keys=ON');
 const own=vehicle=>db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(JSON.stringify(person(vehicle)),uid);
 let beforeSource=null;
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_DB:{prepare(sql){
  assert.match(sql,/^\s*(WITH|SELECT)\b/i);queries.push(sql);
  return {bind(...a){return {first:async()=>{if(beforeSource&&sql.includes('householdMatched'))beforeSource();return db.prepare(sql).get(...a)}}}};
 }}};
 const req=(suffix='',opts={})=>new Request(path+suffix,{headers:{'X-Xile-Map-Mode':'national-63','Sec-Fetch-Site':'same-origin'},...opts});
 const get=async(authorize=async()=>uid)=>{const r=await fetchFormalHouseholdEconomy(req(),env,authorize);return {status:r.status,body:await r.json()}};
 return {db,env,req,get,own,queries,insert,setBeforeSource:fn=>beforeSource=fn};
}
test('actual authenticated household handler reads current own title and household event without exposing identities',async t=>{
 const s=setup(t); const {status,body}=await s.get();
 assert.equal(status,200);assert.equal(body.ownCaravan.status,'slot-own-record');
 const q=body.ownVehicleSource;
 assert.equal(q.status,'unique-among-bounded-native-sources');
 assert.equal(q.currentHouseholdEvent,'current-life-household-event-matched');
 assert.equal(q.wholeFleetCoverage,false);assert.equal(q.householdOwnedVehicles,null);
 assert.equal(q.grantsDriving,false);assert.equal(q.sharedDriving,false);assert.equal(q.parkingOccupancy,null);
 assert.ok(s.queries.every(q=>/^\s*(WITH|SELECT)\b/.test(q)));
 const text=JSON.stringify(q);for(const privateValue of [uid,cid,car.plate,car.vehicleInstanceId,'fixture-household'])assert.ok(!text.includes(privateValue));
 const panel=await fetchFormalHouseholdEconomy(s.req('/panel.js'),s.env,async()=>uid);
 assert.equal(panel.status,200);assert.match(await panel.text(),/本人私家车来源/);
});
test('actual cross-source conflicts and large bounds remain explicitly unverified',async t=>{
 const s=setup(t),read=async()=>(await s.get()).body.ownVehicleSource;
 s.insert.run('people','fixture-other',version,JSON.stringify({cid:'fixture-other-cid',generation:1,caravan:car}));
 assert.equal((await read()).status,'duplicate-or-missing-title');
 s.db.prepare("DELETE FROM society_entities WHERE entity_id='fixture-other'").run();
 s.db.prepare('INSERT INTO society_npc_economic_principals VALUES(?,?,?,?,?,?,?,?,?,?)')
 .run('npc-economy:fixture',epoch,stamp,2,'fixture-npc-cid',1,1,now,0,JSON.stringify({caravan:{...car,plate:'杏·00002'}}));
 assert.equal((await read()).status,'duplicate-or-missing-title');
 s.db.prepare('DELETE FROM society_npc_economic_principals').run();
 s.db.prepare('UPDATE society_world SET body=?').run(JSON.stringify(world([{...car,vehicleInstanceId:'22345678-1234-4123-8123-123456789012'}])));
 assert.equal((await read()).status,'duplicate-or-missing-title');
 s.db.prepare('UPDATE society_world SET body=?').run(JSON.stringify(world()));
 assert.equal((await read()).status,'unique-among-bounded-native-sources');
 for(let i=0;i<256;i++)s.insert.run('people','fixture-extra-'+i,version,JSON.stringify({cid:'extra-cid-'+i,generation:1,caravan:null}));
 assert.equal((await read()).status,'source-coverage-unavailable');
});
test('missing, empty, malformed, nonprivate, expired-rental and stale snapshots remain distinct',async t=>{
 const s=setup(t),read=async()=>(await s.get()).body.ownVehicleSource;
 s.own(null);assert.equal((await read()).status,'own-slot-explicitly-empty');
 s.own({...car,plate:'invalid'});assert.equal((await read()).status,'unverified');
 s.own({...car,model:5});assert.equal((await read()).status,'not-private-passenger-model');
 const {insuredUntil,...rental}=car;s.own({...rental,rentedUntil:999});assert.equal((await read()).status,'unique-among-bounded-native-sources');
 s.own(car);s.setBeforeSource(()=>{s.setBeforeSource(null);s.db.prepare('UPDATE society_world SET version=version+1').run()});
 assert.equal((await read()).status,'snapshot-changed');
});
test('actual same-account role recheck, same-origin and read-only gate',async t=>{
 const s=setup(t);
 const denied=await s.get(async()=>null);assert.equal(denied.status,404);
 const post=await fetchFormalHouseholdEconomy(s.req('',{method:'POST'}),s.env,async()=>uid);assert.equal(post.status,405);
 const cross=await fetchFormalHouseholdEconomy(s.req('',{headers:{Origin:'https://other.example','Sec-Fetch-Site':'cross-site','X-Xile-Map-Mode':'national-63'}}),s.env,async()=>uid);assert.equal(cross.status,404);
 let calls=0;const switched=await s.get(async()=>{if(++calls===2)s.db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(JSON.stringify({cid:'different-cid',generation:2,caravan:null}),uid);return uid});
 assert.equal(switched.status,404);assert.ok(!JSON.stringify(switched.body).includes(car.plate));
});

test('current actual packed owner reveals only bounded civil enrollment evidence',async t=>{
 const s=setup(t),get=async()=>(await s.get()).body.formalFamilyEnrollment;
 let v=await get();assert.equal(v.ownMembership,'current-life-household-event-matched');assert.equal(v.registeredMemberCount,1);
 assert.equal(v.adult,true);assert.equal(v.licenceRecord,'no-current-native-record');assert.equal(v.grantsDriving,false);assert.equal(v.grantsPurchase,false);assert.equal(v.sharedRights,false);
 s.db.exec('PRAGMA foreign_keys=OFF');
 const next=JSON.stringify({household:'fixture-household',lifeState:'active',age:31});
 s.db.prepare('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
  .run(epoch,stamp,2,'fixture-pop-two','player','fixture-two',1,'fixture-cid-two',1,'fixture-registration-two','fixture-admission-two',H,version,2,next,H,now,'fixture-event-two');
 v=await get();assert.equal(v.rosterCoverage,'incomplete-or-cap');assert.equal(v.registeredMemberCount,null);
 s.db.prepare('INSERT INTO society_pop_events VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
  .run(epoch,stamp,2,'fixture-cid-two',1,'fixture-event-two','fixture-proof-two','household',version,now,1,2,'{}',H,H,next,H);
 v=await get();assert.equal(v.registeredMemberCount,2);assert.equal(v.rosterCoverage,'current-formal-registered-members-only');
 for(const secret of [uid,cid,'fixture-cid-two','fixture-household'])assert.ok(!JSON.stringify(v).includes(secret));
 const panel=await fetchFormalHouseholdEconomy(s.req('/panel.js'),s.env,async()=>uid);assert.match(await panel.text(),/实际登记家庭/);
 assert.ok(s.queries.every(q=>/^\s*(WITH|SELECT)\b/.test(q)));
});

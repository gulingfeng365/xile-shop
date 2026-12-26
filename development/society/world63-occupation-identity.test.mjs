import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readOccupationIdentity,readOccupationIdentities,readDistrictPopulation,readRegisteredEmployerRoster} from './world63-occupation-identity.mjs';
import {occupationCapacityPlan,populationGroup} from './world63-occupation-roster.mjs';

const formal='national-initial-world.formal.v2', district='YD-XL-XLC-YX', scope={epochId:formal,expectedVersion:41};
function fixture(t){
 const db=new DatabaseSync(':memory:'); t.after(()=>db.close());
 db.exec(`CREATE TABLE society_world(singleton INTEGER PRIMARY KEY, version INTEGER NOT NULL,body TEXT NOT NULL);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER NOT NULL,body TEXT NOT NULL,PRIMARY KEY(kind,entity_id));
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER,PRIMARY KEY(actor,request_id));
 INSERT INTO society_world VALUES(1,41,'{"format":2}');
 INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,100),('','national-initial-world.formal.v2','initial-national-world',0,2,200);`);
 const put=(kind,id,body,rev=7)=>db.prepare('INSERT OR REPLACE INTO society_entities VALUES(?,?,?,?)').run(kind,String(id),rev,JSON.stringify(body));
 put('firms',1,{city:0,sector:1,open:true,sealed:0});
 put('npcs',5,{activity:'出勤',skill:15,household:2});put('npcs',6,{});
 const log=[];
 const api={prepare(sql){log.push(sql);return{bind(ids){return{all:async()=>({results:db.prepare(sql).all({'1':ids})})}}}}};
 return {db,api,put,log,one:(index=5,over={})=>readOccupationIdentity(api,{...scope,index,...over})};
}
test('joins persisted fixed occupation, published catalog label and world epoch; no invented CID/district/generation/dispatch',async t=>{
 const f=fixture(t);const r=await f.one();
 assert.equal(r.ok,true);assert.equal(r.id,'civic-5');assert.equal(r.epochAt,200);assert.equal(r.displayName,'杨青禾');
 assert.equal(r.roleTitle,'警员');assert.equal(r.employerOpen,true);assert.equal(r.citySource,'workplace');
 assert.deepEqual([r.cid,r.generation,r.districtId],[null,null,null]);
 assert.deepEqual(r.blocked,['cid-unverified','generation-unverified','residence-unverified']);
 assert.equal(r.dispatchEligible,false);assert.equal(r.formalPresence,false);assert.equal(r.assignmentVerified,false);
 assert.equal(f.log.length,1);assert.doesNotMatch(f.log[0],/\bpeople\b|\busers\b|\bINSERT\b|\bUPDATE\b|\bDELETE\b/i);
});
test('requires exact committed epoch and head, existing canonical NPC and corresponding geography',async t=>{
 const f=fixture(t);
 for(const [over,code] of [[{epochId:'national-initial-world.formal.v1'},'epoch-unavailable'],[{expectedVersion:40},'stale-world'],[{index:8},'npc-unverified'],[{index:3780},'invalid-scope'],[{index:'5'},'invalid-scope']])
  assert.equal((await f.one(5,over)).code,code);
 f.put('firms',1,{city:3,sector:1});assert.equal((await f.one()).code,'employer-unverified');
 f.put('firms',1,{city:0,sector:1});f.put('npcs',5,{},42);assert.equal((await f.one()).code,'npc-unverified');
 f.put('npcs',5,{deceased:true});assert.equal((await f.one()).code,'npc-unavailable');
});
test('keeps genuine later generation, rejects boolean age/generation and invalid residence; no lifecycle default',async t=>{
 const f=fixture(t);f.put('npcs',5,{cid:'test-character',generation:3,districtId:district});
 let r=await f.one();assert.deepEqual([r.cid,r.generation,r.districtId,r.revision],['test-character',3,district,7]);
 assert.deepEqual(r.blocked,[]);assert.equal(r.assignmentVerified,false);
 f.put('npcs',5,{cid:22,generation:true,districtId:false});r=await f.one();assert.deepEqual([r.cid,r.generation,r.districtId],[null,null,null]);
 f.put('npcs',5,{cid:'',generation:0,districtId:'  '});assert.equal((await f.one()).blocked.length,3);
});
test('district joins a bounded actual sample without counting it twice or treating a worker as a resident of the office',async t=>{
 const f=fixture(t);const plan=occupationCapacityPlan(),q={...scope,city:0,districtId:district,indices:[5,5,6]};
 f.put('npcs',5,{cid:'test-one',generation:1,districtId:district});
 const result=await readDistrictPopulation(f.api,q,plan);
 assert.equal(f.log.length,1);assert.deepEqual(result.coverage,{requested:3,unique:2,inDistrict:1,unlocated:1,elsewhere:0,complete:false});
 assert.equal(result.model.population,populationGroup(plan,0,district).population);
 assert.equal(result.addedPopulation,0);assert.equal(result.registeredEmployment,null);
 f.put('npcs',6,{cid:'test-one',generation:1,districtId:district});
 assert.equal((await readDistrictPopulation(f.api,q,plan)).code,'duplicate-character');
 assert.equal((await readDistrictPopulation(f.api,{...q,indices:[],expectedVersion:1},plan)).code,'stale-world');
 assert.equal((await readDistrictPopulation(f.api,{...q,indices:Array(61).fill(5)},plan)).code,'invalid-scope');
 assert.equal((await readDistrictPopulation(f.api,{...q,city:62},plan)).code,'unknown-district');
});
test('25M model is conserved across precisely 296 districts, never 12 counts per person; residual stays unknown',()=>{
 const plan=occupationCapacityPlan();let pop=0,districts=0,workers=0,unknown=0;
 for(const c of plan.cities)for(const d of c.occupations[0].districts){
  const g=populationGroup(plan,c.city,d.id);districts++;pop+=g.population;unknown+=g.counts.unclassified;
  for(let i=0;i<12;i++)workers+=g.counts['employed:'+i];
  assert.equal(g.population,Object.values(g.counts).reduce((x,y)=>x+y,0));
  for(const k of ['retired','minor','unemployed','otherInactive'])assert.equal(g.counts[k],0);
 }
 assert.deepEqual([plan.cities.length,districts,pop,workers,unknown],[63,296,25000000,11791445,13208555]);
});
test('one atomic PK-bounded read for batch; missing records do not turn into generated names',async t=>{
 const f=fixture(t);assert.equal((await readOccupationIdentities(f.api,{...scope,indices:[5,6,5]})).rows.length,2);
 const plan=f.db.prepare('EXPLAIN QUERY PLAN '+f.log[0]).all({'1':'[5,6]'}).map(r=>r.detail).join('\n');
 assert.match(plan,/SEARCH n USING INDEX.*kind=\? AND entity_id=\?/);assert.match(plan,/SEARCH f USING INDEX.*kind=\? AND entity_id=\?/);
 assert.equal((await readOccupationIdentities(f.api,{...scope,indices:[7]})).code,'npc-unverified');
});
test('63 post-founding firms use actual stored city and sector, not fixed formulas or fake slots',async t=>{
 const f=fixture(t),firmId=756,idx=5*firmId;
 f.put('firms',firmId,{city:37,sector:8,open:true,sealed:0});
 f.put('npcs',idx,{activity:'待命'});f.put('npcs',idx+4,{});
 const out=await readRegisteredEmployerRoster(f.api,{...scope,firmId});
 assert.equal(out.ok,true);assert.equal(out.records.length,2);assert.equal(out.verifiedStored,2);
 assert.deepEqual(out.missing.sort((a,b)=>a-b),[idx+1,idx+2,idx+3]);
 for(const r of out.records){
  assert.equal(r.city,37);assert.equal(r.sector,8);assert.equal(r.evidence,'persisted-employer-roster');
  assert.equal(r.firmId,firmId);assert.equal(r.cid,null);assert.equal(r.dispatchEligible,false);
 }
 assert.equal(out.vacancies,null);assert.equal(out.addedPopulation,0);assert.equal(f.log.length,1);
 assert.equal((await f.one(idx)).code,'invalid-scope');
});
test('a nonexistent employer is not a five-slot open workplace; corrupt stored rows are never downgraded to missing',async t=>{
 const f=fixture(t),read=id=>readRegisteredEmployerRoster(f.api,{...scope,firmId:id});
 assert.equal((await read(757)).code,'employer-unverified');
 assert.equal((await read(Number.MAX_SAFE_INTEGER)).code,'invalid-employer');
 f.put('firms',757,{city:3,sector:10,open:false,sealed:1});
 const empty=await read(757);assert.equal(empty.ok,true);assert.equal(empty.verifiedStored,0);assert.equal(empty.missing.length,5);
 f.put('npcs',757*5,{},99);assert.equal((await read(757)).code,'npc-unverified');
 f.put('firms',758,{city:63,sector:1,open:true,sealed:0});assert.equal((await read(758)).code,'employer-unverified');
});

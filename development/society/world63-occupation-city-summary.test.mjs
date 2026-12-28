import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {byCity,markets,employmentTick,scaleOf} from '../../site/city2d-employment.js';
import {readCityOccupationSummary} from './world63-occupation-city-summary.mjs';

const epochId='national-initial-world.formal.v2',version=9,scope={epochId,expectedVersion:version,city:22};
function fixture(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec(`CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER,PRIMARY KEY(actor,request_id));
 INSERT INTO society_receipts VALUES('','national-initial-world.formal.v2','initial-national-world',0,2,500);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));`);
 const save=(s={labour:{},seeking:{}},v=version)=>db.prepare('INSERT OR REPLACE INTO society_world VALUES(1,?,?)').run(v,JSON.stringify({format:2,...s}));
 const entity=(kind,id,body={},rev=version)=>db.prepare('INSERT OR REPLACE INTO society_entities VALUES(?,?,?,?)').run(kind,String(id),rev,JSON.stringify(body));
 save();
 let reads=0,lastSql;
 const api={prepare(sql){reads++;lastSql=sql;return {bind(a,b,c){return {all:async()=>({results:db.prepare(sql).all({'1':a,'2':b,'3':c})})}}}}};
 return {db,save,entity,read:(s=scope)=>readCityOccupationSummary(api,s),reads:()=>reads,lastSql:()=>lastSql};
}
function putRoster(f,id,city,sector,people=5){
 f.entity('firms',id,{city,sector});
 for(let i=0;i<people;i++)f.entity('npcs',id*5+i,{});
}
test('one SQL version, all districts and sectors; fixed and extended records separately without claiming employment',async t=>{
 const f=fixture(t);
 for(let i=0;i<12;i++)putRoster(f,22*12+i,22,i);
 putRoster(f,756,22,6,4);putRoster(f,817,22,8);putRoster(f,818,62,10);putRoster(f,819,22,1);
 // Field presence is NOT identity attestation, even if they are present.
 f.entity('npcs',756*5,{cid:'not-authoritatively-verified',generation:1,districtId:'YD-JH-01-D01'});
 f.entity('npcs',817*5,{},99);
 // Same numerical index under a different kind never joins the NPC table.
 f.entity('people',756*5+4,{private:'never read'});
 f.save({labour:{1227:[0,-27],1228:[0,-80],1229:[0,-28],1230:[0,83],1234:[0,-10],1235:[0,10]},seeking:{'YD-JH-01-D01':52}});
 const r=await f.read();assert.equal(r.ok,true,JSON.stringify(r));assert.equal(f.reads(),1);
 assert.equal(r.sectors.length,12);assert.equal(r.population,byCity[22].filter(r=>r.sector===0).reduce((a,r)=>a+r.population,0));
 assert.equal(r.savedSimulation.seeking,52);assert.equal(r.savedSimulation.employed,r.baseline.employed-52);
 assert.equal(r.savedSimulation.employed+r.savedSimulation.seeking+r.savedSimulation.unclassified,r.population);
 assert.equal(r.sectors[6].modelEmployed,r.sectors[6].baselineEmployed+83);
 assert.deepEqual(r.roster.fixed,{matchedEmployers:12,storedRecords:60,validRecords:60,civilFieldsPresent:0,missingRecords:0});
 assert.deepEqual(r.roster.extended,{matchedEmployers:2,storedRecords:9,validRecords:8,civilFieldsPresent:1,missingRecords:1});
 assert.equal(r.sectors[6].roster.extended.storedRecords,4);assert.equal(r.sectors[8].roster.extended.storedRecords,5);
 assert.equal(r.roster.verifiedNamedWorkers,null);assert.equal(r.roster.coverage.complete,false);
 assert.equal(r.registeredEmployment,null);assert.equal(r.roster.addedPopulation,0);assert.equal(r.completePinnedCounts,false);
 assert.ok(!JSON.stringify(r).includes('not-authoritatively-verified'));
 assert.ok(!JSON.stringify(r).includes('never read'));
});
test('missing or corrupt workplace link does not fabricate five workers; count known holes only',async t=>{
 const f=fixture(t);
 putRoster(f,22*12,22,1); // mismatched sector, cannot reassign to another sector
 putRoster(f,22*12+1,22,1,2);putRoster(f,756,22,6,2);
 putRoster(f,757,22,99);putRoster(f,758,999,6);
 const r=await f.read();assert.equal(r.ok,true);assert.equal(r.roster.coverage.fixedUnavailableEmployers,11);
 assert.equal(r.roster.fixed.matchedEmployers,1);assert.equal(r.roster.fixed.storedRecords,2);assert.equal(r.roster.extended.matchedEmployers,1);
 assert.equal(r.roster.extended.storedRecords,2);assert.equal(r.sectors[0].roster.fixed.storedRecords,0);
 assert.equal(r.roster.coverage.extendedUnavailableFirmIdsInWindow,62);
 assert.equal(r.roster.verifiedNamedWorkers,null);
});
test('district pools conserved independently; no cancellation of local shortages across city',async t=>{
 const f=fixture(t),[a,b]=byCity[22].filter(r=>r.sector===0);
 f.save({labour:{[a.key]:[0,-2],[b.key]:[0,2]},seeking:{}});
 assert.equal((await f.read()).code,'district-labor-not-conserved');
 for(const raw of [null,[true,0],[0,1.5],'[0,0]',{},[0,0,0]]){
  f.save({labour:{[a.key]:raw},seeking:{}});
  assert.equal((await f.read()).code,'invalid-market-delta');
 }
 for(const pool of [null,-1,'0',false,1.2]){
  f.save({labour:{},seeking:{[a.id]:pool}});
  assert.equal((await f.read()).code,'invalid-seeking-pool');
 }
 f.save({labour:{[a.key]:[0,100000000]},seeking:{}});assert.equal((await f.read()).code,'impossible-market-count');
});
test('empty, stale or incompatible world and wrong city fail closed before returning totals',async t=>{
 const f=fixture(t);
 assert.equal((await f.read({...scope,city:63})).code,'invalid-scope');
 assert.equal(f.reads(),0);
 f.save({labour:{}});assert.equal((await f.read()).code,'shift-ledger-unavailable');
 f.save({labour:{},seeking:{}});assert.equal((await f.read({...scope,expectedVersion:version-1})).code,'stale-world');
 assert.equal((await f.read({...scope,epochId:'national-initial-world.formal.v1'})).code,'epoch-unavailable');
 f.db.exec('DELETE FROM society_world');assert.equal((await f.read()).code,'incomplete-snapshot');
});
test('all 63 cities after 24 actual economic shifts, all 296 districts and model 25M conservation; known range 3780+315 persisted records (fixture)',async t=>{
 const f=fixture(t);
 for(let i=0;i<756;i++)putRoster(f,i,Math.floor(i/12),i%12);
 for(let i=0;i<63;i++)putRoster(f,756+i,i,[6,8,10][i%3]);
 const s={tick:0,firms:Array.from({length:756},(_,i)=>({city:Math.floor(i/12),sector:i%12,stock:20,orders:0,cash:1000,open:true,hiring:true})),districts:Array.from({length:63},()=>({support:40}))};
 for(let tick=1;tick<=24;tick++){s.tick=tick;for(const f of s.firms)f.stock=tick<=12||f.sector%2?20:5;employmentTick(s)}
 f.save({labour:s.labour,seeking:s.seeking});
 let pop=0,employed=0,seeking=0,unclassified=0,districts=0,fixed=0,extended=0;
 for(let city=0;city<63;city++){
  const r=await f.read({...scope,city});assert.equal(r.ok,true,JSON.stringify(r));
  pop+=r.population;employed+=r.savedSimulation.employed;seeking+=r.savedSimulation.seeking;unclassified+=r.savedSimulation.unclassified;districts+=r.districtCount;
  fixed+=r.roster.fixed.storedRecords;extended+=r.roster.extended.storedRecords;
 }
 assert.equal(employed,markets.reduce((a,r)=>a+scaleOf(r,s.labour).workers,0));
 assert.equal(seeking,Object.values(s.seeking).reduce((a,b)=>a+b,0));assert.ok(seeking>0);
 assert.deepEqual([pop,employed+seeking,unclassified,districts,fixed,extended],[25000000,11791445,13208555,296,3780,315]);
 assert.equal(f.reads(),63);
});

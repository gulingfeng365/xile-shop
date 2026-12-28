import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {markets,byCity,employmentTick,scaleOf} from '../../site/city2d-employment.js';
import {readDistrictOccupationFlow} from './world63-occupation-district-flow.mjs';

const epochId='national-initial-world.formal.v2',expectedVersion=9,city=22,districtId='YD-JH-01-D01';
const scope={city,districtId,epochId,expectedVersion};
function fixture(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec(`CREATE TABLE society_world(singleton INTEGER PRIMARY KEY, version INTEGER, body TEXT);
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER,PRIMARY KEY(actor,request_id));
 INSERT INTO society_receipts VALUES('','national-initial-world.formal.v2','initial-national-world',0,2,500);`);
 const save=(s,version=9)=>db.prepare('INSERT OR REPLACE INTO society_world VALUES(1,?,?)').run(version,JSON.stringify({format:2,...s}));
 save({labour:{},seeking:{}});
 let reads=0;
 const api={prepare(sql){reads++;return {bind(a,b){return {all:async()=>({results:db.prepare(sql).all({'1':a,'2':b})})}}}}};
 return {db,save,read:(s=scope)=>readDistrictOccupationFlow(api,s),reads:()=>reads};
}
test('joins correct 12 national sector keys to saved shifts without inventing names/ages/extra people',async t=>{
 const f=fixture(t),labour={1227:[0,-27],1228:[0,-80],1229:[0,-28],1230:[0,83],1234:[0,-10],1235:[0,10]};
 f.save({labour,seeking:{[districtId]:52}});
 const r=await f.read();assert.equal(r.ok,true);assert.equal(f.reads(),1);
 assert.deepEqual(r.baseline,{jobs:491390,employed:456995});
 assert.deepEqual(r.savedSimulation,{jobs:491390,employed:456943,seeking:52,unclassified:470921});
 assert.equal(r.population,927916);assert.equal(r.sectors.length,12);assert.equal(r.sectors[6].employmentDelta,83);
 assert.equal(r.verifiedNamedWorkers,null);assert.equal(r.completePinnedCounts,false);
 assert.deepEqual(r.demographics,{minor:null,retired:null,otherInactive:null});
});
test('true initialized sparse ledger, no template substitution, no wrong district or stale epoch',async t=>{
 const f=fixture(t);const r=await f.read();assert.equal(r.ok,true);assert.equal(r.savedSimulation.seeking,0);
 assert.equal(r.baseline.employed,r.savedSimulation.employed);
 f.save({labour:{}});assert.equal((await f.read()).code,'shift-ledger-unavailable');
 f.save({labour:{},seeking:{}});assert.equal((await f.read({...scope,expectedVersion:8})).code,'stale-world');
 assert.equal((await f.read({...scope,epochId:'national-initial-world.formal.v1'})).code,'epoch-unavailable');
 assert.equal((await f.read({...scope,city:0})).code,'unknown-district');
 assert.equal((await f.read({...scope,districtId:'$.seeking'})).code,'unknown-district');
});
test('rejects malformed deltas, impossible hiring and unbacked district transfers',async t=>{
 const f=fixture(t);
 for(const val of [null,[true,0],[0,0,0],[0,1.5],'[0,0]',{}]){
  f.save({labour:{1224:val},seeking:{}});assert.equal((await f.read()).code,'invalid-market-delta');
 }
 for(const val of [false,null,-1,'0',1.5]){
  f.save({labour:{},seeking:{[districtId]:val}});assert.equal((await f.read()).code,'invalid-seeking-pool');
 }
 f.save({labour:{1224:[0,10000000]},seeking:{}});assert.equal((await f.read()).code,'impossible-market-count');
 f.save({labour:{1224:[0,-2]},seeking:{[districtId]:1}});assert.equal((await f.read()).code,'district-labor-not-conserved');
});
test('runs real employmentTick then reconciles every real district to exactly 25 million',async t=>{
 const f=fixture(t);
 const state={tick:0,firms:Array.from({length:63*12},(_,i)=>({city:Math.floor(i/12),sector:i%12,stock:20,orders:0,cash:1000,open:true,hiring:true})),districts:Array.from({length:63},()=>({support:40}))};
 for(let n=1;n<=24;n++){state.tick=n;for(const firm of state.firms)firm.stock=n<=12||firm.sector%2?20:5;employmentTick(state);}
 assert.ok(Object.keys(state.labour).length>0);assert.ok(Object.keys(state.seeking).length>0);
 f.save({labour:state.labour,seeking:state.seeking});
 let pop=0,totalEmployed=0,totalSeeking=0,totalResidual=0,n=0;
 for(const c of byCity)for(const d of c.filter(r=>r.sector===0)){
  const r=await f.read({...scope,city:d.city,districtId:d.id});
  assert.equal(r.ok,true,d.id);n++;pop+=r.population;totalEmployed+=r.savedSimulation.employed;totalSeeking+=r.savedSimulation.seeking;totalResidual+=r.savedSimulation.unclassified;
  assert.equal(r.savedSimulation.seeking,state.seeking[d.id]??0);
 }
 assert.equal(totalEmployed,markets.reduce((a,r)=>a+scaleOf(r,state.labour).workers,0));
 assert.ok(totalSeeking>0);assert.deepEqual([n,pop,totalEmployed+totalSeeking,totalResidual],[296,25000000,11791445,13208555]);
 assert.equal(totalEmployed+totalSeeking+totalResidual,pop);
});

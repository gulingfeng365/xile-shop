import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {projectOwnCaravanSlot} from './world63-own-caravan-summary.mjs';
import {composeOwnCaravanHouseholdModule} from './world63-own-caravan-household-compose.mjs';

const source=readFileSync(new URL('./world63-formal-household-economy.mjs',import.meta.url),'utf8');
const projectorSource=readFileSync(new URL('./world63-own-caravan-summary.mjs',import.meta.url),'utf8');
const candidate=composeOwnCaravanHouseholdModule(source,projectorSource);
const moduleURL=s=>'data:text/javascript;charset=utf-8,'+encodeURIComponent(s);
const old=await import(moduleURL(source)),next=await import(moduleURL(candidate));
const api=next.formalHouseholdPath;
const fixture=()=>{
 const db=new DatabaseSync(':memory:');
 db.exec(`
 CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER,PRIMARY KEY(actor,request_id));
 CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER,frozen INTEGER);
 CREATE TABLE player_homes(user_id TEXT PRIMARY KEY,family_json TEXT);
 CREATE TABLE xile_marriage_member_v1(user_id TEXT PRIMARY KEY,certificate_id TEXT);
 CREATE TABLE xile_marriage_certificate_v1(id TEXT PRIMARY KEY);
 CREATE TABLE xile_marriage_app_v1(id TEXT PRIMARY KEY,proposer TEXT,recipient TEXT,state TEXT);
 INSERT INTO society_world VALUES(1,20,'{"format":2,"tick":62,"now":2000000}');
 INSERT INTO bank_accounts VALUES('self',76,0),('peer',9999,0);
 INSERT INTO society_receipts VALUES('','national-initial-world.formal.v2','initial-national-world',0,2,1000000);
 INSERT INTO player_homes VALUES('self','[{"name":"private fixture","relation":"family"}]');
 `);
 const person={cid:'self-cid-fixture',generation:2,energy:95,bag:{6:1},servings:0};
 const car={vehicleInstanceId:'aabbccdd-0000-4000-8000-000000000000',city:0,model:1,purchased:1000000,
  plate:'杏·00001',insuredUntil:1900000,vehicleParking:{key:'private-parking-fixture'}};
 const row=db.prepare('INSERT OR REPLACE INTO society_entities VALUES(?,?,?,?)');
 const update=person=>row.run('people','self',20,JSON.stringify(person));
 update(person);
 row.run('people','peer',20,JSON.stringify({...person,cid:'peer-secret-fixture',caravan:{...car,plate:'杏·00099',vehicleInstanceId:'aaaaaaaa-0000-4000-8000-000000000099'}}));
 const queries=[];
 const binding={prepare(sql){queries.push(sql);assert.match(sql,/^WITH/);const q=db.prepare(sql);return {bind(actor){assert.equal(actor,'self');return {async first(){return q.get({1:actor})}}}}}};
 const env={XILE_DB:binding,SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1'};
 const request=(path=api,options={})=>new Request('https://game.invalid'+path,{...options,headers:{'X-Xile-Map-Mode':'national-63',...options.headers}});
 const changes=()=>db.prepare('SELECT total_changes() n').get().n;
 return {db,person,car,update,env,request,queries,changes}
};
test('exact source modifications are reversible; SQL and existing fields untouched',async t=>{
 assert.equal(composeOwnCaravanHouseholdModule(candidate,projectorSource,{reverse:true}),source);
 assert.equal(next.formalHouseholdSQL,old.formalHouseholdSQL);
 assert.deepEqual(Object.keys(next),Object.keys(old));
 assert.equal(typeof next.formalHouseholdProjection,'function');
 assert.equal(next.projectOwnCaravanSlot,undefined);
 assert.throws(()=>composeOwnCaravanHouseholdModule(source,projectOwnCaravanSlot),/source string/);
 assert.throws(()=>composeOwnCaravanHouseholdModule(source.replace('export function formalHouseholdProjection(row){','function formalHouseholdProjection(row){'),projectorSource));
 assert.throws(()=>composeOwnCaravanHouseholdModule(candidate,projectorSource));
 const f=fixture();t.after(()=>f.db.close());
 const previous=await old.readFormalHouseholdEconomy(f.env.XILE_DB,'self');
 const updated=await next.readFormalHouseholdEconomy(f.env.XILE_DB,'self');const {ownCaravan,...unchanged}=updated;
 assert.deepEqual(unchanged,previous);assert.equal(ownCaravan.status,'slot-not-recorded')
});
test('native self query distinguishes missing/explicit empty, verified-looking marker, rental expiry and malformed records',async t=>{
 const f=fixture();t.after(()=>f.db.close());
 const rental={...f.car};delete rental.insuredUntil;rental.rentedUntil=2100000;
 const cases=[
  [{},'slot-not-recorded',null], [{caravan:null},'slot-explicitly-empty',0],
  [{caravan:f.car},'slot-own-record',1], [{caravan:rental},'slot-rental-record',1],
  [{caravan:{...rental,rentedUntil:1900000}},'slot-expired-rental-record',1],
  [{caravan:{...f.car,vehicleInstanceId:'legacy'}},'slot-record-unverified',null],
  [{caravan:{...f.car,plate:'泽·00001'}},'slot-record-unverified',null],
  [{caravan:{...f.car,ownerId:'peer'}},'slot-record-unverified',null],
  [{caravan:{...f.car,rentedUntil:2100000}},'slot-record-unverified',null],
  [{caravan:{...f.car,purchased:3000000}},'slot-record-unverified',null],
  [{caravan:{...f.car,listing:4}},'slot-record-unverified',null]
 ];
 for(const [field,status,count] of cases){
  f.update({...f.person,...field});const before=f.changes();
  const r=await next.fetchFormalHouseholdEconomy(f.request(),f.env,()=> 'self');
  assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'private, no-store');
  const v=await r.json(),q=v.ownCaravan;assert.equal(q.status,status);assert.equal(q.slotRecordCount,count);
  assert.equal(q.householdOwnedVehicles,null);assert.equal(q.householdRentalVehicles,null);
  assert.equal(q.independentTitleProof,false);assert.equal(q.grantsDriving,false);
  const wire=JSON.stringify(q);
  for(const hidden of ['self-cid-fixture','peer-secret-fixture','aabbccdd','aaaaaaaa','杏','private-parking-fixture'])assert.ok(!wire.includes(hidden));
  assert.equal(f.changes(),before);
 }
});
test('existing authentication/life recheck and read-only route still deny foreign, stale or write requests',async t=>{
 const f=fixture();t.after(()=>f.db.close());
 const before=f.changes();
 for(const [path,opts] of [[api+'?actor=peer',{}],[api,{headers:{origin:'https://foreign.invalid'}}],[api,{headers:{'X-Xile-Map-Mode':'preview'}}]]){
  assert.equal((await next.fetchFormalHouseholdEconomy(f.request(path,opts),f.env,()=> 'self')).status,404)
 }
 assert.equal((await next.fetchFormalHouseholdEconomy(f.request(api,{method:'POST'}),f.env,()=> 'self')).status,405);
 let n=0;assert.equal((await next.fetchFormalHouseholdEconomy(f.request(),f.env,()=>++n===1?'self':'peer')).status,404);
 assert.equal(f.changes(),before);
 f.update({...f.person,cid:null});assert.notEqual((await next.fetchFormalHouseholdEconomy(f.request(),f.env,()=> 'self')).status,200);
 f.update(f.person);n=0;
 assert.equal((await next.fetchFormalHouseholdEconomy(f.request(),f.env,()=>{if(++n===2)f.update({...f.person,generation:3});return 'self'})).status,404);
});
test('protected panel script retains existing scope, renders explicit unknown without claiming whole-household ownership',async t=>{
 const f=fixture();t.after(()=>f.db.close());
 const r=await next.fetchFormalHouseholdEconomy(f.request(api+'/panel.js'),f.env,()=> 'self');
 assert.equal(r.status,200);const js=await r.text();assert.doesNotThrow(()=>new Function(js));
 assert.match(js,/未见登记记录（未知，并非无车）/);assert.match(js,/本人的该登记栏明确为空/);
 assert.match(js,/未核验全家庭车辆、独立产权、车位、共享驾驶及地图实车/);
 assert.match(js,/正式家庭经济/);
});

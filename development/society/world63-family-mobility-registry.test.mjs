import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sandbox} from './preview.mjs';
import {localFamily,localFoot,testMembers,household} from './world63-family-mobility-fixture.mjs';
import {prepareFamilyTrade,readFamily} from './world63-family-mobility.mjs';
import {readState} from './storage.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {quoteCar} from '../../site/city2d-fleet.js';
import {principalMigrationDDL,readFormalNpcPrincipal,openFormalNpcPrincipal,
 formalNpcEconomyPrincipalAuthority as npcAuth} from './world63-formal-npc-economy-principal.mjs';
import {createFamilyRegistry,familyRegistryAuthority as auth} from './world63-family-mobility-registry.mjs';
import {actualIncomeReadAuthority} from './world63-c38-income-distribution.mjs';

const world=expand(region(simulate(0)),0,()=>{}),manifestId=household.manifestId;
function sources(t){
 const env=sandbox();t.after(()=>env.db.close());
 return env;
}
async function generated(t){
 const env=sources(t),{db,XILE_DB}=env;
 const local=await localFamily(env,{members:[]}),m=await local.addGenerated(1);
 const q={...local.head(),ordinal:m.ordinal};
 db.exec(readFileSync(new URL('./world63-residential-unit-registration-candidate.sql',import.meta.url),'utf8'));
 db.exec('BEGIN');
 for(const statement of principalMigrationDDL)db.exec(statement);
 db.exec('COMMIT');
 const account=await readFormalNpcPrincipal(XILE_DB,q,npcAuth);
 assert.equal(account.ok,true);
 assert.equal(account.nativeMarketAccount,false);
 return {env,q,m,local};
}
const trusted=(_env,q)=>({...q,verified:true,members:q.members.map(m=>({...m,kind:'private',licensed:true}))});
const reader=(readInputs=trusted,options={})=>createFamilyRegistry({manifestId,world,readInputs,...options},auth);

test('typed account absence and zero opening are both unknown stock, never a shadow player',async t=>{
 const {env,q}=await generated(t),{db,XILE_DB}=env;
 assert.equal(createFamilyRegistry({manifestId,world,readInputs:trusted}),null);
 const initial=await reader()(env,q);
 assert.equal(initial.completeTitleRead,false);assert.equal(initial.garage,null);
 const account=await openFormalNpcPrincipal(XILE_DB,q,npcAuth);
 assert.ok(account.nativeMarketAccount);assert.equal(account.deposit,0);
 const before=db.prepare('SELECT total_changes() n').get().n;
 const observation=await reader((_env,req)=>{
  assert.ok(!JSON.stringify(req).includes('npc-economy:'));
  const result=trusted(env,req);
  result.members[0].caravan={vehicleInstanceId:crypto.randomUUID()};
  result.members[0].titleChecked=true;
  return result;
 })(env,q);
 assert.equal(observation.completeTitleRead,false);
 assert.equal(observation.garage,null);
 assert.equal(observation.demand,null);
 assert.equal(db.prepare('SELECT total_changes() n').get().n,before);
 assert.equal(db.prepare('SELECT count(*) n FROM users').get().n,0);
 assert.equal(db.prepare("SELECT count(*) n FROM society_entities WHERE kind='people'").get().n,0);
 assert.throws(()=>db.prepare("INSERT INTO society_receipts VALUES(?,?,?,?,?,?)")
  .run(account.principalKey,'vehicle','npc-vehicle',-1,q.worldVersion+1,q.worldMs),/npc_zero_or_kind/);
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts').get().deposit,0);
});

test('native player postings backed by current membership, no storage injection, duplicate or stale title proof',async t=>{
 const env=sources(t),{db,XILE_DB}=env,{ids,head,event}=await localFamily(env);
 const initial=await reader()(env,head());
 assert.equal(initial.garage.registered,0);
 assert.equal(initial.garage.mapVehicles,null);
 const cmd={type:'registerCar',city:0,model:1,price:quoteCar(1).total};
 const motion=await localFoot(env,ids[0],world);
 await XILE_DB.batch(await prepareFamilyTrade(XILE_DB,{...head(),uid:ids[0],owner:testMembers[0],
  request:'buy',motion,kind:'private',world,peers:[]},cmd));
 const title=(await readState(XILE_DB)).state.people[ids[0]].caravan;
 const changes=()=>db.prepare('SELECT total_changes() n').get().n;
 const before=changes();
 const read=fn=>reader((e,f)=>fn(trusted(e,f)))(env,head());
 const current=await read(r=>({...r,visibleInstances:new Set([title.vehicleInstanceId])}));
 assert.equal(current.garage.registered,1);assert.equal(current.garage.mapVehicles,1);
 assert.ok(!JSON.stringify(current).includes(ids[0]));
 assert.ok(!JSON.stringify(current).includes(title.vehicleParking.key));
 for(const kind of ['enterprise','institution','public','special']){
  const res=await read(r=>{r.members[0].kind=kind;return r});
  assert.equal(res.garage.registered,0);
 }
 assert.equal((await read(r=>{r.members[0].titleRevision--;return r})).garage,null);
 assert.equal((await read(r=>{r.members[0].vehicleInstanceId=crypto.randomUUID();return r})).garage,null);
 assert.equal((await read(r=>{r.members[0].kind=null;return r})).garage,null);
 assert.equal(await read(r=>({...r,worldMs:r.worldMs+1})),null);
 await assert.rejects(read(r=>{r.members[1]=r.members[0];return r}));
 assert.equal(changes(),before);
 const family=await readFamily(XILE_DB,head());
 const changed=await read(async r=>{await event(testMembers[0],'household',{householdId:'new-family'});return r});
 assert.equal(changed,null);
 assert.equal(await reader()(env,family),null);
 assert.equal((await reader()(env,head())).garage.registered,0);
 const next=await reader()(env,{...head(),householdId:'new-family'});
 assert.equal(next.garage.registered,1);
 assert.equal(next.garage.cars[0].id,title.vehicleInstanceId);
});

test('generation and allocation revocation are rechecked during observation',async t=>{
 const {env,q,m}=await generated(t);
 const family=await readFamily(env.XILE_DB,q);
 assert.equal(await reader()(env,{...q,members:[{...family.members[0],generation:m.generation+1}]}),null);
 const revoked=await reader((e,f)=>{
  e.db.prepare('INSERT INTO world63_c38_allocation_revocations VALUES(?)').run(manifestId);
  return trusted(e,f);
 })(env,q);
 assert.equal(revoked,null);
});

if(process.env.FAMILY_MOBILITY_INTEGRATION==='1')test('a valid forecast can exist without any usable account or title authority',async t=>{
 const {familyDemand,familyVehicleTarget,calibrateDemand}=await import('./world63-family-mobility-demand.mjs');
 const proof=JSON.parse(readFileSync(new URL('./world63-c38-income-projection-proof.json',import.meta.url),'utf8'));
 const {env,q}=await generated(t);
 const read=market=>reader((e,f)=>({...trusted(e,f),market:{area:'rural',transit:.15,spaces:1,model:1,
  score:2,scoreIncome:new Map([[2,1400]]),...market}}),
  {familyDemand,familyVehicleTarget,offset:calibrateDemand(proof).offset})(env,q);
 const plan=await read({});
 assert.equal(plan.garage,null);assert.equal(plan.demand.basis,'initial');
 assert.equal(plan.demand.gap,null);assert.equal(plan.demand.intent,null);
 const actual=await read({authority:actualIncomeReadAuthority,period:{periodComplete:true,
  receipts:[{id:'income',kind:'payroll',amount:100,verified:true,committed:true}]}});
 assert.equal(actual.demand.basis,'observed');assert.equal(actual.demand.group,'低收入');
 assert.equal(actual.demand.intent,null);
 assert.equal(env.db.prepare('SELECT count(*) n FROM bank_accounts').get().n,0);
});

test('a missing native slot cannot certify an empty household or trigger demand',async t=>{
 const env=sources(t),{ids,head}=await localFamily(env);
 const observe=reader((e,q)=>({...trusted(e,q),market:{}}),
  {familyDemand(){throw Error('unknown fleet used for purchase')},
   familyVehicleTarget:()=>({gap:null,intent:null})});
 const change=expr=>env.db.prepare("UPDATE society_entities SET body="+expr+" WHERE kind='people' AND entity_id=?").run(ids[1]);
 for(const expr of ["json_remove(body,'$.caravan')","json_set(body,'$.caravan',0)"]){
  change(expr);
  const unknown=await observe(env,head());
  assert.equal(unknown.completeTitleRead,false);
  assert.equal(unknown.garage,null);
  assert.equal(unknown.demand.intent,null);
 }
 change("json_set(body,'$.caravan',null)");
 assert.equal((await reader()(env,head())).garage.registered,0);
});

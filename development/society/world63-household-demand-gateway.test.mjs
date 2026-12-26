import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {householdScope,householdBinding,householdPage,managedHouseholdTable,createProtectedHouseholdPilot} from './world63-household-demand-gateway.mjs';
import {householdExperiencePath} from './world63-household-demand-experience.mjs';

const origin='https://household.invalid',pilot='?pop-household-pilot=1';
const page=(suffix=pilot)=>new URL(origin+'/open-world'+suffix);
const req=(headers={})=>new Request(origin+householdExperiencePath,{headers:{'X-Xile-Map-Mode':'national-63',...headers}});
function setup(){
 const {pilotId,epoch,mode}=householdScope;
 let reads=0;
 const db={prepare(){reads++;throw Error('uninitialized')},batch(){assert.fail('unexpected write')}};
 const env={WORLD63_POP_HOUSEHOLD_UID:'allowed-qa',WORLD63_POP_HOUSEHOLD_ACTIVE:mode,WORLD63_POP_HOUSEHOLD_ID:pilotId,
  WORLD63_POP_HOUSEHOLD_EPOCH:epoch,WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled',
  XILE_DB:{prepare:()=>assert.fail('unexpected control DB access')},POP_HOUSEHOLD_PILOT_DB:db};
 return {env,db,reads:()=>reads};
}

test('binding requires exact scope and a dedicated store, ordinary pages stay untouched',async()=>{
 const {env,db,reads}=setup(),uid=env.WORLD63_POP_HOUSEHOLD_UID;
 assert.equal(householdBinding(env).db,db);assert.ok(householdPage(page(),env,uid));
 for(const suffix of ['','?pop-pilot=1',pilot+'&pop-pilot=1',pilot+'&pop-household-pilot=1',pilot+'&other=1']){
  assert.equal(householdPage(page(suffix),env,uid),false);
 }
 assert.equal(householdPage(page(),env,'other'),false);
 const active=createProtectedHouseholdPilot({enabled:true,authorize:async()=>uid});
 for(const extra of [{WORLD63_POP_HOUSEHOLD_ID:'other'},{WORLD63_POP_HOUSEHOLD_EPOCH:'other'},
  {WORLD63_POP_HOUSEHOLD_ACTIVE:'no'},{WORLD63_OWNER_ROLLOUT:'no'},{SOCIETY:'sandbox'},
  {WORLD63_POP_HOUSEHOLD_UID:' '},{XILE_DB:db},{POP_HEALTH_TEAM_DB:db},{POP_HOUSEHOLD_PILOT_DB:null}]){
  const bad={...env,...extra};assert.equal(householdBinding(bad),null);
  assert.equal(householdPage(page(),bad,uid),false);assert.equal((await active(req(),bad)).status,404);
 }
 for(const options of [{},{enabled:true},{authorize:()=>uid},{enabled:true,authorize:()=>false},
  {enabled:true,authorize:()=>{throw Error('expired')}}]){
  assert.equal((await createProtectedHouseholdPilot(options)(req(),env)).status,404);
 }
 assert.equal((await active(req({'X-Xile-Map-Mode':'legacy'}),env)).status,404);
 assert.equal(reads(),0);
 assert.equal((await active(req(),env)).status,404);assert.equal(reads(),1);
});

test('the only reserved KV exception matches the managed D1 schema exactly',()=>{
 for(const [definition,expected] of [['(key TEXT PRIMARY KEY,value BLOB) WITHOUT ROWID',1],
  ['(key TEXT PRIMARY KEY,value BLOB)',0],['(id TEXT PRIMARY KEY,value BLOB) WITHOUT ROWID',0]]){
  const db=new DatabaseSync(':memory:');
  try{
   db.exec('CREATE TABLE _cf_KV'+definition);
   assert.equal(db.prepare('SELECT count(*) n FROM sqlite_master WHERE '+managedHouseholdTable).get().n,expected);
  }finally{db.close()}
 }
});

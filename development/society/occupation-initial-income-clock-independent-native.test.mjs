import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
import {fetchFormalInitialIncome,readIncomeAggregate,initialIncomeEncoded} from './pop-formal-income-runtime.mjs';
const M='abca3870754dc31f738a139ab1b95d921c3752bde5f2ddcd2156fb578ee28cde',C='5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e',H='4b2543b9ca21a0f1e83b4f0858cf6262a846521655faf325cd5a91aa592a0274',A='59e4ab46617ca965d1d56f30dd4df72fe3180b12827255346f39e5ff3bca7280';
const source={manifestId:M,sourceCatalogManifest:C,sourceIdentityRoot:H,allocationHash:A,population:25000000,aliasOnly:true,authorizesAssets:false,authorizesEmployment:false};
const url='https://fixture.invalid/api/world/world63/society?feed=occupation-initial-income',req=(q='',opts={})=>new Request(url+q,{headers:{'X-Xile-Map-Mode':'national-63'},...opts});
test('actual packed historical model archive and committed-owner GET independent of paused, behind or inaccessible display clock',async()=>{
 const raw=new DatabaseSync(':memory:');try{
 raw.exec("CREATE TABLE users(id TEXT PRIMARY KEY);CREATE TABLE society_world(singleton INT PRIMARY KEY,version INT,body TEXT);INSERT INTO users VALUES('fixture-only');INSERT INTO society_world VALUES(1,10,'{\"format\":2,\"now\":1805056818283}')");
 const d1={prepare:s=>({bind:(...a)=>({first:async()=>raw.prepare(s).get(...a)})})},env={WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled',XILE_DB:d1},before=raw.prepare('SELECT total_changes() n').get().n;
 let clockReads=0,sourceReads=0,opts={authorize:async()=> 'fixture-only',readAuthority:async()=>{clockReads++;throw Error('clock unreachable')},readC38Summary:async()=>{sourceReads++;return source},encoded:initialIncomeEncoded};
 for(const scenario of ['paused','clock-behind-state','clock-unavailable']){
  const o={...opts,readAuthority:async()=>{clockReads++;if(scenario==='clock-unavailable')throw Error(scenario);return {ok:false,code:scenario}}};
  let r=await fetchFormalInitialIncome(req(),env,o);assert.equal(r.status,200,scenario);let a=await r.json();assert.equal(a.aggregate.people,25000000);assert.equal(a.aggregate.households,13227834);assert.equal(a.model,true);assert.equal(a.initialSnapshot,true);assert.equal(a.snapshotTimeBasis,'historical-initial-model');assert.equal(a.displayClockRequired,false);assert.equal(a.authorityWorldVersion,10);assert.equal(a.coverage.formalIncome,null);assert.equal(a.coverage.actualEmployment,null);assert.equal(a.coverage.wealth,null);assert.equal(a.productionLedgerChanged,false);assert.equal(a.writes,0);
  r=await fetchFormalInitialIncome(req('&city=0&area=rural'),env,o);assert.equal(r.status,200);assert.equal((await r.json()).model,true);
  r=await fetchFormalInitialIncome(req('&district=YD-BC-01-D01&area=urban'),env,o);assert.equal(r.status,200);assert.ok((await r.json()).aggregate.people>0);
 }
 assert.equal(clockReads,0);assert.equal(sourceReads,9);assert.equal(raw.prepare('SELECT total_changes() n').get().n,before);
 for(const key of ['manifestId','sourceCatalogManifest','sourceIdentityRoot','allocationHash'])assert.equal((await fetchFormalInitialIncome(req(),env,{...opts,readC38Summary:async()=>({...source,[key]:'0'.repeat(64)})})).status,409,key);
 assert.equal((await fetchFormalInitialIncome(req(),env,{...opts,readC38Summary:async()=>({...source,population:24999999})})).status,409);assert.equal((await fetchFormalInitialIncome(req(),env,{...opts,readC38Summary:async()=>({...source,authorizesAssets:true})})).status,409);assert.equal((await fetchFormalInitialIncome(req(),env,{...opts,readC38Summary:async()=>null})).status,409);
 assert.equal(await readIncomeAggregate('invalid'),null);assert.equal((await fetchFormalInitialIncome(req(),env,{...opts,encoded:'invalid'})).status,404);
 assert.equal((await fetchFormalInitialIncome(req(),env,{...opts,authorize:async()=>null})).status,401);assert.equal((await fetchFormalInitialIncome(req(),env,{...opts,authorize:async()=> 'missing-user'})).status,409);assert.equal((await fetchFormalInitialIncome(req('',{method:'POST'}),env,opts)).status,405);assert.equal((await fetchFormalInitialIncome(req('&city=63'),env,opts)).status,400);assert.equal((await fetchFormalInitialIncome(req('&city=1&city=2'),env,opts)).status,400);assert.equal((await fetchFormalInitialIncome(req('',{headers:{}}),env,opts)).status,403);
 raw.exec("UPDATE society_world SET body='not-json'");assert.equal((await fetchFormalInitialIncome(req(),env,opts)).status,409);
 raw.exec("UPDATE society_world SET body='{\"format\":1,\"now\":1000}'");assert.equal((await fetchFormalInitialIncome(req(),env,opts)).status,409);
 raw.exec("DELETE FROM society_world");assert.equal((await fetchFormalInitialIncome(req(),env,opts)).status,409);assert.equal(clockReads,0)
 }finally{raw.close()}
});

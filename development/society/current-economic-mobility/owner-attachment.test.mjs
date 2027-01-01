import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initialIncomeEncoded} from '../pop-formal-income-runtime.mjs';
import {readFormalProcessedClockContract} from '../world63-formal-world-catchup.mjs';
import {shiftMs} from '../../../site/city2d-jobs.js';
import {populationIndexInfo} from '../world63-pop-generated-index.mjs';
import {createCurrentMobilityOwnerAdapter} from './owner-attachment.mjs';
import {currentMobilityReadAuthority as A,currentInitializedCoverageSQL} from './current-coverage.mjs';
const proof=JSON.parse(readFileSync(new URL('../world63-c38-income-projection-proof.json',import.meta.url)));
const origin='https://xn--fjqs1p.shop';
const epochId='national-initial-world.formal.v2',epochAt=1000000000,processedWorldMs=epochAt+1,version=7,tick=Math.floor(processedWorldMs/shiftMs);
const head={version,processedWorldMs,tick,epochId,epochAt};
const clock={protocol:'world63-dual-phase-v1',worldMs:processedWorldMs,motionMs:0,revision:3,paused:false,rate:50};
const district=populationIndexInfo().districts[0].district;
const row={district,epochId,epochAt,worldVersion:version,processedWorldMs,partitions:1,selected:512,initialized:511,adults:433,reserved:1};
const report={ok:true,section:'economy',schema:'world63-statistics-v1',readOnly:true,asOf:{version,worldMs:processedWorldMs,elapsedMs:1,paused:false},
 economy:{privateSample:'original owner stays responsible; never forwarded by adapter'}};
const self={ok:true,formal:true,readOnly:true,source:'native-world63-authenticated-self',version,tick,membership:{ownFormalLife:true},permissions:{sharedWallet:false},own:{deposit:19}};
const c38Summary={manifestId:'abca3870754dc31f738a139ab1b95d921c3752bde5f2ddcd2156fb578ee28cde',
 sourceCatalogManifest:'5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e',
 sourceIdentityRoot:'4b2543b9ca21a0f1e83b4f0858cf6262a846521655faf325cd5a91aa592a0274',
 allocationHash:'59e4ab46617ca965d1d56f30dd4df72fe3180b12827255346f39e5ff3bca7280',
 population:25000000,aliasOnly:true,authorizesAssets:false,authorizesEmployment:false};
const r=(path,opts={})=>new Request(origin+path,{method:opts.method??'GET',headers:{'X-Xile-Map-Mode':'national-63','sec-fetch-site':'same-origin',...opts.headers}});
const statsRequest=()=>r('/api/world/world63/society?feed=national-statistics&section=economy');
const householdRequest=()=>r('/api/world/world63/household-economy');
function fixture({actor='owner',nextActor,source={c38Summary,incomeEncoded:initialIncomeEncoded},ownLife=true,lifeAfter,changedHead=false}={}){
 const counts={head:0,coverage:0,auth:0,source:0,verify:0};
 const db={prepare(sql){
  if(sql===currentInitializedCoverageSQL)return {bind(...a){assert.deepEqual(a,[epochId,epochAt,version,processedWorldMs]);return {async all(){counts.coverage++;return {success:true,results:[row]}}}}};
  assert.match(sql,/society_world/);
  return {bind(...args){assert.deepEqual(args,[]);return {async first(){counts.head++;return changedHead&&counts.head>1?{...head,version:version+1}:head}}}};
 }};
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',XILE_OWNER_UID:'owner',XILE_DB:db};
 const verifyOwnLife=async(_db,actorValue,view)=>{assert.equal(_db,db);assert.equal(actorValue,actor);assert.equal(view,self);counts.verify++;return counts.verify>1&&lifeAfter!==undefined?lifeAfter:ownLife};
 const options={
  authorize:async()=>{counts.auth++;return counts.auth>1&&nextActor!==undefined?nextActor:actor},
  readProcessedHead:env=>readFormalProcessedClockContract(env,{readClock:async()=>clock}),
  readIncomeSource:async()=>{counts.source++;return source},proof
 };
 return {options,env,verifyOwnLife,counts};
}
test('actual packed model source + original processed-clock contract: owner stats bounded read',async()=>{
 const f=fixture(),adapter=createCurrentMobilityOwnerAdapter(f.options,A);
 const model=await adapter.forStatistics({request:statsRequest(),env:f.env,actor:'owner',report});
 assert.equal(model.ok,true);assert.equal(model.national.people,25000000);
 assert.equal(model.districts.length,296);assert.equal(model.cohort.counts.initialized,511);
 assert.equal(model.clock.elapsedMs,1);assert.equal(model.actual.wages,null);assert.equal(model.actual.authorizesPay,false);
 assert.deepEqual(f.counts,{head:2,coverage:1,auth:2,source:1,verify:0});
 assert.equal(model.economy,undefined);assert.equal(report.economy.privateSample,'original owner stays responsible; never forwarded by adapter');
});
test('ordinary household self gets only national anonymous scenario, no cohort SQL/private fields',async()=>{
 const f=fixture({actor:'ordinary-player'}),adapter=createCurrentMobilityOwnerAdapter(f.options,A);
 const v=await adapter.forHousehold({request:householdRequest(),env:f.env,actor:'ordinary-player',self,verifyOwnLife:f.verifyOwnLife});
 assert.equal(v?.national.people,25000000);assert.equal(v.model,true);assert.equal(v.cohort,undefined);assert.equal(v.districts,undefined);
 assert.equal(v.clock,undefined);assert.equal(v.actual.householdCarOwnership,null);assert.equal(v.actual.authorizesPurchase,false);
 assert.equal(v.own,undefined);assert.equal(self.own.deposit,19);
 assert.deepEqual(f.counts,{head:2,coverage:0,auth:2,source:1,verify:2});
});
test('ordinary player cannot use owner economy attachment; alternate routes/POST/cross-origin/wrong scope do not read',async()=>{
 for(const [request,actor] of [
  [statsRequest(),'ordinary-player'],
  [r('/api/world/world63/society?feed=national-statistics&section=economy&district=some'),'owner'],
  [r('/api/world/world63/society?feed=national-statistics&section=economy',{method:'POST'}),'owner'],
  [r('/api/world/world63/society?feed=national-statistics&section=economy',{headers:{origin:'https://evil.invalid'}}),'owner'],
  [r('/api/world/world63/household-economy'),'owner'],
  [r('/api/world/world63/society?feed=national-statistics&section=economy',{headers:{'X-Xile-Map-Mode':'other'}}),'owner']
 ]){
  const f=fixture({actor}),a=createCurrentMobilityOwnerAdapter(f.options,A);
  assert.equal(await a.forStatistics({request,env:f.env,actor,report}),null);
  assert.equal(f.counts.coverage,0);assert.equal(f.counts.head,0);
 }
});
test('changed authority, existing report head, clock head, invalid C38 manifest fail closed',async()=>{
 for(const f of [fixture({nextActor:'another-player'}),fixture({changedHead:true}),
  fixture({source:{c38Summary:{...c38Summary,authorizesAssets:true},incomeEncoded:initialIncomeEncoded}})]){
  const a=createCurrentMobilityOwnerAdapter(f.options,A);
  assert.equal(await a.forStatistics({request:statsRequest(),env:f.env,actor:'owner',report}),null);
 }
 const f=fixture(),a=createCurrentMobilityOwnerAdapter(f.options,A);
 assert.equal(await a.forStatistics({request:statsRequest(),env:f.env,actor:'owner',report:{...report,asOf:{...report.asOf,version:version-1}}}),null);
});
test('household requires exact outer owner current-life verification before and after',async()=>{
 for(const opts of [{ownLife:false},{lifeAfter:false},{nextActor:'other'}]){
  const f=fixture({actor:'ordinary-player',...opts}),a=createCurrentMobilityOwnerAdapter(f.options,A);
  assert.equal(await a.forHousehold({request:householdRequest(),env:f.env,actor:'ordinary-player',self,verifyOwnLife:f.verifyOwnLife}),null);
  assert.equal(f.counts.coverage,0);
 }
 const f=fixture({actor:'ordinary-player'}),a=createCurrentMobilityOwnerAdapter(f.options,A);
 assert.equal(await a.forHousehold({request:householdRequest(),env:f.env,actor:'ordinary-player',self}),null);
 assert.equal(await a.forHousehold({request:r('/api/world/world63/household-economy?actor=other'),env:f.env,actor:'ordinary-player',self,verifyOwnLife:f.verifyOwnLife}),null);
 assert.equal(await a.forHousehold({request:r('/api/world/world63/household-economy',{headers:{'X-Xile-Housing-View':'supply-v1'}}),env:f.env,actor:'ordinary-player',self,verifyOwnLife:f.verifyOwnLife}),null);
 assert.equal(f.counts.head,0);
});
test('each request revalidates source and current auth; invalid authority or encoded archive refuses',async()=>{
 const f=fixture({source:{c38Summary,incomeEncoded:'H4sIAAAA'}}),a=createCurrentMobilityOwnerAdapter(f.options,A);
 assert.equal(await a.forStatistics({request:statsRequest(),env:f.env,actor:'owner',report}),null);
 assert.equal(f.counts.coverage,0);
 assert.throws(()=>createCurrentMobilityOwnerAdapter(f.options,Symbol()),/trusted owner adapter required/);
});

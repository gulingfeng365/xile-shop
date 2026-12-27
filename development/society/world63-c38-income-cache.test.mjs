import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {verifiedEconomicCohorts} from './world63-formal-economic-cohorts.mjs';

const encoded=readFileSync(new URL('./world63-c38-income-projection.json.gz.b64',import.meta.url),'utf8').trim();
const raw=gunzipSync(Buffer.from(encoded,'base64'));
// Same-length JSON payload with a different digit. It cannot use the approved aggregate.
const index=raw.indexOf('25000000');
assert.ok(index>0);raw[index]=49;
const other=gzipSync(raw).toString('base64');
for(const name of ['world63-c38-income-read-runtime','pop-formal-income-runtime']){
 const load=caseId=>import('./'+name+'.mjs?test='+caseId);
 test(name+' rejects invalid input after a successful cache hit and keeps the published archive immutable',async()=>{
  const {readIncomeAggregate:read,initialIncomeEncoded}=await load('ready');
  if(initialIncomeEncoded)assert.ok(initialIncomeEncoded.trim()===encoded);
  const approved=await read(encoded);
  assert.equal(approved.population,25000000);assert.equal(approved.districts.length,296);
  assert.ok(await read('invalid')===null);assert.ok(await read(other)===null);
  assert.ok(await read('  '+encoded+'\n')===approved);
  assert.ok(Object.isFrozen(approved)&&Object.isFrozen(approved.districts)&&Object.isFrozen(approved.districts[0]));
  assert.throws(()=>{approved.districts[0].city=100},TypeError);
  assert.equal((await read(encoded)).population,25000000);
 });
 test(name+' concurrent reads share work only for the same input in both arrival orders',async()=>{
  for(const validFirst of [false,true]){
   const {readIncomeAggregate:read}=await load(validFirst?'valid-first':'different-first');
   const inputs=validFirst?[encoded,encoded,other]:[other,encoded,encoded];
   const results=await Promise.all(inputs.map(read));
   const [ok,again,bad]=validFirst?results:[results[1],results[2],results[0]];
   assert.equal(ok?.population,25000000);assert.ok(again===ok);assert.ok(bad===null);
   assert.equal((await read(encoded)).districts.length,296);
  }
 });
 test(name+' the authenticated read rejects an invalid source and rechecks permissions on cache hits',async()=>{
  const {fetchFormalInitialIncome:fetchModel}=await load('http');
  const env={WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled'};
  const {manifest_id:manifestId,catalog:sourceCatalogManifest,identityRoot:sourceIdentityRoot,allocation_hash:allocationHash}=verifiedEconomicCohorts.pins;
  const source={manifestId,sourceCatalogManifest,sourceIdentityRoot,allocationHash,population:25000000,aliasOnly:true,authorizesAssets:false,authorizesEmployment:false};
  const request=new Request('https://income.invalid/api/world/world63/society?feed=occupation-initial-income',
   {headers:{'X-Xile-Map-Mode':'national-63'}});
  const call=overrides=>fetchModel(request,env,{authorize:()=> 'fixture-only',readAuthority:()=>({ok:true,uid:'fixture-only',world:{version:3}}),
   readC38Summary:()=>source,encoded,...overrides});
  const good=await call({});assert.equal(good.status,200);assert.equal(good.headers.get('cache-control'),'private, no-store');
  const data=await good.json();assert.equal(data.aggregate.people,25000000);assert.equal(data.aggregate.households,13227834);
  assert.equal(data.writes,0);assert.equal(data.productionLedgerChanged,false);
  for(const [overrides,status] of [[{authorize:()=>null},401],[{readC38Summary:()=>({...source,authorizesAssets:true})},409],
   [{encoded:other},404]]){
   const denied=await call(overrides);assert.equal(denied.status,status);
   const body=await denied.json();assert.equal(body.writes,0);assert.ok(!body.aggregate);
  }
  assert.deepEqual(await (await call({})).json(),data);
 });
}

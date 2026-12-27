// Authorization and request-shape checks without a database or a listener.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fetchNationalCatalogDemand,nationalDemandPath as path,crossScope} from './world63-pop-catalog-demand-gateway.mjs';
import {catalogPilotId,catalogEpoch} from './world63-pop-catalog-staffing-gateway.mjs';
import {nationalPilot,epoch} from './world63-pop-national-d1.mjs';

const origin='https://national-demand.invalid';
const owner='fixture-national',api=origin+path+'/api';
const valid=JSON.stringify({district:'S-1'});
function envFixture(){
 let reads=0;
 const unused=()=>{reads++;throw Error('unexpected database access')};
 const binding=()=>({prepare:unused,batch:unused});
 const env={WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled',
  WORLD63_POP_NATIONAL_UID:owner,WORLD63_POP_NATIONAL_DEMAND_UID:owner,WORLD63_POP_NATIONAL_DEMAND_ACTIVE:crossScope,
  WORLD63_POP_NATIONAL_ACTIVE:'isolated-national-pop-v1',WORLD63_POP_NATIONAL_ID:nationalPilot,WORLD63_POP_NATIONAL_EPOCH:epoch,
  WORLD63_POP_CATALOG_UID:'fixture-catalog',WORLD63_POP_CATALOG_ACTIVE:'isolated-nonplayer-v1',
  WORLD63_POP_CATALOG_ID:catalogPilotId,WORLD63_POP_CATALOG_EPOCH:catalogEpoch,
  POP_NATIONAL_DB:binding(),POP_CATALOG_STAFFING_DB:binding(),XILE_DB:binding()};
 return {env,readCount:()=>reads};
}
function select(body=valid,where=api,headers={origin,'content-type':'application/json'}){
 return new Request(where,{method:'POST',body,headers});
}
async function denied(request,status,env,authorize=()=>owner){
 const r=await fetchNationalCatalogDemand(request,env,authorize);
 assert.equal(r.status,status);assert.equal(r.headers.get('vary'),'Cookie');
 assert.equal(r.headers.get('cache-control'),'private, no-store');
 assert.equal((await r.json()).ok,false);
}

test('the fixed district route never admits a wrong session, grant, alias or database reuse',async()=>{
 const {env,readCount}=envFixture();
 for(const user of [null,'fixture-catalog','guest'])await denied(select(),404,env,()=>user);
 await denied(select(),404,env,()=>{throw Error('unavailable')});
 for(const attrs of [
  {WORLD63_POP_NATIONAL_DEMAND_ACTIVE:''},{WORLD63_POP_NATIONAL_DEMAND_UID:'fixture-catalog'},
  {WORLD63_POP_NATIONAL_EPOCH:'other-world'},{WORLD63_POP_CATALOG_ID:'unknown'},
  {XILE_DB:env.POP_NATIONAL_DB},{POP_NATIONAL_DB:env.POP_CATALOG_STAFFING_DB},
  {EXTRA_DB:env.POP_CATALOG_STAFFING_DB}
 ])await denied(select(),404,{...env,...attrs});
 assert.equal(readCount(),0);
});

test('GET directory and only exact same-origin JSON selections can reach pilot state',async()=>{
 const {env,readCount}=envFixture();
 for(const suffix of ['', '/api','/panel.js']){
  await denied(new Request(origin+path+suffix+'?district=S-1'),400,env);
  await denied(new Request(origin+path+suffix,{method:'DELETE'}),405,env);
 }
 for(const suffix of ['', '/panel.js'])await denied(select(valid,origin+path+suffix),405,env);
 await denied(select(valid,api+'/'),404,env);
 await denied(select(valid,api,{}),403,env);
 await denied(select(valid,api,{origin:'https://foreign.invalid','content-type':'application/json'}),403,env);
 await denied(select(valid,api,{origin,'content-type':'text/plain'}),415,env);
 for(const input of [null,'','{}','{"district":"S-1","district":"S-2"}','{"district":"S-1","operation":"hire"}',
  '{"district":"S-1","uid":"fixture-national"}','{"district":["S-1"]}','{"district":"S-1?"}',
  JSON.stringify({district:'S'.repeat(41)}),valid.padEnd(129),new Uint8Array([255])])
  await denied(select(input),400,env);
 assert.equal(readCount(),0);
});

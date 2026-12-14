import test from 'node:test';
import assert from 'node:assert/strict';
import {createOfficialPagesDispatch} from './official-pages-dispatch.mjs';
const host='https://xn--fjqs1p.shop', api='/api/elections', id='c38-ref-a', reserved='/api/governance/referendums/'+id+'/progress';
const active={XILE_C38_PUBLIC_RELEASE:'enabled'};
const req=(path,method='GET')=>new Request(host+path,{method});
test('exact production route shares legacy display safely without leaking drafts',async()=>{
 const calls=[];const legacyFetch=async r=>{calls.push('legacy:'+new URL(r.url).pathname);return Response.json({elections:[]});};
 const route=createOfficialPagesDispatch({legacyFetch,async buildNationalRoute({legacyEndpoint}){return async r=>{
  calls.push('national:'+new URL(r.url).pathname);
  if(new URL(r.url).pathname===api){const base=await (await legacyEndpoint(r)).json();return Response.json({...base,officialReferendums:[{id}]});}
  return Response.json({official:true});};}});
 assert.equal((await route(req(reserved),{})).status,503);
 assert.equal((await route(req(reserved+'?debug=1'),active)).status,503);
 assert.equal((await route(req('/api/governance/referendums/c38-ref-a/other'),active)).status,404);
 assert.equal((await route(req(api+'/referendum','POST'),active)).status,410);
 await route(req('/city-hall'),active);
 assert.equal((await (await route(req(api),active)).json()).officialReferendums[0].id,id);
 assert.equal((await (await route(req(reserved),active)).json()).official,true);
 assert.deepEqual(calls,['legacy:/city-hall','national:'+api,'legacy:'+api,'national:'+reserved]);
});
test('failed official initialization leaves legacy read usable; never falls back for official write',async()=>{
 const calls=[];const route=createOfficialPagesDispatch({legacyFetch:async r=>{calls.push(new URL(r.url).pathname);return new Response('old');},buildNationalRoute:()=>{throw Error('missing bindings');}});
 assert.equal((await route(req(reserved),active)).status,503);
 assert.equal(await (await route(req(api),active)).text(),'old');
 assert.deepEqual(calls,[api]);
});

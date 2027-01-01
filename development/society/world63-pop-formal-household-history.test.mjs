import {test} from 'node:test';import assert from 'node:assert/strict';
import {generatedHouseholdAuthority as H} from './world63-pop-formal-generated-household.mjs';
import {readHistoricalAlias as read} from './world63-pop-formal-household-history.mjs';
const q={epochId:'fixture',epochAt:1,ordinal:23,populationReference:'fixture-new-reference',cid:'fixture-new-CID',generation:1};
const verified={...q,schema:'c38-census-1',status:'verified',mappingId:'fixture-proof',proofHash:'a'.repeat(64),historicalCid:'PN000000096',sourceIndex:112,householdIndex:12};
const adapter=(a=verified,b=verified,c=verified)=>({lookupForward:async()=>a,lookupReverse:async()=>b,readHistoricalSource:async()=>c});
test('explicit bijective historical proof tolerates distinct old/new ordinal; unknown and conflicts never alias',async()=>{
 const good=await read(q,H,adapter());assert.equal(good.status,'verified');assert.equal(good.alias.historicalCid,'PN000000096');assert.equal(good.alias.sourceIndex,112);assert.equal(good.authoritativeCidUnchanged,true);
 for(const [a,b,c,status] of [[null,null,null,'awaiting-c38-proof'],[verified,null,verified,'awaiting-c38-proof'],[verified,verified,null,'awaiting-c38-proof'],[verified,{...verified,cid:'another-new-CID'},verified,'conflict'],[verified,verified,{...verified,householdIndex:13},'conflict'],[{...verified,proofHash:'bad'},verified,verified,'conflict'],[{...verified,sourceIndex:-1},verified,verified,'conflict']]){
  const r=await read(q,H,adapter(a,b,c));assert.equal(r.status,status);assert.equal(r.alias,null)
 }
 assert.equal((await read(q,Symbol(),adapter())).alias,null);assert.equal((await read({...q,ordinal:24},H,adapter())).alias,null);
});

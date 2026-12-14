import test from 'node:test';
import assert from 'node:assert/strict';
import {newOfficialC38Routes} from './official-c38-route-composer.mjs';
const origin='https://example.test',id='c38-ref-tally-test',base='/api/governance/referendums/',root=origin+base+id;
const gate=()=>({confirmed:true,scope:'official-c38-joint-release',status:'enabled'});
const tally=(yes,no,abstain=0)=>({registered:yes+no+abstain,cast:yes+no,valid:yes+no,yes,no,invalid:0,blank:0,abstain});
const state={id,source:'official',phase:'certified',available:true,asOfGameMs:45,opensAt:8,closesAt:40,closedAt:41,
 player:tally(1,2),politicalNpc:{...tally(6,3,1),plannedParts:500,postedParts:500},combined:tally(7,5,1),
 certificationVerified:true,outcome:'pass',refreshAfterMs:null};
const handler=extra=>newOfficialC38Routes({origin,progress:{read:async()=>state},publisher:{publish:async()=>({id,published:true,opensAt:8,closesAt:40})},
 authenticateOwner:async()=>null,readReleaseState:gate,stationProgress:async()=>({total:128,completed:128}),...extra});
test('official only result and progress map the same certified aggregate',async()=>{
 const x=handler();
 const p=await x(new Request(root+'/progress')),r=await x(new Request(root+'/result'));
 assert.equal(p.status,200);assert.equal(r.status,200);
 const live=await p.json();assert.equal(live.certificationVerified,true);assert.equal(live.politicalNpc.postedParts,undefined);assert.equal(live.politicalNpc.plannedParts,undefined);assert.deepEqual(live.stations,{total:128,completed:128,results:[]});
 const detail=await r.json();assert.equal(detail.postedNpcBlocks,undefined);assert.equal(detail.plannedNpcBlocks,undefined);assert.deepEqual(detail.stations,{total:128,completed:128,results:[]});assert.equal(detail.combined.yes,7);assert.equal(detail.outcome,'pass');
});
test('pre-close direction never leaks, and unverified certification never appears in results',async()=>{
 for(const phase of ['scheduled','open','awaiting-close','counting','counted-awaiting-certification']){
  const x=handler({progress:{read:async()=>({...state,phase})}});
  const r=await x(new Request(root+'/result')),res=await r.json();
  assert.equal(r.status,200);assert.equal(res.combined,undefined);
 }
 const suspicious=handler({progress:{read:async()=>({...state,certificationVerified:false})}});
 assert.equal((await suspicious(new Request(root+'/result'))).status,503);
});
test('unreleased new IDs stop, existing IDs pass through, and owner-side publication is checked',async()=>{
 const no=handler({readReleaseState:async()=>({confirmed:false})});
 assert.equal((await no(new Request(root+'/result'))).status,503);
 assert.equal(await no(new Request(origin+base+'legacy-001/result')),null);
 const pub=origin+'/api/admin/governance/referendums/'+id+'/publish';
 assert.equal((await handler()(new Request(pub,{method:'POST',headers:{Origin:origin}}))).status,403);
 const x=handler({authenticateOwner:async()=>({session:'qa-verified-owner'})});
 assert.equal((await x(new Request(pub,{method:'POST',headers:{Origin:origin},body:'{}'}))).status,400);
 assert.equal((await x(new Request(pub,{method:'POST',headers:{Origin:'https://untrusted.test'}}))).status,403);
 assert.equal((await x(new Request(pub,{method:'POST',headers:{Origin:origin}}))).status,201);
});

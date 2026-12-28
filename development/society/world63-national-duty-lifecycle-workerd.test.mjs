import test from 'node:test';
import assert from 'node:assert/strict';
import {landedFixture} from './world63-national-duty-lifecycle-fixture.mjs';
import {createNationalDutyLifecycle} from './world63-national-duty-lifecycle.mjs';
test('disabled without isolated owner, batch bounds apply before D1 access',async()=>{
 const owner=createNationalDutyLifecycle(),q={epochId:'e',epochAt:1,ordinal:1,choiceId:'j',reservationId:'r'};
 assert.equal((await owner.advance([q])).results[0].code,'isolated-owner-required');
 assert.equal((await owner.advance(Array(17).fill(q))).code,'batch-size');
});
test('two independent Workerd shifts',{skip:!process.env.MINIFLARE_PACKAGE},async t=>{
 const {get,actors,failed,options,advance,shiftEnd}=await landedFixture(t);
 const [a]=actors;
 // Only the return owner is synthetic here. It supplies a separate recorded
 // chain and current residence, never a canonical map movement or DB write.
 const receipts=[];
 let verified=false;
 const home={
  async readResidence({principalKey,memberRevision}){
   return {verified:true,principalKey,memberRevision,proofId:'lease',homeId:'unit',doorId:'door',
    door:[4,5],inside:[7,6]};
  },
  async readJourney({principalKey,reservationId}){
   return {principalKey,reservationId,homeId:'unit',doorId:'door',residenceProof:'lease',
    steps:structuredClone(receipts)};
  },
  async verifyJourney(_scope,journey){return verified&&JSON.stringify(journey.steps)===JSON.stringify(receipts)},
  async advance({worldMs,landing}){
   const i=receipts.length;
   assert.ok(i<3,'arrival must be idempotent');
   receipts.push({worldMs,phase:['street','door','inside'][i],receiptId:'motion-'+i,
    from:receipts.at(-1)?.position??[landing.x,landing.y],position:[[3,5],[4,5],[7,6]][i]});
   return {ok:true};
  }
 };
 const returning=createNationalDutyLifecycle({...options,home});
 await failed('residence-unconfirmed',[a.q],createNationalDutyLifecycle({...options,home:{...home,readResidence:async()=>null}}));
 await failed('return-evidence-required',[a.q],returning);
 verified=true;
 receipts.push({phase:'inside',position:[7,6],receiptId:'fake'});
 await failed('return-discontinuous',[a.q],returning);
 receipts.pop();
 let ms=shiftEnd+41000;
 for(const phase of ['street','door','inside']){
  await advance(ms+=1000);
  const [step]=(await returning.advance([a.q])).results;
  assert.equal(step.phase,phase,JSON.stringify(step));
 }
 assert.equal((await returning.advance([a.q])).results[0].replayed,true);
 assert.equal(receipts.length,3);
 for(const x of actors)assert.equal((await get('SELECT deposit FROM bank_accounts WHERE npc_principal_key=?',x.principal.principalKey)).deposit,x===a?14:12);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './xl-choice-01-original-job-fixture.mjs';
import {readFormalApplicationChoice,choiceJobProjectionAuthority as P} from './xl-choice-01-job-application.mjs';
import {readFormalJobChoice,issueFormalJobChoice,formalJobReadAuthority as R,formalJobActorChoiceAuthority as J} from '../society/world63-formal-job-choice-owner.mjs';
test('original posted shift and exact proofs: preference ranking, qualification changes reject, deliberate alternate candidate receipt is nonbinding',async t=>{
 const f=await fixture(t);await f.c.search();let result=f.c.getState().result;assert.equal(result.matched,3);assert(result.options.every(o=>o.availability==='available'));assert.deepEqual(result.options.map(o=>o.metrics.wage),[16,14,12]);
 assert(!JSON.stringify(result).includes('fixture-employer'));assert(!JSON.stringify(result).includes('qualification-'));
 f.c.select(result.options[0].id);await f.c.validate();assert(f.c.getState().canConfirm);
 // Independent qualification revoked after final UI read: original owner
 // observes the changed fixture proof, writes only a rejection receipt.
 f.setBeforeSubmit(()=>f.changeProof('qualification-8',{accepted:false}));await f.c.confirm();
 assert.equal(f.c.getState().confirmed,false);assert.equal(f.attempts[0].decision.decision,'rejected-qualification');
 assert.equal(await f.currentOccupation(),null);assert.deepEqual(f.cash(),[100,100,100]);
 f.c.configure({mode:'self'});await f.c.search();result=f.c.getState().result;
 const alternative=result.options.find(o=>o.metrics.wage===14);
 assert.equal(result.options.find(o=>o.metrics.wage===16).availability,'unavailable');
 f.c.select(alternative.id);await f.c.validate();await f.c.confirm();
 assert(f.c.getState().confirmed);assert.match(f.c.getState().status,/未录用、未到岗、未发薪/);
 const last=f.attempts[1];assert.equal(last.decision.decision,'candidate-selected');assert.equal(last.decision.authorizesEmployment,false);assert.equal(last.decision.authorizesPay,false);
 const stored=await readFormalJobChoice(f.db,last.q,R);assert(stored.selectionContract.requiresFreshDomainRevalidation);assert.equal(stored.actualEmployment,false);assert.equal(stored.actualOnDuty,null);
 const replay=await issueFormalJobChoice(f.db,last.q,last.input,f.readers,J);assert.equal(replay.replayed,true);
 assert.deepEqual(f.receipts().map(r=>r.outcome),['rejected-qualification','candidate-selected']);assert.deepEqual(f.cash(),[100,100,100]);assert.equal(await f.currentOccupation(),null);
});
test('wage/budget proof changes and occupied role fail final check and original owner guard, no automatic alternate',async t=>{
 const f=await fixture(t);await f.c.search();let result=f.c.getState().result;
 f.c.select(result.options.find(o=>o.metrics.wage===12).id);await f.c.validate();
 // Original wage is fixed by jobAt role. A stale budget proof for a different
 // wage is rejected; this does not invent an employer wage-edit API.
 f.changeProof('budget-7',{wageQuote:10});await f.c.confirm();assert.equal(f.attempts.length,0);assert.equal(f.receipts().length,0);
 await f.c.search();result=f.c.getState().result;assert.equal(result.options.find(o=>o.metrics.wage===12).availability,'unknown');
 f.c.select(result.options.find(o=>o.metrics.wage===14).id);await f.c.validate();
 f.setBeforeSubmit(()=>f.changeProof('budget-6',{wageQuote:12}));await f.c.confirm();
 assert.equal(f.attempts[0].decision.decision,'rejected-budget');
 await f.c.search();result=f.c.getState().result;f.c.select(result.options.find(o=>o.metrics.wage===16).id);await f.c.validate();
 f.setBeforeSubmit(()=>f.occupied('8'));await f.c.confirm();assert.equal(f.attempts[1].decision.decision,'rejected-role-reserved');
 assert.equal(f.c.getState().confirmed,false);assert.deepEqual(f.receipts().map(r=>r.outcome),['rejected-budget','rejected-role-reserved']);
 assert.deepEqual(f.cash(),[100,100,100]);assert.equal(await f.currentOccupation(),null);
});
test('G projection exact original post and private budget binding; wrong proof references cannot advertise eligibility',async t=>{
 const f=await fixture(t),row=f.rows[0];
 const q={db:f.db,q:row.q,scope:f.scope,proofReferences:row.refs,readers:f.readers,expiresAt:f.scope.worldMs+30000};
 const valid=await readFormalApplicationChoice(q,P);assert.equal(valid.availability,'available');
 assert.equal((await readFormalApplicationChoice({...q,proofReferences:{...row.refs,siteId:'unrelated'}},P)).availability,'unknown');
 f.changeProof(row.refs.budgetReceipt,{observedCash:200});const invalid=await readFormalApplicationChoice(q,P);assert.equal(invalid.availability,'unknown');assert.notEqual(invalid.version,valid.version);
 assert(!JSON.stringify(invalid).includes('observedCash'));assert.deepEqual(f.cash(),[100,100,100]);assert.equal(f.receipts().length,0);
 assert.equal(await readFormalApplicationChoice(q,Symbol()),null);
});

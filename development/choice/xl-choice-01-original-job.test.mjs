// Reuse the exact baseline original job owner test setup (no alternate
// identity/admission schema, recruitment table or simulated hiring logic).
// Only the explicitly isolated setup prefix is loaded, not the old browser QA.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {readFormalApplicationChoice,choiceJobProjectionAuthority as P} from './xl-choice-01-job-application.mjs';
import {readFormalJobChoice,issueFormalJobChoice,formalJobReadAuthority as R,formalJobActorChoiceAuthority as J} from '../society/world63-formal-job-choice-owner.mjs';
import {createChoiceReader,choiceReadAuthority} from './xl-choice-01-core.mjs';
import {createChoiceInteraction} from './xl-choice-01-interaction.mjs';
const fixtureUrl=new URL('../society/world63-formal-job-choice-owner.test.mjs',import.meta.url);
const original=readFileSync(fixtureUrl,'utf8');
const anchor="\ntest('actual native full-complement fixture, all industry existing recruitment and explicit qualified candidate selection without appointment/pay'";
assert.equal(original.indexOf(anchor),original.lastIndexOf(anchor));assert(original.indexOf(anchor)>0);
const blob=createHash('sha1').update('blob '+Buffer.byteLength(original)+'\0').update(original).digest('hex');
assert.equal(blob,'33b9910f95378d3e338ca1f396a5dbd2c92faa6b','review fixture changes before reusing the baseline owner setup');
const setup=original.slice(0,original.indexOf(anchor)).replace(/from ['"](\.\/[^'"]+)['"]/g,(_m,p)=>'from '+JSON.stringify(new URL(p,fixtureUrl).href)).replaceAll('import.meta.url',JSON.stringify(fixtureUrl.href))+
 '\nexport {adapter,init,oldOrdinal,scope,worldVersion,epochId,epochAt,read,U,create};';
const F=await import('data:text/javascript;base64,'+Buffer.from(setup).toString('base64'));
const hash=x=>createHash('sha256').update(x).digest('hex');
const firms=[7,6,8],roles=[0,1,2];
async function fixture(t){
 const raw=new DatabaseSync(':memory:'),db=F.adapter(raw);t.after(()=>raw.close());
 // Original first-batch admission only; no complement activation/production.
 await F.init(db,true);
 const member=await F.read(db,{...F.scope,ordinal:F.oldOrdinal},F.U);
 assert(member.materialized);
 const now=F.epochAt+1000,world=F.create(now),scope={epochId:F.epochId,worldVersion:F.worldVersion,worldMs:now,regionId:'fixture-city-0'};
 raw.exec(readFileSync(new URL('../society/world63-formal-job-choice-candidate.sql',import.meta.url),'utf8'));
 // Exact independent synthetic domain receipt fixture table from original
 // job owner test, never used as a real recruitment/qualification authority.
 raw.exec('CREATE TABLE fixture_formal_job_domain_receipts(id TEXT PRIMARY KEY,body TEXT NOT NULL)');
 raw.prepare('INSERT INTO users VALUES(?)').run('fixture-employer');
 const rows=[];
 for(let i=0;i<firms.length;i++){
  const firm=String(firms[i]),roleIndex=roles[i],roleKey='base:'+roleIndex,postReceipt='fixture-post-'+firm,siteId='fixture-worksite-'+firm,shiftStart=now+60000,shiftEnd=now+3600000;
  const q={...F.scope,ordinal:member.ordinal,cid:member.registeredCid,generation:1,populationReference:member.populationReference,worldVersion:F.worldVersion,worldMs:now,firmKey:firm,roleIndex,roleKey,postReceipt,requestId:'fixture-job-request-'+firm};
  const f={...world.firms[Number(firm)],open:true,hiring:true,sealed:false,cash:100,staff:[]};
  f.formalPopPosts=[{requestId:postReceipt,ordinal:member.ordinal,employerUid:'fixture-employer',rangeApprovalId:member.rangeApprovalId,roleKey,baseRole:roleIndex,siteId,shiftStart,shiftEnd,issuedAt:now}];
  raw.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('firms',firm,F.worldVersion,JSON.stringify(f));
  raw.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('fixture-employer',postReceipt,JSON.stringify({type:'works',op:'formal-post-generated',firm:Number(firm),roleIndex,ordinal:member.ordinal,request:postReceipt,city:f.city,roleKey,rangeApprovalId:member.rangeApprovalId,shiftStart,shiftEnd}),0,F.worldVersion,now);
  const employerId='formal-unit:'+hash(JSON.stringify([F.epochId,F.epochAt,firm])),common={...q,employerId,siteId,shiftStart,shiftEnd,committed:true};
  const refs={qualificationReceipt:'qualification-'+firm,worksiteReceipt:'site-'+firm,budgetReceipt:'budget-'+firm,siteId,shiftStart,shiftEnd};
  const proofs=[{...common,receiptId:refs.qualificationReceipt,source:'formal-employment-eligibility',qualificationVerified:true,available:true,accepted:true},
    {...common,receiptId:refs.worksiteReceipt,source:'formal-worksite-shift-owner',actualSiteVerified:true,legacyWindowClear:true,slotReserved:true},
    {...common,receiptId:refs.budgetReceipt,source:'formal-employer-budget-owner',available:100,observedCash:100,wageQuote:12+roleIndex*2,reserved:true}];
  for(const p of proofs)raw.prepare('INSERT INTO fixture_formal_job_domain_receipts VALUES(?,?)').run(p.receiptId,JSON.stringify(p));
  rows.push({q,refs});
 }
 const readProof=async q=>{const row=raw.prepare('SELECT body FROM fixture_formal_job_domain_receipts WHERE id=?').get(q.receiptId);return row?JSON.parse(row.body):null};
 const readers={readVerifiedQualification:readProof,readVerifiedWorksite:readProof,readVerifiedBudget:readProof};
 const cache=new Map();
 async function options(){
  const out=[];
  for(const row of rows){
   const o=await readFormalApplicationChoice({db,q:row.q,scope,proofReferences:row.refs,readers,expiresAt:now+30000},P);
   if(o){cache.set(o.id+'|'+o.version,row);out.push(o)}
  }
  return out;
 }
 const reader=createChoiceReader({
  readSnapshot:async({domain,query})=>({authorized:domain==='jobs'&&query==='fixture-formal-job',scope,query,complete:true,version:'fixture-'+F.worldVersion,options:await options()}),
  readCurrentOption:async({domain,query,id})=>({authorized:domain==='jobs'&&query==='fixture-formal-job',option:(await options()).find(o=>o.id===id)})
 },choiceReadAuthority);
 let beforeSubmit=null,attempts=[];
 const api={readScope:async()=>scope,searchOptions:q=>reader.search(q,choiceReadAuthority),getOptionDetails:q=>reader.getOptionDetails(q,choiceReadAuthority),validateSelection:q=>reader.validateSelection(q,choiceReadAuthority),
 confirmSelection:async({id,version})=>{
  const row=cache.get(id+'|'+version);
  if(!row)return {status:'owner-declined'};
  const input={choice:'apply',choiceReceipt:'ui-choice-'+version.slice(0,40),qualificationReceipt:row.refs.qualificationReceipt,worksiteReceipt:row.refs.worksiteReceipt,budgetReceipt:row.refs.budgetReceipt};
  const q={...row.q,requestId:'ui-job-'+version.slice(0,40)};
  if(beforeSubmit){const hook=beforeSubmit;beforeSubmit=null;await hook()}
  const decision=await issueFormalJobChoice(db,q,input,readers,J);
  attempts.push({q,input,decision});
  return decision?.ok===true&&decision.decision==='candidate-selected'?{status:'owner-candidate-recorded',receipt:decision.receiptId}:{status:'owner-declined'};
 }};
 const c=createChoiceInteraction({api,storageKey:'fixture-generated-role',initialQueries:{jobs:'fixture-formal-job'},limit:10});c.setDomain('jobs');
 const changeProof=(id,patch)=>{const p=JSON.parse(raw.prepare('SELECT body FROM fixture_formal_job_domain_receipts WHERE id=?').get(id).body);raw.prepare('UPDATE fixture_formal_job_domain_receipts SET body=? WHERE id=?').run(JSON.stringify({...p,...patch}),id)};
 const occupied=firm=>{
  const f=JSON.parse(raw.prepare("SELECT body FROM society_entities WHERE kind='firms' AND entity_id=?").get(firm).body);
  const row=rows.find(x=>x.q.firmKey===firm),id='fixture-human-occupied-'+firm;
  raw.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('people',id,F.worldVersion,JSON.stringify({firm:Number(firm),role:row.q.roleIndex}));
  f.staff=[id];raw.prepare("UPDATE society_entities SET body=? WHERE kind='firms' AND entity_id=?").run(JSON.stringify(f),firm);
 };
 const receipts=()=>raw.prepare('SELECT outcome,wage_quote,request_id FROM world63_formal_job_choice_receipts ORDER BY rowid').all();
 const currentOccupation=async()=> (await F.read(db,{...F.scope,ordinal:F.oldOrdinal},F.U)).current.occupation;
 const cash=()=>firms.map(f=>JSON.parse(raw.prepare("SELECT body FROM society_entities WHERE kind='firms' AND entity_id=?").get(String(f)).body).cash);
 return {c,db,raw,rows,scope,attempts,readers,changeProof,occupied,receipts,currentOccupation,cash,setBeforeSubmit:f=>{beforeSubmit=f}};
}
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

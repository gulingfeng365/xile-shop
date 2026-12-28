// Reuse the exact baseline original job owner test setup (no alternate
// identity/admission schema, recruitment table or simulated hiring logic).
// Only the explicitly isolated setup prefix is loaded, not the old browser QA.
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
 '\nexport {adapter,init,oldOrdinal,oldPlain,seedFixtureMember,scope,worldVersion,epochId,epochAt,read,U,create};';
const F=await import('data:text/javascript;base64,'+Buffer.from(setup).toString('base64'));
const hash=x=>createHash('sha256').update(x).digest('hex');
const roles=[0,1,2];
export async function fixture(t,{alternateMember=false,jobDurations=null,npcEvent=false,jobFirms=[7,6,8],extraNpcMember=false}={}){
 const firms=jobFirms;assert(firms.length===3&&new Set(firms).size===3);
 const raw=new DatabaseSync(':memory:'),db=F.adapter(raw);t.after(()=>raw.close());
 // Original first-batch admission only; no complement activation/production.
 await F.init(db,true);
 const ordinal=alternateMember?F.oldPlain:F.oldOrdinal;
 if(alternateMember)await F.seedFixtureMember(db,ordinal,'isolated-alternate-npc');
 const member=await F.read(db,{...F.scope,ordinal},F.U);
 assert(member.materialized);
 const seedEvent=ordinal=>{
  // Explicit synthetic existing-POP event row in the original schema.
  // The real POP read validates the latest revision/hash; this fixture does
  // not access or modify any national identity source or production event.
  const current=raw.prepare('SELECT current_json,state_hash FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND ordinal=?').get(F.epochId,F.epochAt,ordinal);
  const eventId='fixture-original-pop-event-'+ordinal,at=F.epochAt+1000;
  raw.prepare('INSERT INTO society_pop_events VALUES(?,?,?,?,?,?,?)').run(F.epochId,F.epochAt,ordinal,eventId,2,current.state_hash,at);
  raw.prepare('UPDATE society_pop_members SET revision=2,last_world_ms=?,last_request=? WHERE epoch_id=? AND epoch_at=? AND ordinal=?').run(at,eventId,F.epochId,F.epochAt,ordinal);
 };
 if(npcEvent)seedEvent(ordinal);
 let extraQ=null;if(extraNpcMember){assert(npcEvent&&!alternateMember);await F.seedFixtureMember(db,F.oldPlain,'isolated-extra-npc-no-home');const other=await F.read(db,{...F.scope,ordinal:F.oldPlain},F.U);assert(other.materialized);seedEvent(other.ordinal);extraQ={...F.scope,ordinal:other.ordinal,cid:other.registeredCid,generation:1,populationReference:other.populationReference,worldVersion:F.worldVersion,worldMs:F.epochAt+1000}}
 const now=F.epochAt+1000,world=F.create(now),scope={epochId:F.epochId,worldVersion:F.worldVersion,worldMs:now,regionId:'fixture-city-0'};
 raw.exec(readFileSync(new URL('../society/world63-formal-job-choice-candidate.sql',import.meta.url),'utf8'));
 // Exact independent synthetic domain receipt fixture table from original
 // job owner test, never used as a real recruitment/qualification authority.
 raw.exec('CREATE TABLE fixture_formal_job_domain_receipts(id TEXT PRIMARY KEY,body TEXT NOT NULL)');
 raw.prepare('INSERT INTO users VALUES(?)').run('fixture-employer');
 const rows=[];
 for(let i=0;i<firms.length;i++){
  const firm=String(firms[i]),roleIndex=roles[i],roleKey='base:'+roleIndex,postReceipt='fixture-post-'+firm,siteId='fixture-worksite-'+firm,shiftStart=now+60000,shiftEnd=now+(jobDurations?.[i]??3600000);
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
 const currentOccupation=async()=> (await F.read(db,{...F.scope,ordinal},F.U)).current.occupation;
 const cash=()=>firms.map(f=>JSON.parse(raw.prepare("SELECT body FROM society_entities WHERE kind='firms' AND entity_id=?").get(String(f)).body).cash);
 return {c,db,raw,rows,scope,extraQ,attempts,readers,changeProof,occupied,receipts,currentOccupation,cash,setBeforeSubmit:f=>{beforeSubmit=f}};
}

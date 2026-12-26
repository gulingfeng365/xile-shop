import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {pathToFileURL} from 'node:url';import{createHash}from'node:crypto';
import{resolveGeneratedPopulation}from'./world63-pop-generated-index.mjs';import{generatedFormalCidProposal}from'./world63-pop-formal-durable.mjs';
import{formalNpcEconomyPrincipalAuthority as E,installPrincipalCandidateMigration,readFormalNpcPrincipal,openFormalNpcPrincipal,commitFormalNpcEconomicReceipt}from'./world63-formal-npc-economy-principal.mjs';
import{formalNpcWorkCompletionAuthority as A,formalNpcWorkCompletionDDL,reserveFormalNpcWage,certifyFormalNpcWorkCompletion,settleCertifiedNpcWorkWage,releaseUnusedFormalNpcWageReservation}from'./world63-formal-npc-work-completion-owner.mjs';
import{formalNpcRetailProductionAuthority as B,formalNpcRetailProductionDDL,executeFormalNpcRetailProduction,completeFormalNpcRetailWork,verifiedFormalNpcRetailWorkReader}from'./world63-formal-npc-retail-production-owner.mjs';
import {performFormalNpcRetailProduction} from './model.mjs';
const load=p=>readFileSync(new URL(p,import.meta.url),'utf8'),DDL=JSON.parse(load('./evidence/appointment-r602-actual-ddl.json'));
const C=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(C).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+C(x[k])).join(',')+'}'):JSON.stringify(x),H=x=>createHash('sha256').update(C(x)).digest('hex');
const epochId='national-initial-world.formal.v2',epochAt=1800000000000,now=epochAt+1000,shiftStart=now+100,shiftEnd=shiftStart+14400000,q={epochId,epochAt,ordinal:46,choiceId:'fixture-choice'};
test('actual Workerd appointed bakery clerk performs original bread task and one verified wage, no passive sale',async t=>{
 const{Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href),mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:"export default {fetch(){return new Response('isolated fixture')}}",d1Databases:{DB:'npc-retail-production-fixture'}});t.after(()=>mf.dispose());
 const db=await mf.getD1Database('DB'),run=(s,...a)=>db.prepare(s).bind(...a).run(),get=(s,...a)=>db.prepare(s).bind(...a).first(),batch=xs=>db.batch(xs.map(s=>db.prepare(s)));
 for(const x of DDL.filter(x=>x.type==='table'||x.type==='view'))await run(x.sql);
 await batch(load('../../database/migrations/youdan-bank.sql').match(/CREATE [\s\S]*?;(?:\s*END;)?(?=\s*CREATE|\s*$)/g).map(s=>s.trim()));
 await run(load('./world63-formal-job-choice-candidate.sql').match(/CREATE TABLE[\s\S]+?\n\);/)[0]);
 await run('INSERT INTO society_world VALUES(1,?,?)',30,JSON.stringify({format:2,now,tick:12,treasury:0}));await run('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','',epochId,'initial-national-world',0,2,epochAt);await run('INSERT INTO society_pop_registry_meta VALUES(?,?,?,?,?,?,?)',epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6',25000000,2,1,1);
 await run("INSERT INTO users VALUES('fixture-owner','fixture-owner','','',200,'')");await run("INSERT INTO users VALUES('fixture-customer','fixture-customer','','',200,'')");
 await run("INSERT INTO bank_accounts VALUES('fixture-owner',50,'fixture-owner-disabled',0,'')");await run("INSERT INTO bank_accounts VALUES('fixture-customer',100,'fixture-customer-disabled',0,'')");
 await run("CREATE TRIGGER society_guard BEFORE INSERT ON society_receipts BEGIN SELECT RAISE(ABORT,'society_conflict') WHERE NEW.version!=(SELECT version+1 FROM society_world); SELECT RAISE(ABORT,'society_bank') WHERE NEW.delta!=0 AND NOT EXISTS(SELECT 1 FROM bank_accounts WHERE user_id=NEW.actor AND frozen=0 AND deposit+NEW.delta BETWEEN 0 AND 9007199254740991); END");await run("CREATE TRIGGER society_post AFTER INSERT ON society_receipts WHEN NEW.delta!=0 BEGIN UPDATE bank_accounts SET deposit=deposit+NEW.delta WHERE user_id=NEW.actor; END");
 const cid=await generatedFormalCidProposal(q),base=resolveGeneratedPopulation(q.ordinal,q),assignmentId='fixture-assignment',siteId='fixture-site',employerId='formal-unit:'+H([epochId,epochAt,'0']),post={requestId:'fixture-post',employerUid:'fixture-owner',ordinal:q.ordinal,roleKey:'base:0',siteId,shiftStart,shiftEnd,issuedAt:now,budgetPlan:{amount:12,kind:'conditional-entry-earmark-no-wage-claim'}};
 const occupation={assignmentId,employerId,roleKey:'base:0',sector:6};
 const current={district:null,occupation,household:null,age:30,attendance:null,ownership:null,lifeState:'active',reason:'formal-materialized-event-overlay'};
 await run("INSERT INTO society_entities VALUES('firms','0',31,?)",JSON.stringify({open:true,cash:100,stock:2,branches:1,city:0,sector:6,formalPopPosts:[post]}));
 await run("INSERT INTO society_entities VALUES('firms','1',31,?)",JSON.stringify({open:true,cash:20,stock:5,orders:0,city:0,sector:7}));
 await run('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','fixture-owner',post.requestId,JSON.stringify({type:'works',request:post.requestId,ordinal:q.ordinal,siteId}),0,31,now);await run('UPDATE society_world SET version=31');
 await run('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',epochId,epochAt,q.ordinal,base.populationReference,'generated-npc',base.populationReference,0,cid,1,'fixture-member','fixture-proof','1'.repeat(64),30,2,C(current),H(current),now-1,'fixture-appoint');
 await run('INSERT INTO society_pop_events VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',epochId,epochAt,q.ordinal,cid,1,'fixture-appoint','appointment-proof','appointment',30,now-1,1,2,'{}','2'.repeat(64),'3'.repeat(64),C(current),H(current));
 const fields=[epochId,epochAt,q.choiceId,q.ordinal,cid,1,1,'first-batch-range-v1','fixture-range',30,now,'0',31,0,6,0,'base:0',employerId,post.requestId,siteId,shiftStart,shiftEnd,'actor-choice','apply','candidate-selected',12,100,'qualification','worksite','conditional-budget','4'.repeat(64)];
 await run('INSERT INTO world63_formal_job_choice_receipts VALUES('+fields.map(()=>'?').join(',')+')',...fields);
 assert.equal((await installPrincipalCandidateMigration(db,E)).ok,true);await batch(formalNpcWorkCompletionDDL);await batch(formalNpcRetailProductionDDL);
 const principal=await openFormalNpcPrincipal(db,q,E);assert.equal(principal.ok,true,principal.code);assert.equal(principal.deposit,0);
 assert.equal((await reserveFormalNpcWage(db,q,{readApprovedBudget:async()=>({approved:true})},A)).code,'actual-budget-grant-missing');
 const budget=async x=>({...x,approved:true,source:'formal-employer-cash-reservation-grant-v1',approvalId:'isolated-budget-owner-grant'});
 const reserve=await reserveFormalNpcWage(db,q,{readApprovedBudget:budget},A);assert.equal(reserve.ok,true,reserve.code);q.reservationId=reserve.reservationId;
 assert.equal((await reserveFormalNpcWage(db,q,{readApprovedBudget:async()=>{throw Error('replay')}},A)).replayed,true);
 // Funds stay in the original enterprise; another write cannot consume the reserved amount.
 await assert.rejects(run("UPDATE society_entities SET body=json_set(body,'$.cash',11) WHERE kind='firms' AND entity_id='0'"),/formal_npc_reserved_cash/);
 const fakeWage=await commitFormalNpcEconomicReceipt(db,{...q,kind:'npc-wage',requestId:'forged-early'},{verifyOwner:async()=>({verified:true,principalKey:principal.principalKey,memberRevision:2,proofId:'forged',firmKey:'0',firmRevision:31,amount:12,completedWork:true,assignmentId,attendanceReceipt:'fake',escrowReservedNotDebited:true})},E);assert.equal(fakeWage.ok,false);
 assert.equal((await certifyFormalNpcWorkCompletion(db,q,{readVerifiedActivity:async()=>null},A)).code,'full-shift-not-complete');
 async function attend(duty,proof,revision,worldVersion,at,prior){
  const next={...current,attendance:{assignmentId,siteId,duty,worldMs:at,proofReceipt:proof,revision}};
  await run('INSERT INTO society_pop_events VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',epochId,epochAt,q.ordinal,cid,1,'request-'+proof,proof,'attendance',worldVersion,at,revision-1,revision,'{}','5'.repeat(64),H(prior),C(next),H(next));
  await run("UPDATE society_pop_members SET current_json=?,state_hash=?,revision=?,world_version=?,last_world_ms=?,last_request=? WHERE ordinal=?",C(next),H(next),revision,worldVersion,at,'request-'+proof,q.ordinal);
  await run("UPDATE society_world SET version=?,body=json_set(body,'$.now',?)",worldVersion,at);return next
 }

 const on=await attend('on-duty','clock-in',3,32,shiftStart,current);
 const task={...q,motionReceiptId:'fixture-at-bakery-actual',acceptedTaskReceiptId:'fixture-npc-task-choice'};
 const motion=async x=>({...x,source:'authoritative-scene',committed:true,collisionVerified:true,actualWorkstationPresence:true,sceneRevision:1});
 const accepted=async x=>({...x,source:'formal-autonomous-npc-task-owner-v1',committed:true,task:'bakery-original-production',accepted:true});
 assert.equal((await executeFormalNpcRetailProduction(db,task,{readVerifiedMotion:async x=>({...await motion(x),actualWorkstationPresence:false}),readAcceptedTask:accepted},B)).ok,false);
 assert.equal((await executeFormalNpcRetailProduction(db,task,{readVerifiedMotion:motion,readAcceptedTask:async x=>({...await accepted(x),accepted:false})},B)).ok,false);
 // Legal cash may cover raw ingredients but not the separately reserved wage;
 // original production including all supplier/treasury changes must roll back.
 await run("UPDATE society_entities SET body=json_set(body,'$.cash',43) WHERE kind='firms' AND entity_id='0'");
 assert.equal((await executeFormalNpcRetailProduction(db,task,{readVerifiedMotion:motion,readAcceptedTask:accepted},B)).ok,false);
 assert.equal(JSON.parse((await get("SELECT body FROM society_entities WHERE kind='firms' AND entity_id='0'")).body).stock,2);
 assert.equal(JSON.parse((await get("SELECT body FROM society_entities WHERE kind='firms' AND entity_id='1'")).body).stock,5);
 assert.equal((await get("SELECT json_extract(body,'$.treasury') n FROM society_world")).n,0);
 await run("UPDATE society_entities SET body=json_set(body,'$.cash',100) WHERE kind='firms' AND entity_id='0'");
 const results=await Promise.all([executeFormalNpcRetailProduction(db,task,{readVerifiedMotion:motion,readAcceptedTask:accepted},B),executeFormalNpcRetailProduction(db,task,{readVerifiedMotion:motion,readAcceptedTask:accepted},B)]);
 const performed=results.find(x=>x.ok&&!x.replayed);assert.ok(performed,JSON.stringify(results));assert.equal(results.filter(x=>x.ok&&!x.replayed).length,1);
 assert.deepEqual([performed.activity.inputUnits,performed.activity.outputUnits,performed.activity.firmCost,performed.activity.sourceCredit,performed.activity.treasuryCredit],[1,2,32,30,2]);
 const buyer=JSON.parse((await get("SELECT body FROM society_entities WHERE kind='firms' AND entity_id='0'")).body),supplier=JSON.parse((await get("SELECT body FROM society_entities WHERE kind='firms' AND entity_id='1'")).body);
 assert.deepEqual([buyer.cash,buyer.stock,supplier.cash,supplier.stock], [68,4,50,4]);assert.equal((await get("SELECT json_extract(body,'$.treasury') n FROM society_world")).n,2);
 assert.equal((await executeFormalNpcRetailProduction(db,task,{readVerifiedMotion:async()=>{throw Error('replay')},readAcceptedTask:accepted},B)).replayed,true);
 assert.equal((await completeFormalNpcRetailWork(db,task,B)).code,'full-shift-not-ended');
 assert.equal((await readFormalNpcPrincipal(db,q,E)).deposit,0);
 const off=await attend('off-duty','clock-out',4,34,shiftEnd,on);
 const finish=await completeFormalNpcRetailWork(db,task,B);assert.equal(finish.ok,true,finish.code);
 assert.equal((await completeFormalNpcRetailWork(db,task,B)).replayed,true);
 const completed=await certifyFormalNpcWorkCompletion(db,q,{readVerifiedActivity:verifiedFormalNpcRetailWorkReader(db,B)},A);assert.equal(completed.ok,true,completed.code);
 const paid=await settleCertifiedNpcWorkWage(db,{...q,completionId:completed.completionId,requestId:'fixture-bakery-paid'},A);assert.equal(paid.ok,true,paid.code);
 assert.equal((await readFormalNpcPrincipal(db,q,E)).deposit,12);
 assert.equal(JSON.parse((await get("SELECT body FROM society_entities WHERE kind='firms' AND entity_id='0'")).body).cash,56);
 assert.equal((await get("SELECT count(*) n FROM world63_formal_npc_retail_production_tasks")).n,1);assert.equal((await get("SELECT count(*) n FROM society_receipts WHERE command='npc-wage'")).n,1);
 assert.equal((await get("SELECT deposit FROM bank_accounts WHERE user_id='fixture-owner'")).deposit,50);assert.equal((await get("SELECT deposit FROM bank_accounts WHERE user_id='fixture-customer'")).deposit,100);
 t.diagnostic(JSON.stringify({actualWorkerd:true,actualOriginalProductionHelper:true,actualInputs1Outputs2:true,cost32:true,supplierCredit30:true,treasury2:true,singleTask:true,reservedCashProductionRollback:true,wrongMotionConsentRejected:true,earlyCompletionRejected:true,oneWage12:true,oldPlayerBalancesUnchanged:true,productionWrites:0}));
});

test('original bakery helper consumes delivered material, original tuned output, refuses wrong role and missing raw input',()=>{
 const f={sector:6,city:0,open:true,cash:100,stock:2,material:1,tuned:true,branches:1},state={firms:[f],treasury:0};
 const r=performFormalNpcRetailProduction(state,0,0);assert.deepEqual([r.delivered,r.inputUnits,r.outputUnits,r.firmCost,r.sourceCredit,r.treasuryCredit],[true,1,3,2,0,2]);assert.deepEqual([f.stock,f.material,f.cash,state.treasury],[5,0,98,2]);
 const before=JSON.stringify(state);assert.throws(()=>performFormalNpcRetailProduction(state,0,1));assert.throws(()=>performFormalNpcRetailProduction(state,0,0));assert.equal(JSON.stringify(state),before);
});

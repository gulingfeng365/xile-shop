import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {pathToFileURL} from 'node:url';import{createHash}from'node:crypto';
import{resolveGeneratedPopulation}from'./world63-pop-generated-index.mjs';import{generatedFormalCidProposal}from'./world63-pop-formal-durable.mjs';
import{formalNpcEconomyPrincipalAuthority as E,installPrincipalCandidateMigration,readFormalNpcPrincipal,openFormalNpcPrincipal,commitFormalNpcEconomicReceipt}from'./world63-formal-npc-economy-principal.mjs';
import{formalNpcWorkCompletionAuthority as A,formalNpcWorkCompletionDDL,reserveFormalNpcWage,certifyFormalNpcWorkCompletion,settleCertifiedNpcWorkWage,releaseUnusedFormalNpcWageReservation}from'./world63-formal-npc-work-completion-owner.mjs';
const load=p=>readFileSync(new URL(p,import.meta.url),'utf8'),DDL=JSON.parse(load('./evidence/appointment-r602-actual-ddl.json'));
const C=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(C).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+C(x[k])).join(',')+'}'):JSON.stringify(x),H=x=>createHash('sha256').update(C(x)).digest('hex');
const epochId='national-initial-world.formal.v2',epochAt=1800000000000,now=epochAt+1000,shiftStart=now+100,shiftEnd=shiftStart+14400000,q={epochId,epochAt,ordinal:46,choiceId:'fixture-choice'};
test('actual Workerd appointed NPC reserve budget, full attended work receipt, original wage atomic settle, no pay on attendance alone',async t=>{
 const{Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href),mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:"export default {fetch(){return new Response('isolated fixture')}}",d1Databases:{DB:'npc-work-completion-fixture'}});t.after(()=>mf.dispose());
 const db=await mf.getD1Database('DB'),run=(s,...a)=>db.prepare(s).bind(...a).run(),get=(s,...a)=>db.prepare(s).bind(...a).first(),batch=xs=>db.batch(xs.map(s=>db.prepare(s)));
 for(const x of DDL.filter(x=>x.type==='table'||x.type==='view'))await run(x.sql);
 await batch(load('../../database/migrations/youdan-bank.sql').match(/CREATE [\s\S]*?;(?:\s*END;)?(?=\s*CREATE|\s*$)/g).map(s=>s.trim()));
 await run(load('./world63-formal-job-choice-candidate.sql').match(/CREATE TABLE[\s\S]+?\n\);/)[0]);
 await run('INSERT INTO society_world VALUES(1,?,?)',30,JSON.stringify({format:2,now,tick:12}));await run('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','',epochId,'initial-national-world',0,2,epochAt);await run('INSERT INTO society_pop_registry_meta VALUES(?,?,?,?,?,?,?)',epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6',25000000,2,1,1);
 await run("INSERT INTO users VALUES('fixture-owner','fixture-owner','','',200,'')");await run("INSERT INTO users VALUES('fixture-customer','fixture-customer','','',200,'')");
 await run("INSERT INTO bank_accounts VALUES('fixture-owner',50,'fixture-owner-disabled',0,'')");await run("INSERT INTO bank_accounts VALUES('fixture-customer',100,'fixture-customer-disabled',0,'')");
 await run("CREATE TRIGGER society_guard BEFORE INSERT ON society_receipts BEGIN SELECT RAISE(ABORT,'society_conflict') WHERE NEW.version!=(SELECT version+1 FROM society_world); SELECT RAISE(ABORT,'society_bank') WHERE NEW.delta!=0 AND NOT EXISTS(SELECT 1 FROM bank_accounts WHERE user_id=NEW.actor AND frozen=0 AND deposit+NEW.delta BETWEEN 0 AND 9007199254740991); END");await run("CREATE TRIGGER society_post AFTER INSERT ON society_receipts WHEN NEW.delta!=0 BEGIN UPDATE bank_accounts SET deposit=deposit+NEW.delta WHERE user_id=NEW.actor; END");
 const cid=await generatedFormalCidProposal(q),base=resolveGeneratedPopulation(q.ordinal,q),assignmentId='fixture-assignment',siteId='fixture-site',employerId='formal-unit:'+H([epochId,epochAt,'0']),post={requestId:'fixture-post',employerUid:'fixture-owner',ordinal:q.ordinal,roleKey:'base:0',siteId,shiftStart,shiftEnd,issuedAt:now,budgetPlan:{amount:20,kind:'conditional-entry-earmark-no-wage-claim'}};
 const occupation={assignmentId,employerId,roleKey:'base:0',sector:6};
 const current={district:null,occupation,household:null,age:30,attendance:null,ownership:null,lifeState:'active',reason:'formal-materialized-event-overlay'};
 await run("INSERT INTO society_entities VALUES('firms','0',31,?)",JSON.stringify({open:true,cash:50,stock:2,city:0,sector:6,formalPopPosts:[post]}));
 await run('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','fixture-owner',post.requestId,JSON.stringify({type:'works',request:post.requestId,ordinal:q.ordinal,siteId}),0,31,now);await run('UPDATE society_world SET version=31');
 await run('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',epochId,epochAt,q.ordinal,base.populationReference,'generated-npc',base.populationReference,0,cid,1,'fixture-member','fixture-proof','1'.repeat(64),30,2,C(current),H(current),now-1,'fixture-appoint');
 await run('INSERT INTO society_pop_events VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',epochId,epochAt,q.ordinal,cid,1,'fixture-appoint','appointment-proof','appointment',30,now-1,1,2,'{}','2'.repeat(64),'3'.repeat(64),C(current),H(current));
 const fields=[epochId,epochAt,q.choiceId,q.ordinal,cid,1,1,'first-batch-range-v1','fixture-range',30,now,'0',31,0,6,0,'base:0',employerId,post.requestId,siteId,shiftStart,shiftEnd,'actor-choice','apply','candidate-selected',20,50,'qualification','worksite','conditional-budget','4'.repeat(64)];
 await run('INSERT INTO world63_formal_job_choice_receipts VALUES('+fields.map(()=>'?').join(',')+')',...fields);
 assert.equal((await installPrincipalCandidateMigration(db,E)).ok,true);await batch(formalNpcWorkCompletionDDL);
 const principal=await openFormalNpcPrincipal(db,q,E);assert.equal(principal.ok,true,principal.code);assert.equal(principal.deposit,0);
 assert.equal((await reserveFormalNpcWage(db,q,{readApprovedBudget:async()=>({approved:true})},A)).code,'actual-budget-grant-missing');
 const budget=async x=>({...x,approved:true,source:'formal-employer-cash-reservation-grant-v1',approvalId:'isolated-budget-owner-grant'});
 const reserve=await reserveFormalNpcWage(db,q,{readApprovedBudget:budget},A);assert.equal(reserve.ok,true,reserve.code);q.reservationId=reserve.reservationId;
 assert.equal((await reserveFormalNpcWage(db,q,{readApprovedBudget:async()=>{throw Error('replay')}},A)).replayed,true);
 // Funds stay in the original enterprise; another write cannot consume the reserved amount.
 await assert.rejects(run("UPDATE society_entities SET body=json_set(body,'$.cash',19) WHERE kind='firms' AND entity_id='0'"),/formal_npc_reserved_cash/);
 const fakeWage=await commitFormalNpcEconomicReceipt(db,{...q,kind:'npc-wage',requestId:'forged-early'},{verifyOwner:async()=>({verified:true,principalKey:principal.principalKey,memberRevision:2,proofId:'forged',firmKey:'0',firmRevision:31,amount:20,completedWork:true,assignmentId,attendanceReceipt:'fake',escrowReservedNotDebited:true})},E);assert.equal(fakeWage.ok,false);
 assert.equal((await certifyFormalNpcWorkCompletion(db,q,{readVerifiedActivity:async()=>null},A)).code,'full-shift-not-complete');
 async function attend(duty,proof,revision,worldVersion,at,prior){
  const next={...current,attendance:{assignmentId,siteId,duty,worldMs:at,proofReceipt:proof,revision}};
  await run('INSERT INTO society_pop_events VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',epochId,epochAt,q.ordinal,cid,1,'request-'+proof,proof,'attendance',worldVersion,at,revision-1,revision,'{}','5'.repeat(64),H(prior),C(next),H(next));
  await run("UPDATE society_pop_members SET current_json=?,state_hash=?,revision=?,world_version=?,last_world_ms=?,last_request=? WHERE ordinal=?",C(next),H(next),revision,worldVersion,at,'request-'+proof,q.ordinal);
  await run("UPDATE society_world SET version=?,body=json_set(body,'$.now',?)",worldVersion,at);return next
 }
 const on=await attend('on-duty','clock-in',3,32,shiftStart,current);
 const mid=await attend('on-duty','mid-duty',4,33,shiftStart+100,on);
 const off=await attend('off-duty','clock-out',5,34,shiftEnd,mid);
 // A full observed shift alone is not completed work.
 assert.equal((await certifyFormalNpcWorkCompletion(db,q,{readVerifiedActivity:async()=>null},A)).code,'actual-domain-work-missing');
 // Explicit isolated domain owner completes one actual fixture checkout: customer
 // bank -12, firm cash +12, stock 2->1. Then owner records completed work for the
 // exact attended shift; this is not an online generated NPC work receipt.
 const sale=JSON.stringify({type:'fixture-retail-checkout',firm:0,quantity:1});
 await db.batch([db.prepare("INSERT INTO society_receipts VALUES('fixture-customer','fixture-sale',?,-12,35,?)").bind(sale,shiftEnd),db.prepare("UPDATE society_entities SET revision=35,body=json_set(body,'$.cash',62,'$.stock',1) WHERE kind='firms' AND entity_id='0'"),db.prepare('UPDATE society_world SET version=35')]);
 const activityDigest=H(['fixture-sale',12,1,q.reservationId]),cmd={type:'formalNpcWorkComplete',reservationId:q.reservationId,assignmentId,cid,generation:1,siteId,shiftStart,shiftEnd,activityDigest,completed:true,workUnits:1};
 await db.batch([db.prepare("INSERT INTO society_receipts VALUES('fixture-owner','fixture-work-completion',?,0,36,?)").bind(JSON.stringify(cmd),shiftEnd),db.prepare('UPDATE society_world SET version=36')]);
 const activity=async x=>({...x,source:'formal-committed-work-domain-owner-v1',verified:true,completed:true,actor:'fixture-owner',receiptId:'fixture-work-completion',version:36,activityDigest});
 assert.equal((await certifyFormalNpcWorkCompletion(db,q,{readVerifiedActivity:async x=>({...await activity(x),activityDigest:'bad'})},A)).ok,false);
 // Negative fixture only: explicit interruption is rejected by the actual D1
 // completion guard even with a matching callback and work receipt. Restore
 // the original isolated on-duty event before positive path.
 const breakState={...mid,attendance:{...mid.attendance,duty:'off-duty'}};
 await run("UPDATE society_pop_events SET next_state_json=?,next_state_hash=? WHERE proof_id='mid-duty'",C(breakState),H(breakState));
 assert.equal((await certifyFormalNpcWorkCompletion(db,q,{readVerifiedActivity:activity},A)).ok,false);
 await run("UPDATE society_pop_events SET next_state_json=?,next_state_hash=? WHERE proof_id='mid-duty'",C(mid),H(mid));
 assert.equal((await releaseUnusedFormalNpcWageReservation(db,q,{readApprovedNoOwedWork:async()=>null},A)).code,'actual-no-owed-work-proof-missing');
 const complete=await certifyFormalNpcWorkCompletion(db,q,{readVerifiedActivity:activity},A);assert.equal(complete.ok,true,complete.code);
 assert.equal((await releaseUnusedFormalNpcWageReservation(db,q,{readApprovedNoOwedWork:async x=>({...x,source:'formal-employer-and-work-owner-unused-reservation-release-v1',noOwedWorkVerified:true,approved:true,approvalId:'bad-release',workProofId:'bad-no-work'})},A)).ok,false);
 const fake=await commitFormalNpcEconomicReceipt(db,{...q,kind:'npc-wage',requestId:'wrong-proof'},{verifyOwner:async v=>({verified:true,principalKey:v.principalKey,memberRevision:v.memberRevision,proofId:'forged-other',firmKey:'0',firmRevision:35,amount:20,completedWork:true,assignmentId,attendanceReceipt:'clock-out',escrowReservedNotDebited:true})},E);assert.equal(fake.ok,false);
 const pay={...q,completionId:complete.completionId,requestId:'fixture-paid-wage'};
 const res=await Promise.all([settleCertifiedNpcWorkWage(db,pay,A),settleCertifiedNpcWorkWage(db,pay,A)]);assert.equal(res.filter(x=>x.ok&&!x.replayed).length,1,JSON.stringify(res));
 assert.equal((await readFormalNpcPrincipal(db,q,E)).deposit,20);assert.equal(JSON.parse((await get("SELECT body FROM society_entities WHERE kind='firms' AND entity_id='0'")).body).cash,42);
 assert.equal((await get("SELECT count(*) n FROM society_receipts WHERE command='npc-wage'")).n,1);assert.equal((await get("SELECT deposit FROM bank_accounts WHERE user_id='fixture-customer'")).deposit,88);
 assert.equal((await settleCertifiedNpcWorkWage(db,pay,A)).replayed,true);
 // Reservation releases only after the original matching journal debit/credit.
 await run("UPDATE society_entities SET body=json_set(body,'$.cash',19) WHERE kind='firms' AND entity_id='0'");
 // Independent missed-shift fixture: owner explicitly verifies no owed work,
 // and only that unused reservation is released; the prior wage stays immutable.
 const q2={...q,ordinal:47,choiceId:'fixture-choice-missed'},cid2=await generatedFormalCidProposal(q2),base2=resolveGeneratedPopulation(q2.ordinal,q2),start2=shiftEnd+100,end2=start2+14400000,assignment2='fixture-missed';
 const world2=(await get('SELECT version FROM society_world')).version,post2={...post,requestId:'fixture-post-missed',ordinal:q2.ordinal,shiftStart:start2,shiftEnd:end2,issuedAt:shiftEnd};
 await db.batch([db.prepare("INSERT INTO society_receipts VALUES('fixture-owner',?,?,0,?,?)").bind(post2.requestId,JSON.stringify({type:'works',request:post2.requestId,ordinal:q2.ordinal,siteId}),world2+1,shiftEnd),db.prepare("UPDATE society_entities SET revision=?,body=json_set(body,'$.cash',50,'$.formalPopPosts',json(?)) WHERE kind='firms' AND entity_id='0'").bind(world2+1,JSON.stringify([post,post2])),db.prepare('UPDATE society_world SET version=?').bind(world2+1)]);
 const c2={...current,occupation:{...occupation,assignmentId:assignment2}};
 await run('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',epochId,epochAt,q2.ordinal,base2.populationReference,'generated-npc',base2.populationReference,0,cid2,1,'fixture-member-2','fixture-proof-2','6'.repeat(64),world2+1,2,C(c2),H(c2),shiftEnd,'fixture-appoint-2');
 await run('INSERT INTO society_pop_events VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',epochId,epochAt,q2.ordinal,cid2,1,'fixture-appoint-2','appointment-proof-2','appointment',world2+1,shiftEnd,1,2,'{}','7'.repeat(64),'8'.repeat(64),C(c2),H(c2));
 const f2=[...fields];f2[2]=q2.choiceId;f2[3]=q2.ordinal;f2[4]=cid2;f2[9]=world2+1;f2[10]=shiftEnd;f2[12]=world2+1;f2[18]=post2.requestId;f2[20]=start2;f2[21]=end2;f2[22]='actor-choice-2';
 await run('INSERT INTO world63_formal_job_choice_receipts VALUES('+f2.map(()=>'?').join(',')+')',...f2);
 assert.equal((await openFormalNpcPrincipal(db,q2,E)).ok,true);
 const reserved2=await reserveFormalNpcWage(db,q2,{readApprovedBudget:async x=>({...await budget(x),approvalId:'isolated-budget-owner-grant-2'})},A);assert.equal(reserved2.ok,true,reserved2.code);q2.reservationId=reserved2.reservationId;
 await assert.rejects(run("UPDATE society_entities SET body=json_set(body,'$.cash',19) WHERE kind='firms' AND entity_id='0'"),/formal_npc_reserved_cash/);
 await run("UPDATE society_world SET version=version+1,body=json_set(body,'$.now',?)",end2);
 assert.equal((await releaseUnusedFormalNpcWageReservation(db,q2,{readApprovedNoOwedWork:async()=>null},A)).ok,false);
 const released=await releaseUnusedFormalNpcWageReservation(db,q2,{readApprovedNoOwedWork:async x=>({...x,source:'formal-employer-and-work-owner-unused-reservation-release-v1',noOwedWorkVerified:true,approved:true,approvalId:'fixture-release-grant',workProofId:'fixture-no-owed-work'})},A);assert.equal(released.ok,true,released.code);
 await run("UPDATE society_entities SET body=json_set(body,'$.cash',19) WHERE kind='firms' AND entity_id='0'");
 assert.equal((await readFormalNpcPrincipal(db,q2,E)).deposit,0);assert.equal((await get("SELECT count(*) n FROM society_receipts WHERE command='npc-wage'")).n,1);
 t.diagnostic(JSON.stringify({actualWorkerd:true,realIsolatedOriginalBankSale:true,conditionalPostNotEscrow:true,oneReservedWage:true,unspentReservationProtected:true,attendanceAloneNoPay:true,interruptedShiftDenied:true,completedReservationCannotRelease:true,unusedReservationExplicitlyReleased:true,wrongWorkDigestDenied:true,oneOriginalWageReceipt:true,wage20Conserved:true,replayNoSecondPay:true,productionWrites:0}));
});

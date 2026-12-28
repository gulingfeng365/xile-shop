import {afterWorkOwner,advanceAfterWork} from './world63-npc-after-work.mjs';
import {freshPrincipalMealSchema} from './world63-formal-npc-economy-principal.mjs';
import {readWorkdayStreet} from './world63-workday-street.mjs';
import {mealOwner,buyWorkdayMeal} from './world63-npc-workday-meal.mjs';
import {nextReservedWorkdayAction} from './world63-npc-reserved-workday.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {pathToFileURL} from 'node:url';import{createHash}from'node:crypto';
import{resolveGeneratedPopulation}from'./world63-pop-generated-index.mjs';import{generatedFormalCidProposal}from'./world63-pop-formal-durable.mjs';
import{formalNpcEconomyPrincipalAuthority as E,installPrincipalCandidateMigration,readFormalNpcPrincipal,openFormalNpcPrincipal,commitFormalNpcEconomicReceipt}from'./world63-formal-npc-economy-principal.mjs';
import{formalNpcWorkCompletionAuthority as A,formalNpcWorkCompletionDDL,reserveFormalNpcWage,certifyFormalNpcWorkCompletion,settleCertifiedNpcWorkWage,releaseUnusedFormalNpcWageReservation}from'./world63-formal-npc-work-completion-owner.mjs';
import{formalNpcRetailProductionAuthority as B,formalNpcRetailProductionDDL,executeFormalNpcRetailProduction,completeFormalNpcRetailWork,verifiedFormalNpcRetailWorkReader}from'./world63-formal-npc-retail-production-owner.mjs';
import {performFormalNpcRetailProduction} from './model.mjs';
import {bakeryWorkflowAuthority,bakeryWorkflowDDL,createBakeryWorkflow} from './world63-formal-npc-bakery-workflow.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {address} from '../../site/city2d-jobs.js';
import {bakeryCommuteAuthority as U,bakeryCommuteDDL,bakeryCommuteBytes,composeBakeryMotionGuard,createBakeryCommuteOwner} from './world63-npc-bakery-commute-owner.mjs';
import {blocker} from '../../site/city2d-geometry.js';import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {workplaceSpace} from './world63-workplace-space.mjs';
const load=p=>readFileSync(new URL(p,import.meta.url),'utf8'),DDL=JSON.parse(load('./evidence/appointment-r602-actual-ddl.json'));
const C=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(C).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+C(x[k])).join(',')+'}'):JSON.stringify(x),H=x=>createHash('sha256').update(C(x)).digest('hex');
const epochId='national-initial-world.formal.v2',epochAt=1800000000000,now=epochAt+1000,shiftStart=now+60000,shiftEnd=shiftStart+14400000,q={epochId,epochAt,ordinal:46,choiceId:'fixture-choice'};
test('actual Workerd approved canonical generated commute, attendance, original bakery task and wage',async t=>{
 const{Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href),mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:"export default {fetch(){return new Response('isolated fixture')}}",d1Databases:{DB:'npc-bakery-workflow-fixture'}});t.after(()=>mf.dispose());
 const db=await mf.getD1Database('DB'),run=(s,...a)=>db.prepare(s).bind(...a).run(),get=(s,...a)=>db.prepare(s).bind(...a).first(),batch=xs=>db.batch(xs.map(s=>db.prepare(s)));
 for(const x of DDL.filter(x=>x.type==='table'||x.type==='view'))await run(x.sql);
 await batch(load('../../database/migrations/youdan-bank.sql').match(/CREATE [\s\S]*?;(?:\s*END;)?(?=\s*CREATE|\s*$)/g).map(s=>s.trim()));
 await run(load('./world63-formal-job-choice-candidate.sql').match(/CREATE TABLE[\s\S]+?\n\);/)[0]);
 await run('INSERT INTO society_world VALUES(1,?,?)',30,JSON.stringify({format:2,now,tick:12,treasury:0}));await run('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','',epochId,'initial-national-world',0,2,epochAt);await run('INSERT INTO society_pop_registry_meta VALUES(?,?,?,?,?,?,?)',epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6',25000000,2,1,1);
 await run("INSERT INTO users VALUES('fixture-owner','fixture-owner','','',200,'')");await run("INSERT INTO users VALUES('fixture-customer','fixture-customer','','',200,'')");
 await run("INSERT INTO bank_accounts VALUES('fixture-owner',50,'fixture-owner-disabled',0,'')");await run("INSERT INTO bank_accounts VALUES('fixture-customer',100,'fixture-customer-disabled',0,'')");
 await run("CREATE TRIGGER society_guard BEFORE INSERT ON society_receipts BEGIN SELECT RAISE(ABORT,'society_conflict') WHERE NEW.version!=(SELECT version+1 FROM society_world); SELECT RAISE(ABORT,'society_bank') WHERE NEW.delta!=0 AND NOT EXISTS(SELECT 1 FROM bank_accounts WHERE user_id=NEW.actor AND frozen=0 AND deposit+NEW.delta BETWEEN 0 AND 9007199254740991); END");await run("CREATE TRIGGER society_post AFTER INSERT ON society_receipts WHEN NEW.delta!=0 BEGIN UPDATE bank_accounts SET deposit=deposit+NEW.delta WHERE user_id=NEW.actor; END");
 const cid=await generatedFormalCidProposal(q),base=resolveGeneratedPopulation(q.ordinal,q),assignmentId='fixture-assignment',siteId='district-33-6:1/base-0',employerId='formal-unit:'+H([epochId,epochAt,'402']),post={requestId:'fixture-post',employerUid:'fixture-owner',ordinal:q.ordinal,roleKey:'base:0',siteId,shiftStart,shiftEnd,issuedAt:now,budgetPlan:{amount:12,kind:'conditional-entry-earmark-no-wage-claim'}};
 const occupation={assignmentId,employerId,roleKey:'base:0',sector:6};
 const current={district:null,occupation,household:null,age:30,attendance:null,ownership:null,lifeState:'active',reason:'formal-materialized-event-overlay'};
 await run("INSERT INTO society_entities VALUES('firms','402',31,?)",JSON.stringify({open:true,cash:100,stock:2,branches:1,city:33,sector:6,formalPopPosts:[post]}));
 await run("INSERT INTO society_entities VALUES('firms','403',31,?)",JSON.stringify({open:true,cash:20,stock:5,orders:0,city:33,sector:7}));
 await run('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','fixture-owner',post.requestId,JSON.stringify({type:'works',request:post.requestId,ordinal:q.ordinal,siteId}),0,31,now);await run('UPDATE society_world SET version=31');
 await run('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',epochId,epochAt,q.ordinal,base.populationReference,'generated-npc',base.populationReference,0,cid,1,'fixture-member','fixture-proof','1'.repeat(64),30,2,C(current),H(current),now-1,'fixture-appoint');
 await run('INSERT INTO society_pop_events VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',epochId,epochAt,q.ordinal,cid,1,'fixture-appoint','appointment-proof','appointment',30,now-1,1,2,'{}','2'.repeat(64),'3'.repeat(64),C(current),H(current));
 const fields=[epochId,epochAt,q.choiceId,q.ordinal,cid,1,1,'first-batch-range-v1','fixture-range',30,now,'402',31,33,6,0,'base:0',employerId,post.requestId,siteId,shiftStart,shiftEnd,'actor-choice','apply','candidate-selected',12,100,'qualification','worksite','conditional-budget','4'.repeat(64)];
 await run('INSERT INTO world63_formal_job_choice_receipts VALUES('+fields.map(()=>'?').join(',')+')',...fields);
 await batch(freshPrincipalMealSchema());await batch(formalNpcWorkCompletionDDL);await batch(formalNpcRetailProductionDDL);
 const motionDDL=load('./world63-formal-motion-encounter-candidate.sql');for(const match of motionDDL.matchAll(/CREATE TABLE[^;]+;/g))if(/world63_formal_motion_(heads|receipts)\(/.test(match[0]))await run(match[0]);
 await batch(bakeryWorkflowDDL);
 // Actual existing C38/range and append scope table definitions; explicit synthetic source rows only.
 for(const file of ['./world63-c38-formal-allocation-candidate.sql','./world63-pop-formal-generated-admission-candidate.sql','./world63-pop-append-tranche-candidate.sql'])for(const m of load(file).matchAll(/CREATE TABLE(?: IF NOT EXISTS)?[\s\S]*?\n\)(?: WITHOUT ROWID)?;/g))await run(m[0]);
 await run('INSERT INTO world63_c38_allocation_manifest VALUES('+Array(16).fill('?').join(',')+')','a'.repeat(64),epochId,epochAt,'fixture-approval','fixture-owner',31,'fixture-issuer','1'.repeat(64),'2'.repeat(128),'3'.repeat(64),'4'.repeat(64),'5'.repeat(64),'{}','{}','{}',now);
 await run('INSERT INTO society_pop_generated_approvals VALUES(?,?,?,?,?,?,?,?,?)',epochId,epochAt,'fixture-range','fixture-owner',31,'{}','3'.repeat(64),'4'.repeat(64),1);await run('INSERT INTO society_pop_generated_policy VALUES(?,?,?,?,?,?,?,?,?)',epochId,epochAt,'fixture-range','fixture-owner',31,'{}','3'.repeat(64),600000,0);await run('INSERT INTO society_pop_generated_ranges VALUES(?,?,?,?,?,?)',epochId,epochAt,'fixture-district',46,46,'[[46,46]]');
 for(const m of motionDDL.matchAll(/CREATE TRIGGER[\s\S]*?\bEND;/g))if(!m[0].startsWith('CREATE TRIGGER world63_formal_motion_guard ')&&!m[0].includes('world63_formal_encounter_'))await run(m[0]);
 const liveGuard=JSON.parse(load('./world63-bakery-motion-guard-r636.json'));assert.equal(createHash('sha256').update(liveGuard.sql).digest('hex'),liveGuard.sha);await run(liveGuard.sql);await batch(bakeryCommuteDDL);await batch(['DROP TRIGGER world63_formal_motion_guard',await composeBakeryMotionGuard(liveGuard.sql)]);
 for(const entry of DDL.filter(x=>x.type==='trigger'&&['society_pop_event_guard','society_pop_event_commit'].includes(x.name)))await run(entry.sql);
 const map=expand(region(simulate(0)),0,()=>{});map.syncWorks({});map.syncSites({});
 const space=workplaceSpace(map,address(33,6).id,1),entrance=space.entrance.position,topology='9'.repeat(64);
 const scene=async x=>({...x,source:'formal-current-workplace-scene-v1',map,topologyHash:topology,others:[]});
 
 const principal=await openFormalNpcPrincipal(db,q,E);assert.equal(principal.ok,true,principal.code);assert.equal(principal.deposit,0);
 assert.equal((await reserveFormalNpcWage(db,q,{readApprovedBudget:async()=>({approved:true})},A)).code,'actual-budget-grant-missing');
 const budget=async x=>({...x,approved:true,source:'formal-employer-cash-reservation-grant-v1',approvalId:'isolated-budget-owner-grant'});
 const workflow=createBakeryWorkflow(db,{readScene:scene,readApprovedBudget:budget},bakeryWorkflowAuthority);const reserve=await workflow.reserve(q);assert.equal(reserve.ok,true,reserve.code);q.reservationId=reserve.reservationId;
 assert.equal((await reserveFormalNpcWage(db,q,{readApprovedBudget:async()=>{throw Error('replay')}},A)).replayed,true);
 // Funds stay in the original enterprise; another write cannot consume the reserved amount.
 await assert.rejects(run("UPDATE society_entities SET body=json_set(body,'$.cash',11) WHERE kind='firms' AND entity_id='402'"),/formal_npc_reserved_cash/);
 const fakeWage=await commitFormalNpcEconomicReceipt(db,{...q,kind:'npc-wage',requestId:'forged-early'},{verifyOwner:async()=>({verified:true,principalKey:principal.principalKey,memberRevision:2,proofId:'forged',firmKey:'402',firmRevision:31,amount:12,completedWork:true,assignmentId,attendanceReceipt:'fake',escrowReservedNotDebited:true})},E);assert.equal(fakeWage.ok,false);
 assert.equal((await certifyFormalNpcWorkCompletion(db,q,{readVerifiedActivity:async()=>null},A)).code,'full-shift-not-complete');

 // Actual signed synthetic initial legal anchor near real workplace entrance;
 // no injected motion head or attendance event. Original canonical guard runs.
 let realMs=10000;const legal=p=>{const x=map.at(...p);return !!x&&!x.lake&&!x.water&&!x.network?.tunnel&&!blocker('street',...p,map,true)&&pedestrianRoadPlace(x,...p)!=='road'};
 let origin=null;for(const d of [[-1,0],[1,0],[0,-1],[0,1]])for(const distance of [20,12,8,4,2])if(!origin&&Array.from({length:distance+1},(_,i)=>[entrance[0]+d[0]*i,entrance[1]+d[1]*i]).every(legal))origin=[entrance[0]+d[0]*distance,entrance[1]+d[1]*distance];
 assert.ok(origin,'real workplace entrance must have a legal cardinal street approach');
 const pin={epochId,epochAt,ordinal:46,firmKey:'402',roleKey:'base:0',siteId,subjectHash:createHash('sha256').update(JSON.stringify([epochId,epochAt,46,cid,1,assignmentId,q.choiceId,'402','base:0',employerId])).digest('hex')};
 const kp=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']),policy={domain:'world63-npc-bakery-commute-v1',basis:'explicit-initial-legal-placement-and-bounded-commute-attendance',issuerKeyId:'synthetic-issuer',issuedAt:9000,expiresAt:100000,epochId,epochAt,ordinal:46,cid,generation:1,subjectHash:pin.subjectHash,choiceId:q.choiceId,reservationId:q.reservationId,assignmentId,firmKey:'402',siteId,shiftStart,shiftEnd,topologyHash:topology,originReceipt:'synthetic-legal-initial-origin',originKind:'verified-initial-legal-scene-origin-not-prior-travel',path:[origin,entrance],attendanceAuthorized:true};
 const signature=Buffer.from(await crypto.subtle.sign('Ed25519',kp.privateKey,bakeryCommuteBytes(policy))).toString('hex'),record={policy,signature,approvalDigest:H([policy,signature]),authorityVerified:true,revoked:false};
 let actualRecord=null;const commute=createBakeryCommuteOwner(db,{pin,readScene:scene,readApprovedTrip:async()=>actualRecord,readTrustedIssuer:async(key,purpose)=>key==='synthetic-issuer'?{valid:true,purpose,publicKey:kp.publicKey}:null,now:()=>realMs},U);
 const world=()=>get("SELECT version,json_extract(body,'$.now') now FROM society_world WHERE singleton=1");
 const next=async()=>nextReservedWorkdayAction(db,record,await world());
 async function action(expected){
  const step=await next();
  assert.deepEqual(step,{ok:true,op:expected});
  return step.op;
 }
 assert.equal((await nextReservedWorkdayAction(db,record,{version:0,now})).ok,false);
 const task={...q};assert.equal((await commute.begin(task)).ok,false);assert.equal((await workflow.walk(task)).ok,false);actualRecord=record;
 assert.equal((await commute[await action('begin')](task)).initialPlacement,true);assert.equal((await workflow.walk(task)).ok,false); // anchor cannot count as street travel.
 assert.equal((await commute.attendance(task,'on-duty')).ok,false);
 assert.equal((await commute.step(task)).ok,false);realMs+=1000;
 const viewer={epochId,epochAt,...await world(),x:entrance[0],y:entrance[1]};
 viewer.processedMs=viewer.now;
 const visible=(at=realMs,view=viewer,hash=topology)=>readWorkdayStreet(db,view,hash,at);
 assert.equal(await visible(),null,'anchor is not travel');
 const moved=await commute[await action('step')](task);assert.equal(moved.ok,true,JSON.stringify(moved));assert.equal(moved.arrived,true);assert.equal((await get("SELECT count(*) n FROM world63_formal_motion_receipts WHERE subject_kind='generated-npc' AND kind='walk'")).n,1);
 const sample=await visible();
 assert.deepEqual(sample,{x:entrance[0],y:entrance[1],dir:Math.sign(entrance[0]-origin[0])||1,ttl:2500});
 assert.equal(await visible(realMs+2501),null);
 assert.equal(await visible(realMs,{...viewer,x:viewer.x+1501}),null);
 assert.equal(await visible(realMs,viewer,'0'.repeat(64)),null);
 const street=await commute.readPresence(task);assert.equal(street.phase,'street');
 const entered=await workflow[await action('walk')](task);assert.equal(entered.ok,true,entered.code);assert.equal(entered.arrived,false);
 assert.equal(await visible(),null,'indoor walk replaces street presence');
 assert.deepEqual(await next(),{ok:true,waiting:true,until:viewer.now+1});
 assert.equal((await workflow.walk(task)).code,'actual-time-must-advance');
 let arrived=false,version=31;
 for(let i=1;i<30;i++){await run("UPDATE society_world SET version=?,body=json_set(body,'$.now',?)",++version,now+i*1000);const move=await workflow[await action('walk')](task);assert.equal(move.ok,true,move.code);if(move.arrived){arrived=true;break}}
 assert.equal(arrived,true);assert.equal((await workflow.produce(task)).code,'verified-station-and-attendance-required');
 const wrongScene=createBakeryWorkflow(db,{readScene:async x=>({...await scene(x),topologyHash:'0'.repeat(64)}),readApprovedBudget:budget},bakeryWorkflowAuthority);
 assert.equal((await wrongScene.produce(task)).ok,false);
 await run("UPDATE society_world SET version=?,body=json_set(body,'$.now',?)",++version,shiftStart);const on=await commute.attendance(task,await action('on-duty'));assert.ok(on.ok,JSON.stringify(on));assert.equal((await commute.attendance(task,'on-duty')).replayed,true);assert.equal((await commute.readPresence(task)).phase,'indoor');assert.equal((await commute.readPresence(task)).atStation,true);
 // The D1 task guard also rejects a route bypass even with fake callbacks.
 const fake={...task,motionReceiptId:'fake',acceptedTaskReceiptId:'fake'};
 const motion=async x=>({...x,source:'authoritative-scene',committed:true,collisionVerified:true,actualWorkstationPresence:true,sceneRevision:1});
 const accepted=async x=>({...x,source:'formal-autonomous-npc-task-owner-v1',committed:true,task:'bakery-original-production',accepted:true});
 assert.equal((await executeFormalNpcRetailProduction(db,fake,{readVerifiedMotion:motion,readAcceptedTask:accepted},B)).ok,false);
 await run("UPDATE society_entities SET body=json_set(body,'$.cash',43) WHERE kind='firms' AND entity_id='402'");
 assert.equal((await workflow.produce(task)).ok,false);
 assert.equal(JSON.parse((await get("SELECT body FROM society_entities WHERE kind='firms' AND entity_id='402'")).body).stock,2);
 await run("UPDATE society_entities SET body=json_set(body,'$.cash',100) WHERE kind='firms' AND entity_id='402'");
 // A naturally advancing world alone does not invalidate the one accepted task;
 // original production still reads current exact world and current balances.
 await run("UPDATE society_world SET version=?,body=json_set(body,'$.now',?)",++version,shiftStart+1000);
 const produce=await action('produce');
 const results=await Promise.all([workflow[produce](task),workflow[produce](task)]);
 assert.deepEqual(await next(),{ok:true,waiting:true,until:shiftEnd});
 const performed=results.find(x=>x.ok&&!x.replayed);assert.ok(performed,JSON.stringify(results));assert.equal(results.filter(x=>x.ok&&!x.replayed).length,1);
 assert.deepEqual([performed.activity.inputUnits,performed.activity.outputUnits,performed.activity.firmCost,performed.activity.sourceCredit,performed.activity.treasuryCredit],[1,2,32,30,2]);
 const buyer=JSON.parse((await get("SELECT body FROM society_entities WHERE kind='firms' AND entity_id='402'")).body),supplier=JSON.parse((await get("SELECT body FROM society_entities WHERE kind='firms' AND entity_id='403'")).body);
 assert.deepEqual([buyer.cash,buyer.stock,supplier.cash,supplier.stock], [68,4,50,4]);assert.equal((await get("SELECT json_extract(body,'$.treasury') n FROM society_world")).n,2);
 assert.equal((await workflow.produce(task)).replayed,true);
 assert.equal((await completeFormalNpcRetailWork(db,task,B)).code,'full-shift-not-ended');
 assert.equal((await readFormalNpcPrincipal(db,q,E)).deposit,0);
 assert.equal((await commute.attendance(task,'off-duty')).ok,false);await run("UPDATE society_world SET version=version+1,body=json_set(body,'$.now',?)",shiftEnd);const off=await commute.attendance(task,await action('off-duty'));assert.ok(off.ok,JSON.stringify(off));assert.equal((await get("SELECT count(*) n FROM world63_npc_bakery_attendance_receipts")).n,2);
 const after=()=>advanceAfterWork(db,q,scene,afterWorkOwner);
 assert.equal((await after()).code,'paid-workplace-required');
 const completed=await workflow[await action('complete')](task);assert.equal(completed.ok,true,completed.code);
 const paid=await workflow[await action('pay')]({...q,completionId:completed.completionId,requestId:'fixture-bakery-paid'});assert.equal(paid.ok,true,paid.code);
 assert.deepEqual(await next(),{ok:true,finished:true});
 assert.deepEqual(await next(),{ok:true,finished:true});
 assert.equal((await readFormalNpcPrincipal(db,q,E)).deposit,12);
 assert.equal((await buyWorkdayMeal(db,{...q,cid,generation:1,firmKey:'402',day:Math.floor((shiftEnd+28800000)/86400000)},
  ()=>assert.fail('cannot spend more than earned'),mealOwner)).code,'insufficient-funds');
 assert.equal(JSON.parse((await get("SELECT body FROM society_entities WHERE kind='firms' AND entity_id='402'")).body).cash,56);
 assert.equal((await get("SELECT count(*) n FROM world63_formal_npc_retail_production_tasks")).n,1);assert.equal((await get("SELECT count(*) n FROM society_receipts WHERE command='npc-wage'")).n,1);
 assert.equal((await get("SELECT deposit FROM bank_accounts WHERE user_id='fixture-owner'")).deposit,50);assert.equal((await get("SELECT deposit FROM bank_accounts WHERE user_id='fixture-customer'")).deposit,100);
 assert.equal((await after()).waiting,true);
 assert.equal((await advanceAfterWork(db,q,async x=>({...await scene(x),topologyHash:'broken'}),afterWorkOwner)).code,'scene-changed');
 let didVisit=false,atExit=false;
 for(let sec=1;sec<=40;sec++){
  await run("UPDATE society_world SET version=version+1,body=json_set(body,'$.now',CAST(? AS INTEGER))",shiftEnd+sec*1000);
  const result=await after();
  assert.ok(result.ok,JSON.stringify(result));
  if(result.phase==='counter'){
   didVisit=true;
   assert.equal(result.meal.code,'insufficient-funds');
   assert.deepEqual(result.position,space.stations.find(s=>s.key==='service').position);
   assert.equal((await get('SELECT count(*) n FROM npc_meal_visits')).n,1);
  }else if(result.phase==='landing'){
   atExit=true;
   assert.deepEqual(result.position,space.landing);
   break;
  }
 }
 assert.ok(didVisit&&atExit);
 assert.equal((await after()).replayed,true);
 assert.equal((await readFormalNpcPrincipal(db,q,E)).deposit,12);
 assert.equal((await get("SELECT count(*) n FROM society_receipts WHERE command='npc-meal'")).n,0);
 t.diagnostic(JSON.stringify({actualWorkerd:true,actualCanonicalMotionAndAttendance:true,actualNorthCityBakery:true,actualOriginalProductionHelper:true,actualInputs1Outputs2:true,cost32:true,supplierCredit30:true,treasury2:true,singleTask:true,immutableTaskAcrossClockAdvance:true,realInteriorWalk:true,wrongTopologyDenied:true,callbackBypassDenied:true,reservedCashProductionRollback:true,wrongMotionConsentRejected:true,earlyCompletionRejected:true,oneWage12:true,oldPlayerBalancesUnchanged:true,productionWrites:0}));
});


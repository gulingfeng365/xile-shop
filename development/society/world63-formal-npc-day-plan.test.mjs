import {formalDailyPlanAuthority as P,scheduleFormalNpcDay} from './world63-formal-npc-day-plan.mjs';
import {createServer} from 'node:http';import {spawn} from 'node:child_process';
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
import {buildC38Allocation,allocationResolver} from './world63-c38-compact-allocation.mjs';
import {bridgeHash,bridgeManifestBytes,identityBridgeAuthority} from './world63-c38-identity-bridge.mjs';
import {createC38OriginIdentityRead,ageFromC38Birth,C38_CATALOG_MANIFEST} from './world63-c38-origin-identity-read.mjs';
import {c38AllocationApprovalAuthority,commitFormalC38AllocationApproval,readFormalC38Bridge} from './world63-c38-formal-allocation-owner.mjs';
import {ensureC38GeneratedMember,c38IdentityLifecycleAuthority} from './world63-c38-formal-allocation-owner.mjs';
import {formalPopEventProofDescriptor,appendFormalPopEvent} from './world63-pop-formal-durable.mjs';

import {sandbox,guest} from './preview.mjs';
import {create} from './model.mjs';import {newBlankPlayer} from './player-shape.mjs';
import {writeState} from './storage.mjs';import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {identity,routinePhase} from '../../site/city2d-routine.js';
import {region,simulate} from '../../site/city2d-region.js';import {expand} from '../../site/city2d-roam.js';
import {workplaceSpace,workplaceRoute} from './world63-workplace-space.mjs';
import {generatedAdmissionAuthority as A,describeGeneratedAdmissionApproval,activateGeneratedAdmission,readGeneratedAdmission,flattenGeneratedAdmissionRanges} from './world63-pop-formal-generated-admission.mjs';
import {sweepGeneratedAdmission} from './world63-pop-formal-generated-admission-sweep.mjs';
import {formalPopDurableAuthority as D,readFormalPopMember,readFormalPopDurableCounts} from './world63-pop-formal-durable.mjs';
const epochId='national-initial-world.formal.v2',epochAt=1800000000000,now=epochAt+1000,approvalId='fixture-only-600k',scope={epochId,epochAt};
const api='/api/world/world63/society',base='https://fixture-generated-municipal.invalid';
test('actual signed C38 fixture daily planner with domain intent receipts, no fabricated movement, occupation or transactions',async t=>{
 const env=sandbox(),raw=env.db,db=env.XILE_DB,manager=await guest(raw),other=await guest(raw);t.after(()=>raw.close());
 raw.exec(readFileSync(new URL('./world63-pop-formal-durable-candidate.sql',import.meta.url),'utf8')+readFileSync(new URL('./world63-pop-formal-generated-admission-candidate.sql',import.meta.url),'utf8')+readFileSync(new URL('./world63-c38-formal-allocation-candidate.sql',import.meta.url),'utf8'));
 const s=create(now);Object.assign(s.people[manager.id]={...newBlankPlayer()}, {cid:'fixture-manager-cid',generation:1,firm:0,role:4,work:{done:false,offSite:false,last:now,elapsed:100}});
 s.people[other.id]={...newBlankPlayer(),cid:'fixture-other-cid',generation:1};s.firms[0].staff=[manager.id];s.labour={};s.seeking={};
 raw.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify({now,format:2}));raw.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epochId,'initial-national-world',0,2,epochAt);db.batch(writeState(db,s,7));
 raw.prepare('INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)').run(epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
 const plan=await describeGeneratedAdmissionApproval(db,{...scope,worldVersion:7,operatorUid:manager.id,approvalId},A);assert.ok(plan);
 const sweep=await sweepGeneratedAdmission(plan.planJson);assert.equal(sweep.checkedGenerated,600000);
 raw.prepare('INSERT INTO society_pop_generated_approvals(epoch_id,epoch_at,approval_id,operator_uid,world_version,plan_json,plan_hash,collision_sweep_sha) VALUES(?,?,?,?,?,?,?,?)').run(epochId,epochAt,approvalId,manager.id,7,plan.planJson,plan.planHash,sweep.collisionSweepSha);
 assert.equal((await activateGeneratedAdmission(db,{...scope,worldVersion:7,operatorUid:manager.id,approvalId,planHash:plan.planHash},A)).ok,true);
 const ranges=flattenGeneratedAdmissionRanges(JSON.parse(plan.planJson)),ordinal=ranges[0].first,minorOrdinal=ordinal+1,old=await readGeneratedAdmission(db,{...scope,ordinal},A);assert.equal(old.materialized,false);assert.ok(minorOrdinal<=ranges[0].last);
 const districts=JSON.parse(plan.planJson).districts,allocation=buildC38Allocation({districts,readHousehold:o=>o-1}),mapping=allocationResolver(allocation,districts);
 const minorSource=mapping.fromFormal(minorOrdinal).sourceOrdinal,adultSource=mapping.fromFormal(ordinal).sourceOrdinal;
 const sourceCutoff=1799643629042,adultBirth=Date.UTC(2009,0,13)-8*3600000,minorBirth=Date.UTC(2017,0,1)-8*3600000;
 const archive={verified:true,active:true,permanent:true,scope:'nationwide-referendum-only',namespace:'political-cid',population:25000000,registered:19176433,manifest:'1'.repeat(64),identityRoot:'2'.repeat(64),catalogManifest:C38_CATALOG_MANIFEST,cutoffWorldMs:sourceCutoff,fence:{rule:'c38-adult-resident/2',eventHighWater:0,birthHighWater:0,districts:[0,1,2,3,4,5,6,7]}};
 const keyPair=await crypto.subtle.generateKey({name:'Ed25519'},true,['sign','verify']),hex=x=>Buffer.from(x).toString('hex'),publicKeyRawHex=hex(await crypto.subtle.exportKey('raw',keyPair.publicKey)),keyHash=createHash('sha256').update(Buffer.from(publicKeyRawHex,'hex')).digest('hex');
 const manifest={domain:'formal-c38-population-allocation-v1',scope:'identity-alias-only',sourceArchiveManifest:archive.manifest,sourceIdentityRoot:archive.identityRoot,sourceCatalogManifest:archive.catalogManifest,sourceCutoffWorldMs:sourceCutoff,epochId,epochAt,rangePlanHash:plan.planHash,allocationHash:await bridgeHash(allocation),population:25000000,admitted:600000,geography:'new-authorized-world63-assignment-not-historical-voting-geography',ownerKeyId:'formal-c38-allocation-v1-'+keyHash.slice(0,32),approvalId:'fixture-c38-new-identity-owner',issuedAt:Date.now()-1000};
 const signature=hex(await crypto.subtle.sign('Ed25519',keyPair.privateKey,bridgeManifestBytes(manifest))),committed=await commitFormalC38AllocationApproval(db,{manifest,signature,publicKeyRawHex,allocation,operatorUid:manager.id,approvedWorldVersion:7,nowMs:Date.now(),readVerifiedArchive:async()=>archive},c38AllocationApprovalAuthority);assert.equal(committed.ok,true,JSON.stringify(committed));
 const sourceScope={domain:manifest.domain,scope:manifest.scope,manifestId:committed.manifestId,sourceArchiveManifest:archive.manifest,sourceIdentityRoot:archive.identityRoot,sourceCatalogManifest:archive.catalogManifest,sourceCutoffWorldMs:sourceCutoff};
 // An explicit isolated C38 source fixture, no historical political record or
 // production personal data. The exact pinned private RPC reader validates it.
 const source={pins:{schema:'c38-census-1',total:25000000,sourceCount:37881356,manifestDigest:C38_CATALOG_MANIFEST,adapterSha256:'91b5dc6fdd390411ae9cd2ca7f3185714b103830d67f719a5c0b41ee2030367e',purpose:'signed-fictional-census-baseline-only',officialVoting:false,liveState:false},read(o,w){const uid='PN'+String(o).padStart(9,'0'),birthMs=o===minorSource?minorBirth:adultBirth,age=ageFromC38Birth(birthMs,w);return {ordinal:o,uid,worldMs:w,total:25000000,schema:'c38-census-1',profile:{cid:uid,sourceIndex:o-1,householdIndex:o-1,birthMs,age,adult:age>=18,aliveInBaseline:true,district:(o-1)%8,occupation:'historical-fixture-not-job-proof',education:'historical-fixture-not-qualification'}}}};
 const origin=createC38OriginIdentityRead({source,approvedScope:sourceScope});env.C38_FORMAL_ORIGIN={readIdentity:origin.readIdentity,readArchiveReceipt:async()=>archive};env.WORLD63_C38_ALIAS_SCOPE=JSON.stringify({manifestId:committed.manifestId,ownerKeyId:manifest.ownerKeyId,publicKeyRawHex});

 const bound=await readFormalC38Bridge(env);assert.ok(bound);
 let clock=now;Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_OWNER_UID:manager.id,WORLD_CLOCK:{fetch:()=>Response.json({worldMs:clock,paused:false,rate:50,revision:2})}});
 raw.exec(readFileSync(new URL('./world63-formal-npc-day-plan-candidate.sql',import.meta.url),'utf8'));
 const materialize=async ord=>{
  const x=await ensureC38GeneratedMember(env,{...scope,ordinal:ord,worldVersion:7,rangeApprovalId:approvalId},c38IdentityLifecycleAuthority);assert.ok(x.ok,JSON.stringify(x));
  const m=x.member,ev={...scope,ordinal:ord,populationReference:m.populationReference,cid:m.registeredCid,generation:1,expectedRevision:m.overlayRevision,worldVersion:7,worldMs:now,type:'life-state',data:{lifeState:'active',age:ord===minorOrdinal?10:18},requestId:'fixture-life-'+ord,proofId:'fixture-life-proof-'+ord};
  const proof=await formalPopEventProofDescriptor(ev,D);assert.ok(proof);
  raw.prepare('INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(proof.epochId,proof.epochAt,proof.proofId,proof.kind,proof.ordinal,proof.cid,proof.generation,proof.expectedRevision,proof.worldVersion,proof.payloadHash,proof.authorityDomain);
  const result=await appendFormalPopEvent(db,ev,D);assert.ok(result.ok,JSON.stringify(result));return result.member;
 };
 // Explicit synthetic street anchor fixture recorded through the actual
 // motion schema trigger before materialization; no indoor or real commute.
 raw.exec(readFileSync(new URL('./world63-formal-motion-encounter-candidate.sql',import.meta.url),'utf8'));
 raw.prepare('INSERT INTO world63_formal_motion_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(epochId,epochAt,'generated-npc',String(ordinal),old.registeredCid,1,'fixture-street-anchor',-1,'generated-scene-anchor',7,now,Date.now(),'f'.repeat(64),100,100,100,100,'fixture-explicit-model-anchor','f'.repeat(64));
 const m=await materialize(ordinal),minor=await materialize(minorOrdinal);
 raw.exec(readFileSync(new URL('./world63-pop-append-tranche-candidate.sql',import.meta.url),'utf8'));
 const q=(x,id)=>({...scope,ordinal:x.ordinal,cid:x.registeredCid,generation:1,populationReference:x.populationReference,worldVersion:7,worldMs:now,requestId:id});
 // Missing residence/household never invents one.
 assert.equal((await scheduleFormalNpcDay(env,q(m,'no-home'),{},P)).ok,false);
 async function addEvent(member,type,data){
  const n=member.overlayRevision+1,ev={...q(member,'fixture-'+type+'-'+member.ordinal),expectedRevision:member.overlayRevision,proofId:'fixture-proof-'+type+'-'+member.ordinal,type,data};
  const proof=await formalPopEventProofDescriptor(ev,D);assert.ok(proof);
  raw.prepare('INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(proof.epochId,proof.epochAt,proof.proofId,proof.kind,proof.ordinal,proof.cid,proof.generation,proof.expectedRevision,proof.worldVersion,proof.payloadHash,proof.authorityDomain);
  const r=await appendFormalPopEvent(db,ev,D);assert.ok(r.ok,JSON.stringify(r));assert.equal(r.member.overlayRevision,n);return r.member;
 }
 const settled=async x=>addEvent(await addEvent(x,'residence',{district:x.baselineDistrict,homeId:'fixture-home-'+x.ordinal}),'household',{householdId:'fixture-house-'+x.ordinal});
 const adult=await settled(m),schoolchild=await settled(minor),today=Math.floor((now+28800000)/86400000),dayStart=today*86400000-28800000;
 const aq=q(adult,'daily-adult'),mq=q(schoolchild,'daily-school'),site='fixture-home-entrance';
 const t1=now+600000,t2=now+1200000,t3=now+1800000,t4=now+2400000;
 assert.ok(t4<dayStart+86400000);
 const domainReceipts={
  readVerifiedHome:s=>({...s,source:'formal-residence-household-owner',committed:true,receiptId:'home-'+s.ordinal,currentHomeVerified:true,siteId:site}),
  readVerifiedSchoolSession:s=>({...s,source:'formal-school-enrollment-owner',committed:true,receiptId:'school-'+s.ordinal,enrollmentConfirmed:true,enrollmentId:'school-enrollment-'+s.ordinal,siteId:'fixture-school',from:t1,to:t2}),
  readVerifiedShoppingNeed:s=>({...s,source:'formal-household-shopping-budget-owner',committed:true,receiptId:'shopping-'+s.ordinal,needVerified:true,budgetVerified:true,quoteVerified:true,quotedPrice:12,availableBudget:20,siteId:'fixture-shop',from:t3,to:t4}),
  readVerifiedJobCandidate:s=>({...s,source:'formal-job-choice-owner',committed:true,receiptId:'job-'+s.ordinal,decision:'candidate-selected',currentlyRevalidated:true,authorizesEmployment:false,selectionContract:{...s,postReceipt:'fixture-real-selected-post',siteId:'fixture-job-site',shiftStart:t3,shiftEnd:t4,requiresFreshDomainRevalidation:true}})
 };
 // Persist separately authored fixture owner receipts before read, not client flags.
 raw.exec('CREATE TABLE fixture_day_domain_receipts(id TEXT PRIMARY KEY,body TEXT)');
 function receipts(q,x,which){const s={...scope,ordinal:q.ordinal,cid:q.cid,generation:1,populationReference:q.populationReference,worldVersion:q.worldVersion,worldMs:q.worldMs,memberRevision:x.overlayRevision,day:today,district:x.current.district,householdId:x.current.household,homeId:x.current.homeId};for(const name of which){const r=domainReceipts[name](s);raw.prepare('INSERT INTO fixture_day_domain_receipts VALUES(?,?)').run(name+'-'+s.ordinal,JSON.stringify(r))}}
 receipts(aq,adult,['readVerifiedHome','readVerifiedShoppingNeed','readVerifiedJobCandidate']);receipts(mq,schoolchild,['readVerifiedHome','readVerifiedSchoolSession']);
 const readers=Object.fromEntries(Object.keys(domainReceipts).map(name=>[name,async s=>{const r=raw.prepare('SELECT body FROM fixture_day_domain_receipts WHERE id=?').get(name+'-'+s.ordinal);return r?JSON.parse(r.body):null}]));
 const tables=['society_pop_members','society_pop_events','society_world','society_entities','society_receipts','bank_accounts'],fingerprint=()=>createHash('sha256').update(JSON.stringify(tables.map(t=>raw.prepare('SELECT * FROM '+t+' ORDER BY 1,2').all()))).digest('hex'),before=fingerprint();
 assert.equal((await scheduleFormalNpcDay(env,aq,readers,Symbol())).ok,false);
 assert.equal((await scheduleFormalNpcDay(env,{...aq,cid:'fake'},readers,P)).ok,false);
 assert.equal((await scheduleFormalNpcDay(env,{...aq,worldVersion:6},readers,P)).ok,false);
 assert.equal((await scheduleFormalNpcDay(env,{...aq,ordinal:minorOrdinal+1},readers,P)).ok,false);
 assert.equal((await scheduleFormalNpcDay(env,aq,{},P)).ok,false);
 const [a,b]=await Promise.all([scheduleFormalNpcDay(env,aq,readers,P),scheduleFormalNpcDay(env,aq,readers,P)]);
 assert.ok(a.ok||b.ok,JSON.stringify([a,b]));const adultPlan=a.ok?a:b;
 assert.ok(adultPlan.plan.tasks.some(x=>x.kind==='job-candidate-revalidate'));assert.ok(adultPlan.plan.tasks.some(x=>x.kind==='shopping-review-and-travel'));assert.ok(adultPlan.plan.tasks.some(x=>x.kind==='home-rest'));assert.ok(!adultPlan.plan.tasks.some(x=>x.kind==='work-check-in'));
 const childPlan=await scheduleFormalNpcDay(env,mq,readers,P);assert.ok(childPlan.ok,JSON.stringify(childPlan));assert.ok(childPlan.plan.tasks.some(x=>x.kind==='school-check-in'));assert.ok(!childPlan.plan.tasks.some(x=>x.kind==='job-candidate-revalidate'));
 for(const result of [adultPlan,childPlan]){assert.equal(result.dispatchAllowed,false);assert.equal(result.authorizesMovement,false);assert.equal(result.authorizesEmployment,false);assert.equal(result.authorizesPayment,false);assert.equal(result.authorizesEnrollment,false);assert.equal(result.plan.actualMovement,null);assert.ok(result.plan.tasks.every(t=>t.status==='pending'&&t.requiresFreshDomainRevalidation))}
 assert.equal((await scheduleFormalNpcDay(env,aq,readers,P)).replayed,true);assert.equal(raw.prepare('SELECT count(*) n FROM world63_formal_npc_day_plans').get().n,2);assert.equal(fingerprint(),before);
 // Browser reads pending plan via a local fixture endpoint. No production HTTP route.
 const server=createServer(async(req,res)=>{try{if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><h1>隔离NPC日程</h1><button id="read">查看待执行日程</button><output id="out"></output><script>read.onclick=()=>fetch("/plans").then(r=>r.json()).then(x=>out.textContent="待执行事项 "+x.plan.tasks.length+" 项 · 未移动、未任用、未支付")</script>');return}if(req.url==='/plans'){res.setHeader('Content-Type','application/json');res.end(JSON.stringify(await scheduleFormalNpcDay(env,aq,readers,P)));return}res.statusCode=404;res.end()}catch{res.statusCode=500;res.end()}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>server.close());
 const py=`from playwright.sync_api import sync_playwright,expect
import os
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--no-sandbox'])
 for w,touch in [(1280,False),(320,True)]:
  c=b.new_context(viewport={'width':w,'height':800},has_touch=touch,is_mobile=touch);page=c.new_page();err=[];page.on('pageerror',lambda e:err.append(str(e)));page.goto(os.environ['DAY_URL']);btn=page.get_by_role('button',name='查看待执行日程');btn.tap() if touch else btn.click();expect(page.get_by_text('未移动、未任用、未支付',exact=False)).to_be_visible(timeout=20000);assert not err;assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');c.close();print(w,'pending day plan read')
 b.close()`;
 let out='';const proc=spawn('python',['-c',py],{env:{...process.env,DAY_URL:'http://127.0.0.1:'+server.address().port}});proc.stdout.on('data',x=>out+=x);proc.stderr.on('data',x=>out+=x);assert.equal(await new Promise(r=>proc.on('exit',r)),0,out);t.diagnostic(out);
 assert.equal(fingerprint(),before);clock=now+86400000;const replay=await scheduleFormalNpcDay(env,aq,readers,P);assert.equal(replay.identitySnapshotCurrent,false);assert.equal(replay.dispatchAllowed,false);
 t.diagnostic(JSON.stringify({signedC38Fixture:true,realDomainEventReceipts:true,adultTasks:adultPlan.plan.tasks.map(x=>x.kind),schoolchildTasks:childPlan.plan.tasks.map(x=>x.kind),immutablePlanRows:2,zeroOtherTablesChanged:true,chromiumDesktopMobile:true,productionWrites:0}));
});

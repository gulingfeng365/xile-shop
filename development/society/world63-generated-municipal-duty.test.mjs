import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
import {buildC38Allocation,allocationResolver} from './world63-c38-compact-allocation.mjs';
import {bridgeHash,bridgeManifestBytes,identityBridgeAuthority} from './world63-c38-identity-bridge.mjs';
import {createC38OriginIdentityRead,ageFromC38Birth,C38_CATALOG_MANIFEST} from './world63-c38-origin-identity-read.mjs';
import {c38AllocationApprovalAuthority,commitFormalC38AllocationApproval,readFormalC38Bridge} from './world63-c38-formal-allocation-owner.mjs';
import {ensureAdmittedGeneratedMember,generatedMaterializationAuthority} from './world63-pop-formal-generated-lazy.mjs';
import {sandbox,guest} from './preview.mjs';
import {create} from './model.mjs';import {newBlankPlayer} from './player-shape.mjs';
import {writeState} from './storage.mjs';import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {identity,routinePhase} from '../../site/city2d-routine.js';
import {region,simulate} from '../../site/city2d-region.js';import {expand} from '../../site/city2d-roam.js';
import {workplaceSpace,workplaceRoute} from './world63-workplace-space.mjs';
import {generatedAdmissionAuthority as A,describeGeneratedAdmissionApproval,activateGeneratedAdmission,readGeneratedAdmission,flattenGeneratedAdmissionRanges} from './world63-pop-formal-generated-admission.mjs';
import {sweepGeneratedAdmission} from './world63-pop-formal-generated-admission-sweep.mjs';
import {formalPopDurableAuthority as D,readFormalPopMember,readFormalPopDurableCounts} from './world63-pop-formal-durable.mjs';
import {generatedMunicipalDutyAuthority as G,issueGeneratedMunicipalAppointment,issueGeneratedMunicipalAttendance,issueGeneratedMunicipalRelease,readCurrentGeneratedMunicipalPosts} from './world63-generated-municipal-duty.mjs';
const epochId='national-initial-world.formal.v2',epochAt=1800000000000,now=epochAt+1000,approvalId='fixture-only-600k',scope={epochId,epochAt};
const api='/api/world/world63/society',base='https://fixture-generated-municipal.invalid';
test('actual signed formal manager position, generated range materialize only with independent eligibility, actual worksite walk in/out, durable release',async t=>{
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
 const bound=await readFormalC38Bridge(env);assert.ok(bound);const historical=await bound.bridge.lookup({formalOrdinal:ordinal},identityBridgeAuthority);assert.equal(historical.sourceOrdinal,adultSource);assert.equal(historical.sourceBirthMs,adultBirth);assert.equal(historical.sourceAgeAtArchive,17);assert.equal(ageFromC38Birth(adultBirth,now),18);assert.equal(historical.authorizesEmployment,false);
 assert.equal((await ensureAdmittedGeneratedMember(db,{...scope,ordinal,worldVersion:7,rangeApprovalId:approvalId},generatedMaterializationAuthority)).ok,false,'old lazy path DB alias guard denies bypass');
 assert.equal(raw.prepare('SELECT count(*) n FROM world63_c38_alias_index').get().n,0);
 
 let clock=now;Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_OWNER_UID:manager.id,WORLD_CLOCK:{fetch:()=>Response.json({worldMs:clock,paused:false,rate:50,revision:2})}});
 const app=world63OwnerEntry({});
 const ask=(path,token,body)=>app.fetch(new Request(base+path,{method:body?'POST':'GET',headers:{'X-Xile-Map-Mode':'national-63',Origin:base,'Content-Type':'application/json',...(token?{Cookie:'__Host-xile_session='+token}:{})},...(body?{body:JSON.stringify(body)}:{})}),env);
 const ok=async(path,token,body)=>{const r=await ask(path,token,body),txt=await r.text();assert.equal(r.status,200,txt.slice(0,500));return JSON.parse(txt)};
 const acct=raw.prepare('SELECT user_id,deposit FROM bank_accounts ORDER BY user_id').all(),managerView=await ok(api,manager.token);
 const phase=identity('civic-1'),shiftStart=(()=>{for(let x=now+600000;x<now+80000000;x+=60000){if(![0,1].includes(routinePhase(phase,x).index)&&routinePhase(phase,x).remainingMs>1500000)return x}throw Error('no genuine free shift')})(),shiftEnd=shiftStart+300000;
 const cmd={type:'works',op:'municipal-post-generated',scope:managerView.visualReturnScope,request:'generated-formal-position-1',city:0,ordinal,rangeApprovalId:approvalId,roleKey:'extra:registry-clerk',shiftStart,shiftEnd};
 assert.notEqual((await ask(api,manager.token,cmd)).status,200,'without actual manager on workstation');
 await ok(api+'/presence',manager.token,{room:'district-0-0:1',x:704,y:297});
 const otherView=await ok(api,other.token);await ok(api+'/presence',other.token,{room:'district-0-0:1',x:704,y:297});
 assert.notEqual((await ask(api,other.token,{...cmd,scope:otherView.visualReturnScope,request:'unauthorized'})).status,200);
 const posted=await ok(api,manager.token,cmd);assert.ok(!JSON.stringify(posted.firms[0]).includes('fixture-manager-cid'));assert.ok(!JSON.stringify(await ok(api,other.token)).includes('fixture-manager-cid'));assert.ok(!Object.hasOwn(posted.firms[0],'formalPopPosts'));
 const minorCmd={...cmd,ordinal:minorOrdinal,request:'generated-formal-position-minor',shiftStart:shiftStart+600000,shiftEnd:shiftEnd+600000};
 await ok(api,manager.token,minorCmd);
 const firm=JSON.parse(raw.prepare("SELECT body FROM society_entities WHERE kind='firms' AND entity_id='0'").get().body);assert.equal(firm.formalPopPosts.length,2);
 assert.equal(raw.prepare('SELECT count(*) n FROM society_pop_members').get().n,0);
 const v=()=>raw.prepare('SELECT version FROM society_world').get().version;
 let receiptId='fixture-committed-eligibility';const q=()=>({...scope,ordinal,rangeApprovalId:approvalId,worldVersion:v(),worldMs:clock,city:0,postReceipt:cmd.request,employerUid:manager.id,eligibilityReceipt:receiptId});
 assert.equal((await issueGeneratedMunicipalAppointment(env,q(),{},G)).ok,false);
 // Independent career/life owner persists a fixture receipt after exact
 // eligibility verification; candidate does not synthesize proof or read
 // historic occupation as current qualification.
 raw.exec('CREATE TABLE fixture_career_owner_receipts(receipt_id TEXT PRIMARY KEY,body TEXT NOT NULL)');
 const employerId='formal-unit:'+createHash('sha256').update(JSON.stringify([epochId,epochAt,'0'])).digest('hex');
 const validReceipt={...scope,worldVersion:v(),worldMs:clock,ordinal,populationReference:old.populationReference,cid:old.registeredCid,generation:1,employerId,roleKey:cmd.roleKey,city:0,siteId:'district-0-0:1/base-1',shiftStart,shiftEnd,receiptId:'fixture-committed-eligibility',source:'formal-employment-eligibility',committed:true,qualificationVerified:true,available:true,accepted:true,c38ManifestId:committed.manifestId,sourceBirthMs:adultBirth,authoritativeWorldMs:clock,age:ageFromC38Birth(adultBirth,clock)};
 const putProof=e=>raw.prepare('INSERT INTO fixture_career_owner_receipts VALUES(?,?)').run(e.receiptId,JSON.stringify(e));
 putProof(validReceipt);putProof({...validReceipt,receiptId:'fixture-false-age',age:16});
 const eligible=async x=>{const r=raw.prepare('SELECT body FROM fixture_career_owner_receipts WHERE receipt_id=?').get(x.receiptId);return r?JSON.parse(r.body):null};
 const minor=await readGeneratedAdmission(db,{...scope,ordinal:minorOrdinal},A);assert.ok(minor);
 putProof({...validReceipt,ordinal:minorOrdinal,populationReference:minor.populationReference,cid:minor.registeredCid,shiftStart:minorCmd.shiftStart,shiftEnd:minorCmd.shiftEnd,receiptId:'fixture-minor-forged-adult',sourceBirthMs:minorBirth,age:34});
 assert.equal((await issueGeneratedMunicipalAppointment(env,{...q(),ordinal:minorOrdinal,postReceipt:minorCmd.request,eligibilityReceipt:'fixture-minor-forged-adult'},{readVerifiedEligibility:eligible},G)).ok,false);
 assert.equal((await issueGeneratedMunicipalAppointment(env,{...q(),eligibilityReceipt:'fixture-false-age'},{readVerifiedEligibility:eligible},G)).ok,false);
 assert.equal(raw.prepare('SELECT count(*) n FROM world63_c38_alias_index').get().n,0);
 assert.equal(raw.prepare('SELECT count(*) n FROM society_pop_members').get().n,0);
 
 const staleQ=q(),stale=await issueGeneratedMunicipalAppointment(env,staleQ,{readVerifiedEligibility:async x=>{const proof=await eligible(x);raw.prepare('UPDATE society_world SET version=version+1').run();return proof}},G);
 assert.equal(stale.ok,false);assert.equal(stale.code,'stale-approved-post-or-world');assert.equal(raw.prepare('SELECT count(*) n FROM world63_c38_alias_index').get().n,0);assert.equal(raw.prepare('SELECT count(*) n FROM society_pop_members').get().n,0);
 receiptId='fixture-committed-eligibility-rechecked';putProof({...validReceipt,receiptId,worldVersion:v()});
  const appointment=await issueGeneratedMunicipalAppointment(env,q(),{readVerifiedEligibility:eligible},G);assert.equal(appointment.ok,true,JSON.stringify(appointment));const m=appointment.member,j=m.current.occupation;
 assert.equal(raw.prepare('SELECT count(*) n FROM world63_c38_alias_index').get().n,1);const alias=raw.prepare('SELECT source_pn,formal_cid,formal_ordinal,generation FROM world63_c38_alias_index').get();assert.equal(alias.source_pn,historical.sourcePn);assert.equal(alias.formal_cid,old.registeredCid);assert.equal(alias.formal_ordinal,ordinal);assert.equal(alias.generation,1);assert.equal(m.sourceKind,'generated-npc');assert.equal(m.registeredCid,old.registeredCid);assert.equal(j.roleKey,cmd.roleKey);
 assert.equal((await issueGeneratedMunicipalAppointment(env,q(),{readVerifiedEligibility:eligible},G)).replayed,true);
 const moveWorld=t=>{clock=t;raw.prepare("UPDATE society_world SET version=version+1, body=json_set(body,'$.now',?)").run(t)};
 const map=expand(region(simulate(0)),0,()=>{}),space=workplaceSpace(map,'district-0-0',1),station=space.stations.find(x=>x.key==='base-1');
 const steps=route=>{const out=[route.pts[0]];for(let i=1;i<route.pts.length;i++){const a=route.pts[i-1],b=route.pts[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/16));for(let j=1;j<=n;j++)out.push(j===n?b:[a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n])}return out};
 function motion(on){const route=workplaceRoute(map,{plotId:'district-0-0',floor:1,from:{room:space.room,position:on?space.landing:station.position},target:on?station.id:'exit',others:[]});assert.ok(route);const all=steps(route),moved=all.findIndex((v,i)=>i>0&&Math.hypot(v[0]-all[0][0],v[1]-all[0][1])>=20),points=on?all.slice(-4):all.slice(0,moved+1),walked=points.slice(1).reduce((n,b,i)=>n+Math.hypot(b[0]-points[i][0],b[1]-points[i][1]),0);
 return {...scope,source:'authoritative-scene',committed:true,collisionVerified:true,pathVerified:true,populationReference:m.populationReference,cid:m.registeredCid,generation:m.registeredGeneration,worldVersion:v(),worldMs:clock,fromWorldMs:clock-5000,assignmentId:j.assignmentId,siteId:station.id,room:space.room,receiptId:on?'actual-arrive':'actual-leave',sceneRevision:v(),mode:'walk',points,from:points[0],position:points.at(-1),walked};}
 moveWorld(shiftStart+1000);const arrive=motion(true);
 assert.equal((await issueGeneratedMunicipalAttendance(env,{...q(),duty:'on-duty',motionReceiptId:arrive.receiptId},{readVerifiedMotion:async()=>({...arrive,cid:'wrong'})},G)).ok,false);
 const on=await issueGeneratedMunicipalAttendance(env,{...q(),duty:'on-duty',motionReceiptId:arrive.receiptId},{readVerifiedMotion:async()=>arrive},G);assert.equal(on.ok,true,JSON.stringify(on));assert.equal(on.member.current.attendance.duty,'on-duty');
 const publicRead=await readCurrentGeneratedMunicipalPosts(env,q(),{},G);assert.equal(publicRead.slots[0].attendance,'recorded-on-duty-location-unknown');assert.equal(publicRead.verifiedAtWorkstation,0);assert.equal(publicRead.actualGeneratedNpcOnDuty,null);
 const actual=await readCurrentGeneratedMunicipalPosts(env,q(),{readLatestMotionReceiptId:async()=>arrive.receiptId,readVerifiedMotion:async()=>arrive},G);assert.equal(actual.slots[0].attendance,'confirmed-at-workstation');assert.equal(actual.verifiedAtWorkstation,1);assert.ok(!JSON.stringify(actual).includes(m.registeredCid));
 
 moveWorld(shiftEnd+1000);assert.equal((await issueGeneratedMunicipalRelease(env,q(),G)).ok,false);const leave=motion(false);
 const off=await issueGeneratedMunicipalAttendance(env,{...q(),duty:'off-duty',motionReceiptId:leave.receiptId},{readVerifiedMotion:async()=>leave},G);assert.equal(off.ok,true,JSON.stringify(off));assert.equal(off.member.current.attendance.duty,'off-duty');
 const released=await issueGeneratedMunicipalRelease(env,q(),G);assert.equal(released.ok,true,JSON.stringify(released));assert.equal(released.member.current.occupation,null);
 const counts=await readFormalPopDurableCounts(db,scope,D);assert.equal(counts.events,4);assert.equal(raw.prepare('SELECT count(*) n FROM world63_c38_alias_index').get().n,1);assert.equal(counts.materialized,1);assert.equal(counts.addedPopulation,0);t.diagnostic(JSON.stringify({formalC38Alias:1,generatedMember:1,formalEvents:4,archiveAge:historical.sourceAgeAtArchive,actualClockAge:ageFromC38Birth(adultBirth,clock),stalePostCASNoAlias:true,minorRejectedNoAlias:true,politicalHistoryNotQualification:true,bankUnchanged:true}));assert.deepEqual(raw.prepare('SELECT user_id,deposit FROM bank_accounts ORDER BY user_id').all(),acct);
});

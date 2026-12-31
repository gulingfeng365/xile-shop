import {registerHooks} from 'node:module';
 // This source-only fixture uses the real canonical engine, original actual
 // occupation guards and signed consent, substituting only the historical
 // #46 SHA with the independently generated synthetic first hire's SHA.
 // No production source or control route accepts a test pin.
 const pin=Symbol.for('xile.isolated.bakery-renewal-historical-sha');
 const hook=registerHooks({load(url,ctx,next){const r=next(url,ctx);if(!url.endsWith('/world63-formal-entry-renewal.mjs'))return r;const s=Buffer.from(r.source).toString('utf8');if(s.split('expectedHistoricalHash=OLD').length!==3)throw Error('fixture pin anchor mismatch');return {...r,source:s.replaceAll('expectedHistoricalHash=OLD','expectedHistoricalHash=(globalThis[Symbol.for("xile.isolated.bakery-renewal-historical-sha")]??OLD)')}}});
 const {formalEntryEmployerAuthority:AJob,runFormalEntryEmployer,closeFormalEntryAppointment,entryEmployerApprovalBytes,createProtectedFormalEntryEmployer,formalEntryEmployerPath}=await import('./world63-formal-entry-employer-owner.mjs');
 const {formalEntryRenewalDDL,formalEntryRenewalBytes}=await import('./world63-formal-entry-renewal.mjs');hook.deregister();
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
import {create,act,quote} from './model.mjs';import {newBlankPlayer} from './player-shape.mjs';
import {writeState,readState} from './storage.mjs';
import {identity,routinePhase,delayAt} from '../../site/city2d-routine.js';
import {region,simulate} from '../../site/city2d-region.js';import {expand} from '../../site/city2d-roam.js';
import {workplaceSpace,workplaceRoute} from './world63-workplace-space.mjs';
import {generatedAdmissionAuthority as A,describeGeneratedAdmissionApproval,activateGeneratedAdmission,readGeneratedAdmission,flattenGeneratedAdmissionRanges} from './world63-pop-formal-generated-admission.mjs';
import {sweepGeneratedAdmission} from './world63-pop-formal-generated-admission-sweep.mjs';
import {formalPopDurableAuthority as D,readFormalPopMember,readFormalPopDurableCounts} from './world63-pop-formal-durable.mjs';
const epochId='national-initial-world.formal.v2',epochAt=1802479753842,now=1804741582031-3600000,approvalId='fixture-only-600k',scope={epochId,epochAt};
const api='/api/world/world63/society',base='https://fixture-generated-municipal.invalid';
test('isolated actual source engine old closure, new signed actor and employer offer, canonical same-person renewal',async t=>{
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
 const ranges=flattenGeneratedAdmissionRanges(JSON.parse(plan.planJson)),ordinal=46,minorOrdinal=47,old=await readGeneratedAdmission(db,{...scope,ordinal},A);assert.equal(old.materialized,false);assert.ok(ranges.some(r=>r.first<=minorOrdinal&&minorOrdinal<=r.last));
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
 raw.exec(readFileSync(new URL('./world63-formal-job-choice-candidate.sql',import.meta.url),'utf8'));
 raw.exec(readFileSync(new URL('./world63-formal-entry-employer-candidate.sql',import.meta.url),'utf8'));
 raw.exec(readFileSync(new URL('./world63-pop-append-tranche-candidate.sql',import.meta.url),'utf8'));
 // Actual pre-existing game purchase and original bank+world receipt, no
 // fabricated commercial demand. Separate from all subsequent NPC actions.
 const state=await readState(db),city=old.baselineCity,firmKey=String(city*12+6),f=state.state.firms[Number(firmKey)],price=quote(f),demandReceiptId='fixture-actual-shop-purchase';
 const cmd={type:'shop',request:demandReceiptId,firm:Number(firmKey),price},delta=act(state.state,manager.id,cmd,()=>{},null);
 assert.equal(delta,-price);await db.batch([db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(manager.id,demandReceiptId,JSON.stringify(cmd),delta,8,now),...writeState(db,state.state,8,state.previous)]);
 const legacy=identity('civic-'+(city*60+30));assert.ok(legacy);
 function free(t,end){for(let i=0;i<32&&t<end;i++){const p=routinePhase(legacy,t,0);if([0,1].includes(p.index))return false;t+=Math.max(1,Math.ceil(p.remainingMs))}return t>=end}
 const shiftStart=1804741582031;assert.equal(firmKey,'402');assert.ok(free(shiftStart,shiftStart+14400000));
 const scopeKey=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);env.WORLD63_NPC_ENTRY_OWNER_KEY=hex(await crypto.subtle.exportKey('raw',scopeKey.publicKey));
 const payload={domain:'world63-formal-npc-entry-employer-v1',approvalId:'fixture-entry-owner-approval',epochId,epochAt,issuedRealMs:Date.now()-1000,expiresRealMs:Date.now()+600000,jobs:[{ordinal,firmKey,shiftStart,shiftEnd:shiftStart+14400000,demandReceiptId,budgetMax:12}]};
 const set=async p=>env.WORLD63_NPC_ENTRY_SCOPE=JSON.stringify({payload:p,signature:hex(await crypto.subtle.sign('Ed25519',scopeKey.privateKey,entryEmployerApprovalBytes(p)))});
 const count=()=>raw.prepare('SELECT count(*) n FROM society_pop_members').get().n,events=()=>raw.prepare('SELECT count(*) n FROM society_pop_events').get().n,bank=()=>JSON.stringify(raw.prepare('SELECT user_id,deposit FROM bank_accounts ORDER BY user_id').all()),cash=()=>JSON.parse(raw.prepare("SELECT body FROM society_entities WHERE kind='firms' AND entity_id=?").get(firmKey).body).cash;
 const beforeBank=bank(),beforeCash=cash(),beforeEvents=events();assert.equal(count(),0);
 assert.equal((await runFormalEntryEmployer(env,ordinal,AJob)).ok,false);await set({...payload,jobs:[{...payload.jobs[0],demandReceiptId:'missing-purchase'}]});assert.equal((await runFormalEntryEmployer(env,ordinal,AJob)).ok,false);assert.equal(count(),0);
 await set({...payload,jobs:[{...payload.jobs[0],ordinal:minorOrdinal}]});assert.equal((await runFormalEntryEmployer(env,minorOrdinal,AJob)).ok,false);assert.equal(count(),0);
 await set(payload);assert.equal((await runFormalEntryEmployer(env,ordinal,Symbol())).ok,false);
 const original=await runFormalEntryEmployer(env,ordinal,AJob);assert.ok(original.ok,JSON.stringify(original));const member=await readFormalPopMember(db,{...scope,ordinal},D),oldChoice=raw.prepare('SELECT * FROM world63_formal_job_choice_receipts WHERE ordinal=46 AND outcome=\'candidate-selected\'').get();assert.ok(member.current.occupation?.assignmentId);assert.equal(member.current.attendance,null);const H=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');globalThis[pin]=H([epochId,epochAt,ordinal,member.registeredCid,1,member.current.occupation.assignmentId,oldChoice.request_id,firmKey,'base:0',oldChoice.employer_id]); 
 assert.equal((await closeFormalEntryAppointment(env,ordinal,AJob)).ok,false);const rh=raw.prepare('SELECT version,body FROM society_world').get();clock=shiftStart+14400000;
 raw.exec('BEGIN');raw.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('','fixture-end-shift-tick','tick',0,rh.version+1,clock);raw.prepare('UPDATE society_world SET version=?,body=?').run(rh.version+1,JSON.stringify({...JSON.parse(rh.body),now:clock}));raw.exec('COMMIT');
 const close=await closeFormalEntryAppointment(env,ordinal,AJob);assert.ok(close.ok,JSON.stringify(close));const oldLeave=raw.prepare("SELECT request_id FROM society_pop_events WHERE ordinal=46 AND event_type='leave'").get().request_id;assert.equal((await readFormalPopMember(db,{...scope,ordinal},D)).current.occupation,null);
 raw.exec(formalEntryRenewalDDL.join(';')+';');
 const fresh=await readState(db),freshFirm=fresh.state.firms[402],newDemand='fixture-new-actual-shop-purchase',freshPrice=quote(freshFirm),newCommand={type:'shop',request:newDemand,firm:402,price:freshPrice},freshDelta=act(fresh.state,manager.id,newCommand,()=>{},null);assert.equal(freshDelta,-freshPrice);
 await db.batch([db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(manager.id,newDemand,JSON.stringify(newCommand),freshDelta,fresh.version+1,clock),...writeState(db,fresh.state,fresh.version+1,fresh.previous)]);
 let start=clock+300000;while(start<clock+86400000&&!free(start,start+14400000))start+=300000;assert.ok(start<clock+86400000);
 const newPay={...payload,approvalId:'fixture-renewal-employer-approval',jobs:[{ordinal,firmKey,shiftStart:start,shiftEnd:start+14400000,demandReceiptId:newDemand,budgetMax:12}]};await set(newPay);const newScope=JSON.parse(env.WORLD63_NPC_ENTRY_SCOPE),scopeHash=H([Array.from(entryEmployerApprovalBytes(newPay)),newScope.signature]),actorKey=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);env.WORLD63_NPC_ENTRY_RENEWAL_ACTOR_KEY=hex(await crypto.subtle.exportKey('raw',actorKey.publicKey));const consent={domain:'world63-formal-bakery-renewal-consent-v1',originalSubjectHash:globalThis[pin],newScopeHash:scopeHash,epochId,epochAt,ordinal,cid:member.registeredCid,generation:1,oldLeaveRequest:oldLeave,shiftStart:start,shiftEnd:start+14400000,firmKey,siteId:'district-33-6:1/base-0',wageQuote:12,choice:'apply',voluntary:true,issuedAt:Date.now()-1000,expiresAt:Date.now()+600000};const setConsent=async s=>env.WORLD63_NPC_ENTRY_RENEWAL_SCOPE=JSON.stringify({scope:s,signature:hex(await crypto.subtle.sign('Ed25519',actorKey.privateKey,formalEntryRenewalBytes(s)))});
 const beforeRenewalBank=bank(),beforeRenewalCash=cash();assert.equal((await runFormalEntryEmployer(env,ordinal,AJob)).ok,false);await setConsent({...consent,voluntary:false});assert.equal((await runFormalEntryEmployer(env,ordinal,AJob)).ok,false);await setConsent(consent);
 const handler=createProtectedFormalEntryEmployer({authorize:async r=>r.headers.get('X-Fixture-Auth')==='yes'?manager.id:'other'}),request=auth=>new Request('https://xn--fjqs1p.shop'+formalEntryEmployerPath,{method:'POST',headers:{origin:'https://xn--fjqs1p.shop','Content-Type':'application/json','X-Xile-Map-Mode':'national-63','X-Fixture-Auth':auth},body:JSON.stringify({op:'run'})});assert.equal((await handler(request('yes'),env)).status,404);env.WORLD63_NPC_ENTRY_ACTIVE='owner-approved-entry-v1';assert.equal((await handler(request('no'),env)).status,403);const call=await handler(request('yes'),env);assert.equal(call.status,200);const renewed=(await call.json()).results[0];assert.ok(renewed.ok,JSON.stringify(renewed));const final=await readFormalPopMember(db,{...scope,ordinal},D);assert.equal(final.registeredCid,member.registeredCid);assert.notEqual(final.current.occupation.assignmentId,member.current.occupation.assignmentId);assert.equal(final.current.attendance,null);assert.equal(raw.prepare('SELECT count(*) n FROM world63_formal_entry_actor_decisions').get().n,1);assert.equal(raw.prepare('SELECT count(*) n FROM world63_formal_entry_renewal_actor_decisions').get().n,1);assert.equal(raw.prepare('SELECT count(*) n FROM world63_formal_job_choice_receipts').get().n,2);assert.equal(bank(),beforeRenewalBank);assert.equal(cash(),beforeRenewalCash);assert.equal((await (await handler(request('yes'),env)).json()).results[0].replayed,true);delete globalThis[pin];
 t.diagnostic('same synthetic CID; immutable first appointment and exact closure; new genuine native shop demand, separate signatures, actual new job choice and canonical appointment; no cash, wage, movement, production writes');
});

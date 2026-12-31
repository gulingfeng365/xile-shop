// Isolated adapter fixture, exact original range algorithm and R551 source.
// The two historical-sized bitmaps BELOW ARE SYNTHETIC scope-shape fixtures,
// not evidence of actual voter/household eligibility. Real #728 source
// candidate already passed #742; no repeat source/identity scan here.
import {test} from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFileSync,mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';import {performance} from 'node:perf_hooks';
import {populationBaselineV1} from './world63-pop-generated-baseline-v1.mjs';
import {resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
import {planGeneratedAdmission,readGeneratedAdmission,generatedAdmissionAuthority} from './world63-pop-formal-generated-admission.mjs';
import {generatedFormalCidProposal} from './world63-pop-formal-durable.mjs';
import {buildCapacityCandidate} from './world63-c38-full-complement-capacity.mjs';
import {createAppendTrancheStore,generatedTrancheAuthority as A,appendApprovalManifestBytes,appendRevocationManifestBytes,readAppendIdentityClearanceSnapshot} from './world63-pop-append-tranche-store.mjs';
import {unifiedGeneratedAdmissionAuthority as U,readUnifiedGeneratedAdmission as read,readUnifiedGeneratedCounts as counts} from './world63-pop-unified-generated-admission.mjs';
const epochId='national-initial-world.formal.v2',epochAt=1802479753842,worldVersion=3591,scope={epochId,epochAt},oldRangePlanHash='12f1c79176423a8874467a3c2aa4b134a796c443cf9e6902801dc36e01dbb116',oldRangeHash='1c1873b80cec0e934974e302f41a791e9c64b2c4605d0c8762e89d91f02a0d9f';
const hash=x=>createHash('sha256').update(x).digest('hex'),hex=x=>Buffer.from(x).toString('hex'),canonical=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}'):JSON.stringify(x);
const plan=planGeneratedAdmission(scope,[]),ranges=new Map(plan.districts.map(x=>[x.originDistrict,x.ranges]));let at=1;const districts=populationBaselineV1.map(([originDistrict,city,pop])=>{const d={originDistrict,city,ordinalFirst:at,ordinalLast:at+pop-1,ranges:ranges.get(originDistrict)};at+=pop;return d});assert.equal(hash(JSON.stringify(districts)),oldRangeHash);
const full=buildCapacityCandidate(districts),context={verified:true,...scope,oldRangePlanHash,oldRangeHash,allocationHash:hash('isolated synthetic allocation'),manifestId:hash('isolated synthetic manifest'),sourceCatalogHash:hash('isolated synthetic source')},collisionSweepSha=hash('isolated synthetic clearance receipt only');
function makePartial(target){
 let cumulative=0,prior=0;const rows=full.shards.map(s=>{cumulative+=s.proposed;const quota=Math.floor(cumulative*target/24400000)-prior;prior+=quota;const data=new Uint8Array(s.bytes.length);let left=quota;for(let i=0;i<=s.last-s.first&&left;i++)if((s.bytes[i>>3]>>(i&7))&1){data[i>>3]|=1<<(i&7);left--}assert.equal(left,0);return {originDistrict:s.originDistrict,first:s.first,last:s.last,newCount:quota,historicalEligibleCount:0,households:0,bitmapSha:hash(data),bitmapHex:hex(data)}});
 assert.equal(prior,target);const bitmapRoot=hash(JSON.stringify(rows.map(r=>[r.originDistrict,r.first,r.last,r.newCount,r.historicalEligibleCount,r.households,r.bitmapSha])));return {meta:{format:'world63-c38-append-only-tranche-proposal-v1',...scope,manifestId:context.manifestId,rangePlanHash:oldRangePlanHash,allocationHash:context.allocationHash,sourceHash:context.sourceCatalogHash,bitmapRoot,existingAdmitted:600000,newAdmitted:target,totalAdmitted:600000+target,newHistoricalEligible:0,approvalRequired:true,cidCollisionSweepCompleted:false,productionWrites:0,actualIndividualVoterRegistrationKnown:false},rows};
}
const schema=readFileSync(new URL('./world63-pop-append-tranche-candidate.sql',import.meta.url),'utf8').match(/CREATE TRIGGER [\s\S]*?\bEND;(?=\s*(?:CREATE|$))|CREATE (?:TABLE|INDEX|VIEW) [\s\S]*?;/g);
const baseTables=[
'CREATE TABLE users(id TEXT PRIMARY KEY)',
'CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)',
'CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER)',
'CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id))',
'CREATE TABLE society_pop_generated_policy(epoch_id TEXT,epoch_at INTEGER,plan_hash TEXT,generated_count INTEGER,linked_old_count INTEGER,world_version INTEGER,approval_id TEXT,PRIMARY KEY(epoch_id,epoch_at))',
'CREATE TABLE society_pop_generated_ranges(epoch_id TEXT,epoch_at INTEGER,origin_district TEXT,ranges_json TEXT,PRIMARY KEY(epoch_id,epoch_at,origin_district))',
'CREATE TABLE society_pop_legacy_identity(epoch_id TEXT,epoch_at INTEGER,source_key TEXT,cid TEXT,generation INTEGER,PRIMARY KEY(epoch_id,epoch_at,source_key))',
'CREATE VIEW society_pop_legacy_current AS SELECT l.* FROM society_pop_legacy_identity l JOIN society_entities s ON s.kind=\'npcs\' AND s.entity_id=l.source_key AND json_extract(s.body,\'$.cid\')=l.cid AND json_extract(s.body,\'$.generation\')=l.generation',
'CREATE TABLE society_pop_members(epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,population_ref TEXT,source_kind TEXT,source_key TEXT,source_revision INTEGER,cid TEXT,generation INTEGER,registration_request TEXT,admission_proof TEXT,registration_hash TEXT,world_version INTEGER,revision INTEGER,current_json TEXT,state_hash TEXT,last_world_ms INTEGER,last_request TEXT,PRIMARY KEY(epoch_id,epoch_at,ordinal),UNIQUE(epoch_id,epoch_at,cid))',
'CREATE TABLE world63_c38_alias_index(manifest_id TEXT,source_pn TEXT,source_ordinal INTEGER,formal_cid TEXT,formal_ordinal INTEGER,generation INTEGER,origin_district TEXT,PRIMARY KEY(formal_cid),UNIQUE(formal_ordinal))',
'CREATE TABLE society_pop_events(epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,request_id TEXT,revision INTEGER,next_state_hash TEXT,world_ms INTEGER,PRIMARY KEY(epoch_id,epoch_at,request_id))'
];
const first=(db,s,...a)=>db.prepare(s).bind(...a).first(),all=async(db,s,...a)=>(await db.prepare(s).bind(...a).all()).results,run=(db,s,...a)=>db.prepare(s).bind(...a).run();
function adapter(db){const conv=a=>a.map(x=>x instanceof ArrayBuffer?new Uint8Array(x):x);return {prepare(sql){const stmt=db.prepare(sql),wrap=args=>({kind:/^\s*(SELECT|WITH|PRAGMA)/i.test(sql)?'read':'write',first:async()=>stmt.get(...conv(args))??null,all:async()=>({success:true,results:stmt.all(...conv(args))}),run:async()=>({success:true,meta:{changes:stmt.run(...conv(args)).changes}})});return {bind:(...a)=>wrap(a),...wrap([])}},async batch(stmts){db.exec('BEGIN');try{const out=[];for(const s of stmts)out.push(s.kind==='read'?await s.all():await s.run());db.exec('COMMIT');return out}catch(e){db.exec('ROLLBACK');throw e}}}}
const oldOrdinal=districts[0].ranges[0][0],oldPlain=districts[0].ranges.at(-1)[1],oldDistrict=districts[0].originDistrict;
async function seedFixtureMember(db,ordinal,label){const base=resolveGeneratedPopulation(ordinal,scope),cid=await generatedFormalCidProposal({...scope,ordinal}),current={...base.current,lifeState:'active',age:25,reason:label};await run(db,'INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',epochId,epochAt,ordinal,base.populationReference,'generated-npc',base.populationReference,0,cid,1,'fixture-'+label,'fixture-proof-'+label,hash(label),worldVersion,1,canonical(current),hash(canonical(current)),epochAt,null);return {cid,current}}
async function init(db,install=false){
 for(const s of baseTables)await run(db,s);await run(db,'INSERT INTO society_world VALUES(1,?,?)',worldVersion,JSON.stringify({format:2,now:epochAt+1000}));await run(db,'INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','',epochId,'initial-national-world',0,2,epochAt);await run(db,'INSERT INTO society_pop_generated_policy VALUES(?,?,?,?,?,?,?)',epochId,epochAt,oldRangePlanHash,600000,0,worldVersion,'fixture-first-600k');
 for(let i=0;i<districts.length;i+=16)await db.batch(districts.slice(i,i+16).map(d=>db.prepare('INSERT INTO society_pop_generated_ranges VALUES(?,?,?,?)').bind(epochId,epochAt,d.originDistrict,JSON.stringify(d.ranges))));
 for(let i=0;i<6;i++){const id='fixture-legacy-'+i,cid='npc-cid-'+hash(id);await run(db,'INSERT INTO society_entities VALUES(?,?,?,?)','npcs',id,1,JSON.stringify({cid,generation:1}));await run(db,'INSERT INTO society_pop_legacy_identity VALUES(?,?,?,?,?)',epochId,epochAt,id,cid,1)}
 await seedFixtureMember(db,oldOrdinal,'old-materialized');if(install)await installAppend(db)
}
async function installAppend(db){for(const s of schema)await run(db,s)}
async function partialSchemaGuard(db){
 await run(db,'CREATE TABLE society_pop_append_tranche_scope(dummy INTEGER)');assert.equal(await counts(db,scope,U),null);assert.ok((await read(db,{...scope,ordinal:oldPlain},U))?.formalRangeAdmitted);await run(db,'DROP TABLE society_pop_append_tranche_scope');
 await installAppend(db);const name='society_pop_append_shards_immutable_update',ddl=schema.find(s=>s.startsWith('CREATE TRIGGER '+name+' '));assert.ok(ddl);await run(db,'DROP TRIGGER '+name);assert.equal(await counts(db,scope,U),null);assert.ok((await read(db,{...scope,ordinal:oldPlain},U))?.formalRangeAdmitted);await run(db,ddl);assert.equal((await counts(db,scope,U)).appendSchema,'present');
}
async function preserved(db){const a=[];for(const t of ['society_pop_generated_policy','society_pop_generated_ranges','society_pop_legacy_identity','society_pop_members','world63_c38_alias_index','society_pop_events','society_entities','society_receipts'])a.push(await all(db,'SELECT * FROM '+t+' ORDER BY 1,2'));return hash(JSON.stringify(a))}
async function auth(db,candidate){
 const key=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']),clock=1798290000000,ownerKeyId='fixture-only-independent-append-key';let clearanceHash=null;
 const options={db,now:()=>clock,readTrustedContext:async()=>context,readTrustedSelection:async()=>({verified:true,manifestId:context.manifestId,sourceHash:context.sourceCatalogHash,bitmapRoot:candidate?.meta.bitmapRoot,selectedCount:candidate?.meta.newAdmitted}),readTrustedOwnerKey:async id=>id===ownerKeyId?{active:true,domain:'world63-c38-append-tranche-v1',key:key.publicKey}:null,readCollisionClearance:async r=>({verified:r.identitySnapshotHash===clearanceHash&&r.collisionSweepSha===collisionSweepSha,fullDomainPopulation:25000000,collisionSweepSha,identitySnapshotHash:clearanceHash})};
 const store=createAppendTrancheStore(options);
 async function approve(staged){const snap=await readAppendIdentityClearanceSnapshot(db,A);clearanceHash=snap.identitySnapshotHash;const payload={approvalId:'fixture-approved',trancheId:staged.trancheId,...staged.scope,expectedWorldVersion:worldVersion,collisionSweepSha,identitySnapshotHash:clearanceHash,ownerKeyId,issuedAt:clock-100,expiresAt:clock+100000};return store.approve({payload,signature:hex(await crypto.subtle.sign('Ed25519',key.privateKey,appendApprovalManifestBytes(payload)))},A)}
 async function revoke(staged,db2=db){const payload={revocationId:'fixture-revoked',approvalId:'fixture-approved',trancheId:staged.trancheId,ownerKeyId,revokedAt:clock};return createAppendTrancheStore({...options,db:db2}).revoke({payload,signature:hex(await crypto.subtle.sign('Ed25519',key.privateKey,appendRevocationManifestBytes(payload)))},A)}
 return {store,approve,revoke,options}
}
function sampleSet(candidate){
 const source=candidate?candidate.rows.map(r=>({d:r.originDistrict,first:r.first,last:r.last,bits:Buffer.from(r.bitmapHex,'hex')})):full.shards.map(r=>({d:r.originDistrict,first:r.first,last:r.last,bits:r.bytes}));
 const pos=[],neg=[];for(let i=0;i<source.length;i+=29){const r=source[i];for(let j=0;j<=r.last-r.first;j++){if((r.bits[j>>3]>>(j&7))&1){pos.push({ordinal:r.first+j,originDistrict:r.d});break}}if(candidate){for(let j=0;j<=r.last-r.first;j++){if(((r.bits[j>>3]>>(j&7))&1)===0&&((full.shards[i].bytes[j>>3]>>(j&7))&1)===1){neg.push({ordinal:r.first+j,originDistrict:r.d});break}}}}return {pos,neg}
}
async function verifyStage(db,candidate){
 const x=await auth(db,candidate),s=await x.store.stage({...scope,scopeKind:candidate?'historical-selected-subset':'all-complement',...(candidate?{candidate}:{})},A);assert.equal(s.ok,true,s.code);const sets=sampleSet(candidate);assert.ok(sets.pos.length>1);assert.equal(await read(db,{...scope,...sets.pos[0]},U),null);const before=await counts(db,scope,U);assert.equal(before.registeredRangeTotal,600000);assert.equal(before.appendRangeAdmitted,0);
 const ap=await x.approve(s);assert.equal(ap.ok,true,ap.code);assert.equal(await read(db,{...scope,...sets.pos[0]},U),null);
 const [a,b]=await Promise.all([x.store.activate({approvalId:'fixture-approved',activationId:'activation-A'},A),x.store.activate({approvalId:'fixture-approved',activationId:'activation-B'},A)]);assert.equal([a,b].filter(z=>z.ok).length,1);const winner=a.ok?'activation-A':'activation-B';assert.equal((await x.store.activate({approvalId:'fixture-approved',activationId:winner},A)).writes,0);return {x,s,sets,winner}
}

import {formalJobReadAuthority as R,formalJobActorChoiceAuthority as J,readFormalJobOpportunity,issueFormalJobChoice,readFormalJobChoice} from './world63-formal-job-choice-owner.mjs';
import {create} from './model.mjs';import {createServer} from 'node:http';import {spawn} from 'node:child_process';

test('actual native full-complement fixture, all industry existing recruitment and explicit qualified candidate selection without appointment/pay',async t=>{
 const raw=new DatabaseSync(':memory:'),db=adapter(raw);t.after(()=>raw.close());await init(db,true);const ctx=await verifyStage(db,null);assert.equal(ctx.s.scope.totalAdmitted,25000000);
 const appended=ctx.sets.pos[0],sample=await seedFixtureMember(db,appended.ordinal,'append-job-active'),old=await read(db,{...scope,ordinal:oldOrdinal},U),member=await read(db,{...scope,ordinal:appended.ordinal},U);assert.ok(old.materialized&&member.materialized);assert.equal(member.admissionSource,'append-only-tranche-v1');assert.equal(member.registeredCid,sample.cid);assert.equal((await counts(db,scope,U)).registeredRangeTotal,25000000);
 await run(db,'INSERT INTO users VALUES(?)','fixture-employer');
 const now=epochAt+1000,world=create(now);const q=(m,firm,role=0,postReceipt=null,roleKey='base:'+role,requestId='fixture-q-'+firm)=>({...scope,ordinal:m.ordinal,cid:m.registeredCid,generation:1,populationReference:m.populationReference,worldVersion,worldMs:now,firmKey:String(firm),roleIndex:role,roleKey,postReceipt,requestId});
 for(let sector=0;sector<12;sector++){const f={...world.firms[sector],open:true,hiring:true,sealed:false,cash:100,staff:[]};await run(db,'INSERT INTO society_entities VALUES(?,?,?,?)','firms',String(sector),worldVersion,JSON.stringify(f));await run(db,'INSERT INTO society_entities VALUES(?,?,?,?)','npcs',String(sector*5),worldVersion,JSON.stringify(world.npcs[sector*5]));const v=await readFormalJobOpportunity(db,q(old,sector),R);assert.ok(v?.advertisedRecruitment);assert.equal(v.sector,sector);assert.equal(v.wageQuote,12);assert.ok(v.legacyEconomicSlotPresent);assert.equal(v.actualGeneratedVacancy,null);assert.equal(v.actualIndustryDemand,null);}
 raw.exec(readFileSync(new URL('./world63-formal-job-choice-candidate.sql',import.meta.url),'utf8'));
 const noProof={choice:'apply',choiceReceipt:'fixture-interest',qualificationReceipt:null,worksiteReceipt:null,budgetReceipt:null},interest=await issueFormalJobChoice(db,q(old,0),noProof,{},J);assert.equal(interest.decision,'interest-no-generated-post');assert.equal(interest.authorizesEmployment,false);
 assert.equal((await issueFormalJobChoice(db,q(old,0),noProof,{},J)).replayed,true);assert.equal((await issueFormalJobChoice(db,q(old,0),{...noProof,choice:'decline'}, {},J)).ok,false);
 assert.equal((await issueFormalJobChoice(db,q(old,1),{...noProof,choiceReceipt:'unauthorized'}, {},Symbol())).ok,false);
 const frow=raw.prepare("SELECT body FROM society_entities WHERE kind='firms' AND entity_id='7'").get(),firm=JSON.parse(frow.body),postReceipt='fixture-real-published-manufacturing-shift',siteId='fixture-signed-worksite',shiftStart=now+60000,shiftEnd=now+3600000;
 firm.formalPopPosts=[{requestId:postReceipt,ordinal:member.ordinal,employerUid:'fixture-employer',rangeApprovalId:member.rangeApprovalId,roleKey:'base:0',baseRole:0,siteId,shiftStart,shiftEnd,issuedAt:now}];
 await run(db,"UPDATE society_entities SET body=? WHERE kind='firms' AND entity_id='7'",JSON.stringify(firm));await run(db,'INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','fixture-employer',postReceipt,JSON.stringify({type:'works',op:'formal-post-generated',firm:7,roleIndex:0,ordinal:member.ordinal,request:postReceipt,city:firm.city,roleKey:'base:0',rangeApprovalId:member.rangeApprovalId,shiftStart,shiftEnd}),0,worldVersion,now);
 const candidate=q(member,7,0,postReceipt),opportunity=await readFormalJobOpportunity(db,candidate,R);assert.ok(opportunity.postedGeneratedShiftVerified&&opportunity.budgetCanCoverQuote);assert.equal(opportunity.actualGeneratedVacancy,null);
 const unqualified=await issueFormalJobChoice(db,{...candidate,requestId:'fixture-unqualified'},{...noProof,choiceReceipt:'fixture-unqualified-choice'}, {},J);assert.equal(unqualified.decision,'rejected-qualification');
 // Independent fixture domain receipts for qualification, actual worksite
 // reservation and budget reservation, persisted before the choice. None are
 // production credentials, positions or real financial reservations.
 raw.exec('CREATE TABLE fixture_formal_job_domain_receipts(id TEXT PRIMARY KEY,body TEXT NOT NULL)');
 const employerId='formal-unit:'+hash(JSON.stringify([epochId,epochAt,'7'])),common={...candidate,employerId,siteId,shiftStart,shiftEnd,committed:true};
 const proofs=[{...common,receiptId:'qualification',source:'formal-employment-eligibility',qualificationVerified:true,available:true,accepted:true},{...common,receiptId:'worksite',source:'formal-worksite-shift-owner',actualSiteVerified:true,legacyWindowClear:true,slotReserved:true},{...common,receiptId:'budget',source:'formal-employer-budget-owner',available:100,observedCash:100,wageQuote:12,reserved:true}];
 for(const r of proofs)await run(db,'INSERT INTO fixture_formal_job_domain_receipts VALUES(?,?)',r.receiptId,JSON.stringify(r));
 const reader=async x=>{const r=await first(db,'SELECT body FROM fixture_formal_job_domain_receipts WHERE id=?',x.receiptId);return r?JSON.parse(r.body):null},readers={readVerifiedQualification:reader,readVerifiedWorksite:reader,readVerifiedBudget:reader},input={choice:'apply',choiceReceipt:'fixture-valid-select',qualificationReceipt:'qualification',worksiteReceipt:'worksite',budgetReceipt:'budget'};
 const fundsBefore=JSON.parse(raw.prepare("SELECT body FROM society_entities WHERE entity_id='7' AND kind='firms'").get().body).cash;
 const selected=await issueFormalJobChoice(db,{...candidate,requestId:'fixture-selected'},input,readers,J);assert.equal(selected.decision,'candidate-selected',JSON.stringify(selected));assert.equal(selected.authorizesEmployment,false);assert.equal(selected.authorizesPay,false);assert.equal(selected.actualOnDuty,null);
 assert.equal((await issueFormalJobChoice(db,{...candidate,requestId:'fixture-selected'},input,readers,J)).replayed,true);
 const contract=await readFormalJobChoice(db,{...candidate,requestId:'fixture-selected'},R);assert.equal(contract.selectionContract.requiresFreshDomainRevalidation,true);assert.equal(contract.selectionContract.worksiteReceipt,'worksite');assert.equal(contract.actualEmployment,false);
 assert.equal((await issueFormalJobChoice(db,{...candidate,requestId:'fixture-second-select'},{...input,choiceReceipt:'new-choice'},readers,J)).ok,false);
 assert.equal((await readFormalJobChoice(db,{...candidate,cid:'wrong'},R)),null);
 assert.equal(JSON.parse(raw.prepare("SELECT body FROM society_entities WHERE entity_id='7' AND kind='firms'").get().body).cash,fundsBefore);
 assert.equal((await read(db,{...scope,ordinal:member.ordinal},U)).current.occupation,null);
 // Actual browser exercises a synthetic actor refusal through a local signed
 // fixture wrapper, not a public controller route or production NPC consent.
 const bq=q(member,8,0,null,'base:0','fixture-browser-refusal'),token='local-fixture-controller';let visits=0;const server=createServer(async(req,res)=>{try{
  if(req.url==='/fixture-login'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Set-Cookie':'fixtureActor='+token+'; HttpOnly; SameSite=Lax; Path=/'});res.end('<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><h1>隔离岗位选择</h1><p id="offer"></p><button id="refuse">拒绝申请</button><output id="status"></output><script>fetch("/offer").then(r=>r.json()).then(x=>offer.textContent=x.roleTitle+" · "+x.wageQuote+" 联邦币（仅报价）");refuse.onclick=()=>fetch("/choice",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"}).then(r=>r.json()).then(x=>document.getElementById("status").textContent=x.decision==="declined"?"已拒绝，未任用或扣费":"失败")</script>');return;}
  if(!req.headers.cookie?.includes('fixtureActor='+token)){res.writeHead(401);res.end();return;}
  if(req.url==='/offer'){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(await readFormalJobOpportunity(db,bq,R)));return;}
  if(req.url==='/choice'&&req.method==='POST'&&req.headers.origin==='http://127.0.0.1:'+server.address().port){visits++;const x=await issueFormalJobChoice(db,bq,{...noProof,choice:'decline',choiceReceipt:'fixture-browser-decline'}, {},J);res.writeHead(x.ok?200:409,{'Content-Type':'application/json'});res.end(JSON.stringify(x));return;}
  res.writeHead(404);res.end();
 }catch{res.writeHead(500);res.end();}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>server.close());
 const py=`from playwright.sync_api import sync_playwright,expect
import os
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
 for width,touch in [(1280,False),(320,True)]:
  c=b.new_context(viewport={'width':width,'height':800},has_touch=touch,is_mobile=touch);page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(os.environ['JOB_URL']+'/fixture-login')
  expect(page.get_by_text('12 联邦币（仅报价）',exact=False)).to_be_visible(timeout=20000)
  btn=page.get_by_role('button',name='拒绝申请');btn.tap() if touch else btn.click()
  expect(page.get_by_text('已拒绝，未任用或扣费')).to_be_visible(timeout=20000);assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');assert not errors,errors
  print(width,'synthetic actor choice via real Chromium')
  c.close()
 b.close()`;
 let out='';const child=spawn('python',['-c',py],{env:{...process.env,JOB_URL:'http://127.0.0.1:'+server.address().port}});child.stdout.on('data',x=>out+=x);child.stderr.on('data',x=>out+=x);assert.equal(await new Promise(resolve=>child.on('exit',resolve)),0,out);assert.equal(visits,2);t.diagnostic(out);
 assert.equal(raw.prepare('SELECT count(*) n FROM world63_formal_job_choice_receipts').get().n,4);assert.equal(raw.prepare("SELECT count(*) n FROM world63_formal_job_choice_receipts WHERE outcome='candidate-selected'").get().n,1);assert.equal((await read(db,{...scope,ordinal:oldOrdinal},U)).current.occupation,null);
 const revoked=await ctx.x.revoke(ctx.s,db);assert.equal(revoked.ok,true);assert.equal(await readFormalJobOpportunity(db,candidate,R),null);const historical=await readFormalJobChoice(db,{...candidate,requestId:'fixture-selected'},R);assert.equal(historical.decision,'candidate-selected');assert.equal(historical.currentlyRevalidated,false);assert.equal(historical.selectionContract,null);
 t.diagnostic(JSON.stringify({unifiedFullRange:25000000,firstAndAppendMemberVerified:true,industries12:true,interestWithoutGeneratedPost:true,actualFixtureQualificationWorksiteBudgetProofs:true,nonbindingCandidateSelected:1,duplicateDenied:true,appendRevocationDenied:true,historyPreservedNoCurrentAuthority:true,chromiumDesktopMobile:true,actualEmployment:0,actualAttendance:0,wages:0,productionWrites:0}));
});


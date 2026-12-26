import {formalEntryEmployerAuthority as AJob,runFormalEntryEmployer,closeFormalEntryAppointment,entryEmployerApprovalBytes,createProtectedFormalEntryEmployer,formalEntryEmployerPath} from './world63-formal-entry-employer-owner.mjs';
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
import {create,act,quote} from './model.mjs';
import {runErrands} from './daybook.mjs';
import * as popDurable from './world63-pop-formal-durable.mjs';import * as popUnified from './world63-pop-unified-generated-admission.mjs';
import * as c38Owner from './world63-c38-formal-allocation-owner.mjs';import * as c38Bridge from './world63-c38-identity-bridge.mjs';import * as c38Origin from './world63-c38-origin-identity-read.mjs';import {readClock} from './worker.mjs';
import {createFormalEntryEmployerRuntime} from './pop-formal-entry-employer-runtime.mjs';import * as baselineIndex from './world63-pop-generated-index.mjs';import {pathToFileURL} from 'node:url';import {newBlankPlayer} from './player-shape.mjs';
import {writeState,readState} from './storage.mjs';import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {address,jobAt,shiftMs,towns} from '../../site/city2d-jobs.js';
import {requirements} from '../../site/city2d-schools.js';
import {identity,routinePhase,delayAt} from '../../site/city2d-routine.js';
import {region,simulate} from '../../site/city2d-region.js';import {expand} from '../../site/city2d-roam.js';
import {workplaceSpace,workplaceRoute} from './world63-workplace-space.mjs';
import {generatedAdmissionAuthority as A,describeGeneratedAdmissionApproval,activateGeneratedAdmission,readGeneratedAdmission,flattenGeneratedAdmissionRanges} from './world63-pop-formal-generated-admission.mjs';
import {sweepGeneratedAdmission} from './world63-pop-formal-generated-admission-sweep.mjs';
import {formalPopDurableAuthority as D,readFormalPopMember,readFormalPopDurableCounts} from './world63-pop-formal-durable.mjs';
const epochId='national-initial-world.formal.v2',epochAt=1800000000000,now=epochAt+1000,approvalId='fixture-only-600k',scope={epochId,epochAt};
const api='/api/world/world63/society',base='https://fixture-generated-municipal.invalid';
import {formalEntryEmployerControlPath} from './world63-formal-entry-employer-control.mjs';
const nativeOnly=process.env.FORMAL_ENTRY_NATIVE_ONLY==='1';
async function browserClick(t,server,action,label,expected,width){
 if(nativeOnly){
  const base='http://127.0.0.1:'+server.address().port+formalEntryEmployerControlPath;
  const page=await fetch(base,{headers:{'X-Fixture-Auth':'yes'}});const text=await page.text();assert.equal(page.status,200);assert.ok(text.includes(label)&&text.includes('尚未执行'));assert.ok(!text.includes('fixture-entry-owner-approval'));
  const r=await fetch(base,{method:'POST',headers:{origin:'https://xn--fjqs1p.shop','Content-Type':'application/json','X-Xile-Map-Mode':'national-63','X-Fixture-Auth':'yes'},body:JSON.stringify({op:action})});const raw=await r.text();assert.equal(r.status,200);assert.ok(!raw.includes('fixture-entry-owner-approval')&&!raw.includes('"receiptId"')&&!raw.includes('"ordinal"')&&!raw.includes('"signature"'));const v=JSON.parse(raw).results[0];
  assert.equal(v.ok?(v.appointmentConfirmed?'正式录用已确认':v.contractClosed?'到期离任已确认':'当前成年与岗位条件已核证（未写入）'):'未完成：'+v.stage,expected);t.diagnostic(action+' native protected HTTP, not Chromium');return
 }

 const py=`import os, urllib.request, urllib.error
from playwright.sync_api import sync_playwright,expect
CANON='https://xn--fjqs1p.shop'; PATH='/api/world/world63/society/formal-entry-employer/control'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--no-sandbox'])
 width=int(os.environ['CONTROL_WIDTH']);touch=width<500
 c=b.new_context(viewport={'width':width,'height':800},has_touch=touch,is_mobile=touch,extra_http_headers={'X-Fixture-Auth':'yes'})
 page=c.new_page();errors=[];posts=[];page.on('pageerror',lambda e:errors.append(str(e)))
 def bridge(route):
  q=route.request
  if not q.url.startswith(CANON+PATH): route.abort();return
  headers={k:v for k,v in q.headers.items() if k in ['origin','content-type','x-xile-map-mode','x-fixture-auth']}; req=urllib.request.Request(os.environ['CONTROL_LOCAL']+PATH,method=q.method,data=q.post_data_buffer,headers=headers)
  try: r=urllib.request.urlopen(req,timeout=60)
  except urllib.error.HTTPError as e:r=e
  body=r.read().decode();headers_out={k:v for k,v in r.headers.items() if k.lower() in ['cache-control','content-type','content-security-policy','vary','x-content-type-options','x-frame-options','referrer-policy']}
  assert 'fixture-entry-owner-approval' not in body and '"scopeId"' not in body and '"receiptId"' not in body and '"ordinal"' not in body and '"signature"' not in body
  if q.method=='POST':
   assert q.headers.get('origin')==CANON; assert q.headers.get('x-xile-map-mode')=='national-63';posts.append(q.post_data)
  route.fulfill(status=r.status,headers=headers_out,body=body)
 page.route('**/*',bridge);page.on('dialog',lambda d:d.accept());page.goto(CANON+PATH);expect(page.get_by_role('heading',name='正式NPC录用控制')).to_be_visible();expect(page.get_by_role('status')).to_have_text('尚未执行');assert posts==[];assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 btn=page.get_by_role('button',name=os.environ['CONTROL_LABEL']);btn.tap() if touch else btn.click();expect(page.get_by_role('status')).to_have_text(os.environ['CONTROL_EXPECTED'],timeout=60000);assert posts==['{"op":"'+os.environ['CONTROL_OP']+'"}'];assert not errors,errors
 print(width,os.environ['CONTROL_OP'],'one user clicked POST, no auto POST, redacted result')
 c.close();b.close()`;
 let out='';const proc=spawn('python',['-c',py],{env:{...process.env,CONTROL_WIDTH:String(width),CONTROL_LOCAL:'http://127.0.0.1:'+server.address().port,CONTROL_LABEL:label,CONTROL_EXPECTED:expected,CONTROL_OP:action}});proc.stdout.on('data',x=>out+=x);proc.stderr.on('data',x=>out+=x);assert.equal(await new Promise(r=>proc.on('exit',r)),0,out);t.diagnostic(out)
}
test('actual protected owner control and native NPC admission/expiry '+(nativeOnly?'native HTTP':'Chromium'),async t=>{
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
 raw.exec(readFileSync(new URL('./world63-formal-job-choice-candidate.sql',import.meta.url),'utf8'));
 raw.exec(readFileSync(new URL('./world63-formal-entry-employer-candidate.sql',import.meta.url),'utf8'));
 raw.exec(readFileSync(new URL('./world63-pop-append-tranche-candidate.sql',import.meta.url),'utf8'));
 // Same real game daybook shop() processes a genuine scheduled NPC meal.
 const state=await readState(db),city=old.baselineCity,firmKey=String(city*12+6),f=state.state.firms[Number(firmKey)],legacy=identity('civic-'+(city*60+30));
 assert.ok(legacy);
 const beforeStock=f.stock,oldCash=f.cash,back=now-86400000,time=routinePhase(legacy,back,0).time,wait=(714-time+1728)%1728||1728,at=back+Math.round(wait*50000);
 assert.ok(at<=now);const changed=runErrands(state.state,at-1000,at+1000,quote);assert.ok(changed);assert.ok(f.lastReceipt?.at<=now&&f.lastReceipt?.price>0);assert.ok(f.stock<beforeStock&&f.cash>oldCash);
 const demandReceiptId='npc-sale:'+createHash('sha256').update(JSON.stringify([firmKey,f.lastReceipt.at,f.lastReceipt.price])).digest('hex');
 await db.batch([db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('','fixture-actual-daybook-tick','tick',0,8,now),...writeState(db,state.state,8,state.previous)]);
 function free(t,end){for(let i=0;i<32&&t<end;i++){const p=routinePhase(legacy,t,0);if([0,1].includes(p.index))return false;t+=Math.max(1,Math.ceil(p.remainingMs))}return t>=end}
 let shiftStart=now+300000;while(shiftStart<now+72000000&&!free(shiftStart,shiftStart+14400000))shiftStart+=300000;assert.ok(shiftStart<now+72000000);
 const scopeKey=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);env.WORLD63_NPC_ENTRY_OWNER_KEY=hex(await crypto.subtle.exportKey('raw',scopeKey.publicKey));
 const payload={domain:'world63-formal-npc-entry-employer-v1',approvalId:'fixture-entry-owner-approval',epochId,epochAt,issuedRealMs:Date.now()-1000,expiresRealMs:Date.now()+600000,jobs:[{ordinal,firmKey,shiftStart,shiftEnd:shiftStart+14400000,demandReceiptId,budgetMax:12,demandSource:"legacy-npc-daybook-observed-v1"}]};
 const set=async p=>env.WORLD63_NPC_ENTRY_SCOPE=JSON.stringify({payload:p,signature:hex(await crypto.subtle.sign('Ed25519',scopeKey.privateKey,entryEmployerApprovalBytes(p)))});
 const count=()=>raw.prepare('SELECT count(*) n FROM society_pop_members').get().n,events=()=>raw.prepare('SELECT count(*) n FROM society_pop_events').get().n,bank=()=>JSON.stringify(raw.prepare('SELECT user_id,deposit FROM bank_accounts ORDER BY user_id').all()),cash=()=>JSON.parse(raw.prepare("SELECT body FROM society_entities WHERE kind='firms' AND entity_id=?").get(firmKey).body).cash;
 const beforeBank=bank(),beforeCash=cash(),beforeEvents=events();assert.equal(count(),0);
 assert.equal((await runFormalEntryEmployer(env,ordinal,AJob)).ok,false);await set({...payload,jobs:[{...payload.jobs[0],demandReceiptId:'missing-purchase'}]});assert.equal((await runFormalEntryEmployer(env,ordinal,AJob)).ok,false);assert.equal(count(),0);
 await set({...payload,jobs:[{...payload.jobs[0],ordinal:minorOrdinal}]});assert.equal((await runFormalEntryEmployer(env,minorOrdinal,AJob)).ok,false);assert.equal(count(),0);
 await set(payload);assert.equal((await runFormalEntryEmployer(env,ordinal,Symbol())).ok,false);
 let handler=createFormalEntryEmployerRuntime({...popDurable,...popUnified},{...c38Owner,...c38Bridge,...c38Origin},{readClock,requirements,map:{region,simulate,expand,workplaceSpace,address,jobAt,shiftMs,towns,identity,routinePhase,delayAt},authorize:async req=>req.headers.get('X-Fixture-Auth')==='yes'?manager.id:'other'});const rq=(op,auth='yes')=>new Request('https://xn--fjqs1p.shop'+formalEntryEmployerPath,{method:'POST',headers:{'origin':'https://xn--fjqs1p.shop','content-type':'application/json','X-Xile-Map-Mode':'national-63','X-Fixture-Auth':auth},body:JSON.stringify({op})});
 Object.assign(env,{WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_OWNER_UID:manager.id});assert.equal((await handler(rq('inspect'),env)).status,404);
 const controlGet=(auth='yes',host='https://xn--fjqs1p.shop')=>new Request(host+formalEntryEmployerControlPath,{headers:{'X-Fixture-Auth':auth}});
 const controlReq=(op,auth='yes')=>new Request('https://xn--fjqs1p.shop'+formalEntryEmployerControlPath,{method:'POST',headers:{origin:'https://xn--fjqs1p.shop','content-type':'application/json','X-Xile-Map-Mode':'national-63','X-Fixture-Auth':auth},body:JSON.stringify({op})});
 assert.equal((await handler(controlGet(),env)).status,404);
 let controlPosts=0;const server=createServer(async(req,res)=>{try{const body=[];for await(const chunk of req)body.push(chunk);const method=req.method,headers=Object.fromEntries(Object.entries(req.headers).filter(([k])=>['origin','content-type','x-xile-map-mode','x-fixture-auth'].includes(k)));if(method==='POST')controlPosts++;const answer=await handler(new Request('https://xn--fjqs1p.shop'+req.url,{method,headers,...(method==='POST'?{body:Buffer.concat(body)}:{})}),env);res.writeHead(answer.status,Object.fromEntries(answer.headers));res.end(Buffer.from(await answer.arrayBuffer()))}catch(e){res.writeHead(500);res.end('fixture error')}});await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>server.close());

 env.WORLD63_NPC_ENTRY_ACTIVE='owner-inspection-entry-v1';assert.equal((await handler(rq('run'),env)).status,403);assert.equal((await handler(rq('close'),env)).status,403);assert.equal((await handler(rq('inspect','no'),env)).status,403);const inspected=await (await handler(rq('inspect'),env)).json();assert.ok(inspected.results[0].adultVerified,JSON.stringify(inspected));assert.equal(inspected.results[0].demandSource,'legacy-npc-daybook-observed-v1');assert.equal(count(),0);assert.equal((await handler(controlGet('no'),env)).status,403);assert.equal((await handler(controlGet('yes','https://qa2.xn--fjqs1p.shop'),env)).status,400);assert.equal((await handler(controlReq('run'),env)).status,403);assert.equal((await handler(controlReq('close'),env)).status,403);const page=await handler(controlGet(),env),body=await page.text();assert.equal(page.status,200);assert.ok(page.headers.get('content-security-policy').includes("frame-ancestors 'none'"));assert.ok(!body.includes(payload.approvalId));assert.ok(!body.includes('执行已授权录用'));await browserClick(t,server,'inspect','检查已签署范围','当前成年与岗位条件已核证（未写入）',390);assert.equal(controlPosts,1);assert.equal(count(),0);env.WORLD63_NPC_ENTRY_ACTIVE='owner-approved-entry-v1';

 const postCount=()=>raw.prepare("SELECT count(*) n FROM society_receipts WHERE actor=?").get('npc-entry-employer:'+firmKey).n;
 const actualTick=tag=>{const v=raw.prepare('SELECT version FROM society_world').get().version;raw.exec('BEGIN');raw.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',tag,'tick',0,v+1,now);raw.prepare('UPDATE society_world SET version=? WHERE singleton=1').run(v+1);raw.exec('COMMIT')};
 // Read-only phase-specific diagnostics demonstrate distinct real guard
 // failures without relaxing them and reveal no values or private records.
 const inspectStage=async expected=>{const ans=await handler(controlReq('inspect'),env),v=await ans.json();assert.equal(ans.status,200);assert.equal(v.results[0].ok,false);assert.equal(v.results[0].stage,expected);assert.deepEqual(Object.keys(v.results[0]).sort(),['authorizesPay','ok','stage']);assert.equal(count(),0);assert.equal(postCount(),0)};
 clock=now-1;await inspectStage('正式时钟早于已处理存档');clock=now+300001;await inspectStage('已处理存档落后正式时钟');clock=now;
 let moved=false;const advancing=Object.create(db);advancing.prepare=sql=>{const p=db.prepare(sql);if(!sql.includes('p.generated_count,p.linked_old_count,p.plan_hash,p.approval_id,p.world_version'))return p;return {...p,bind(...a){const q=p.bind(...a);return {...q,first(){if(!moved){moved=true;actualTick('fixture-admission-read-world-advance')}return q.first()}}}}};env.XILE_DB=advancing;await inspectStage('身份核证期间世界版本前移');env.XILE_DB=db;assert.ok(moved);
 const okAgain=await (await handler(controlReq('inspect'),env)).json();assert.ok(okAgain.results[0].adultVerified);

 // Two genuine concurrent ticks cause native trigger ABORT twice. One browser
 // request only, no post, member, event or partial employer changes.
 let tries=0;const twice=Object.create(db);twice.batch=stmts=>{tries++;actualTick('fixture-post-race-'+tries);return db.batch(stmts)};
 env.XILE_DB=twice;await browserClick(t,server,'run','执行已授权录用','未完成：岗位发布并发冲突或结果未核证',390);env.XILE_DB=db;
 assert.equal(tries,2);assert.equal(postCount(),0);assert.equal(count(),0);assert.equal(events(),beforeEvents);assert.equal(bank(),beforeBank);assert.equal(cash(),beforeCash);assert.equal(controlPosts,2);
 // Ambiguous DB error is not an established trigger conflict and cannot retry.
 let unknownTries=0;const unknown=Object.create(db);unknown.batch=()=>{unknownTries++;throw Error('uncertain fixture failure')};env.XILE_DB=unknown;
 assert.equal((await runFormalEntryEmployer(env,ordinal,AJob)).code,'post-receipt-cas-conflict');env.XILE_DB=db;assert.equal(unknownTries,1);assert.equal(postCount(),0);assert.equal(count(),0);
 const beforeRows=raw.prepare('SELECT count(*) n FROM society_receipts').get().n;
 // Actual SQLite CAS race: after existing appointment proof commit but
 // before append, original world tick advances; no fake clock or read reply.
 let raced=false,firstPostRace=false;const gated=Object.create(db);
 gated.batch=stmts=>{if(!firstPostRace){firstPostRace=true;actualTick('fixture-single-post-race')}else if(!raced&&stmts.some(x=>x.fixtureAppointment)){raced=true;actualTick('fixture-appointment-race-tick-'+raw.prepare('SELECT version FROM society_world').get().version)}return db.batch(stmts)};
 gated.prepare=sql=>{const st=db.prepare(sql);if(!sql.includes('INSERT INTO society_pop_authority_proofs'))return st;return {...st,bind(...args){const z=st.bind(...args);return {...z,fixtureAppointment:args[10]==='formal-employment'}}}};

 env.XILE_DB=gated;const interrupted=await runFormalEntryEmployer(env,ordinal,AJob);env.XILE_DB=db;
 assert.ok(raced);assert.ok(firstPostRace);assert.equal(raw.prepare("SELECT count(*) n FROM society_pop_authority_proofs WHERE authority_domain='formal-employment'").get().n,0);assert.equal(postCount(),1);assert.equal(interrupted.code,'appointment-recoverable-pending');assert.equal(raw.prepare('SELECT count(*) n FROM world63_formal_job_choice_receipts').get().n,1);assert.equal((await readFormalPopMember(db,{...scope,ordinal},D)).current.occupation,null);
 const selectedBefore=raw.prepare('SELECT request_id,payload_hash FROM world63_formal_job_choice_receipts').get();
 const postsBefore=postCount(),priorMemberState=JSON.stringify((await readFormalPopMember(db,{...scope,ordinal},D)).current);
 // A wrong signed scope and expired signed scope cannot create another post
 // or choose again. A new legitimate global tick is not a changed contract.
 await set({...payload,approvalId:'wrong-scope-recovery'});assert.equal((await runFormalEntryEmployer(env,ordinal,AJob)).ok,false);
 await set({...payload,issuedRealMs:Date.now()-2000,expiresRealMs:Date.now()-1000});assert.equal((await runFormalEntryEmployer(env,ordinal,AJob)).ok,false);
 assert.equal(postCount(),postsBefore);assert.equal(JSON.stringify((await readFormalPopMember(db,{...scope,ordinal},D)).current),priorMemberState);
 await set(payload);actualTick('fixture-resume-selected-world-tick');
 // Actual unrelated version changes while selected admission reads and the
 // C38 pair performs its own admission read. No new post/life or appointment.
 let selectedTicks=0;const liveSelected=Object.create(db);
 liveSelected.prepare=sql=>{const prepared=db.prepare(sql);if(!sql.includes('FROM society_pop_generated_ranges r JOIN society_pop_generated_policy p USING'))return prepared;return {...prepared,bind(...args){const op=prepared.bind(...args);return {...op,first(){if(selectedTicks<2)actualTick('fixture-selected-stable-read-'+(++selectedTicks));return op.first()}}}}};
 env.XILE_DB=liveSelected;const selectedInspect=await (await handler(controlReq('inspect'),env)).json();env.XILE_DB=db;
 assert.ok(selectedInspect.results[0].adultVerified,JSON.stringify(selectedInspect));assert.equal(selectedTicks,2);assert.equal(postCount(),postsBefore);assert.equal(events(),beforeEvents+1);
 
 // Genuine ordinary buyer transaction in the original game, after the
 // candidate-selected receipt. The selected business version is immutable,
 // but the shop cash/stock and firm revision may normally advance.
 const live=await readState(db),shop=live.state.firms[Number(firmKey)],purchase={type:'shop',firm:Number(firmKey),price:quote(shop),request:'fixture-real-shop-after-choice'};
 const oldStock=shop.stock,oldFirmCash=shop.cash,buyerBank=raw.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(other.id).deposit,chosenVersion=raw.prepare('SELECT firm_revision FROM world63_formal_job_choice_receipts').get().firm_revision;
 const trade=act(live.state,other.id,purchase);assert.equal(trade,-purchase.price);assert.equal(shop.stock,oldStock-1);assert.equal(shop.cash,oldFirmCash+purchase.price);
 const tradeVersion=raw.prepare('SELECT version FROM society_world').get().version+1;
 await db.batch([db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(other.id,purchase.request,JSON.stringify(purchase),trade,tradeVersion,now),...writeState(db,live.state,tradeVersion,live.previous)]);
 assert.equal(raw.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(other.id).deposit,buyerBank+trade);
 const firmRow=()=>raw.prepare("SELECT revision,body FROM society_entities WHERE kind='firms' AND entity_id=?").get(firmKey),afterTrade=firmRow(),tradeBank=bank(),tradeCash=cash();assert.ok(afterTrade.revision>chosenVersion);
 const original=JSON.parse(afterTrade.body);assert.ok(original.stock>0&&original.cash>=12);
 let fixtureChanges=0;function alter(body){const v=raw.prepare('SELECT version FROM society_world').get().version+1;raw.exec('BEGIN');raw.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('','fixture-contract-alter-'+(++fixtureChanges),'tick',0,v,now);raw.prepare("UPDATE society_entities SET revision=?,body=? WHERE kind='firms' AND entity_id=?").run(v,JSON.stringify(body),firmKey);raw.prepare('UPDATE society_world SET version=?').run(v);raw.exec('COMMIT')}
 // Every current role/budget/contract change must still fail. These are
 // deliberately invalid isolated DB fixtures, not actual business actions.
 const negatives=[{name:'unfunded',stage:'当前预算、工资报价或库存不足',change:b=>{b.cash=0}},{name:'occupied',stage:'当前岗位已有真人占用',change:b=>{b.staff=[other.id]}},{name:'role-change',stage:'原岗位角色或资格门槛未核证',change:b=>{b.form='果园'}},{name:'changed-demand',stage:'原NPC真实消费需求回执未核证',change:b=>{b.formalPopPosts[0].demandProof.price++}},{name:'changed-contract',stage:'已发布原岗位合同字段不匹配',change:b=>{b.formalPopPosts[0].shiftEnd++}},{name:'changed-member',stage:'已发布原岗位合同字段不匹配',change:b=>{b.formalPopPosts[0].ordinal=minorOrdinal}}];
 for(const n of negatives){const bad=structuredClone(original);n.change(bad);alter(bad);const denied=await runFormalEntryEmployer(env,ordinal,AJob);assert.equal(denied.ok,false,n.name+': '+JSON.stringify(denied));const diag=await (await handler(controlReq('inspect'),env)).json();assert.equal(diag.results[0].stage,n.stage,n.name+': '+JSON.stringify(diag));assert.equal(postCount(),postsBefore);assert.equal(events(),beforeEvents+1);assert.deepEqual(raw.prepare('SELECT request_id,payload_hash FROM world63_formal_job_choice_receipts').get(),selectedBefore);alter(original)}
 assert.throws(()=>raw.prepare("UPDATE world63_formal_job_choice_receipts SET ordinal=? WHERE request_id=?").run(minorOrdinal,selectedBefore.request_id));
 assert.throws(()=>raw.prepare("UPDATE world63_formal_job_choice_receipts SET shift_end=shift_end+1 WHERE request_id=?").run(selectedBefore.request_id));
 // A second actual CAS interruption must not duplicate the first selection
 // or post. The next explicit fixture request recovers the same event.
 raced=false;env.XILE_DB=gated;const repeatRace=await runFormalEntryEmployer(env,ordinal,AJob);env.XILE_DB=db;
 assert.ok(raced);assert.equal(raw.prepare("SELECT count(*) n FROM society_pop_authority_proofs WHERE authority_domain='formal-employment'").get().n,0);assert.equal(repeatRace.code,'appointment-recoverable-pending');assert.equal(postCount(),postsBefore);assert.deepEqual(raw.prepare('SELECT request_id,payload_hash FROM world63_formal_job_choice_receipts').get(),selectedBefore);assert.equal(events(),beforeEvents+1);
 // Actual production packed entry/POP/C38 linkage, not host-side mocks.
 const packedPath=process.env.ENTRY_PACKED_FIXTURE_DIR;
 if(packedPath){
  const loadPacked=n=>import(pathToFileURL(packedPath+'/'+n+'.mjs').href),beforeFactory=await loadPacked('generated-before'),afterFactory=await loadPacked('generated-after'),c38Factory=await loadPacked('c38'),oldEntry=await loadPacked('entry-before');
  const beforePop=beforeFactory.createFormalGeneratedRangeRuntime(baselineIndex),afterPop=afterFactory.createFormalGeneratedRangeRuntime(baselineIndex),beforeC38=c38Factory.createFormalC38PopulationRuntime(baselineIndex,beforePop),afterC38=c38Factory.createFormalC38PopulationRuntime(baselineIndex,afterPop),packHost={readClock,requirements,map:{region,simulate,expand,workplaceSpace,address,jobAt,shiftMs,towns,identity,routinePhase,delayAt},authorize:async req=>req.headers.get('X-Fixture-Auth')==='yes'?manager.id:'other'};
  assert.equal(typeof beforePop.prepareFormalPopEventCommit,'undefined');assert.equal(typeof afterPop.prepareFormalPopEventCommit,'function');assert.deepEqual(Object.keys(afterPop).filter(k=>k!=='prepareFormalPopEventCommit').sort(),Object.keys(beforePop).sort());
  const beforeRead=await beforePop.readUnifiedGeneratedAdmission(db,{...scope,ordinal},beforePop.unifiedGeneratedAdmissionAuthority),afterRead=await afterPop.readUnifiedGeneratedAdmission(db,{...scope,ordinal},afterPop.unifiedGeneratedAdmissionAuthority);assert.deepEqual(afterRead,beforeRead);
  assert.ok(afterRead?.materialized);const packedOld=oldEntry.createFormalEntryEmployerRuntime(beforePop,beforeC38,packHost),broken=await packedOld(controlReq('run'),env);assert.equal(broken.status,503);assert.deepEqual(await broken.json(),{error:'operation-delegate-failed'});assert.equal(events(),beforeEvents+1);assert.equal(raw.prepare("SELECT count(*) n FROM society_pop_authority_proofs WHERE authority_domain='formal-employment'").get().n,0);
  // Same actual packed predecessor, one old unconsumed proof remains audit-only.
  const oldMember=await readFormalPopMember(db,{...scope,ordinal},D),qsel=raw.prepare('SELECT * FROM world63_formal_job_choice_receipts').get(),qact=raw.prepare('SELECT * FROM world63_formal_entry_actor_decisions').get(),H=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),oldVersion=raw.prepare('SELECT version FROM society_world').get().version-1,requestId='appointment:'+H([qact.actor_receipt,qsel.request_id]),proofId='entry-proof:'+H([requestId,oldVersion,oldMember.overlayRevision]);
  const oldEv={...scope,ordinal,populationReference:oldMember.populationReference,cid:oldMember.registeredCid,generation:1,requestId,proofId,expectedRevision:oldMember.overlayRevision,worldVersion:oldVersion,worldMs:now,type:'appointment',data:{employerId:qsel.employer_id,sector:6,roleKey:qsel.role_key,assignmentId:'entry-assignment:'+H([qsel.post_receipt,qsel.site_id])}},d=await formalPopEventProofDescriptor(oldEv,D);assert.ok(d);
  raw.prepare('INSERT INTO society_pop_authority_proofs VALUES(?,?,?,?,?,?,?,?,?,?,?,NULL)').run(d.epochId,d.epochAt,d.proofId,d.kind,d.ordinal,d.cid,d.generation,d.expectedRevision,d.worldVersion,d.payloadHash,d.authorityDomain);
  handler=createFormalEntryEmployerRuntime(afterPop,afterC38,packHost);t.diagnostic(JSON.stringify({actualDeployedPacked503Reproduced:true,missingActualFactoryExport:true,packedRestoreExactExport:true,allOtherFactoryExportsPreserved:true,existingReadProjectionSame:true,oldProofRetainedBeforeResume:true}));
 }
 const metrics={d1SingleReads:0,d1DirectWrites:0,d1Batches:0,d1BatchStatements:0,readKinds:{},durationMs:0};
 const measured=Object.create(db);let inBatch=false;measured.prepare=sql=>{const p=db.prepare(sql);return {...p,bind(...args){const x=p.bind(...args);const k=(sql.match(/\bFROM\s+([a-z_]+)/i)?.[1]??sql.slice(0,26));const mark=()=>{metrics.d1SingleReads++;metrics.readKinds[k]=(metrics.readKinds[k]??0)+1};return {...x,first(){mark();return x.first()},all(){mark();return x.all()},run(){if(!inBatch)metrics.d1DirectWrites++;return x.run()}}}}};measured.batch=stmts=>{metrics.d1Batches++;metrics.d1BatchStatements+=stmts.length;inBatch=true;try{return db.batch(stmts)}finally{inBatch=false}};
 env.XILE_DB=measured;const started=performance.now();await browserClick(t,server,'run','执行已授权录用','正式录用已确认',1280);metrics.durationMs=performance.now()-started;env.XILE_DB=db;t.diagnostic(JSON.stringify({coldSelectedRun:metrics,productionWrites:0}));
assert.equal(controlPosts,3);assert.deepEqual(raw.prepare('SELECT request_id,payload_hash FROM world63_formal_job_choice_receipts').get(),selectedBefore);
 if(process.env.ENTRY_PACKED_FIXTURE_DIR){assert.equal(raw.prepare("SELECT count(*) n FROM society_pop_authority_proofs WHERE authority_domain='formal-employment'").get().n,2);assert.equal(raw.prepare("SELECT count(*) n FROM society_pop_authority_proofs WHERE authority_domain='formal-employment' AND consumed_request IS NULL").get().n,1);t.diagnostic(JSON.stringify({actualPackedAppointmentSuccess:true,oldProofRetainedUnconsumed:true,oneNewEvent:true}));}
 const actual=await readFormalPopMember(db,{...scope,ordinal},D);assert.equal(actual.current.lifeState,'active');assert.equal(actual.current.occupation.sector,6);assert.equal(actual.current.occupation.roleKey,'base:0');assert.equal(actual.current.attendance,null);assert.equal(actual.current.district,null);
 assert.equal(count(),1);assert.equal(events(),beforeEvents+2);assert.equal(raw.prepare('SELECT count(*) n FROM world63_formal_entry_actor_decisions').get().n,1);assert.equal(raw.prepare('SELECT count(*) n FROM world63_formal_job_choice_receipts').get().n,1);assert.equal(raw.prepare('SELECT count(*) n FROM society_receipts').get().n,beforeRows+8+fixtureChanges);assert.equal(bank(),tradeBank);assert.equal(cash(),tradeCash);
 const retry=await runFormalEntryEmployer(env,ordinal,AJob);assert.ok(retry.replayed,JSON.stringify(retry));assert.equal(count(),1);assert.equal(events(),beforeEvents+2);assert.equal(bank(),tradeBank);
 assert.equal((await closeFormalEntryAppointment(env,ordinal,AJob)).ok,false);
 // Isolated native world-time tick (not production), then exact own contract
 // expiry generates one canonical leave, never fabricates on/off-site work.
 const rh=raw.prepare('SELECT version,body FROM society_world').get();clock=shiftStart+14400000;
 raw.exec('BEGIN');raw.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('','fixture-end-shift-tick','tick',0,rh.version+1,clock);raw.prepare('UPDATE society_world SET version=?,body=?').run(rh.version+1,JSON.stringify({...JSON.parse(rh.body),now:clock}));raw.exec('COMMIT');
 env.WORLD63_NPC_ENTRY_ACTIVE='owner-cleanup-entry-v1';assert.equal((await handler(rq('run'),env)).status,403);assert.equal((await handler(controlReq('run'),env)).status,403);await browserClick(t,server,'close','结束已授权到期岗位','到期离任已确认',320);assert.equal(controlPosts,4);assert.equal((await readFormalPopMember(db,{...scope,ordinal},D)).current.occupation,null);assert.equal(events(),beforeEvents+3);assert.equal((await closeFormalEntryAppointment(env,ordinal,AJob)).replayed,true);assert.equal(bank(),tradeBank);assert.equal(cash(),tradeCash);
 t.diagnostic(JSON.stringify({actualNativeDaybookDemand:true,protectedOwnerHttpGate:true,chromiumInspectRunClose:nativeOnly?0:4,nativeHttpInspectRunClose:nativeOnly?4:0,readOnlyDiagnosticCases:9,clockBeforeAndLagSeparated:true,admissionWorldAdvanceSeparated:true,naturalFirmRevisionAdvance:true,selectedAndC38ReadClockAdvanceAccepted:true,invalidCurrentBudgetRoleDemandContractMemberDenied:6,immutableChoiceTamperRejected:2,recoverOriginalSelectedAcrossTicks:true,wrongAndExpiredScopeDenied:true,multipleAppointmentRacesNoDuplicate:true,knownCASRetryExactlyOne:true,unknownFailureNotRetried:true,doubleRaceZeroWrites:true,controlGetWrites:0,redactedBrowserResponses:true,actualSignedExplicitOwnerScope:true,minorDenied:true,missingDemandDenied:true,materializedMembers:1,autonomousActorReceipts:1,actualLifeEvents:1,actualEmploymentEvents:1,recoveredAfterActualWorldVersionRace:true,contractClosureEvents:1,appointmentRole:'base:0',actualAttendance:null,actualPosition:null,existingLegacySlotsPreserved:true,bankCashUnchanged:true,replayNoDuplication:true,productionWrites:0}));
});

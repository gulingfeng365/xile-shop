import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {readFileSync,writeFileSync} from 'node:fs';import {fileURLToPath,pathToFileURL} from 'node:url';import {resolve} from 'node:path';import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import * as scene from './r799-scene.mjs';import * as motion from './r799-motion-get-fence.mjs';
import {composeIsolatedSocialGatewayV2} from './social-v2-compose.mjs';
const here=fileURLToPath(new URL('.',import.meta.url)),read=p=>readFileSync(resolve(here,p),'utf8'),sha=s=>createHash('sha256').update(s).digest('hex'),H=c=>c.repeat(64);
assert.equal(sha(read('r799-scene.mjs')),'6e8dde998c6f850ebb86f324401a71234e520fa7efec6a311c5d6c2253282ae0');
assert.equal(sha(read('r799-motion-get-fence.mjs')),'770e7464d54a6b35817dc7015464609f2c65cdb4ea65d97b8c2ffad7d5d93106');
const patch=composeIsolatedSocialGatewayV2(read('social-1160-gateway.mjs'));assert.equal(patch.candidateSHA256,'7d85e899570b36b55df9be1c1339c323431f0c23f949dc269c5d48bc62a9e7e7');assert.equal(patch.inverse(patch.source),read('social-1160-gateway.mjs'));
const exact={
 'social-1160-protocol.mjs':'bc9e14f812a7e508edd604473af0ea80fef87d13bea56777ae72b4a9965473c4',
 'social-1160-store.mjs':'2240eca6f0f133db37b223a8458f7e27b74a52a2e14ef960ffe5dbf233df4b7c',
 'social-1160.sql':'9b3ca82bb5c19ab44fa80205f2021916ece52744b167b098a25fa0e65f923572',
 'social-law.mjs':'8f6ab2fc557c29f113adef8009ff58ac292cf6c0bbc4dd8442f4c73c87ece2b3'};
for(const [k,v]of Object.entries(exact))assert.equal(sha(read(k)),v);
const link=p=>JSON.stringify(pathToFileURL(resolve(here,p)).href),deny="()=>{throw Error('fixture default authority unused')}";
const shim=`import * as scene from ${link('r799-scene.mjs')};import * as motion from ${link('r799-motion-get-fence.mjs')};const no=${deny};
const rt=motion.createFormalMotionEncounterRuntime({appendFormalPopEvent:no},{ensureC38GeneratedMember:no},scene,{authorize:no,readAuthority:no}),sc=scene.createFormalLocalSceneRuntime();
export const authorizeWorld63=no,readAuthority=no,formalMotionContextAuthority=sc.formalMotionContextAuthority,readFormalMotionContext=sc.readFormalMotionContext,formalMotionEncounterAuthority=rt.formalMotionEncounterAuthority,readVerifiedFormalObserver=rt.readVerifiedFormalObserver,blocker=scene.blocker,pedestrianRoadPlace=scene.pedestrianRoadPlace,checkStaticMotionFence=sc.staticMotionReleaseRuntime.check;`;
writeFileSync(resolve(here,'social-authority-shim.mjs'),shim);
const imported=["./world63-auth-entry.mjs","./authority-read.mjs","./world63-pop-formal-local-scene-feed.mjs","./world63-formal-motion-encounter.mjs","../../site/city2d-geometry.js","../../site/city2d-streets.js","./world63-static-motion-release-adapter.mjs"];
let gateway=patch.source;for(const name of imported){assert.ok(gateway.includes("'"+name+"'"));gateway=gateway.replace("'"+name+"'",link('social-authority-shim.mjs'))}
gateway=gateway.replace("'./world63-g10-social-isolated-store.mjs'",link('social-1160-store.mjs'));
writeFileSync(resolve(here,'social-v2-gateway.mjs'),gateway);
writeFileSync(resolve(here,'social-protocol-overlay.mjs'),read('social-1160-protocol.mjs').replace("'../../site/city2d-law.js'",link('social-law.mjs')));
const {createIsolatedSocialGateway,isolatedSocialPath}=await import(link('social-v2-gateway.mjs').slice(1,-1)),protocol=await import(link('social-protocol-overlay.mjs').slice(1,-1));
const f=JSON.parse(read('r797-public-guard-fixture.json')),src=f.candidate.replace(/^import .*?;\n/gm,'').replace(/^export /gm,'');
const api=new Function('blocker','pedestrianRoadPlace',src+'\nreturn {proposeStaticMotionReanchorMigration,describeStaticMotionActivation,staticMotionReanchorAuthority,formalMotionTopologyV2}')(scene.blocker,scene.pedestrianRoadPlace),owner=api.staticMotionReanchorAuthority,guard=f.actual.find(x=>x.name.endsWith('guard')),apply=f.actual.find(x=>x.name.endsWith('apply'));
const schemaOf=s=>{const code=s.replace(/^\s*--.*$/gm,''),offsets=[...code.matchAll(/^CREATE (?:TABLE|TRIGGER|INDEX) /gm)].map(x=>x.index);return offsets.map((x,i)=>code.slice(x,offsets[i+1]??code.length).trim())};
const base=f.baseSQL.replace(/CREATE TRIGGER world63_formal_motion_guard[\s\S]*?(?=CREATE TRIGGER world63_formal_motion_apply)/,guard.sql+';\n'),schema=schemaOf(base);
const tables=['CREATE TABLE users(id TEXT PRIMARY KEY)','CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at TEXT)','CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)','CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER)','CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id))','CREATE TABLE society_pop_members(epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,cid TEXT,generation INTEGER,current_json TEXT)','CREATE TABLE society_pop_events(epoch_id TEXT,epoch_at INTEGER,request_id TEXT,ordinal INTEGER,cid TEXT)','CREATE TABLE world63_c38_allocation_manifest(manifest_id TEXT,epoch_id TEXT,epoch_at INTEGER,range_plan_hash TEXT,allocation_hash TEXT)','CREATE TABLE world63_c38_allocation_revocations(manifest_id TEXT)','CREATE TABLE society_pop_generated_ranges(epoch_id TEXT,epoch_at INTEGER,ranges_json TEXT)','CREATE TABLE society_pop_append_tranche_scope(tranche_id TEXT,epoch_id TEXT,epoch_at INTEGER,c38_manifest_id TEXT,old_range_plan_hash TEXT,old_allocation_hash TEXT)','CREATE TABLE society_pop_append_tranche_activations(tranche_id TEXT,approval_id TEXT,epoch_id TEXT,epoch_at INTEGER)','CREATE TABLE society_pop_append_tranche_approvals(approval_id TEXT,tranche_id TEXT)','CREATE TABLE society_pop_append_tranche_shards(tranche_id TEXT,ordinal_first INTEGER,ordinal_last INTEGER,bitmap_blob BLOB)','CREATE TABLE society_pop_append_tranche_revocations(approval_id TEXT)'];
const options={host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:"export default {fetch(){return new Response('isolated')}}",d1Databases:{FORMAL:'g10-v2-formal-source',SOCIAL:'g10-v2-isolated-receipts'}};
const ep='national-initial-world.formal.v2',at=1000000000000,world=at+100000,enable='g10-two-synthetic-participants-v1';
const participants=['a','b','outsider'].map((k,i)=>({uid:'fixture-'+k,cid:'fixture-cid-'+k,generation:1,token:'fixture-token-'+k,synthetic:true,point:[13561084,5643628+i*12]}));
const [a,b,outsider]=participants;
const cmd=(op,request,extra={})=>({op,request,...extra}),safe=x=>{assert.doesNotMatch(JSON.stringify(x),/fixture-(?:a|b|outsider|cid|token)|staticMotionFence|releaseProof|topologyHash|receiptId|private-record|"x"|"y"/);assert.equal(x.isolatedOnly,true);};
test('Exact old #1160 candidate with v2/fence adapter: independent native D1 consent, refusal, role/frame/revocation and historic proof protection',{timeout:180000},async t=>{
 const actualNow=Date.now;let fixtureReal=actualNow();Date.now=()=>fixtureReal;t.after(()=>{Date.now=actualNow});
 const mf=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);t.after(()=>mf.dispose());
 const formal=await mf.getD1Database('FORMAL'),social=await mf.getD1Database('SOCIAL');assert.notEqual(formal,social);
 const fRun=(q,...args)=>formal.prepare(q).bind(...args).run(),fGet=(q,...args)=>formal.prepare(q).bind(...args).first(),sGet=(q,...args)=>social.prepare(q).bind(...args).first();
 await formal.batch([...tables,...schema].map(s=>formal.prepare(s)));await social.batch(schemaOf(read('social-1160.sql')).map(s=>social.prepare(s)));
 assert.equal(sha((await fGet("SELECT sql FROM sqlite_schema WHERE name='world63_formal_motion_guard'")).sql),guard.sha);
 const person=p=>JSON.stringify({cid:p.cid,generation:p.generation,health:100,bag:{fixture:7},history:['private-record']});let worldVersion=3,worksOn=false,clock={worldMs:world,paused:false},markerRevision=1,verified=true,scopeFence,checks=0,race=null;
 const body=(time=world)=>JSON.stringify({format:2,now:time,...(worksOn?{works:{}}:{})});
 await fRun('INSERT INTO society_world VALUES(1,?,?)',worldVersion,body());await fRun('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','',ep,'initial-national-world',0,2,at);
 for(const p of participants){await fRun('INSERT INTO users VALUES(?)',p.uid);await fRun('INSERT INTO sessions VALUES(?,?,?)',sha(p.token),p.uid,'2099-01-01T00:00:00Z');await fRun('INSERT INTO society_entities VALUES(?,?,?,?)','people',p.uid,1,person(p));}
 const readOnlyFormal={prepare(sql){assert.match(sql,/^SELECT\s/i,'formal host is read-only');return formal.prepare(sql)}};
 const env={XILE_DB:readOnlyFormal,G10_SOCIAL_ISOLATED_DB:social,WORLD63_G10_SOCIAL_ISOLATED:enable};
 const readAuthority=async(_,uid)=>{const v=await fGet("SELECT version,json_extract(body,'$.now') processedMs FROM society_world WHERE singleton=1");return {ok:true,uid,world:v,clock:{...clock}}},sc=scene.createFormalLocalSceneRuntime();
 const context=async(e,u)=>sc.readFormalMotionContext(e,u,await readAuthority(e,u),sc.formalMotionContextAuthority);
 const legacy=await context(env,a.uid);assert.equal(legacy.source,'formal-motion-context-v1');
 const m=await api.proposeStaticMotionReanchorMigration(guard.sql,apply.sql,{verifiedGuardSHA256:guard.sha,verifiedApplySHA256:apply.sha});await formal.batch(m.statements.map(s=>formal.prepare(s)));
 const staticMapRevision=sc.staticMotionReleaseRuntime.compiledStaticMapRevision,top=await api.formalMotionTopologyV2({staticMapRevision,epochId:ep,epochAt:at});
 const initial=await api.describeStaticMotionActivation({XILE_DB:formal},{...legacy,source:'formal-motion-context-v2',staticMapRevision,topologyHash:top.topologyHash},{revision:1,priorTopologyHash:legacy.topologyHash,verifiedReleaseProof:H('e')},owner);assert.ok(initial);await fRun(initial.sql,...initial.bind);
 env.WORLD63_STATIC_MOTION_ACTIVE='owner-approved-static-motion-v2';
 scopeFence=(await context(env,a.uid)).staticMotionFence;assert.equal(scopeFence.phase,'active');assert.equal(scopeFence.revision,1);
 const insert="INSERT INTO world63_formal_motion_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)";
 for(const p of [a,b])await fRun(insert,ep,at,'player',p.uid,p.cid,1,'anchor-'+p.uid,-1,'verified-arrival-anchor',3,world,Date.now()-100,top.topologyHash,...p.point,...p.point,'fixture-synthetic-arrival',H('a'));
 const gateAuth=async(r)=>{const t=r.headers.get('Cookie')?.slice('__Host-xile_session='.length);const x=await fGet('SELECT s.user_id FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?',sha(t??''),new Date().toISOString());return x?.user_id??Response.json({error:'sign-in-required'},{status:401})};
 function makeProof(){return {verified,source:'verified-physical-isolation-owner',approvalType:enable,syntheticActors:true,approvalId:'fixture-two-role',store:social,isolatedDatabaseIdentity:H('b'),formalDatabaseIdentity:H('c'),epochId:ep,epochAt:at,topologyHash:top.topologyHash,staticMotionFence:scopeFence,validUntilRealMs:Date.now()+60000,members:[a,b].map(({token,point,...p})=>p)}}
 const verifyIsolation=async()=>{checks++;if(race&&checks===race.at){const f=race.f;race=null;await f()}return makeProof()};
 const gateway=createIsolatedSocialGateway({protocol,verifyIsolation,authorize:gateAuth,readMotionContext:context});
 const make=(p,c)=>new Request('https://fixture.invalid'+isolatedSocialPath,{method:c?'POST':'GET',headers:{'X-Xile-Map-Mode':'national-63','Sec-Fetch-Site':'same-origin',...(p?{Cookie:'__Host-xile_session='+p.token}:{}),...(c?{'Origin':'https://fixture.invalid','Content-Type':'application/json'}:{})},...(c?{body:JSON.stringify(c)}:{})});
 const count=async()=> (await sGet('SELECT count(*) n FROM g10_social_isolated_receipt_v1')).n;
 let serial=0;async function touch(){for(const p of [a,b]){const head=await fGet("SELECT * FROM world63_formal_motion_heads WHERE subject_kind='player' AND subject_key=?",p.uid),r=Math.max(Date.now(),head.real_ms+1);await fRun(insert,ep,at,'player',p.uid,p.cid,1,'fixture-hold-'+(++serial),head.seq,'hold',worldVersion,clock.worldMs,r,head.topology_hash,head.x,head.y,head.x,head.y,'direction:hold',H('f'))}}
 async function call(p,c=null,change=null,{fresh=true}={}){checks=0;race=change;fixtureReal+=25;if(fresh)await touch();const res=await gateway(make(p,c),env),json=await res.json();safe(json);return {status:res.status,json}}
 assert.equal((await call(outsider)).status,403);assert.equal(await count(),0);
 assert.equal((await call(a)).json.nearby,true);
 const one=await call(a,cmd('offer','offer-cycle-001',{kind:'accompany'}));if(one.status!==200)console.log('fixture diagnostic',one.status,one.json.code,'count',await count(),'proofReads',checks);assert.equal(one.status,200,JSON.stringify(one));const ticket=one.json.view.offer;assert.equal(one.json.view.stage,'pending');
 const bad=await call(a,cmd('accept','wrong-side-001',{offer:ticket}));assert.equal(bad.status,409);assert.equal(await count(),1);
 fixtureReal+=2200;const staleAccept=await call(b,cmd('accept','accept-stale-001',{offer:ticket}),null,{fresh:false});assert.equal(staleAccept.status,409);assert.equal(await count(),1);
 const yes=await call(b,cmd('accept','accept-cycle-001',{offer:ticket}));assert.equal(yes.status,200,JSON.stringify(yes));assert.equal(yes.json.view.stage,'active');
 const replay=await call(b,cmd('accept','accept-cycle-001',{offer:ticket}));assert.equal(replay.status,200,JSON.stringify(replay));assert.equal(replay.json.changed,false);assert.equal(await count(),2);
 assert.equal((await call(a,cmd('confirm','confirm-a-001',{offer:ticket}))).json.view.stage,'active');assert.equal((await call(b,cmd('confirm','confirm-b-001',{offer:ticket}))).json.view.stage,'completed');assert.equal(await count(),4);
 const second=await call(a,cmd('offer','offer-cycle-002',{kind:'deescalate'}));assert.equal(second.status,200,JSON.stringify(second));const no=await call(b,cmd('decline','decline-cycle-002',{offer:second.json.view.offer}));assert.equal(no.status,200);assert.equal(no.json.view.stage,'declined');assert.equal(await count(),6);
 const third=await call(a,cmd('offer','offer-cycle-003',{kind:'accompany'}));assert.equal(third.status,200,JSON.stringify(third));const ticket3=third.json.view.offer;const yes3=await call(b,cmd('accept','accept-cycle-003',{offer:ticket3}));assert.equal(yes3.status,200,JSON.stringify(yes3));assert.equal(await count(),8);
 const failConfirm=cmd('confirm','confirm-race-003',{offer:ticket3});
 const oldFence=scopeFence;
 async function deny(kind,mutate,restore,at=3){const z=await call(a,failConfirm,{at,f:mutate});assert.ok([409,403,503].includes(z.status),kind+JSON.stringify(z));assert.equal(Object.hasOwn(z.json,'view'),false);assert.equal(await count(),8);if(restore)await restore();}
 await deny('role successor',async()=>fRun("UPDATE society_entities SET revision=2,body=? WHERE entity_id=?",person({...b,cid:'fixture-replaced',generation:2}),b.uid),async()=>fRun("UPDATE society_entities SET revision=1,body=? WHERE entity_id=?",person(b),b.uid));
 await deny('world frame',async()=>{worldVersion=4;clock={worldMs:world+1,paused:false};await fRun('UPDATE society_world SET version=4,body=? WHERE singleton=1',body(world+1))},async()=>{worldVersion=3;clock={worldMs:world,paused:false};await fRun('UPDATE society_world SET version=3,body=? WHERE singleton=1',body())});
 await deny('clock pause',async()=>{clock={worldMs:world,paused:true}},async()=>{clock={worldMs:world,paused:false}});
 await deny('revocation',async()=>{verified=false},async()=>{verified=true});
 const getDenied=await call(a,null,{at:2,f:async()=>{verified=false}});assert.equal(getDenied.status,503);assert.equal(Object.hasOwn(getDenied.json,'view'),false);verified=true;assert.equal(await count(),8);
 await deny('same canonical hash active revision change',async()=>{const q=await context(env,a.uid);worksOn=true;await fRun('UPDATE society_world SET body=? WHERE singleton=1',body());markerRevision=2;const p=await api.describeStaticMotionActivation({XILE_DB:formal},{...q,nowMs:Date.now()},{revision:2,priorTopologyHash:q.topologyHash,verifiedReleaseProof:H('9')},owner);assert.ok(p);await fRun(p.sql,...p.bind)},null);
 assert.equal((await call(a)).status,503,'old infrastructure fence cannot follow newly active revision');
 const freshScope=(await context(env,a.uid)).staticMotionFence;assert.equal(freshScope.revision,2);assert.equal(freshScope.topologyHash,oldFence.topologyHash);
 // Test-only explicitly reissued infrastructure proof at the new marker:
 // old slot remains historical and old consent cannot authorize a new offer action.
 scopeFence=freshScope;const after=await call(a);assert.equal(after.status,200,JSON.stringify(after));assert.equal(after.json.view,null);const staleConfirm=await call(a,failConfirm);assert.equal(staleConfirm.status,409);assert.equal(await count(),8);
 // Formal DB has no social table, isolated DB has no formal player table.
 assert.equal((await fGet("SELECT count(*) n FROM sqlite_schema WHERE name LIKE 'g10_social_isolated_%'")).n,0);assert.equal((await sGet("SELECT count(*) n FROM sqlite_schema WHERE name='society_entities'")).n,0);
 t.diagnostic('Native separate Workerd D1: explicit both accept/confirm and refusal, wrong side/outsider denial, same-revision exact scope; role/frame/pause/revocation/GET reauth/static same-hash revision deny without extra receipt, old consent never auto-migrated. Explicit synthetic test clock preserves strict real sample age (stale >2s rejected); no elapsed latency claim. Formal reads only from gateway, productionWrites=0');
});

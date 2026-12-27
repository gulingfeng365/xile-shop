import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve,posix} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const {Miniflare}=process.env.MINIFLARE_PACKAGE?await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href):await import('miniflare');
const root=fileURLToPath(new URL('../../',import.meta.url)),dir='development/society/',
 gateway=dir+'world63-occupation-lifecycle-clock-gateway.mjs',clockModule=dir+'world63-occupation-lifecycle-clock.mjs',lifeModule=dir+'world63-occupation-lifecycle-d1.mjs';
const schema=[dir+'world63-occupation-lifecycle-d1.sql',dir+'world63-occupation-lifecycle-clock.sql'].flatMap(p=>readFileSync(resolve(root,p),'utf8').split(/^-- statement\s*$/m).map(s=>s.trim()).filter(Boolean));
const year=365*86400000,uid='approved-pop-qa',role='synthetic-population-clock-operator';
function graph(){
 const modules=Object.create(null),seen=new Set();
 function walk(key){
  if(seen.has(key))return;seen.add(key);
  if(!key.startsWith('development/')&&!key.startsWith('site/'))throw Error('invalid dependency '+key);
  const source=readFileSync(resolve(root,key.split(/[?#]/,1)[0]),'utf8');modules[key]={type:'esm',contents:source};
  const staticImports=/(?:\bimport\s+(?:[^'";]*?\bfrom\s*)?|\bexport\s+[^'";]*?\bfrom\s*)['"]([^'"]+)['"]/g;
  for(const m of source.matchAll(staticImports)){
   if(!m[1].startsWith('.'))throw Error('unexpected non-Worker import '+m[1]+' in '+key);
   walk(posix.normalize(posix.join(posix.dirname(key),m[1])));
  }
 }
 [gateway,clockModule,lifeModule].forEach(walk);return modules;
}
// Test-only routes for bootstrap and an intentional stop immediately after
// durable request claim. Production candidate gateway never exposes them.
const main=`globalThis.process={env:{CITY_NATIONAL:'1'}};
let modules;
export default {async fetch(request,env){
 try{
 const [G,C,L]=modules??=await Promise.all([import('./${gateway}'),import('./${clockModule}'),import('./${lifeModule}')]);
 const base={pilotId:L.populationLifecycleD1PilotId,epoch:L.populationLifecycleD1Epoch},clock={...base,enabled:C.populationLifecycleClockMode};
 const url=new URL(request.url),db=env.POP_LIFE;
 if(url.pathname==='/fixture-init'){
  const l=await L.initializeD1PopulationBatchPilot(db,{...base,enabled:L.populationLifecycleD1Mode},L.approvedPopulationLifecycleD1Bootstrap);
  const c=l.ok?await C.initializePopulationLifecycleClock(db,clock,C.approvedPopulationLifecycleClockBootstrap):l;
  return Response.json({life:l,clock:c});
 }
 if(url.pathname==='/fixture-stop-after-claim'){
  const o=await C.openPopulationLifecycleClock(db,clock,C.approvedPopulationLifecycleClockOwner);
  return Response.json(await o.claim('stage-one',0,C.approvedPopulationLifecycleClockOwner));
 }
 const gateway=G.createPopulationLifecycleClockGateway({authorize:r=>({uid:r.headers.get('x-fixture-uid'),role:r.headers.get('x-fixture-role'),authenticated:r.headers.get('x-fixture-auth')==='verified'})});
 let target=db;
 const drop=Number(request.headers.get('x-fixture-drop-after-three-statement-batch')||0);
 if(drop){
  let count=0;target={prepare:s=>db.prepare(s),async batch(stmts){const result=await db.batch(stmts);
   if(stmts.length===3&&++count===drop)throw Error('fixture native committed response lost');return result;}};
 }
 const switched=request.headers.get('x-fixture-binding');if(switched==='formal')target=env.FORMAL;else if(switched==='teacher')target=env.TEACHER;
 return gateway(request,{POP_LIFECYCLE_DB:target,XILE_DB:env.FORMAL,POP_PILOT_DB:env.TEACHER,
  WORLD63_POP_LIFECYCLE_UID:'${uid}',WORLD63_POP_LIFECYCLE_ID:base.pilotId,WORLD63_POP_LIFECYCLE_EPOCH:base.epoch,
  WORLD63_POP_LIFECYCLE_ACTIVE:request.headers.get('x-fixture-off')==='yes'?'disabled':clock.enabled});
 }catch(e){return Response.json({ok:false,error:String(e.stack)},{status:500})}
}};`;
test('actual Workerd protected discrete clock, native D1, refresh/stop/replay, role and client-proof fences',async t=>{
 const modules=graph();modules['offline.mjs']={type:'esm',contents:main};
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[{config:{
  name:'native-lifecycle-protected-clock',compatibilityDate:'2025-04-01',manifest:{mainModule:'offline.mjs',modules},
  env:{POP_LIFE:{type:'d1',id:'44444444-4444-4444-8444-444444444449',dev:{remote:false}},
       FORMAL:{type:'d1',id:'55555555-5555-4555-8555-555555555559',dev:{remote:false}},
       TEACHER:{type:'d1',id:'66666666-6666-4666-8666-666666666669',dev:{remote:false}}}
 }}]});t.after(async()=>mf.dispose());
 const life=await mf.getD1Database('POP_LIFE'),formal=await mf.getD1Database('FORMAL'),teacher=await mf.getD1Database('TEACHER');
 await life.batch(schema.map(s=>life.prepare(s)));
 await formal.batch([formal.prepare('CREATE TABLE users(uid TEXT)'),formal.prepare("INSERT INTO users VALUES('formal-user')"),formal.prepare('CREATE TABLE society_world(version INTEGER)'),formal.prepare('INSERT INTO society_world VALUES(3086)')]);
 await teacher.batch([teacher.prepare('CREATE TABLE pop_pilot_duty_head(revision INTEGER)'),teacher.prepare('INSERT INTO pop_pilot_duty_head VALUES(14)')]);
 const call=async(path,options={})=>{const response=await mf.dispatchFetch('http://pop-fixture.invalid'+path,options),body=await response.json();return {status:response.status,body,cache:response.headers.get('cache-control')};};
 const path='/api/world63/occupation-lifecycle-pilot',auth={'x-fixture-uid':uid,'x-fixture-role':role,'x-fixture-auth':'verified','x-xile-map-mode':'national-63'};
 const get=(more={})=>call(path,{headers:{...auth,...more}});
 const post=(requestId,expectedRevision,more={},extra={})=>call(path,{method:'POST',headers:{...auth,origin:'http://pop-fixture.invalid','content-type':'application/json',...more},body:JSON.stringify({op:'advance',requestId,expectedRevision,...extra})});
 const count=async table=>(await life.prepare('SELECT count(*) n FROM '+table).first()).n;
 const okay=r=>{assert.equal(r.status,200,JSON.stringify(r.body));assert.ok(r.body.ok,JSON.stringify(r.body));assert.equal(r.cache,'private, no-store');return r.body;};
 const init=await call('/fixture-init');assert.equal(init.status,200,JSON.stringify(init.body));assert.ok(init.body.life.ok,JSON.stringify(init.body));assert.ok(init.body.clock.ok,JSON.stringify(init.body));
 assert.equal((await get({'x-fixture-off':'yes'})).status,404);
 assert.equal((await get({'x-fixture-uid':'other'})).status,404);
 assert.equal((await get({'x-fixture-role':'superadmin'})).status,404);
 assert.equal((await get({'x-fixture-auth':'no'})).status,404);
 assert.equal((await get({'x-fixture-binding':'formal'})).status,404);
 assert.equal((await get({'x-fixture-binding':'teacher'})).status,404);
 assert.equal((await post('bad',0,{'origin':'https://other.invalid'})).status,403);
 assert.equal((await post('bad',0,{}, {worldMs:year})).status,400);
 assert.equal((await post('bad',0,{}, {proof:{approved:true}})).status,400);
 assert.equal((await post('bad',0,{}, {op:'fast-forward'})).status,400);
 assert.equal(await count('pop_lifecycle_clock_requests'),0);assert.equal(await count('pop_lifecycle_events'),0);
 const initial=okay(await get());assert.equal(initial.state,'ready');assert.equal(initial.revision,0);assert.equal(initial.ledgerRevision,0);
 // Request dies immediately after actual native claim. No generated age or
 // event has yet run, but the protected discrete clock and request survive.
 const interrupted=await call('/fixture-stop-after-claim');assert.equal(interrupted.status,200,JSON.stringify(interrupted.body));assert.ok(interrupted.body.ok,JSON.stringify(interrupted.body));
 assert.equal(interrupted.body.state,'pending');assert.equal(await count('pop_lifecycle_clock_requests'),1);assert.equal(await count('pop_lifecycle_events'),0);
 const refresh=okay(await get());assert.equal(refresh.state,'pending');assert.equal(refresh.pending.requestId,'stage-one');assert.equal(refresh.pending.applied,0);assert.equal(refresh.worldMs,year);
 assert.equal((await post('different',0)).body.reason,'another-request-pending');
 assert.equal((await post('stage-one',1)).body.reason,'request-id-conflict');
 const first=okay(await post('stage-one',0));assert.equal(first.state,'complete');assert.equal(first.revision,1);assert.equal(first.ledgerRevision,2);
 assert.equal(first.summary.counts.minor,0);assert.equal(first.summary.counts.otherInactive,2);assert.equal(first.summary.formalWorkersChanged,0);
 assert.equal(await count('pop_lifecycle_events'),2);
 const replay=okay(await post('stage-one',0));assert.equal(replay.replay,true);assert.equal(replay.revision,1);assert.equal(await count('pop_lifecycle_events'),2);
 // Second schedule step spans three actual events. The bounded request
 // advances two, returns explicit pending, then a new Worker request resumes.
 const partial=okay(await post('stage-two',1));assert.equal(partial.state,'pending');assert.equal(partial.applied,2);assert.equal(partial.ledgerRevision,4);
 const refresh2=okay(await get());assert.equal(refresh2.pending.requestId,'stage-two');assert.equal(refresh2.pending.applied,2);
 assert.equal(refresh2.worldMs,year);assert.equal((await post('stage-three',1)).body.reason,'another-request-pending');
 const second=okay(await post('stage-two',1));assert.equal(second.state,'complete');assert.equal(second.revision,2);assert.equal(second.ledgerRevision,5);
 assert.equal(second.summary.counts.unemployed,1);assert.equal(second.summary.counts.retired,1);
 assert.equal((await post('stage-one',0)).body.replay,true);assert.equal(await count('pop_lifecycle_events'),5);
 // Native clock finalization response lost after third 3-statement batch:
 // claim, lifecycle enqueue, then clock receipt and head. Recovery returns
 // exact already-committed result; no fourth schedule step is admitted.
 const last=okay(await post('stage-three',2,{'x-fixture-drop-after-three-statement-batch':'3'}));
 assert.equal(last.replay,true);assert.equal(last.revision,3);assert.equal(last.ledgerRevision,7);assert.equal(last.worldMs,2*year);
 const finished=okay(await get());assert.equal(finished.state,'finished');assert.equal(finished.revision,3);assert.equal(finished.ledgerRevision,7);assert.equal(finished.worldMs,2*year);
 assert.equal(finished.summary.population,25000000);assert.equal(finished.summary.cities,63);assert.equal(finished.summary.districts,296);
 assert.equal(finished.summary.formalWorkersChanged,0);assert.equal(finished.summary.unknownChanged,0);
 assert.equal((await post('extra',3)).body.reason,'approved-schedule-complete');
 assert.equal((await post('stage-three',2)).body.replay,true);
 assert.equal(await count('pop_lifecycle_clock_requests'),3);assert.equal(await count('pop_lifecycle_events'),7);
 assert.equal(await count('pop_lifecycle_sources'),7);
 assert.equal((await formal.prepare('SELECT version FROM society_world').first()).version,3086);
 assert.equal((await teacher.prepare('SELECT revision FROM pop_pilot_duty_head').first()).revision,14);
 // Foreign view + marker spoof is still refused by the #486 schema fence.
 await life.prepare('CREATE VIEW unrelated_payroll AS SELECT 1 AS cents').run();
 assert.equal((await get()).status,404);assert.equal((await post('stage-three',2)).status,404);
 assert.equal(await count('pop_lifecycle_events'),7);
});


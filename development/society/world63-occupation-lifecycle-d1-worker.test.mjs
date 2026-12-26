import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,resolve,relative,posix} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const {Miniflare}=process.env.MINIFLARE_PACKAGE?await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href):await import('miniflare');
const root=fileURLToPath(new URL('../../',import.meta.url)),entry='development/society/world63-occupation-lifecycle-d1.mjs';
const schema=readFileSync(resolve(root,'development/society/world63-occupation-lifecycle-d1.sql'),'utf8').split(/^-- statement\s*$/m).map(s=>s.trim()).filter(Boolean);
// Use exact checked-in ES modules and their real import graph, not a copied
// implementation or Node compatibility flag. National mode is supplied by
// the test harness before the dynamic import, as the packaged game selects it.
function graph(){
 const modules=Object.create(null),seen=new Set();
 function walk(key){
  if(seen.has(key))return;seen.add(key);
  if(!key.startsWith('development/')&&!key.startsWith('site/'))throw Error('invalid dependency '+key);
  const source=readFileSync(resolve(root,key.split(/[?#]/,1)[0]),'utf8');
  modules[key]={type:'esm',contents:source};
  const staticImports=/(?:\bimport\s+(?:[^'";]*?\bfrom\s*)?|\bexport\s+[^'";]*?\bfrom\s*)['"]([^'"]+)['"]/g;
  for(const m of source.matchAll(staticImports)){
   if(!m[1].startsWith('.'))throw Error('unexpected non-Worker import '+m[1]+' in '+key);
   walk(posix.normalize(posix.join(posix.dirname(key),m[1])));
  }
 }
 walk(entry);
 return modules;
}
const main=`globalThis.process={env:{CITY_NATIONAL:'1'}};
let runtime;
const year=365*86400000;
export default {async fetch(request,env){
 try{
 const M=runtime??=await import('./${entry}');
 const config={enabled:M.populationLifecycleD1Mode,pilotId:M.populationLifecycleD1PilotId,epoch:M.populationLifecycleD1Epoch};
 const stage=new URL(request.url).pathname;
 if(stage==='/init')return Response.json(await M.initializeD1PopulationBatchPilot(env.POP_LIFE,config,M.approvedPopulationLifecycleD1Bootstrap));
 const clock={scope:M.populationBatchClockScope,synthetic:true,formal:false,epochId:config.epoch,worldVersion:1,worldMs:year,motionMs:year,paused:false};
 const owner=await M.openD1PopulationBatchOwner(env.POP_LIFE,{...config,readAuthoritativeClock:()=>clock},M.approvedPopulationLifecycleD1Owner);
 if(!owner)return Response.json({ok:false,reason:'worker-owner-unavailable'},{status:503});
 const p=M.approvedPopulationLifecycleD1Owner;
 if(stage==='/queue')return Response.json(await owner.enqueue({scope:M.populationBatchScope,epoch:config.epoch,batchId:'worker-annual',expectedRevision:0,
  events:['pilot-student','pilot-older'].map(cohortId=>({cohortId,action:'age',dueWorldMs:year,sourceRef:'worker:'+cohortId,proof:{}}))},p));
 if(stage==='/step')return Response.json(await owner.advance('worker-annual',0,2,p));
 if(stage==='/read')return Response.json(await owner.read(p));
 return new Response('fixture only',{status:404});
 }catch(e){return Response.json({ok:false,reason:String(e.stack)},{status:500})}
}};`;
test('same Worker-safe owner actually executes inside Workerd, with native D1 binding and no nodejs_compat',async t=>{
 const modules=graph();assert.ok(Object.keys(modules).length>=10);
 modules['offline.mjs']={type:'esm',contents:main};
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[{config:{
  name:'native-worker-pop-lifecycle',compatibilityDate:'2025-04-01',manifest:{mainModule:'offline.mjs',modules},
  env:{POP_LIFE:{type:'d1',id:'33333333-3333-4333-8333-333333333339',dev:{remote:false}}}
 }}]});t.after(async()=>mf.dispose());
 const d=await mf.getD1Database('POP_LIFE');await d.batch(schema.map(s=>d.prepare(s)));
 const call=async route=>{const response=await mf.dispatchFetch('http://pop-fixture.invalid'+route),body=await response.json();assert.equal(response.status,200,JSON.stringify(body));assert.ok(body.ok,JSON.stringify(body));return body;};
 const initial=await call('/init');assert.equal(initial.summary.population,25000000);
 const q=await call('/queue');assert.equal(q.applied,0);
 const r=await call('/step');assert.equal(r.applied,2);assert.equal(r.state,'complete');assert.equal(r.summary.population,25000000);assert.equal(r.summary.formalWorkersChanged,0);
 assert.deepEqual(r.results.map(x=>[x.ageAfter,x.to]),[[18,'otherInactive'],[65,'otherInactive']]);
 const read=await call('/read');assert.equal(read.revision,2);assert.equal(read.summary,undefined);
 const replay=await call('/step');assert.equal(replay.replay,true);assert.equal(replay.applied,2);
 assert.equal((await d.prepare('SELECT count(*) n FROM pop_lifecycle_events').first()).n,2);
});


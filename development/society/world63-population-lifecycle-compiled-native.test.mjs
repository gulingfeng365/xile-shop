import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {prepareD1PopulationBatchSeed,approvedPopulationLifecycleD1Bootstrap} from './world63-occupation-lifecycle-d1.mjs';
import {preparePopulationLifecycleClockSeed,approvedPopulationLifecycleClockBootstrap} from './world63-occupation-lifecycle-clock.mjs';
const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href);
const l=await prepareD1PopulationBatchSeed(approvedPopulationLifecycleD1Bootstrap), c=await preparePopulationLifecycleClockSeed(approvedPopulationLifecycleClockBootstrap);
assert.equal(l.seedHash,'dc4974be80a8df6c1b053599e8e27aeeaee3cd9e374101fb286716f273ab2e2b');
assert.equal(c.scheduleHash,'172cae0b18af739a1bc95884dc5e52f44b5370fae61c91745fef1a2c66d45c1c');
const seed={pilotId:l.pilotId,epoch:l.epoch,clockMode:c.mode,schemaOrder:['world63-occupation-lifecycle-d1.sql','world63-occupation-lifecycle-clock.sql'].map(path=>({statements:readFileSync(new URL('./'+path,import.meta.url),'utf8').split(/^-- statement\s*$/m).map(s=>s.trim()).filter(Boolean)})),seedBatches:[l,c]};
const module=readFileSync(process.env.LIFECYCLE_RUNTIME,'utf8'),sha=x=>createHash('sha256').update(x).digest('hex');
test('exact compiled lifecycle module native D1, protected principal and aliases, fixed stage receipts', {timeout:180000},async t=>{
 assert.equal(sha(module),'c74c373a3909955635659e242eb1e3794d31e7b5c725e42ee78a0c1c8fdfb035');
 const db=n=>({type:'d1',id:'55555555-5555-4555-8555-55555555555'+n,dev:{remote:false}}),txt=value=>({type:'text',value});
 const bindings={POP_LIFECYCLE_DB:db(1),XILE_DB:db(2),POP_PILOT_DB:db(3),POP_CLINIC_PILOT_DB:db(4),POP_CLEANING_PILOT_DB:db(5),POP_MARKET_PILOT_DB:db(6),WORLD63_POP_LIFECYCLE_ACTIVE:txt(seed.clockMode),WORLD63_POP_LIFECYCLE_ID:txt(seed.pilotId),WORLD63_POP_LIFECYCLE_EPOCH:txt(seed.epoch),WORLD63_POP_LIFECYCLE_UID:txt('qa')};
 const modules={'native.mjs':{type:'esm',contents:'import {fetchWorld63PopulationLifecyclePilot as f} from "./pop-lifecycle-pilot-runtime.mjs";export default{fetch(r,e){const a=r.headers.get("x-fixture-alias");return f(r,a?{...e,POP_LIFECYCLE_DB:e[a]}:e,()=>r.headers.get("x-fixture-principal"))}}'},'pop-lifecycle-pilot-runtime.mjs':{type:'esm',contents:module}};
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[{config:{name:'actual-compiled-lifecycle',compatibilityDate:'2025-04-01',manifest:{mainModule:'native.mjs',modules},env:bindings}}]});t.after(()=>mf.dispose());
 const life=await mf.getD1Database('POP_LIFECYCLE_DB'),canaries=await Promise.all(['XILE_DB','POP_PILOT_DB','POP_CLINIC_PILOT_DB','POP_CLEANING_PILOT_DB','POP_MARKET_PILOT_DB'].map(n=>mf.getD1Database(n)));
 for(const c of canaries)await c.batch([c.prepare('CREATE TABLE canary(n INTEGER)'),c.prepare('INSERT INTO canary VALUES(475)')]);
 for(const p of seed.schemaOrder)await life.batch(p.statements.map(s=>life.prepare(typeof s==='string'?s:s.sql)));
 for(const p of seed.seedBatches)await life.batch(p.statements.map(s=>life.prepare(s.sql).bind(...s.args)));
 const origin='https://compiled-lifecycle.invalid',path='/api/world63/occupation-lifecycle-pilot',request=(uid,body=null,extra={})=>mf.dispatchFetch(origin+path,{method:body?'POST':'GET',headers:{'X-Xile-Map-Mode':'national-63',...(uid?{'x-fixture-principal':uid}:{}),...(body?{'Content-Type':'application/json',origin}:{}),...extra},...(body?{body:JSON.stringify(body)}:{})});
 for(const name of ['XILE_DB','POP_PILOT_DB','POP_CLINIC_PILOT_DB','POP_CLEANING_PILOT_DB','POP_MARKET_PILOT_DB'])assert.equal((await request('qa',null,{'x-fixture-alias':name})).status,404);
 assert.equal((await request('ordinary')).status,404);assert.equal((await request(null)).status,404);
 assert.equal((await request('qa',null,{'X-Xile-Map-Mode':'local'})).status,403);
 let r=await request('qa');assert.equal(r.status,200);let v=await r.json();assert.equal(v.revision,0);assert.equal(v.summary.population,25000000);
 for(let i=0;i<3;i++){
   const b={op:'advance',requestId:'compiled-stage-'+i,expectedRevision:i};
   for(let j=0;j<3;j++){r=await request('qa',b);assert.equal(r.status,200);v=await (await request('qa')).json();if(v.revision===i+1)break}
   assert.equal(v.revision,i+1);await request('qa',b);const confirmed=await (await request('qa')).json();assert.equal(confirmed.revision,i+1);assert.equal(confirmed.summary.population,25000000);
 }
 assert.equal(v.state,'finished');assert.equal(v.ledgerRevision,7);
 for(const c of canaries)assert.equal((await c.prepare('SELECT n FROM canary').first()).n,475);
 console.log(JSON.stringify({compiledHash:sha(module),steps:v.revision,events:v.ledgerRevision,cohorts:v.cohorts.map(x=>[x.age,x.status,x.schooling]),population:v.summary.population,formalsUntouched:true}));
});

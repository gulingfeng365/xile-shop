// Actual Worker module, actual isolated D1 + R2, only the clock publisher
// and the invocation are fixtures. The deployed entry has no fetch route.
import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {shiftMs} from '../../site/city2d-jobs.js';
import {lifeNamespace} from './world63-national-life-report.mjs';
const dir=process.env.NATIONAL_LIFE_BUILD;
test('the gated batch resumes a real 296-district day from the committed clock and never writes the formal database',
 {skip:!dir||!process.env.MINIFLARE_PACKAGE},async t=>{
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_PACKAGE));
 const read=name=>readFileSync(join(dir,name));
 const {root}=JSON.parse(read('manifest.json')),catalogue=read('catalogue.json'),{rows}=JSON.parse(catalogue);
 const epochId='national-initial-world.formal.v2',epochAt=Date.UTC(2025,5,2)-28800000;
 const day=86400000,head=epochAt+day;
 let time=head+200,revision=3,paused=false,calls=0;
 const entry=`import owner,{runNationalLifeBatch,nationalLifeBatchAuthority as permit} from './national-life.mjs';
 export default {async fetch(req,bindings){
  const env={...bindings};
  const op=new URL(req.url).pathname.slice(1);
  if('fetch' in owner)throw Error('unexpected HTTP entry');
  if(op==='off')delete env.WORLD63_NATIONAL_LIFE_PROGRESS;
  if(op==='disabled')delete env.WORLD63_NATIONAL_LIFE_SCHEDULED;
  if(op==='swap'){
   const original=env.WORLD63_NATIONAL_LIFE_INPUTS;
   env.WORLD63_NATIONAL_LIFE_INPUTS={get:async key=>{
    const result=await original.get(key);
    if(key.includes('/districts/'))env.WORLD63_NATIONAL_LIFE_PROGRESS='off';
    return result;
   }};
  }
  if(op==='handler'){
   await owner.scheduled({scheduledTime:1},env);
   return Response.json({invoked:true});
  }
  return Response.json(await runNationalLifeBatch(env,op==='unsigned'?null:permit));
 }};`;
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
  r2Buckets:['WORLD63_NATIONAL_LIFE_INPUTS','WORLD63_NATIONAL_LIFE_ARCHIVE'],d1Databases:['XILE_DB'],
  bindings:{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
   WORLD63_NATIONAL_LIFE_PROGRESS:'owner-approved-model-day-v1',WORLD63_NATIONAL_LIFE_SCHEDULED:'owner-approved-model-batches-v1',
   WORLD63_NATIONAL_LIFE_SOURCE:root},
  serviceBindings:{WORLD_CLOCK:request=>{
   assert.equal(request.url,'https://xn--fjqs1p.shop/api/world/clock');
   assert.equal(request.method,'GET');
   calls++;
   return Response.json({protocol:'world63-dual-phase-v1',worldMs:time,motionMs:time,
    revision,paused,rate:paused?0:50});
  }},
  modulesRoot:dir,modules:[{type:'ESModule',path:join(dir,'fixture.mjs'),contents:entry},
   {type:'ESModule',path:join(dir,'national-life.mjs'),contents:read('national-life.mjs').toString()}]});
 t.after(()=>mf.dispose());
 const request=async op=>{
  const res=await mf.dispatchFetch('https://batch.invalid/'+op),text=await res.text();
  assert.equal(res.status,200,text.slice(0,400));
  return JSON.parse(text);
 };
 const db=await mf.getD1Database('XILE_DB'),inputs=await mf.getR2Bucket('WORLD63_NATIONAL_LIFE_INPUTS');
 const archive=await mf.getR2Bucket('WORLD63_NATIONAL_LIFE_ARCHIVE');
 const prefix=lifeNamespace({epochId,epochAt},root),source='national-life-inputs/'+root+'/';
 const position=async()=>await (await archive.get(prefix+'progress'))?.json();
 await db.prepare('CREATE TABLE society_world(singleton PRIMARY KEY,version,body)').run();
 await db.prepare('CREATE TABLE society_receipts(actor,request_id,command,delta,version,world_ms)').run();
 await db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('',epochId,'initial-national-world',0,2,epochAt).run();
 const setWorld=ms=>db.prepare('INSERT OR REPLACE INTO society_world VALUES(1,?,?)')
  .bind(9,JSON.stringify({format:2,now:ms,tick:Math.floor(ms/shiftMs)})).run();
 await setWorld(head-1);
 const readOnly=async()=>{
  const world=await db.prepare('SELECT * FROM society_world').all(),receipts=await db.prepare('SELECT * FROM society_receipts').all();
  return [world.results,receipts.results];
 };
 for(const op of ['unsigned','off','disabled'])assert.equal((await request(op)).code,'disabled');
 assert.equal(calls,0);
 await inputs.put(source+'catalogue.json','{}');
 assert.equal((await request('batch')).code,'invalid-catalogue');
 await inputs.put(source+'catalogue.json',catalogue);
 const early=await request('batch');
 assert.equal(early.code,'current',JSON.stringify(early));
 assert.equal(early.completed,0);
 assert.equal(await position(),undefined);
 await setWorld(head);
 const before=await readOnly();
 paused=true;
 assert.equal((await request('batch')).code,'clock-unavailable');
 paused=false;time=head+300001;
 assert.equal((await request('batch')).code,'clock-unavailable');
 time=head+200;
 assert.equal((await request('batch')).code,'unconfirmed-progress'); // missing first row
 const upload=async r=>{
  const path='districts/'+r.district+'.json';
  await inputs.put(source+path,read(path));
 };
 await upload(rows[0]);
 assert.equal((await request('swap')).ok,false);
 assert.equal(await position(),undefined);
 // One good source followed by a wrong one. Only the first district commits.
 await inputs.put(source+'districts/'+rows[1].district+'.json',read('districts/'+rows[0].district+'.json'));
 assert.equal((await request('batch')).code,'unconfirmed-progress');
 assert.equal((await position()).offset,1);
 assert.equal(await archive.get(prefix+'reports/1'),null);
 for(let i=1;i<rows.length;i+=5)await Promise.all(rows.slice(i,i+5).map(upload));
 assert.equal((await request('handler')).invoked,true);
 let offset=(await position()).offset;
 assert.ok(offset>1&&offset<=13);
 paused=true;revision++;
 assert.equal((await request('batch')).code,'clock-unavailable');
 assert.equal((await position()).offset,offset);
 paused=false;revision++;
 let turns=1;
 while(offset<296){
  const next=await request('batch');
  assert.equal(next.code,'district-settled',JSON.stringify(next));
  assert.ok(next.steps>0&&next.steps<=12&&next.offset===offset+next.steps);
  assert.equal(next.residents,rows.slice(offset,next.offset).reduce((sum,x)=>sum+x.population,0));
  offset=next.offset;
  assert.equal((await position()).offset,offset);
  assert.ok(++turns<=296);
 }
 assert.equal(await archive.get(prefix+'reports/1'),null);
 const closed=await request('batch');
 assert.equal(closed.code,'national-day-closed');
 const saved=await position(),report=await (await archive.get(prefix+'reports/1')).json();
 assert.equal(saved.day,2);assert.equal(saved.offset,0);
 assert.equal(report.totals.population,25000000);
 assert.equal(report.totals.employedNow,11791445);
 assert.equal(report.totals.households,13227834);
 assert.equal(report.rows.length,296);
 assert.equal((await request('batch')).code,'current');
 assert.deepEqual(await position(),saved);
 assert.deepEqual(await readOnly(),before);
 const ref=process.env.NATIONAL_LIFE_REFERENCE;
 if(ref){
  const dayOne=readFileSync(ref,'utf8').trim().split('\n').map(r=>JSON.parse(r)).find(r=>r.day===1);
  for(const [k,v] of Object.entries(report.totals))assert.equal(v,dayOne[k],k);
 }
 t.diagnostic(JSON.stringify({turns,calls,residents:report.totals.population,worked:report.totals.worked,
  signedClock:false,isolated:true,formalWrites:0}));
});

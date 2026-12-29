import test from 'node:test';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {readFileSync} from 'node:fs';
import {stableFormalSceneSchedule} from './world63-formal-scene-elapsed-schedule.mjs';
const epochId='national-initial-world.formal.v2',epochAt=1802479753842,anchor=788889600000,day=86400000;
const content=f=>readFileSync(new URL(f,import.meta.url),'utf8');
test('actual Workerd scene selection and plan do not change when display calendar changes or disappears',async t=>{
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href);
 const entry=`import {stableFormalSceneSchedule} from './schedule.mjs';
 import {createAppendSceneReadRuntime} from './append.mjs';
 import {projectWorldCalendar} from './calendar.mjs';
 const rt=createAppendSceneReadRuntime(async()=>({}));
 export default {async fetch(r,env){
 const u=new URL(r.url),s=await env.DB.prepare("SELECT * FROM fixture_head WHERE id=1").first(),extra=Number(u.searchParams.get('elapsed')||0),worldMs=s.world_ms+extra;
 const label=u.searchParams.get('label'),anchor=label==='later'?Date.UTC(2004,11,31,16):label==='rollback-hour'?Date.UTC(1984,11,31,4):788889600000;
 const calendar=label==='none'?null:projectWorldCalendar(worldMs,{version:1,revision:label||'baseline',anchorWorldMs:s.epoch_at,anchorDisplayMs:anchor});
 const fixed=stableFormalSceneSchedule({epochId:s.epoch_id,epochAt:s.epoch_at,worldMs});
 const scope={epochId:s.epoch_id,epochAt:s.epoch_at,worldMs,topologyRevision:1,scheduleOffsetMs:fixed.scheduleOffsetMs},oldScope={...scope,scheduleOffsetMs:calendar?calendar.displayInstantMs-worldMs:0};
 const origin={tileKey:'tile',anchorKey:'anchor',index:0,count:1,district:'district'},shard={total:100003},ordinalAt=(x,i)=>i+1;
 const identity={registeredCid:'fixture-cid'},geo={poly:{},candidates:()=>[{tileKey:'tile',position:[0,0],use:'residential'},{tileKey:'other',position:[100,0],use:'civic',candidateVenue:'one',name:'fixture'},{tileKey:'other2',position:[60,0],use:'retail',candidateVenue:'two',name:'fixture2'}],distance:(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),route:(m,p,a,b)=>({total:100,pts:[a,b]}),pace:x=>x};
 return Response.json({calendar,fixed,oldOrdinals:rt.publicOrdinals(shard,origin,oldScope,ordinalAt),ordinals:rt.publicOrdinals(shard,origin,scope,ordinalAt),oldPlan:rt.publicPlan({},origin,identity,oldScope,geo),plan:rt.publicPlan({},origin,identity,scope,geo),worldMs,processedWorldMs:s.processed_ms,paused:!!s.paused,worldVersion:s.version});
 }}`;
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:[
 {type:'ESModule',path:'entry.mjs',contents:entry},
 {type:'ESModule',path:'schedule.mjs',contents:content('./world63-formal-scene-elapsed-schedule.mjs')},
 {type:'ESModule',path:'append.mjs',contents:content('./pop-formal-append-scene-runtime.mjs')},
 {type:'ESModule',path:'calendar.mjs',contents:content('./world-calendar-projection.mjs')}
 ],d1Databases:{DB:'fixture'}});
 try{
 const db=await mf.getD1Database('DB');await db.prepare('CREATE TABLE fixture_head(id INTEGER PRIMARY KEY, epoch_id TEXT, epoch_at INTEGER, world_ms INTEGER, processed_ms INTEGER, paused INTEGER, version INTEGER)').run();
 const raw=epochAt+26*day+10*3600000;await db.prepare('INSERT INTO fixture_head VALUES(1,?,?,?,?,1,7)').bind(epochId,epochAt,raw,raw-500).run();
 const read=async query=>{const res=await mf.dispatchFetch('http://fixture.local/?'+query);assert.equal(res.status,200);return res.json()};
 const baseline=await read('label=baseline'),later=await read('label=later'),rollback=await read('label=rollback-hour'),none=await read('label=none');
 assert.equal(baseline.calendar.localIso.slice(0,10),'1995-01-27');assert.equal(later.calendar.localIso.slice(0,10),'2005-01-27');
 assert.notDeepEqual(later.oldOrdinals,baseline.oldOrdinals);assert.notDeepEqual(rollback.oldPlan,baseline.oldPlan);
 assert.ok(baseline.plan);assert.deepEqual(baseline.ordinals,baseline.oldOrdinals);assert.deepEqual(baseline.plan,baseline.oldPlan);
 for(const v of [later,rollback,none]){
  assert.deepEqual(v.fixed,baseline.fixed);assert.deepEqual(v.ordinals,baseline.ordinals);assert.deepEqual(v.plan,baseline.plan);
  assert.equal(v.worldMs,raw);assert.equal(v.processedWorldMs,raw-500);assert.equal(v.worldVersion,7);assert.equal(v.paused,true);
 }
 const next=await read('label=later&elapsed='+day);assert.equal(next.fixed.elapsedWorldMs-baseline.fixed.elapsedWorldMs,day);assert.equal(next.fixed.scheduleDay,baseline.fixed.scheduleDay+1);assert.notDeepEqual(next.ordinals,baseline.ordinals);
 assert.equal((await db.prepare('SELECT COUNT(*) n FROM fixture_head WHERE world_ms=? AND processed_ms=? AND version=7').bind(raw,raw-500).first()).n,1);
 t.diagnostic(JSON.stringify({actualWorkerd:true,originalAppendRuntime:true,oldCalendarRebaseChangedIdentity:true,oldHourRebaseChangedPlan:true,stableCalendarRebase:true,unchangedBaseline:true,unchangedRawAndProcessedCursor:true,pausedStable:true,actualElapsedDayAdvancesSelection:true,productionWrites:0}));
 }finally{await mf.dispose()}
});
test('stable schedule never admits a rewind or invalid epoch; other legitimate epochs retain raw convention',()=>{
 const base=stableFormalSceneSchedule({epochId,epochAt,worldMs:epochAt});
 assert.equal(base.scheduleWorldMs,anchor);assert.equal(base.scheduleLocalMs,0);assert.equal(base.elapsedWorldMs,0);
 assert.equal(stableFormalSceneSchedule({epochId,epochAt,worldMs:epochAt-1}),null);
 assert.equal(stableFormalSceneSchedule({epochId:'wrong',epochAt,worldMs:epochAt}),null);
 assert.equal(stableFormalSceneSchedule({epochId,epochAt,worldMs:Number.MAX_SAFE_INTEGER}),null);
 const legacy=stableFormalSceneSchedule({epochId,epochAt:1700000000000,worldMs:1700000100000});assert.equal(legacy.scheduleOffsetMs,0);
});

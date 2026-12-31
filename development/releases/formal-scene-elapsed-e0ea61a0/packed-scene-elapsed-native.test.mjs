import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,existsSync} from 'node:fs';import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';
const folder=new URL('.',import.meta.url),source=process.env.SOURCE_ROOT?pathToFileURL(process.env.SOURCE_ROOT+'/'):new URL('../../society/',folder);
const epochId='national-initial-world.formal.v2',epochAt=1802479753842,version=7,uid='scene-exact-synthetic-viewer',cid='scene-exact-synthetic-cid',day=86400000,raw=epochAt+26*day+10*3600000;
const read=f=>readFileSync(new URL(f,source),'utf8'),sha=s=>createHash('sha256').update(s).digest('hex');
const packedPath=new URL('pop-formal-local-scene-runtime.mjs',folder),packed=existsSync(packedPath)?readFileSync(packedPath,'utf8'):Buffer.concat([1,2,3,4,5].map(i=>Buffer.from(readFileSync(new URL('scene-runtime.part'+String(i).padStart(2,'0')+'.b64',folder),'utf8'),'base64'))).toString('utf8');
assert.equal(sha(packed),'7712badf5e19292d557bbd919dbb35d7618cf97a837f88335cc2feba46219b5f');
const oldA=" const offsetOf=a=>a.clock.calendar?a.clock.calendar.displayInstantMs-a.clock.worldMs:0;\n";
const oldB="  if(offsetOf(latest)!==offsetOf(o))return {code:'schedule-clock-changed'};\n";
const oldC="const scheduleOffsetMs=o.clock.calendar?o.clock.calendar.displayInstantMs-o.clock.worldMs:0;if(!Number.isSafeInteger(scheduleOffsetMs)||!Number.isSafeInteger(first.clock.worldMs+scheduleOffsetMs)||first.clock.worldMs+scheduleOffsetMs<0)return n2('schedule-clock-unavailable');";
const newC="const schedule=__g16StableSceneSchedule({epochId:row.epochId,epochAt:row.epochAt,worldMs:first.clock.worldMs});if(!schedule)return n2('schedule-clock-unavailable');const {scheduleOffsetMs}=schedule;";
const preludeEnd=packed.indexOf('\n})();\n');assert.ok(preludeEnd>0);
const old=packed.slice(preludeEnd+'\n})();\n'.length).replace(" const readViewport=async base=>",oldA+" const readViewport=async base=>").replace("  current=latest;\n }return {code:'presence-clock-ahead'}};",oldB+"  current=latest;\n }return {code:'presence-clock-ahead'}};").replace(newC,oldC);
assert.equal(sha(old),'ffe6f9765828f7090b7cbbe890af758e189f6557fe13e617f84ae77bc7b053e7');
// Test-only export appended after byte verification. Both actual feed functions are unmodified.
const probe=`\nexport async function fixtureProbe(epochId,epochAt,uid,worldMs){
 const q={epochId,epochAt,worksType:"object",developmentType:"object",works:"{}",development:"{}",fronts:"[]"},m=await j2(q,__g10StaticMotion.compiledStaticMapRevision),points=[];
 for(const w of x4.filter(x=>x.city===0).slice(0,28)){
 const base=[w.i*X+X/2,A4(w.j)+220];let chosen=null;
 for(const dx of [0,40,-40,80,-80,120,-120])for(const dy of [0,30,-30,60,-60,100,-100]){
 const p=[Math.round(base[0]+dx),Math.round(base[1]+dy)];if(!chosen&&!m4("street",p[0],p[1],m.map,true)&&o4(m.map.at(...p),...p)!=="road"&&u4(...p,0))chosen=p;
 }if(chosen)points.push(chosen)}
 return {points,avatar:l5(uid,null,1,worldMs),staticRevision:__g10StaticMotion.compiledStaticMapRevision};
}\n`;
const entry=`import * as after from './after.mjs';import * as before from './before.mjs';
import {createAppendSceneReadRuntime} from './append.mjs';
const append=createAppendSceneReadRuntime(async()=>({}));
export default {async fetch(r,env){const p=new URL(r.url),c=await env.XILE_DB.prepare("SELECT version,json_extract(body,'$.now') AS raw FROM society_world WHERE singleton=1").first();
const epochId="national-initial-world.formal.v2",epochAt=1802479753842,uid="scene-exact-synthetic-viewer";
if(p.pathname==='/fixture/probe')return Response.json(await after.fixtureProbe(epochId,epochAt,uid,c.raw));
const label=p.searchParams.get('label'),isOld=p.searchParams.get('old')==='1',paused=p.searchParams.get('paused')==='1',display=label==='later'?Date.UTC(2004,11,31,16)+(c.raw-epochAt):label==='hour'?Date.UTC(1984,11,31,4)+(c.raw-epochAt):788889600000+(c.raw-epochAt);
const calendar=label==='none'?undefined:{revision:label||"baseline",displayInstantMs:display,localIso:new Date(display+28800000).toISOString().slice(0,-1)+"+08:00"};
const authority={ok:true,uid,world:{version:c.version,processedMs:c.raw},clock:{worldMs:c.raw,paused,calendar}};
return (isOld?before:after).readAuthorizedFormalLocalScene(env,uid,authority,new URL("https://fixture.invalid/api/world/world63/society?feed=formal-local-scene"),append);
}}`;
test('exact archived candidate and original current module exercise actual map scene and immutable clock labels on native Workerd D1',{timeout:240000},async t=>{
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href);
 const {generatedAdmissionAuthority:A,describeGeneratedAdmissionApproval,activateGeneratedAdmission}=await import(new URL('world63-pop-formal-generated-admission.mjs',source));
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:[{type:'ESModule',path:'entry.mjs',contents:entry},{type:'ESModule',path:'after.mjs',contents:packed+probe},{type:'ESModule',path:'before.mjs',contents:old},{type:'ESModule',path:'append.mjs',contents:read('pop-formal-append-scene-runtime.mjs')}],d1Databases:{XILE_DB:'fixture'}});
 try{const db=await mf.getD1Database('XILE_DB'),P=(s,...a)=>db.prepare(s).bind(...a),run=(s,...a)=>P(s,...a).run(),get=(s,...a)=>P(s,...a).first();
 const fixtures=['CREATE TABLE society_presence(actor TEXT PRIMARY KEY,alias TEXT,room TEXT,x INTEGER,y INTEGER,vehicle INTEGER,seen INTEGER)','CREATE TABLE society_outfits(actor TEXT PRIMARY KEY,detail TEXT)','CREATE TABLE freedom_event_archive(actor TEXT,sequence INTEGER,body TEXT)','CREATE TABLE users(id TEXT PRIMARY KEY)','CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER,frozen INTEGER)','CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)','CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER)','CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id))'];
 const schemas=['world63-pop-formal-durable-candidate.sql','world63-pop-formal-generated-admission-candidate.sql'].flatMap(f=>read(f).match(/CREATE TRIGGER [\s\S]*?\nEND;|CREATE (?:TABLE|INDEX|VIEW) [\s\S]*?;/g));
 await db.batch([...fixtures,...schemas].map(s=>P(s)));
 await run('INSERT INTO users VALUES(?)',uid);await run('INSERT INTO society_world VALUES(1,?,?)',version,JSON.stringify({format:2,now:raw,works:{},development:{}}));await run('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','',epochId,'initial-national-world',0,2,epochAt);await run('INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)',epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
 const q={epochId,epochAt,worldVersion:version,operatorUid:uid,approvalId:'scene-exact-synthetic-600k'},p=await describeGeneratedAdmissionApproval(db,q,A);assert.equal(p?.generated,600000);
 await run('INSERT INTO society_pop_generated_approvals(epoch_id,epoch_at,approval_id,operator_uid,world_version,plan_json,plan_hash,collision_sweep_sha) VALUES(?,?,?,?,?,?,?,?)',epochId,epochAt,q.approvalId,uid,version,p.planJson,p.planHash,'a'.repeat(64));assert.equal((await activateGeneratedAdmission(db,{...q,planHash:p.planHash},A)).ok,true);
 await run('INSERT INTO society_entities VALUES(?,?,?,?)','people',uid,1,JSON.stringify({cid,generation:1,avatar:null}));
 const probeRes=await mf.dispatchFetch('http://fixture.local/fixture/probe');assert.equal(probeRes.status,200);const geometry=await probeRes.json();assert.ok(geometry.points.length);
 await run('INSERT INTO society_outfits VALUES(?,?)',uid,JSON.stringify({avatar:geometry.avatar,onlineSince:raw}));
 const at=point=>run("INSERT INTO society_presence VALUES(?,'fixture','street',?,?,0,?) ON CONFLICT(actor) DO UPDATE SET x=excluded.x,y=excluded.y,seen=excluded.seen",uid,...point,Date.now());
 const readScene=async(query,point)=>{await at(point);const res=await mf.dispatchFetch('http://fixture.local/fixture/scene?'+query);const v=await res.json();assert.equal(res.status,200,JSON.stringify(v));return v};
 let best;for(const point of geometry.points){const v=await readScene('label=baseline',point);if(v.available&&v.modelPlans.length){best={point,v};break}}
 assert.ok(best,'candidate current packed geometry has visible admitted plans');
 const norm=v=>v.modelPlans.map(({sceneRevision,...p})=>p),oldBase=await readScene('old=1&label=baseline',best.point),oldRebase=await readScene('old=1&label=later',best.point);assert.equal(oldBase.available,true);assert.equal(oldRebase.available,true);
 assert.deepEqual(norm(oldBase),norm(best.v));assert.notEqual(oldRebase.scope.scheduleOffsetMs,oldBase.scope.scheduleOffsetMs);
 for(const label of ['later','hour','none']){const v=await readScene('label='+label,best.point);assert.equal(v.available,true,JSON.stringify(v));assert.equal(v.scope.worldMs,raw);assert.equal(v.scope.scheduleOffsetMs,best.v.scope.scheduleOffsetMs);assert.deepEqual(norm(v),norm(best.v));assert.equal(v.writes,0);assert.ok(v.modelPlans.every(p=>!Object.hasOwn(p,'modelHouseholdReference')))}
 const paused=await readScene('paused=1&label=later',best.point);assert.equal(paused.available,false);assert.equal(paused.reason,'clock-paused');
 assert.equal((await get('SELECT COUNT(*) n FROM society_pop_members')).n,0);assert.equal((await get('SELECT COUNT(*) n FROM society_receipts')).n,1);assert.equal((await get('SELECT json_extract(body,\'$.now\') n FROM society_world')).n,raw);
 t.diagnostic(JSON.stringify({exactOld:sha(old),exactCandidate:sha(packed),actualWorkerd:true,actualPackedMap:geometry.staticRevision,plans:best.v.modelPlans.length,originalBaseIdentical:true,oldRebaseChangedOffset:true,displayRebasePlansStable:true,pausedDenied:true,formalPopulationWrites:0,productionWrites:0}));
 }finally{await mf.dispose()}
});

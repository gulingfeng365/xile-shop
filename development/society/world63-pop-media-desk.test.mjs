import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {openMediaDesk,mediaEmployer,MEDIA_SCOPE as scope} from './world63-pop-media-desk.mjs';
import {pilotSceneMap,pilotScenePath,pilotSceneAdvance,stepMs} from './world63-occupation-pilot-scene.mjs';
import {address,cabinetVisit,resident} from '../../site/city2d-jobs.js';
import {width,originY} from '../../site/city2d-region.js';
const start=Date.UTC(2026,11,26,0,0),city=1,sector=11,firm=city*12+sector,room=address(city,sector).id+':1';
const map=pilotSceneMap();
function env(){
 const native=new DatabaseSync(':memory:');const db={prepare:q=>({bind:(...v)=>({first:async()=>native.prepare(q).get(...v)})})};
 native.exec("CREATE TABLE pop_pilot_meta(pilot_id,epoch,mode);CREATE TABLE pop_pilot_duty_head(epoch_id,world_version,scene_rev,world_ms,scope);");
 native.prepare('insert into pop_pilot_meta values(?,?,?)').run(scope.pilotId,scope.epoch,scope.mode);
 native.exec(readFileSync(new URL('world63-pop-media-desk.sql',import.meta.url),'utf8'));
 const h={epochId:scope.epoch,worldVersion:1,sceneRevision:1,worldMs:start,motionMs:0};
 native.prepare('insert into pop_pilot_duty_head values(?,?,?,?,?)').run(scope.epoch,1,1,start,'private-pop-duty-d1-v1');
 const update=()=>native.prepare('update pop_pilot_duty_head set world_ms=?,scene_rev=?').run(h.worldMs,h.sceneRevision);
 const roles=[0,1].map(i=>({index:firm*5+i,id:resident(firm,i).id,cid:'npc-pilot:news:'+i,generation:2,revision:1}));
 const positions=[null,null],checks=[null,null],stamp=()=>({epochId:h.epochId,worldVersion:1}),r=id=>roles.findIndex(x=>x.cid===id.cid);
 const readers={
  readHead:()=>({...h}),readIdentity:index=>({...stamp(),...roles.find(x=>x.index===index),ok:true,blocked:false}),
  readAssignment:id=>({...id,revision:4,identityRevision:1,confirmed:true,active:true,employerId:mediaEmployer,employerRevision:2,roleKey:'base:'+r(id),city,sector,shiftGroup:0}),
  readEmployer:()=>({...stamp(),id:mediaEmployer,revision:2,open:true,city,sector,roles:['base:0','base:1'],shifts:[{startMinute:480,durationMinutes:240}],site:{city,sector,plotId:address(city,sector).id,floor:1}}),
  readPresence:id=>({...id,source:'authoritative-scene',city,sampleWorldMs:h.worldMs,sceneRevision:h.sceneRevision,room:positions[r(id)]?.room??'street',position:positions[r(id)]?.position??[0,0]}),
  readAttendance:id=>({...id,source:'employer-attendance',active:true,employerId:mediaEmployer,employerRevision:2,assignmentRevision:4,shiftStart:start,checkedInAt:checks[r(id)]})};
 // Start inside the mapped door threshold and walk separately to adjacent actual desks.
 // This does not claim a home commute: door->desk is the portion exercised here.
 function walk(role){
  const a=address(city,sector),door=map.at(a.i*width,originY(a.j)).stops[a.id].slice(0,2);
  const segs=[pilotScenePath(map,'street',city,door,door),pilotScenePath(map,room,city,[420,490],[role?440:400,250])];
  assert(segs.every(Boolean));let v={city,phase:'street',room:'street',position:door,segments:segs,segment:0,cursor:0,crossedDoors:0,visitedRooms:['street'],seq:0,walked:0,waitMs:0};
  for(let i=0;i<30&&v.phase!=='arrived';i++){v=pilotSceneAdvance(map,v,positions.filter(Boolean),h);h.worldMs+=stepMs;h.motionMs+=stepMs;h.sceneRevision++;update()}
  assert.equal(v.phase,'arrived');assert.equal(v.crossedDoors,1);assert(v.walked>200);positions[role]=v;checks[role]=h.worldMs;
 }
 const open=()=>openMediaDesk({scope,db,map,readers,roleIndices:roles.map(x=>x.index)});
 const want=()=>{const x=cabinetVisit({firm,ticket:Math.floor(start/86400000)%10000+1},Math.floor(start/14400000));return x.options[x.index]};
 return {native,h,readers,roles,positions,checks,update,walk,open,want};
}
test('two walked arrivals, checked-in reporter -> static recorded source -> editor evidence -> private feed; repeat cannot duplicate',async()=>{
 const e=env(),desk=e.open();assert.equal((await desk.source()).ok,false);e.walk(0);
 assert.equal((await desk.file(e.want())).ok,false); const src=await desk.source();assert.equal(src.ok,true);assert.equal((await desk.source()).ok,true);assert.equal(src.options.length,3);assert.equal((await desk.file('arbitrary user news')).ok,false);
 const filed=await desk.file(e.want());assert.equal(filed.status,'filed');assert.equal(await desk.latest(),null);assert.equal((await desk.review()).ok,false);
 e.walk(1);const reviews=await Promise.all([desk.review(),desk.review()]);assert.equal(reviews.filter(x=>x.ok).length,1);assert.equal((await e.open().latest()).status,'published');assert.equal((await desk.file(e.want())).ok,false);assert.equal(reviews.find(x=>x.ok).payable,false);
 assert.equal(e.native.prepare('SELECT count(*) AS n FROM pop_media_sheet').get().n,1);assert.equal(e.native.prepare("SELECT count(*) AS n FROM sqlite_master WHERE name LIKE '%wallet%'").get().n,0);
});
test('independent editor rejects incorrectly indexed existing simulated tape; rejected copy is never public',async()=>{
 const e=env(),d=e.open();e.walk(0);const choices=(await d.source()).options;assert((await d.file(choices.find(x=>x!==e.want()))).ok);
 e.walk(1);assert.equal((await d.review()).status,'rejected');assert.equal(await d.latest(),null);
});
test('absent checkin, stale scene, formal table, wrong shift and duplicate actor fail closed',async()=>{
 const e=env(),d=e.open();e.walk(0);const orig=e.checks[0];e.checks[0]=null;assert(!(await d.file(e.want())).ok);e.checks[0]=orig;
 e.native.exec('update pop_pilot_duty_head set scene_rev=0');assert(!(await d.file(e.want())).ok);e.update();
 e.native.exec('create table users(id)');assert(!(await d.file(e.want())).ok);e.native.exec('drop table users');assert((await d.source()).ok);assert((await d.file(e.want())).ok);e.walk(1);
 e.roles[1].cid=e.roles[0].cid;assert(!(await d.review()).ok);e.roles[1].cid='npc-pilot:news:1';e.h.worldMs+=4*3600000;e.update();assert(!(await d.review()).ok);
});

if(process.env.MEDIA_BROWSER==='1')test('Chromium 360px / reporter, editor and reader panels share the actual isolated SQLite publication',async()=>{
 const {createRequire}=await import('node:module'),require=createRequire(import.meta.url),{chromium}=require('playwright');
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true});
 try{
 const e=env(),desk=e.open();e.walk(0);e.walk(1);
 const ctx=await browser.newContext({viewport:{width:360,height:740},isMobile:true,hasTouch:true});
 const code=readFileSync(new URL('world63-pop-media-panel.mjs',import.meta.url),'utf8');
 for(const role of ['reporter','editor','reader']){
  const p=await ctx.newPage();await p.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><main></main>');
  await p.exposeFunction('getLatest',()=>desk.latest());
  if(role==='reporter'){await p.exposeFunction('getSource',()=>desk.source());await p.exposeFunction('submitStory',c=>desk.file(c))}
  if(role==='editor')await p.exposeFunction('reviewStory',()=>desk.review());
  await p.evaluate(async({code,role})=>{const m=await import(URL.createObjectURL(new Blob([code],{type:'text/javascript'})));
   m.mountMediaDesk(document.querySelector('main'),{role,latest:getLatest,source:globalThis.getSource,file:globalThis.submitStory,review:globalThis.reviewStory});
  },{code,role});
  if(role==='reporter'){await p.getByRole('button',{name:'听取模拟录音'}).tap();await p.getByRole('button',{name:'归入'+e.want()}).tap();await p.getByText('模拟采访稿待核对',{exact:true}).waitFor()}
  if(role==='editor'){await p.getByRole('button',{name:'校验采访底稿'}).tap();await p.getByText('试点民情简报 · 模拟录音归档：'+e.want(),{exact:true}).waitFor()}
  if(role==='reader'){await p.getByRole('button',{name:'查看试点简报'}).tap();await p.getByText('试点民情简报 · 模拟录音归档：'+e.want(),{exact:true}).waitFor()}
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.close();
 }
 }finally{await browser.close()}
});

test('exact-path gateway uses separate server-role allowlist, origin and bounded commands; cannot choose actor or redirect DB',async()=>{
 const {mediaGateway,mediaPath}=await import('./world63-pop-media-gateway.mjs');
 const e=env();e.walk(0);e.walk(1);const db={prepare:s=>({bind:(...v)=>({first:async()=>e.native.prepare(s).get(...v)})})};
 let uid='r';const handler=mediaGateway({authorize:async()=>uid,owner:async()=>({map,readers:e.readers,roleIndices:e.roles.map(x=>x.index)})});
 const env0={WORLD63_POP_MEDIA_ACTIVE:scope.mode,WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled',POP_MEDIA_PILOT_DB:db,XILE_DB:{prepare(){}},WORLD63_POP_MEDIA_REPORTER_UID:'r',WORLD63_POP_MEDIA_EDITOR_UID:'e',WORLD63_POP_MEDIA_READER_UID:'v'};
 const post=(body,origin='https://test.invalid',v=env0)=>handler(new Request('https://test.invalid'+mediaPath,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)}),v);
 assert.equal((await post({action:'review'})).status,403);
 assert.equal((await post({action:'file',category:e.want(),cid:'fake'})).status,403);
 assert.equal((await post({action:'file',category:e.want()},'https://else.invalid')).status,403);
 assert.equal((await post({action:'file',category:'x'.repeat(300)})).status,413);
 assert.equal((await post({action:'file',category:e.want()},'https://test.invalid',{...env0,XILE_DB:db})).status,404);
 assert.equal((await post({action:'file',category:e.want()})).status,409);
 assert.equal((await post({action:'listen'})).status,200);
 assert.equal((await post({action:'file',category:e.want()})).status,200);
 uid='e';assert.equal((await post({action:'review'})).status,200);
 uid='v';const r=await handler(new Request('https://test.invalid'+mediaPath),env0);assert.equal(r.status,200);assert.equal((await r.json()).published.status,'published');
 assert.equal((await post({action:'review'})).status,403);
 uid='outside';assert.equal((await post({action:'review'})).status,404);
});

test('unified panel transport admits the server-projected role, translates choices, never sends roles or actors',async()=>{
 const {connectMediaPanel}=await import('./world63-pop-media-panel.mjs'),e=env();e.walk(0);e.walk(1);const desk=e.open();
 let role='reporter';const calls=[];
 async function fetcher(url,init){
  assert.equal(url,'/api/world/world63/pop-multi-service/media');assert.equal(init.credentials,'same-origin');assert.equal(init.headers['X-Xile-Map-Mode'],'national-63');
  const input=init.body?JSON.parse(init.body):null;calls.push(input);
  let view=input?(input.action==='listen'?await desk.source():input.action==='file'?await desk.file(input.choice):await desk.review()):{ok:true,formal:false,published:await desk.latest()};
  return Response.json({ok:true,formal:false,synthetic:true,profession:'media',role,view},{status:view.ok?200:409})
 }
 const reporter=await connectMediaPanel(fetcher);assert.equal(reporter.role,'reporter');assert.equal(reporter.review,undefined);
 assert.equal(await reporter.latest(),null);assert.ok((await reporter.source()).ok);assert.equal((await reporter.file(e.want())).status,'filed');assert.deepEqual(calls.at(-1),{action:'file',choice:e.want()});
 assert.equal(await reporter.latest(),null);role='editor';const editor=await connectMediaPanel(fetcher);assert.equal(editor.source,undefined);assert.equal((await editor.review()).status,'published');role='reader';const reader=await connectMediaPanel(fetcher);assert.equal(reader.review,undefined);assert.equal(reader.file,undefined);assert.equal((await reader.latest()).status,'published');
});

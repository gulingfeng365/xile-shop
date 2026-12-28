// Opt-in exact R862 original reader test. Original registered-role setup
// reused unchanged. All additional receipt shapes explicitly synthetic,
// seeded only in the existing local in-memory original schema, not issued by
// an original packed Worker or formal deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {F} from './xl-choice-01-original-transit-fixture.mjs';
import {createOriginalFormalActualReader,formalActualChoiceAuthority as A} from './xl-choice-01-formal-actual-evidence.mjs';
import {sessionActor} from '../society/world63-shared-confirmed-bus-seat.mjs';
import {world63VisualReturnScope} from '../society/world63-visual-return.mjs';
import {connections} from '../../site/city2d-hubs.js';
import {metro2SampleAtMotion} from '../../site/city2d-corridors.js';
async function exact(name,expected){
 const url=new URL('../society/'+name,import.meta.url),bytes=readFileSync(url),sha=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');assert.equal(sha,expected);
 return import(url);
}
const c=await exact('world63-actual-commute-evidence.mjs','281a890639c64597581796d53efa7f4737fbcccc'),m=await exact('world63-metro2-actual-evidence.mjs','02157e7fb38b3053009ea971274b95d1cd05498e');
const options={commute:{create:c.createActualCommuteEvidence,authority:c.actualCommuteEvidenceAuthority},metro:{create:m.createActualMetro2Evidence,authority:m.actualMetro2Authority}};
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
function reader(f,token=f.actors[0].token,extra=options){return createOriginalFormalActualReader({request:F.req(token),env:f.env,...extra},A)}
function world(f){return f.sql.prepare('SELECT version,body FROM society_world WHERE singleton=1').get()}
function seed(f,player,id,command,mutate){
 const w=world(f),state=JSON.parse(w.body),v=w.version+1,now=f.clock.worldMs;
 f.sql.prepare('INSERT INTO society_receipts(actor,command,delta,request_id,world_ms,version) VALUES(?,?,0,?,?,?)').run(player.uid,JSON.stringify({...command,request:id}),id,now,v);
 f.sql.prepare('UPDATE society_world SET version=?,body=? WHERE singleton=1').run(v,JSON.stringify({...state,now}));
 f.updateRole(player,mutate);
 f.sql.prepare("UPDATE society_entities SET revision=? WHERE kind='people' AND entity_id=?").run(v,player.uid);
 return {v,now};
}
const snapshot=f=>JSON.stringify({world:world(f),people:f.sql.prepare("SELECT * FROM society_entities WHERE kind='people' ORDER BY entity_id").all(),receipts:f.sql.prepare('SELECT * FROM society_receipts ORDER BY version').all(),balances:f.sql.prepare('SELECT * FROM bank_accounts ORDER BY user_id').all()});
async function check(f,r,scope){const before=snapshot(f),out=await r.read({scope:scope??await r.readScope()});assert.equal(snapshot(f),before,'G receipt read changed original schema');assert.equal(out.authorizesWrite,false);assert.equal(out.authorizesMovement,false);assert.equal(out.authorizesAttendance,false);assert.equal(out.authorizesPay,false);assert.equal(out.authorizesSeat,false);assert.equal(out.physicalPosition,null);assert.equal(out.actualTravelTime,null);return out}
test('actual original authenticated role, R862 exact native source rail board/elapsed/history receipt-shape review without paid-ticket grant',async t=>{
 const f=await F.setup();t.after(f.close);const a=f.actors[0],r=reader(f),initial=await r.readScope();assert(initial);assert.equal((await check(f,r)).rail,null);
 const scope=await world63VisualReturnScope(f.db,a.uid,{generation:a.generation}),line=connections.find(x=>x.name==='G102'&&x.path.length>=2)??connections.find(x=>['高铁','普通铁路'].includes(x.mode)&&x.path.length>=2);
 const trip={id:'fixture-rail-board',line:line.name,from:line.path[0],to:line.path[1],cid:a.cid,generation:a.generation,worldScope:scope,motionProtocol:'world63-dual-phase-v1',departMotion:4000,arriveMotion:4000+line.seconds*1000,departedAt:f.clock.worldMs};
 seed(f,a,trip.id,{type:'railLife',op:'board',line:trip.line,from:trip.from,to:trip.to},p=>({...p,railJourney:trip}));
 assert.equal((await sessionActor(F.req(a.token),f.env)).code,'existing-transport-active');
 assert.equal((await check(f,r,initial)).ok,false);assert.equal((await check(f,r)).rail.stage,'boarded-awaiting-departure');
 f.time(4001);assert.equal((await check(f,r)).rail.stage,'in-transit');
 f.time(trip.arriveMotion);let result=await check(f,r);assert.equal(result.rail.stage,'awaiting-actual-arrival-confirmation');assert.equal(result.railArrival,null);
 const history={...trip,arrivedAt:f.clock.worldMs,confirmedMotion:f.clock.motionMs};
 seed(f,a,'fixture-rail-arrive',{type:'railLife',op:'arrive',line:trip.line,journey:trip.id},p=>{const {railJourney,...rest}=p;return {...rest,railHistory:[history]}});
 result=await check(f,r);assert.equal(result.rail,null);assert.equal(result.railArrival.station,trip.to);assert.equal(result.railArrival.historicalReceipt,true);assert.equal(result.railArrival.subsequentStationExitUnverified,true);
 const old=await r.readScope();f.updateRole(a,p=>({...p,cid:'isolated-other-cid'}));assert.equal((await check(f,r,old)).ok,false);assert.equal((await check(f,r)).railArrival,null);
 assert.equal((await reader(f,f.actors[1].token).read({scope:old})).ok,false);assert.equal(await reader(f,'bad-token').readScope(),null);
 console.log(JSON.stringify({realOriginalReadModules:2,syntheticReceiptShapes:true,railStages:3,railHistoricalReceipt:true,originalActivePaidTicketGateBlocked:true,crossRoleDenied:true,originalWritesByAdapter:0,formalProductionWrites:0}));
});
test('R862 exact metro native source and ordinary work positive receipt shapes, legacy unbound and missing source unknown',async t=>{
 const f=await F.setup();t.after(f.close);const a=f.actors[0],r=reader(f);
 let motion=0,s;for(;motion<340000;motion+=100){s=metro2SampleAtMotion(motion);if(s?.docked&&s.doors>=.8)break}assert(s?.docked);
 f.time(motion);const ws=await world63VisualReturnScope(f.db,a.uid,{generation:a.generation});
 const j={id:s.id,from:s.from,to:s.to,depart:s.depart,until:s.until,cid:a.cid,generation:a.generation,worldScope:ws,motionProtocol:'world63-dual-phase-v1',boardRequest:'fixture-metro-board',boardedWorldMs:f.clock.worldMs,boardedMotionMs:motion};
 seed(f,a,j.boardRequest,{type:'metro2',op:'board',service:j.id,from:j.from,to:j.to},p=>({...p,metro2Journey:j}));
 assert.equal((await sessionActor(F.req(a.token),f.env)).code,'existing-transport-active');assert.equal((await check(f,r)).metro.stage,'boarded-awaiting-departure');
 f.time(Math.ceil(j.depart/50)+1);assert.equal((await check(f,r)).metro.stage,'in-transit');
 f.time(Math.ceil(j.until/50));let out=await check(f,r);assert.equal(out.metro.stage,'awaiting-actual-arrival-confirmation');assert.equal(out.metroArrival,null);
 const arrived={...j,arrivalRequest:'fixture-metro-arrive',at:f.clock.worldMs,confirmedMotion:f.clock.motionMs};
 seed(f,a,arrived.arrivalRequest,{type:'metro2',op:'arrive',service:j.id},p=>{const {metro2Journey,...rest}=p;return {...rest,metro2History:arrived}});
 out=await check(f,r);assert.equal(out.metroArrival.station,j.to);assert.equal(out.metroArrival.subsequentStationExitUnverified,true);
 const epoch=f.epoch.split(':'),firm=6,role=1,worksite='fixture-original-worksite';
 const request='fixture-career-start',now=f.clock.worldMs,k={schema:'formal-career-start-v1',request,firm,role,worksite,worldMs:now,observedWorldMs:now,observedRealMs:1,scope:digest(['formal-career-presence-v2',a.uid,a.cid,a.generation,epoch[0],Number(epoch[1]),firm,role])};
 f.sql.prepare("UPDATE society_entities SET body=? WHERE kind='firms' AND entity_id=?").run(JSON.stringify({city:0,sector:6,open:true,sealed:false,staff:[a.uid]}),String(firm));
 seed(f,a,request,{type:'start'},p=>({...p,firm,role,work:{_careerStart:k}}));
 out=await check(f,r);assert.equal(out.workplace.stage,'work-started');assert.equal(out.workplace.currentPhysicalPresenceUnverified,true);
 f.updateRole(a,p=>({...p,work:{...p.work,offSite:true}}));assert.equal((await check(f,r)).workplace.stage,'work-started-currently-offsite');
 f.updateRole(a,p=>({...p,metro2Journey:{...j,cid:undefined,worldScope:undefined},metro2History:null}));assert.equal((await check(f,r)).metro,null);assert.equal((await check(f,r)).metroArrival,null);assert.equal((await sessionActor(F.req(a.token),f.env)).code,'existing-transport-active');
 const missing=reader(f,a.token,{commute:options.commute});assert.equal((await check(f,missing)).metroStatus,'unknown');
 f.updateRole(a,p=>({...p,cid:undefined}));assert.equal(await r.readScope(),null);
 console.log(JSON.stringify({realOriginalMetroTimetable:true,syntheticReceiptShapes:true,metroStages:3,metroHistoricalReceipt:true,workStageAndOffsite:true,legacyUnboundNotAttributed:true,missingSourceUnknown:true,originalWritesByAdapter:0,formalProductionWrites:0}));
});
test('real local Chromium optional existing transport panel reads exact source without POST, clears on domain switch',async t=>{
 const {createRequire}=await import('node:module'),{chromium}=createRequire(import.meta.url)('playwright'),{createChoicePreview}=await import('./xl-choice-01-preview-server.mjs');
 const f=await F.setup();t.after(f.close);const a=f.actors[0],r=reader(f),ws=await world63VisualReturnScope(f.db,a.uid,{generation:a.generation});
 const line=connections.find(x=>x.name==='G102'&&x.path.length>=2)??connections.find(x=>['高铁','普通铁路'].includes(x.mode)&&x.path.length>=2);
 const j={id:'fixture-rail-browser',line:line.name,from:line.path[0],to:line.path[1],cid:a.cid,generation:a.generation,worldScope:ws,motionProtocol:'world63-dual-phase-v1',departMotion:4000,arriveMotion:4000+line.seconds*1000,departedAt:f.clock.worldMs};
 seed(f,a,j.id,{type:'railLife',op:'board',line:j.line,from:j.from,to:j.to},p=>({...p,railJourney:j}));f.time(j.arriveMotion);
 const before=snapshot(f);let reads=0;
 // Explicit test-only loopback endpoint: bound original isolated credential
 // exists only here on host, no token/UID/CID serialized to browser.
 const fixture=createChoicePreview({focusedReader:async(path,q,signal)=>{
  if(path==='/api/focus-actual-evidence'){reads++;return r.read({scope:await r.readScope(),signal})}
  return {ok:false,authorizesWrite:false};
 }});
 await new Promise(resolve=>fixture.server.listen(0,'127.0.0.1',resolve));t.after(()=>new Promise(resolve=>fixture.server.close(resolve)));
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN??'/tmp/chromium',headless:true,args:['--no-sandbox']});t.after(()=>browser.close());
 for(const width of [1280,390,320]){
  const page=await browser.newPage({viewport:{width,height:844}}),requests=[],errors=[];page.on('request',q=>requests.push(q.method()));page.on('pageerror',e=>errors.push(String(e)));
  await page.goto('http://127.0.0.1:'+fixture.server.address().port+'/');await page.getByRole('region',{name:'检索结果'}).waitFor();
  await page.evaluate(async()=>{const old=document.getElementById('choice-root'),root=document.createElement('div');old.replaceWith(root);const {mountChoicePanel}=await import('/xl-choice-01-panel.mjs');
   mountChoicePanel(root,{storageKey:'isolated-actual-receipt-test',initialQueries:{transport:'fixture'},api:{readActualEvidence:async({signal})=>(await fetch('/api/focus-actual-evidence',{signal,cache:'no-store'})).json(),readScope:async()=>({authorized:false}),searchOptions:async()=>({ok:false}),validateSelection:async()=>({ok:false})}});
  });
  await page.getByRole('button',{name:'出行',exact:true}).click();const panel=page.getByRole('region',{name:'本人原行程与到岗回执'});
  await panel.getByRole('button').click();await panel.getByText(/原时间已到，仍待实际到站回执/).waitFor();assert.match(await panel.innerText(),/实际当前位置.*ETA.*工资未知/);assert(!await panel.getByText(/历史到站回执/).count());assert(!await panel.getByRole('button',{name:/确认并/}).count());
  await page.getByRole('button',{name:'购物',exact:true}).click();assert.equal(await panel.count(),0);
  await page.getByRole('button',{name:'出行',exact:true}).click();assert.equal(await panel.getByText(/原时间已到/).count(),0);
  assert(requests.every(x=>x==='GET'));assert.deepEqual(errors,[]);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.close();
 }
 assert.equal(reads,3);assert.equal(snapshot(f),before);
 console.log(JSON.stringify({actualChromium:browser.version(),widths:[1280,390,320],originalReceiptSourceReads:reads,onlyGET:true,noAutoConfirmation:true,crossDomainCleared:true,originalWrites:0}));
});

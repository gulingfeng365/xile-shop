import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {sandbox,guest} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {readMunicipalRoadGround} from './world63-municipal-road-ground.mjs';
import {hash} from './worker.mjs';
import {call as enrollBirth} from '../../tools/enroll348.mjs';
import {ExclusiveIsolatedMotionOwner,declaredIsolatedRoster} from './world63-exclusive-isolated-owner.mjs';
import {apricotTiming} from '../../site/city2d-apricot-timing.js';
import {apricotLines} from '../../site/city2d-apricot-lines.js';
import {installPrivateMotionUI,isolatedMotionPath} from '../../site/city2d-private-motion-ui.js';
import {installIsolatedLakeUI,isolatedLakePath} from '../../site/city2d-isolated-lake-ui.js';
import {readWorld63Epoch} from './world63-visual-return.mjs';
import {coreI,coreJ,streetTop} from '../../site/city2d-grid.js';
import {width} from '../../site/city2d-region.js';
import {parkLakeSurface,lakeFooting,blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {withIsolatedMotionGateway,withExclusiveIsolationProof} from './world63-isolated-motion-gateway.mjs';
const motion='/api/world/world63/isolated-motion-v1/motion',site='https://fixture.invalid';
const ddl=name=>readFileSync(new URL(name,import.meta.url),'utf8');
async function setup(t){
 const sim=sandbox(),formal=sandbox();t.after(()=>{sim.db.close();formal.db.close()});
 const {db}=sim,player=await guest(db),other=await guest(formal.db),cid='private-gateway-life',worldName='gateway-isolated-test';
 const now=1802480205842,c={worldMs:now,paused:true,rate:0,revision:1};
 Object.assign(sim,{SOCIETY:'enabled',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD_CLOCK:{fetch:()=>Response.json(c)}});
 db.exec('CREATE TABLE shop_admins(uid)');db.exec(ddl('./world63-bus-motion.sql'));db.exec(ddl('./world63-exclusive-isolated-motion.sql'));
 db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(player.id,JSON.stringify(newBlankPlayer()));
 assert.ok((await initializePausedNationalWorld(sim,{worldMs:now,revision:1})).ok);
 const {state,version,previous}=await readState(sim.XILE_DB);Object.assign(state.people[player.id],{cid,generation:1,health:100,vitals:{natural:30}});
 await sim.XILE_DB.batch(writeState(sim.XILE_DB,state,version,previous));
 db.prepare('INSERT INTO isolated_motion_identity VALUES(1,?,?,?,1)').run(worldName,player.id,cid);
 const rdb=new DatabaseSync(':memory:');t.after(()=>rdb.close());rdb.exec(ddl('./world63-isolated-scene-registry.sql'));
 const cat=declaredIsolatedRoster(await readMunicipalRoadGround(sim.XILE_DB));rdb.prepare('INSERT INTO isolated_scene_manifest VALUES(1,?,?,?)')
  .run(worldName,'apricot-north-exclusive-v1',JSON.stringify(cat.roster));
 rdb.exec('INSERT INTO isolated_scene_head VALUES(1,0,NULL)');
 const registry={prepare(q){const z=rdb.prepare(q);return {first:()=>z.get(),bind(...a){return {first:()=>z.get(...a)}}}}};
 const secret=crypto.randomUUID()+crypto.randomUUID(),inner={WORLD63_EXCLUSIVE_ROLLOUT:'single-pilot-isolated-v1',
  WORLD63_PRIVATE_SIM_DB:sim.XILE_DB,WORLD63_ISOLATED_SCENE_DB:registry,WORLD63_ISOLATED_SCOPE_KEY:secret,
  WORLD63_ISOLATED_SCENE_DOMAIN:worldName,WORLD_CLOCK:sim.WORLD_CLOCK};
 const jobs=[];const ctx={waitUntil(p){jobs.push(p)},storage:{a:null,async setAlarm(v){this.a=v},async getAlarm(){return this.a},async deleteAlarm(){this.a=null}}};
 let owner=new ExclusiveIsolatedMotionOwner(ctx,inner),wrapped=withExclusiveIsolationProof(owner,inner);
 const trace=[];
 const binding={fetch:async req=>{
  assert.equal(new URL(req.url).origin,'https://isolated-motion.internal');
  trace.push({path:new URL(req.url).pathname,isolatedSessionOnly:req.headers.get('cookie')==='__Host-xile_session='+currentToken,
   clean:req.headers.get('cookie')?.split(';').length===1&& !req.headers.has('authorization'),
   hostOrigin:req.headers.get('origin')});
  return wrapped.fetch(req)
 }};
 let currentToken=player.token;
 const env={WORLD63_ISOLATED_GATEWAY_ROLLOUT:'owner-approved-v1',WORLD63_ISOLATED_GATEWAY_ORIGIN:site,
  WORLD63_ISOLATED_SCOPE_KEY:secret,WORLD63_ISOLATED_SCENE_DOMAIN:worldName,
  WORLD63_ISOLATED_MOTION:binding,WORLD63_GATEWAY_ISOLATED_DB:sim.XILE_DB,XILE_DB:formal.XILE_DB};
 const router=withIsolatedMotionGateway({fetch:()=>new Response('formal unchanged')});
 const cookie=()=> '__Host-xile_session='+other.token+'; __Host-xile_isolated_session='+currentToken;
 const call=async({msg,headers={},path=motion,origin=site,cookieValue=cookie(),use=env}={})=>{
  const h={'X-Xile-Map-Mode':'national-63',cookie:cookieValue,...(msg?{'content-type':'application/json',origin}:{}),...headers};
  return router.fetch(new Request(site+path,{method:msg?'POST':'GET',headers:h,body:msg?JSON.stringify(msg):undefined}),use)
 };
 const time=(ms,rate=1.5)=>Object.assign(c,{worldMs:now+Math.floor(ms*rate),motionMs:ms,rate,paused:false,revision:3,protocol:'world63-dual-phase-v1'});
 const policy=apricotTiming[6];time(policy.offset+policy.period+766901-75000);
 return {sim,formal,db,player,other,env,inner,call,cookie,trace,c,time,jobs,world:cat.world,cid,alarm:()=>owner.alarm(),
  restart(){owner=new ExclusiveIsolatedMotionOwner(ctx,inner);wrapped=withExclusiveIsolationProof(owner,inner)},
  async rotate(){currentToken=crypto.randomUUID();db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(await hash(currentToken),player.id)}};
}
async function birth(f){
 const {db,player}=f;
 // Actual original isolated birth registration, not gateway-provided coordinates.
 db.exec(`CREATE TABLE xile_character_stats_v1(user_id TEXT PRIMARY KEY,fitness,agility,learning,craft,social,presence,revision,updated_at);
 UPDATE users SET created_at='2026-12-23T00:00:00Z';
 UPDATE society_entities SET revision=0,body=json_set(body,'$.generation',1) WHERE kind='people'`);
 const layout=fileURLToPath(new URL('../../tools/city2d-birth-layouts.mjs',import.meta.url));
 const {addresses,plans}=JSON.parse(execFileSync(process.execPath,[layout],{encoding:'utf8'}));
 const registration={op:'confirm',choice:{state:0,city:0,ward:5},members:[],stats:{fitness:6,agility:6,learning:6,craft:6,social:6,presence:6}};
 const home=await(await enrollBirth(f.sim,player.id,registration,addresses.map(a=>a.slice(0,6)),{index:addresses.map(a=>a[6]),plans})).json();
 assert.ok(home.home,JSON.stringify(home));assert.equal(db.prepare('SELECT count(*) n FROM world63_birth_motion_origin').get().n,1);
 return home
}
test('actual isolated authenticated gateway + exclusive owner: initial certified no-position, real birth, place, stable scope, restart and same-life session rotation',async t=>{
 const f=await setup(t),{db,player}=f;
 const home=await birth(f);
 const initial=await f.call(),missing=await initial.json();assert.equal(initial.status,409);
 assert.equal(missing.code,'position-not-established');assert.equal(missing.worldDomain,'isolated-motion-v1');
 assert.match(missing.pilotScope,/^[a-f0-9]{64}$/);const scope=missing.pilotScope;
 assert.ok(!JSON.stringify(missing).includes(player.id));assert.equal(initial.headers.has('X-Xile-Isolated-Receipt'),false);
 assert.ok(f.trace[0].isolatedSessionOnly&&f.trace[0].clean);
 const place=await f.call({msg:{op:'place'},headers:{'X-Xile-Pilot-Scope':scope}}),p=await place.json();
 assert.equal(place.status,200,JSON.stringify(p));assert.equal(p.pilotScope,scope);
 assert.ok(f.trace.at(-1).clean&&f.trace.at(-1).isolatedSessionOnly);assert.equal(f.trace.at(-1).hostOrigin,'https://isolated-motion.internal');
 f.time(f.c.motionMs+400);
 const step=await (await f.call({msg:{op:'step',direction:'east',sequence:1}})).json();
 assert.equal(step.ok,true,JSON.stringify(step));assert.equal(step.pilotScope,scope);
 await f.rotate();f.restart();const refreshed=await (await f.call()).json();
 assert.equal(refreshed.state,'walking');assert.equal(refreshed.pilotScope,scope);
 assert.deepEqual([refreshed.x,refreshed.y],[step.x,step.y]);assert.notDeepEqual([refreshed.x,refreshed.y],[home.home.x,home.home.y]);
});
test('ordinary cookie, wrong token, duplicate isolated cookie, wrong origin, injected position, scope mismatch and wrong successful service cannot authorize',async t=>{
 const f=await setup(t);
 const denied=async(options,status)=>{
  const r=await f.call(options),b=await r.json();assert.equal(r.status,status,JSON.stringify(b));
  assert.ok(!Object.hasOwn(b,'pilotScope')&&!Object.hasOwn(b,'worldDomain'))
 };
 await denied({use:{...f.env,WORLD63_ISOLATED_GATEWAY_ROLLOUT:''}},404);
 await denied({cookieValue:'__Host-xile_session='+f.player.token},401);
 await denied({cookieValue:'__Host-xile_isolated_session='+f.other.token},401);
 await denied({cookieValue:f.cookie()+'; __Host-xile_isolated_session='+f.player.token},401);
 await denied({msg:{op:'place'},origin:'https://bad.invalid'},403);
 await denied({msg:{op:'place',x:123,y:456}},400);
 await denied({headers:{'X-Xile-Pilot-Scope':'0'.repeat(64)}},403);
 assert.equal(f.trace.length,0);
 await denied({use:{...f.env,WORLD63_ISOLATED_MOTION:{fetch:async()=>Response.json({ok:true,state:'walking',x:12,y:34})}}},503);
 await denied({use:{...f.env,WORLD63_ISOLATED_MOTION:{fetch:async req=>Response.json({ok:true,state:'walking',x:12,y:34,
  worldDomain:'isolated-motion-v1',pilotScope:req.headers.get('X-Xile-Expected-Pilot-Scope')})}}},503);
 const result=await f.call({use:{...f.env,WORLD63_GATEWAY_ISOLATED_DB:f.formal.XILE_DB}});
 assert.equal(result.status,503);assert.ok(!Object.hasOwn(await result.json(),'pilotScope'));
 f.inner.WORLD63_ISOLATED_SCOPE_KEY=crypto.randomUUID();await denied({},403);
 assert.equal(await (await f.call({path:'/api/ordinary'})).text(),'formal unchanged');
 await denied({path:'/api/world/world63/isolated-motion-v1/unknown'},404);
});
test('role change/revocation between valid gateway requests fails closed without scope',async t=>{
 const f=await setup(t);const first=await f.call();assert.equal(first.status,409);
 const old=(await first.json()).pilotScope;
 f.db.prepare("UPDATE society_entities SET body=json_set(body,'$.generation',2) WHERE entity_id=?").run(f.player.id);
 const next=await f.call({headers:{'X-Xile-Pilot-Scope':old}});
 assert.equal(next.status,401);assert.ok(!Object.hasOwn(await next.json(),'pilotScope'));
});


// DOM and painter doubles are confined to UI display. Every accepted UI
// request traverses the actual #363 gateway, signed binding, exclusive owner,
// committed registry and SQLite. No response or scope is manufactured here.
class MapNode extends EventTarget {
 constructor(tag='div'){super();this.tag=tag;this.children=[];this.style={};this.dataset={};this.open=false;this.value=''}
 setAttribute(){}
 append(...els){this.children.push(...els);if(this.tag==='select'&&!this.value)this.value=els[0].value}
 replaceChildren(...els){this.children=els}
 showModal(){this.open=true}
 close(){this.open=false;this.dispatchEvent(new Event('close'))}
}
function mount(f,{ordinaryOnly=false}={}){
 const document=Object.assign(new EventTarget(),{defaultView:new EventTarget(),body:new MapNode(),hidden:false});
 document.createElement=tag=>Object.assign(new MapNode(tag),{ownerDocument:document});
 const host=document.createElement('div'),calls=[],draws=[];
 let pose=null,scheduled=null,exits=0;
 const ui=installPrivateMotionUI({host,scope:()=> 'a'.repeat(64),canEnter:()=>true,
  paint:(_canvas,s)=>{pose=s;draws.push(s)},onExit:()=>exits++,
  schedule:fn=>{scheduled=fn;return 1},cancel:()=>{scheduled=null},
  request:async(path,opts)=>{
   assert.equal(path,isolatedMotionPath);assert.equal(opts.credentials,'same-origin');
   assert.equal(opts.headers['X-Xile-Map-Mode'],'national-63');
   const msg=opts.body?JSON.parse(opts.body):undefined,headers={...opts.headers};
   // call() emulates the browser's single Content-Type and Origin header.
   // Keep the UI's intended content type exact without duplicating it.
   if(msg){assert.equal(headers['Content-Type'],'application/json');delete headers['Content-Type']}
   // Browser would supply these HttpOnly cookies automatically. This fixture
   // reads them only on the test transport, never through the UI or its body.
   const options={path,msg,headers,...(ordinaryOnly?{cookieValue:'__Host-xile_session='+f.other.token}:{})};
   const result=await f.call(options);
   calls.push({method:opts.method,msg,status:result.status,code:(await result.clone().json()).code,expected:headers['X-Xile-Pilot-Scope']});
   return result
  }});
 const [entry]=host.children,[dialog]=document.body.children;
 const [, ,canvas, ,movement,panel,close]=dialog.children;
 const [west,north,south,east,picker,wait]=movement.children;
 return {ui,document,entry,dialog,canvas,panel,close,picker,wait,directions:{west,north,south,east},
  calls,draws,pose:()=>pose,timer:()=>scheduled,exits:()=>exits}
}
const eventually=async (check,description)=>{
 for(let i=0;i<500;i++){
  if(check())return;
  await new Promise(resolve=>setTimeout(resolve,10))
 }
 assert.fail(description)
};
const formalSnapshot=db=>db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all()
 .map(({name})=>[name,db.prepare('SELECT * FROM "'+name.replaceAll('"','""')+'"').all().map(row=>JSON.stringify(row)).sort()]);
test('real isolated map UI: authenticated admission, 172 road steps, boarding, background/reopen original seat, durable arrival and no formal writeback',async t=>{
 const f=await setup(t),{db}=f,home=await birth(f);
 const before=formalSnapshot(f.formal.db);
 const regular=mount(f,{ordinaryOnly:true});t.after(()=>regular.ui.close());
 regular.ui.refresh();await eventually(()=>regular.calls.length===1,'ordinary gateway check absent');
 assert.equal(regular.calls[0].status,401);assert.ok(regular.entry.hidden);assert.equal(await regular.entry.onclick(),false);
 assert.equal(f.trace.length,0);
 const ui=mount(f);t.after(()=>ui.ui.close());
 const p=apricotTiming[6],route=apricotLines[6].runs[5].key,opens=p.offset+p.period+766901,arrival=p.offset+p.period+919071;
 f.time(opens-75000);
 ui.ui.refresh();await eventually(()=>!ui.entry.hidden,'independent session denied');
 assert.equal(ui.calls[0].status,409);assert.equal(ui.calls[0].expected,undefined);
 assert.ok(await ui.entry.onclick());assert.equal(ui.canvas.dataset.x,undefined);
 const [note,board,check]=ui.panel.children;
 assert.equal(check.textContent,'登记试点出发位置');
 const placing=check.onclick();assert.equal(await check.onclick(),false);assert.ok(await placing,JSON.stringify(ui.calls.map(({method,msg,status,code})=>({method,msg,status,code}))));
 assert.deepEqual([ui.pose().x,ui.pose().y],[home.home.x,home.home.y]);
 const isolatedExpected=ui.calls.at(-1).expected;assert.match(isolatedExpected,/^[a-f0-9]{64}$/);
 let seq=0;
 for(const [direction,n] of [['east',40],['south',92],['east',21],['south',5],['east',2],['south',3],['east',3],['south',1],['east',5]]){
  for(let i=0;i<n;i++){
   f.time(f.c.motionMs+400);const step=ui.directions[direction].onclick();
   if(seq===29){assert.equal(await ui.directions[direction].onclick({detail:2}),false);assert.equal(await ui.directions[direction].onclick(),false)}
   assert.ok(await step,'UI step '+(++seq));assert.equal(ui.pose().seq,seq);
   if(seq===30){f.restart();assert.equal(db.prepare('SELECT seq FROM world63_bus_motion').get().seq,30)}
  }
 }
 assert.equal(seq,172);f.time(f.c.motionMs+400);ui.picker.value=route;assert.ok(await ui.wait.onclick());
 assert.equal(ui.pose().state,'waiting');assert.ok(board.hidden);
 f.time(opens+1500);assert.ok(await check.onclick());assert.ok(board.hidden);
 f.time(f.c.motionMs+60);assert.ok(await check.onclick());assert.equal(board.hidden,false);
 const boarding=board.onclick();assert.equal(await board.onclick(),false);assert.ok(await boarding);
 const original=ui.pose();assert.equal(original.state,'riding');assert.ok(original.leaseId);
 assert.equal(ui.calls.filter(q=>q.msg?.op==='board').length,1);
 const preHide=ui.calls.length;
 ui.document.hidden=true;ui.document.dispatchEvent(new Event('visibilitychange'));
 ui.document.defaultView.dispatchEvent(new Event('pagehide'));assert.equal(ui.pose(),null);
 assert.equal(ui.timer(),null);assert.equal(ui.calls.length,preHide);
 f.time(f.c.motionMs+20000);await f.rotate();f.restart();
 ui.document.hidden=false;ui.document.defaultView.dispatchEvent(new Event('pageshow'));
 ui.document.dispatchEvent(new Event('visibilitychange'));
 await eventually(()=>ui.pose()?.state==='riding','original seat not restored');
 assert.equal(ui.calls.length,preHide+1);assert.equal(ui.pose().leaseId,original.leaseId);
 assert.equal(ui.pose().vehicleId,original.vehicleId);assert.notDeepEqual([ui.pose().x,ui.pose().y],[original.x,original.y]);
 const n=ui.calls.length;ui.close.onclick();assert.equal(ui.calls.length,n);assert.equal(ui.pose(),null);
 assert.equal(ui.ui.active(),false);assert.equal(db.prepare('SELECT lease FROM world63_bus_motion').get().lease,original.leaseId);
 // A new page (not a local resumption cache), same independent session.
 const reopened=mount(f);t.after(()=>reopened.ui.close());
 reopened.ui.refresh();await eventually(()=>!reopened.entry.hidden,'new page admission failed');
 assert.ok(await reopened.entry.onclick());assert.equal(reopened.pose().leaseId,original.leaseId);
 assert.equal(reopened.calls.at(-1).expected,isolatedExpected);
 // Both page instances now closed while the actual owner alarm records arrival.
 reopened.close.onclick();f.time(arrival+2);
 const began=performance.now(),clock=f.sim.WORLD_CLOCK.fetch;
 f.sim.WORLD_CLOCK.fetch=()=>{f.time(arrival+2+Math.floor(performance.now()-began));return Response.json(f.c)};
 try{await f.alarm()}finally{f.sim.WORLD_CLOCK.fetch=clock}
 assert.equal(db.prepare('SELECT count(*) n FROM world63_bus_arrival_windows').get().n,1);
 f.time(arrival+3600000);
 assert.ok(await reopened.entry.onclick());assert.equal(reopened.canvas.dataset.state,'awaiting-exit');assert.equal(reopened.pose(),null);
 assert.equal(reopened.canvas.dataset.x,undefined);
 const confirm=reopened.panel.children[2],alighting=confirm.onclick();
 assert.equal(await confirm.onclick(),false);assert.ok(await alighting);
 assert.equal(reopened.pose().state,'walking');assert.equal(reopened.pose().stop,original.to);
 assert.equal(db.prepare('SELECT lease FROM world63_bus_motion').get().lease,null);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_confirmed_bus_rides WHERE delivered_motion_ms IS NOT NULL').get().n,1);
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts WHERE delta<>0').get().n,0);
 const done=reopened.calls.length;reopened.close.onclick();
 assert.equal(reopened.calls.length,done);assert.equal(reopened.canvas.dataset.x,undefined);
 assert.deepEqual(formalSnapshot(f.formal.db),before,'isolated UI changed the ordinary database');
 assert.ok(f.trace.every(r=>r.clean&&r.isolatedSessionOnly));
});


// Existing authoritative-foot fixture: no browser-selected placement. The
// real isolated lake owner accepts only this already committed park point.
// This does not establish a route from the separate birth ward to the park.
function mountLake(f,{ordinaryOnly=false}={}){
 const document=Object.assign(new EventTarget(),{defaultView:new EventTarget(),body:new MapNode(),hidden:false});
 document.createElement=tag=>Object.assign(new MapNode(tag),{ownerDocument:document});
 const host=document.createElement('div'),calls=[];
 let pose=null,scheduled=null;
 const ui=installIsolatedLakeUI({host,scope:()=> 'a'.repeat(64),canEnter:()=>true,
  paint:(_canvas,s)=>{pose=s},schedule:fn=>{scheduled=fn;return 1},cancel:()=>{scheduled=null},
  request:async(path,opts)=>{
   assert.equal(path,isolatedLakePath);assert.equal(opts.credentials,'same-origin');
   const msg=opts.body?JSON.parse(opts.body):undefined,headers={...opts.headers};
   if(msg){assert.equal(headers['Content-Type'],'application/json');delete headers['Content-Type']}
   const result=await f.call({path,msg,headers,...(ordinaryOnly?{cookieValue:'__Host-xile_session='+f.other.token}:{})});
   calls.push({method:opts.method,msg,status:result.status,code:(await result.clone().json()).code,expected:headers['X-Xile-Pilot-Scope']});
   return result
  }});
 const [entry]=host.children,[dialog]=document.body.children;
 const [,,canvas,,stats,message,motion,help,stop,check,close]=dialog.children;
 const [,hpBar,,shieldBar,stamina]=stats.children;
 const [west,north,south,east,hold]=motion.children;
 return {ui,document,entry,canvas,help,stop,check,close,hpBar,shieldBar,stamina,message,west,east,north,south,hold,calls,
  pose:()=>pose,timer:()=>scheduled}
}
test('actual isolated lake UI through signed gateway: deny missing foot, enter water from a committed dry park point, confirm rescue and preserve ordinary world',async t=>{
 const f=await setup(t),{db,player}=f;
 const before=formalSnapshot(f.formal.db);
 const noFoot=mountLake(f);t.after(()=>noFoot.ui.close());noFoot.ui.refresh();
 await eventually(()=>noFoot.calls.length===1,'lake foot gate not read');assert.ok(noFoot.entry.hidden);
 assert.equal(noFoot.calls[0].status,409);
 // Existing server-side synthetic QA foot evidence, exactly as in the
 // isolated owner lake test; start on a safe dry point two units from water.
 const [u,v,rx,ry]=parkLakeSurface,left=(coreI+1)*width,top=streetTop(coreJ+1),tile=f.world.at(left+u,top+v);
 assert.ok(tile?.lake);
 const x=left+u+rx+2,y=top+v;assert.equal(lakeFooting(tile,x,y),null);
 assert.ok(!blocker('street',x,y,f.world,true,true)&&!pedestrianRoadPlace(tile,x,y),'unsafe fixture shore point');
 const epoch=await readWorld63Epoch(f.sim.XILE_DB),digest=await hash(JSON.stringify(['apricot-city-v2/verified-frame/1',f.world.busGroundRevision(),apricotLines,apricotTiming]));
 f.time(0,50);
 db.prepare("UPDATE society_entities SET body=json_set(body,'$.health',6,'$.vitals.natural',4) WHERE entity_id=?").run(player.id);
 db.prepare('INSERT INTO world63_bus_motion VALUES(?,?,?,?,?,?,?,?,?,?,?,?,NULL)').run(player.id,f.cid,1,
  epoch.request_id+':'+epoch.world_ms,digest,3,0,'fixture:verified-previous-park-foot',f.c.worldMs,0,x,y);
 const outsider=mountLake(f,{ordinaryOnly:true});t.after(()=>outsider.ui.close());outsider.ui.refresh();
 await eventually(()=>outsider.calls.length===1,'ordinary lake gate not read');assert.equal(outsider.calls[0].status,401);assert.ok(outsider.entry.hidden);
 const h=mountLake(f);t.after(()=>h.ui.close());h.ui.refresh();await eventually(()=>!h.entry.hidden,'lake not authorized');
 assert.ok(await h.entry.onclick());assert.equal(h.canvas.dataset.state,'dry');assert.equal(h.hpBar.value,6);assert.equal(h.shieldBar.value,4);
 assert.match(h.stamina.textContent,/尚未提供/);
 assert.equal(h.help.onclick(),false);
 // Even an authenticated direct dry help intent is rejected by the real
 // owner. It is not presented as treatment or position change.
 const expected=h.calls.at(-1).expected,denied=await f.call({path:isolatedLakePath,msg:{op:'help',sequence:0},headers:{'X-Xile-Pilot-Scope':expected}});
 assert.equal(denied.status,409);assert.equal((await denied.json()).code,'not-in-water');
 const entered=h.west.onclick();assert.equal(h.west.onclick(),false);assert.ok(await entered);
 assert.equal(h.pose().sequence,0);assert.equal(h.canvas.dataset.state,'dry');
 const foot=()=>db.prepare('SELECT * FROM world63_bus_motion').get();
 const step=async()=>{
  const last=foot().seq;f.time(f.c.motionMs+150,50);
  await eventually(()=>foot().seq===last+1,'owner did not commit next lake step');
  await h.check.onclick()
 };
 await step();assert.equal(h.canvas.dataset.state,'shore');assert.equal(h.pose().x,foot().x);
 const beforeHide=h.calls.length;h.document.hidden=true;h.document.dispatchEvent(new Event('visibilitychange'));
 h.document.defaultView.dispatchEvent(new Event('pagehide'));assert.equal(h.pose(),null);
 assert.equal(h.calls.length,beforeHide);assert.equal(h.timer(),null);
 h.document.hidden=false;h.document.defaultView.dispatchEvent(new Event('pageshow'));h.document.dispatchEvent(new Event('visibilitychange'));
 await eventually(()=>h.pose()?.zone==='shore','water state not restored');
 assert.equal(h.calls.length,beforeHide+1);assert.equal(h.pose().x,foot().x);
 const help=h.help.onclick();assert.equal(h.help.onclick(),false);assert.ok(await help);
 let landed=false;
 for(let n=0;n<24;n++){
  await step();assert.ok(h.hpBar.value>=1);
  if(!h.pose().running){landed=h.pose().zone==='dry'&&h.pose().reason==='ashore';break}
 }
 assert.ok(landed,'actual rescue did not reach dry land');await f.jobs.at(-1);
 const landedFoot=foot(),hp=h.hpBar.value;h.close.onclick();assert.equal(h.canvas.dataset.x,undefined);
 assert.equal(h.calls.filter(q=>q.msg?.op==='help').length,1);
 f.restart();const fresh=mountLake(f);t.after(()=>fresh.ui.close());fresh.ui.refresh();
 await eventually(()=>!fresh.entry.hidden,'landing disappeared after owner restart');
 assert.ok(await fresh.entry.onclick());assert.equal(fresh.pose().zone,'dry');assert.equal(fresh.hpBar.value,hp);
 assert.deepEqual(foot(),landedFoot);const end=fresh.calls.length;fresh.close.onclick();assert.equal(fresh.calls.length,end);
 assert.deepEqual(formalSnapshot(f.formal.db),before);assert.equal(db.prepare('SELECT count(*) n FROM society_receipts WHERE delta<>0').get().n,0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from './preview.mjs';
import {hash} from './worker.mjs';
import {readState,writeState} from './storage.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';

import {call as enrollBirth} from '../../tools/enroll348.mjs';
import {RegionalMotionOwner,regionalMotionPath,regionalMotionName,withRegionalMotion} from './world63-regional-motion-owner.mjs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {apricotTiming} from '../../site/city2d-apricot-timing.js';
import {apricotLines} from '../../site/city2d-apricot-lines.js';
import {openPrivateMotionPilot} from '../../site/city2d-confirmed-bus.js';
import {installPrivateMotionUI,isolatedMotionPath,isolatedMotionDomain} from '../../site/city2d-private-motion-ui.js';

// Isolated end-to-end client/owner test uses the pinned R348 real route and address. Time is controlled to avoid waiting for a real vehicle.
test('private panel exercises actual owner route, walking, boarding and original seat recovery',async t=>{
 const env=sandbox();t.after(()=>env.db.close());const {db}=env;
 const start=1_802_480_205_842,clock={worldMs:start,paused:true,rate:0,revision:1};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 db.exec(readFileSync(new URL('./world63-bus-motion.sql',import.meta.url),'utf8'));

 const [player,other]=await Promise.all([guest(db),guest(db)]);
 const reopened={id:player.id,token:crypto.randomUUID()};
 db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(await hash(reopened.token),player.id);
 for(const p of [player,other])db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)")
  .run(p.id,JSON.stringify(newBlankPlayer()));
 assert.ok((await initializePausedNationalWorld(env,{worldMs:start,revision:1})).ok);

 const {state,version,previous}=await readState(env.XILE_DB);
 state.people[player.id].cid='actual-cid';state.people[other.id].cid='other-cid';
 await env.XILE_DB.batch(writeState(env.XILE_DB,state,version,previous));
 const time=motionMs=>Object.assign(clock,{motionMs,worldMs:start+Math.floor(motionMs*1.5),
  protocol:'world63-dual-phase-v1',paused:false,rate:1.5,revision:3});
 db.exec(`CREATE TABLE shop_admins(uid);
 CREATE TABLE xile_character_stats_v1(user_id TEXT PRIMARY KEY,fitness,agility,learning,craft,social,presence,revision,updated_at);
 UPDATE users SET created_at='2026-12-23T00:00:00Z';
 UPDATE society_entities SET revision=0,body=json_set(body,'$.generation',1) WHERE kind='people'`);
 const registration={op:'confirm',choice:{state:0,city:0,ward:0},members:[],
  stats:{fitness:6,agility:6,learning:6,craft:6,social:6,presence:6}};
 const layoutScript=fileURLToPath(new URL('../../tools/city2d-birth-layouts.mjs',import.meta.url));
 const {addresses,plans}=JSON.parse(execFileSync(process.execPath,[layoutScript],{encoding:'utf8'}));
 const catalog=addresses.map(a=>a.slice(0,6)),layouts={index:addresses.map(a=>a[6]),plans};
 const sha=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
 assert.equal(sha(catalog),'b4f7771fafffe3de2bf8a870d9c4516406e330e0be449d1115b1740053b2af18');
 assert.equal(sha(layouts),'f88fe476fa54a220ecff7ec6e606873ef0ce43e274437fcc8cc8e1af019c01a5');
 registration.choice.ward=5;
 const home=await(await enrollBirth(env,player.id,registration,catalog,layouts)).json();
 assert.deepEqual([home.home.x,home.home.y],[7948180,8328836]);
 const policy=apricotTiming[6],route=apricotLines[6].runs[5].key;
 const opens=policy.offset+policy.period+766901,arrival=policy.offset+policy.period+919071;

 const occupiedSeats=Array.from({length:34},(_,i)=>'v-city:'+(i+3));
 let complete=true;
 const external=key=>({...key,version:2,
   coverage:{vehicles:true,parked:true,pedestrians:true,closures:complete,seats:true},
   vehicles:[],parked:[],pedestrians:[],closures:[],occupiedSeats:key.vehicleId?occupiedSeats:[]});
 let alarmAt=null;
 const storage={async getAlarm(){return alarmAt},async setAlarm(at){alarmAt=at},async deleteAlarm(){alarmAt=null}};
 Object.assign(env,{WORLD63_REGION_MOTION_ROLLOUT:'pilot-approved-v1',WORLD63_MOTION_PILOT_UID:player.id,
   WORLD63_MOTION_PILOT_CID:'actual-cid',WORLD63_MOTION_PILOT_GENERATION:'1',
   WORLD63_SCENE_SOURCE:{fetch:async request=>Response.json(external(await request.json()))}});
 let owner=new RegionalMotionOwner({storage},env);
 const router=withRegionalMotion({fetch:()=>new Response('existing')});
 env.WORLD63_REGION_OWNER={idFromName(name){assert.equal(name,regionalMotionName);return 'scoped-object'},get(){return {fetch:req=>owner.fetch(req)}}};
 const http=[],origin='https://fixture.invalid';
 const requestFor=(account,from)=>async(url,options)=>{
   assert.equal(url,regionalMotionPath);assert.equal(options.headers['X-Xile-Map-Mode'],'national-63');
   assert.equal(options.credentials,'same-origin');assert.equal(options.cache,'no-store');
   const headers={...options.headers,cookie:'__Host-xile_session='+account.token};
   if(options.method==='POST')headers.origin=origin;
   const res=await router.fetch(new Request(origin+url,{...options,headers}),from);
   http.push([options.method,options.body?JSON.parse(options.body).op:null,res.status]);
   return res
 };
 const makePanel=(account=player,from=env,enabled=true)=>{
  const own={scope:'a'.repeat(64),position:null};
  const doc=Object.assign(new EventTarget(),{defaultView:new EventTarget(),createElement:()=>({setAttribute(){}})});
  const container={ownerDocument:doc,replaceChildren(...els){this.els=els}};
  own.client=openPrivateMotionPilot({enabled,container,scope:()=>own.scope,onPosition:s=>own.position=s,request:requestFor(account,from)});
  own.container=container;return own
 };
 // Ordinary builds, unauthorized characters and missing scene facilities
 // cannot gain a local pose or boarding button. No POST on rejected read.
 const disabled=makePanel(player,env,false);assert.equal(disabled.client,null);assert.equal(http.length,0);
 for(const unavailable of [{...env,WORLD63_REGION_MOTION_ROLLOUT:''},{...env,WORLD63_REGION_OWNER:null}]){
  const h=makePanel(player,unavailable);assert.equal(await h.client.read(),false);assert.equal(h.position,null);
  assert.equal(await h.client.advance(),false);assert.equal(h.client.boardFree(),false);h.client.close()
 }
 const denied=makePanel(other);assert.equal(await denied.client.read(),false);assert.equal(denied.position,null);
 assert.deepEqual(http.map(x=>x.slice(0,3)),[['GET',null,404],['GET',null,503],['GET',null,403]]);
 time(opens-75000);
 const h=makePanel();const c=h.client;
 assert.equal(await c.read(),false);assert.equal(h.position,null);
 assert.equal(h.container.els[2].textContent,'登记试点出发位置');
 assert.ok(await h.container.els[2].onclick());assert.equal(h.position.state,'walking');
 assert.deepEqual([h.position.x,h.position.y],[home.home.x,home.home.y]);
 assert.equal(c.place(),false);
 let seq=0;
 for(const [direction,n] of [['east',40],['south',92],['east',21],['south',5],['east',2],['south',3],['east',3],['south',1],['east',5]]){
  for(let i=0;i<n;i++){time(clock.motionMs+400);assert.ok(await c.step(direction),'step '+(++seq));assert.equal(h.position.seq,seq)}
 }
 assert.equal(seq,172);time(clock.motionMs+400);assert.ok(await c.wait(route));
 assert.equal(h.position.state,'waiting');assert.equal(c.boardFree(),false);
 time(opens+1500);complete=false;assert.equal(await c.advance(),false);
 assert.equal(h.position,null);assert.equal(c.boardFree(),false);complete=true;
 assert.ok(await c.read());assert.ok(await c.advance());assert.equal(h.position.doorOpen,false);
 time(clock.motionMs+60);assert.ok(await c.advance());assert.equal(h.position.doorOpen,true);
 const boarding=c.boardFree();assert.equal(c.boardFree(),false);assert.ok(await boarding);const held=h.position;assert.equal(held.state,'riding');
 assert.equal(c.step('east'),false);assert.equal(c.boardFree(),false);
 c.suspend();assert.equal(h.position,null);assert.equal(await c.advance(),false);
 time(clock.motionMs+20000);owner=new RegionalMotionOwner({storage},env);
 assert.ok(await c.resume());assert.equal(h.position.leaseId,held.leaseId);assert.equal(h.position.vehicleId,held.vehicleId);
 assert.notDeepEqual([h.position.x,h.position.y],[held.x,held.y]);
 c.close();
 // Exercise the mounted map-entry controller using the same real Owner,
 // same CID and a second valid session. DOM and painter are isolated doubles.
 class E extends EventTarget{
  children=[];dataset={};style={};open=false;
  setAttribute(){} append(...els){this.children.push(...els)}
  replaceChildren(...els){this.children=els}
  showModal(){this.open=true}
  close(){this.open=false;this.dispatchEvent(new Event('close'))}
 }
 const doc=Object.assign(new EventTarget(),{defaultView:new EventTarget(),body:new E(),hidden:false});
 doc.createElement=()=>Object.assign(new E(),{ownerDocument:doc});
 const host=doc.createElement();let painted=null,readComplete;
 const ui=installPrivateMotionUI({host,scope:()=> 'a'.repeat(64),canEnter:()=>true,
  paint:(_canvas,s)=>{painted=s},schedule:()=>0,cancel:()=>{},
  request:async(url,opts)=>{
   // Isolated gateway contract fixture: only this trusted adapter can
   // introduce the opaque marker, never a browser parameter. The actual
   // regional handler and SQLite receive every accepted request.
   const pilotScope='d'.repeat(64);
   assert.equal(url,isolatedMotionPath);
   if(opts.method==='POST')assert.equal(opts.headers['X-Xile-Pilot-Scope'],pilotScope);
   const r=await requestFor(reopened,env)(regionalMotionPath,opts);
   readComplete?.();
   return Response.json({...await r.json(),worldDomain:isolatedMotionDomain,pilotScope},{status:r.status})
  }});
 t.after(()=>ui.close());
 const admitted=new Promise(resolve=>readComplete=resolve);ui.refresh();await admitted;readComplete=null;
 for(let n=0;n<200&&host.children[0].hidden;n++)await new Promise(resolve=>setTimeout(resolve,5));
 assert.equal(host.children[0].hidden,false);
 assert.ok(await host.children[0].onclick());assert.equal(painted.leaseId,held.leaseId);
 assert.equal(painted.vehicleId,held.vehicleId);
 const [dialog]=doc.body.children;const canvas=dialog.children[2],panel=dialog.children[5];
 assert.equal(canvas.dataset.state,'riding');assert.ok(ui.active());
 time(arrival+2);
 const began=performance.now(),fetchClock=env.WORLD_CLOCK.fetch;
 env.WORLD_CLOCK.fetch=()=>{time(arrival+2+Math.floor(performance.now()-began));return Response.json(clock)};
 await owner.alarm();env.WORLD_CLOCK.fetch=fetchClock;
 assert.equal(db.prepare('SELECT count(*) n FROM world63_bus_arrival_windows').get().n,1);
 time(arrival+3600000);
 // The panel's real check button advances only existing ride state.
 const alight=panel.children[2].onclick();assert.equal(await panel.children[2].onclick(),false);assert.ok(await alight);assert.equal(painted.state,'walking');
 assert.equal(painted.stop,held.to);assert.equal(canvas.dataset.state,'walking');
 assert.deepEqual([Number(canvas.dataset.x),Number(canvas.dataset.y)],[painted.x,painted.y]);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_confirmed_bus_rides WHERE delivered_motion_ms IS NOT NULL').get().n,1);
 assert.deepEqual(http.filter(x=>x[1]==='board').map(x=>x[2]),[200]);
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts WHERE delta<>0').get().n,0);
 ui.close();assert.equal(canvas.dataset.x,undefined);assert.equal(ui.active(),false);
});

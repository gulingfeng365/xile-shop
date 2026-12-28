import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from './preview.mjs';
import {hash} from './worker.mjs';
import {readState,writeState} from './storage.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';

import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';



import {call as enrollBirth} from '../../tools/enroll348.mjs';
import {createWorld63BusService} from './world63-bus-service.mjs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {apricotTiming} from '../../site/city2d-apricot-timing.js';
import {apricotLines} from '../../site/city2d-apricot-lines.js';
import {createWorld63TicketService} from './world63-ticket-service.mjs';
import {sessionActor} from './world63-shared-confirmed-bus-seat.mjs';
import {serverCityFleet} from './world63-bus-fleet.mjs';
import {createManagedCompany} from './enterprise.mjs';
test('waiting quote, explicit purchase on actual open door, reload and retry after exit',async t=>{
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
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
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
 let blocked=false;
 const config={world:w,db:env.XILE_DB,numbers:[7],readSurface:f=>({
  complete:true,coverage:{vehicles:true,parked:true,pedestrians:true,closures:true},occupiedSeats:[],epoch:f.epoch.id+':'+f.epoch.at,revision:f.clock.revision,worldVersion:f.expectedVersion,
  motionMs:f.clock.motionMs,version:1,
  bodies:blocked?[{x:7949032,y:8330045,c:1,s:0,halfLength:12,halfWidth:12}]:[]})};
 let service=createWorld63BusService(config);
 const origin='https://fixture.invalid';
 const call=async(msg,p=player,site=origin)=>{
  const req=new Request(origin+'/bus?uid=ignored&x=1&y=0',{
   headers:{cookie:'__Host-xile_session='+p.token,origin:site,'content-type':'application/json'},
   ...(msg?{method:'POST',body:JSON.stringify(msg)}:{})});
  const res=await service(req,env);
  assert.equal(res.headers.get('Cache-Control'),'private, no-store');
  return res.json();
 };
 time(opens-110000);
 assert.equal((await call()).ok,false);
 assert.equal((await call({op:'place',x:1,y:1})).code,'invalid-intent');
 assert.equal((await call({op:'place'},player,'https://wrong.invalid')).code,'origin-or-content');
 assert.equal((await call({op:'place'})).ok,true);
 assert.equal((await call({op:'place'})).ok,false);
 assert.equal((await call({op:'wait',sequence:1,route})).ok,false);
 assert.equal((await call({op:'board',sequence:1,route,doorOpen:true})).ok,false);
 let seq=0;
 for(const [direction,n] of [['east',40],['south',92],['east',21],['south',5],['east',2],['south',3],['east',3],['south',1],['east',5]]){
  for(let i=0;i<n;i++){
   time(clock.motionMs+400);
   const move={op:'step',direction,sequence:++seq};
   const result=await call(move);
   assert.ok(result.ok,'step '+seq+': '+JSON.stringify(result));
   if(seq===60){
    assert.equal((await call(move)).ok,false);
    assert.equal((await call()).seq,seq);
   }
  }
 }
 assert.equal(seq,172);
 time(clock.motionMs+400);
 const wait={op:'wait',route,sequence:seq+1};
 blocked=true;assert.equal((await call(wait)).ok,false);blocked=false;
 const standing=await call(wait);
 assert.equal(standing.state,'waiting',JSON.stringify(standing));
 assert.deepEqual([standing.from,standing.to],['清河旧坊','喜乐青峰南街']);
 assert.equal((await call()).state,'waiting');
 assert.equal((await call(null,other)).ok,false);
 db.exec(readFileSync(new URL('./world63-ticket-ledger.sql',import.meta.url),'utf8'));
 const fleet=serverCityFleet(config);
 const tickets=createWorld63TicketService({db:env.XILE_DB,fleet});
 const req=(msg,p=player,site=origin)=>new Request(origin+'/ticket',{method:'POST',
  headers:{cookie:'__Host-xile_session='+p.token,origin:site,'content-type':'application/json'},body:JSON.stringify(msg)});
 const callTicket=async(...args)=>{
  const res=await tickets(req(...args),env);
  assert.equal(res.headers.get('Cache-Control'),'private, no-store');
  return res.json();
 };
 const bank=await guest(db,0);
 const {state:s,version:v,previous:prev}=await readState(env.XILE_DB);
 s.enterprises={company:createManagedCompany({id:'company',owner:other.id,executives:[other.id],approvers:[player.id],
  requireSeparateApprover:true})};
 await env.XILE_DB.batch(writeState(env.XILE_DB,s,v+1,prev));
 const a=await sessionActor(req({}),env);
 db.prepare("INSERT INTO bus_route_operators VALUES(?,?,?,?,?,1)").run(a.worldEpoch,'apricot-city-v2/7','company',bank.id,'grant');
 const line='apricot-city-v2/7',proposal={op:'propose',line,amount:1};
 const quote={op:'quote',route,sequence:standing.seq};
 assert.equal((await callTicket(quote)).ok,false);
 assert.equal((await callTicket(proposal)).ok,false);
 const pending=await callTicket(proposal,other);
 assert.equal(pending.ok,true,JSON.stringify(pending));
 const approve={op:'approve',line,proposal:pending.proposal};
 assert.equal((await callTicket(approve,other)).ok,false);
 assert.equal((await callTicket(approve)).revision,1);
 assert.equal((await callTicket({...quote,uid:other.id})).code,'invalid-intent');
 assert.equal((await callTicket(quote,player,'https://other.invalid')).code,'origin-or-content');
 assert.equal((await callTicket({...quote,amount:'1'.repeat(520)})).code,'invalid-intent');
 assert.equal((await callTicket({...quote,sequence:seq})).code,'waiting-intent-changed');
 const q=await callTicket(quote);
 assert.equal(q.amount,1,JSON.stringify(q));
 const buy={...quote,op:'confirm',offer:q.offer};
 assert.equal((await callTicket({...buy,amount:0})).ok,false);
 assert.equal((await callTicket(buy,other)).ok,false);
 const changed=await callTicket({...proposal,amount:2},other);
 assert.equal((await callTicket({...approve,proposal:changed.proposal})).revision,2);
 assert.equal((await callTicket(buy)).code,'expired-quote');
 const early=await callTicket(quote);
 assert.equal(early.amount,2);
 time(early.expiresMotionMs);
 assert.equal((await callTicket({...buy,offer:early.offer})).code,'expired-quote');
 time(opens+1500);
 const price=await callTicket(quote);
 const confirm={...buy,offer:price.offer};
 assert.equal(price.amount,2);
 assert.equal((await callTicket(confirm)).code,'no-live-frame');
 assert.equal(db.prepare("SELECT count(*) n FROM bus_ticket").get().n,0);
 time(clock.motionMs+60);
 let ticket;
 if(process.env.TICKET_CHROMIUM){
  const {createRequire}=await import('node:module');
  const {chromium}=createRequire(import.meta.url)('playwright');
  const browser=await chromium.launch({executablePath:process.env.TICKET_CHROMIUM,headless:true});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:360,height:720}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route(origin+'/**',async route=>{
   const request=route.request(),path=new URL(request.url()).pathname;
   if(path==='/ticket'){
    const message=request.postDataJSON();
    if(message.op==='confirm')confirm.offer=message.offer;
    const response=await tickets(req(message),env);
    return route.fulfill({status:response.status,contentType:'application/json',body:await response.text()});
   }
   if(path==='/module.js')return route.fulfill({contentType:'application/javascript',
    body:readFileSync(new URL('../../site/city2d-transit-ticket.js',import.meta.url),'utf8')});
   return route.fulfill({contentType:'text/html',body:'<meta charset="utf-8"><main></main>'});
  });
  await page.goto(origin+'/');
  await page.evaluate(async state=>{
   const {mountTransitTicket}=await import('/module.js');
   const ui=mountTransitTicket(document.querySelector('main'),{endpoint:'/ticket',onIssued:r=>window.receipt=r});
   ui.update(state);
  },standing);
  await page.getByRole('button',{name:'查询票价'}).click();
  const confirmButton=page.getByRole('button',{name:'确认上车 · 2 联邦币'});
  await confirmButton.waitFor({timeout:3000});
  assert.equal(db.prepare('SELECT COUNT(*) n FROM bus_ticket').get().n,0);
  await confirmButton.click();
  await page.waitForFunction(()=>window.receipt,null,{timeout:4000});
  ticket=await page.evaluate(()=>window.receipt);
  assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
 }else{
  // Minimal event harness for Node-only CI. Set TICKET_CHROMIUM for a browser.
  const {mountTransitTicket}=await import('../../site/city2d-transit-ticket.js');
  class Element {
   style={};
   setAttribute(){}
   addEventListener(_,fn){this.click=fn}
   removeEventListener(){delete this.click}
   append(...children){this.children=children}
   replaceChildren(element){this.child=element}
   remove(){}
  }
  globalThis.location=new URL(origin);
  globalThis.document={createElement:()=>new Element()};
  t.after(()=>{delete globalThis.location;delete globalThis.document});
  const root=new Element();
  const ui=mountTransitTicket(root,{endpoint:'/ticket',request:async(url,opts)=>{
   assert.equal(url,origin+'/ticket');
   const message=JSON.parse(opts.body);
   if(message.op==='confirm')confirm.offer=message.offer;
   return tickets(req(message),env);
  },onIssued:r=>ticket=r});
  ui.update(standing);
  const button=root.child.children[1];
  await button.click();
  assert.match(button.textContent,/2 联邦币/);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM bus_ticket').get().n,0);
  await Promise.all([button.click(),button.click()]);
  assert.equal(button.disabled,true);ui.destroy();
 }
 assert.equal(ticket.state,'issued',JSON.stringify(ticket));
 assert.equal(ticket.amount,2);
 assert.equal((await callTicket(confirm,reopened)).replay,true);
 const riding=await call();
 assert.equal(riding.state,'riding',JSON.stringify(riding));
 assert.equal(riding.leaseId,ticket.leaseId);
 time(clock.motionMs+20000);
 service=createWorld63BusService(config);
 const refreshed=await call();
 assert.equal(refreshed.leaseId,riding.leaseId);assert.equal(refreshed.vehicleId,riding.vehicleId);
 assert.notDeepEqual([refreshed.x,refreshed.y],[riding.x,riding.y]);
 assert.equal((await call(null,reopened)).leaseId,riding.leaseId);
 const advance={op:'advance'};
 time(arrival-1);assert.equal((await call(advance)).state,'riding');
 time(arrival+2);assert.equal((await call(advance)).state,'awaiting-exit');
 time(arrival+62);const landed=await call(advance);
 assert.equal(landed.state,'walking',JSON.stringify(landed));assert.equal(landed.stop,standing.to);
 assert.deepEqual([landed.x,landed.y],[(await call()).x,(await call()).y]);
 assert.equal((await callTicket(confirm,reopened)).replay,true);
 assert.equal((await call()).state,'walking');
 assert.equal(db.prepare('SELECT count(*) n FROM world63_confirmed_bus_rides WHERE delivered_motion_ms IS NOT NULL').get().n,1);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_bus_wait').get().n,0);
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts WHERE delta<>0').get().n,2);
 assert.equal(db.prepare('SELECT sum(delta) n FROM society_receipts').get().n,0);
});

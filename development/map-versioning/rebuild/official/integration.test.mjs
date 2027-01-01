import test from 'node:test';
import assert from 'node:assert/strict';
import {fakeLedger} from '../mobility/offline.mjs';
import {database} from './isolated.mjs';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {lifeScope} from './actor.mjs';
import {formerStreet,replacementFor} from './entry-point.mjs';
import {sameRecord} from '../json-equal.mjs';
import {relocateBrowserReferences} from './browser-delta.mjs';

const sha=x=>createHash('sha256').update(x).digest('hex');
const origin='https://xn--fjqs1p.shop';
const base=resolve(process.env.MAP_REVIEW_ROOT??'.');
const read=k=>readFileSync(join(base,k.replace(/^worker-r912\//,(process.env.WORKER_ARTIFACT??'worker-r912')+'/')));
const run=process.env.MAP_REVIEW_ROOT?test:test.skip;
const epochId='national-initial-world.formal.v2',epochAt=10000;
const url='/open-world';
test('absolute module imports keep their cache key but cannot bypass the reviewed painter',()=>{
 const prefix='/world63-assets/national/xl-map-02-'+'3'.repeat(24)+'/';
 const original="import {blockArt} from '/world63-assets/city2d-art.js?v=r912';";
 const {code,count}=relocateBrowserReferences('/city2d.js',original,prefix);
 assert.equal(count,1);
 assert.equal(code,"import {blockArt} from '"+prefix+"city2d-art.js?v=r912';");
 assert.throws(()=>relocateBrowserReferences('/city2d.js',code,prefix),/mixed browser/);
 assert.throws(()=>relocateBrowserReferences('/city2d.js',original,'/world63-assets/'),/mixed browser/);
});
run('all original absolute paths resolve to the same reviewed modules as the offline bundle',()=>{
 const bundle=JSON.parse(read('worker-r912/handoff.json'));
 const prefix=bundle.browser.prefix;
 const assets=JSON.parse(read('worker-r912/owner-assets.json'));
 const unpack=k=>gunzipSync(Buffer.from(assets[prefix.slice('/world63-assets'.length)+k],'base64')).toString();
 for(const [file,expected] of [['city2d.js',1],['city2d-rural-shard-index.js',44],['city2d-rural-district-shard-loader.js',1]]){
  const approved=unpack(file);
  const original=approved.replaceAll(prefix,'/world63-assets/');
  const {code,count}=relocateBrowserReferences('/'+file,original,prefix);
  assert.equal(count,expected);
  assert.equal(code,approved);
 }
 assert(unpack('city2d.js').includes(prefix+'city2d-art.js'));
 assert(unpack('city2d-art.js').includes('block.rebuild.paint('));
});
async function setup(t,{commercial=false}={}){
 const {db,d1,set}=database(t),bundle=JSON.parse(read('worker-r912/handoff.json'));
 const {pin}=bundle,releaseDigest=sha('isolated-test-release');
 const bundleDigest=sha(read('worker-r912/handoff.json'));
 const {attachNational}=await import(pathToFileURL(join(base,'scene.mjs')));
 const files=JSON.parse(read('worker-r912/owner-assets.json'));
 const original=gunzipSync(Buffer.from(files[bundle.browser.prefix.slice('/world63-assets'.length)+'open-world.html'],'base64'))
  .toString().replaceAll(bundle.browser.prefix,'/world63-assets/');
 const clock={motionMs:1000,worldMs:15000,rate:50,paused:false,protocol:'world63-dual-phase-v1',revision:1};
 let active=releaseDigest,bad=false;
 const env={SOCIETY:'enabled',WORLD63_DUAL_PHASE:'cutover-v1',XILE_DB:commercial?fakeLedger(db):d1,
  WORLD_CLOCK:{fetch:async()=>Response.json(clock)},
  XL_MAP_296_ASSETS:{async fetch(req){
   const path=new URL(req.url).pathname.slice(bundle.prefix.length);
   if(!bundle.resources.find(r=>r.path===path))return new Response(null,{status:404});
   return new Response(bad?'changed':read('worker-r912/map/'+path));
  }}};
 const old={scheduled(){return 37},async fetch(req){
   const path=new URL(req.url).pathname;
   if(path!==url)return new Response('original '+path);
   if(!req.headers.get('Cookie'))return new Response(null,{status:302,headers:{location:origin+'/login'}});
   return new Response(original,{headers:{'Content-Type':'text/html; charset=utf-8',
    'Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src "+origin+"/api/world/",'ETag':'old'}});
 }};
 const opts={bundle,bundleDigest,releaseDigest,names:read('places.b64').toString(),prior:['/city2d-grid.js'],
  patched:{'/city2d-rebuild-game.js':files[bundle.browser.prefix.slice('/world63-assets'.length)+'city2d-rebuild-game.js']},
  readRelease:()=>active};
 let app=attachNational(old,opts);
 const send=(path,{user='one',body,headers={}}={})=>{
  const h=new Headers({'If-Match':'"'+pin.manifestDigest+'"'});
  if(user)h.set('Cookie','__Host-xile_session=isolated-'+user);
  const init={headers:h};
  if(body){init.method='POST';init.body=JSON.stringify(body);h.set('Content-Type','application/json');h.set('Origin',origin)}
  for(const [k,v] of Object.entries(headers))h.set(k,v);
  return app.fetch(new Request(origin+path,init),env,{});
 };
 const call=async(action,body,options={})=>{
  const r=await send(bundle.prefix+'scene/'+action,{body,...options});
  assert.equal(r.status,options.status??200,action+' HTTP '+r.status);
  if(r.ok)return r.json();
 };
 set('one');set('two');set('unborn',null);
 if(commercial)db.exec("INSERT INTO bank_accounts VALUES('one',300,0),('two',300,0)");
 const appReset=()=>app=attachNational(old,opts);
 return {pin,db,set,env,appReset,clock,app,send,call,bundle,stop:()=>active=null,damage:()=>bad=true};
}

test('JSON equality rejects different shapes and projections never invent a room',()=>{
 assert(sameRecord({a:[1,2],b:null},{b:null,a:[1,2]}));
 assert(!sameRecord({a:[1,2]},{a:[1,'2']}));
 assert(!sameRecord([1,2],{0:1,1:2}));
 assert.equal(formerStreet('road-junk'),null);
 assert.equal(replacementFor({home:'other#101',door:'road-1',floor:1,room:'101'},[['a',[15]]]),null);
 const a={door:'road-1',home:'road-1#402',room:'402',floor:4};
 assert.equal(replacementFor(a,[['short',[15]],['tower',[15,15,0,15]]]),'tower');
});
test('scope separates account, epoch and life',async()=>{
 const subject={epochId,epochAt,cid:'person',generation:2};
 const first=await lifeScope('a',subject);
 assert.match(first,/^[a-f0-9]{64}$/);
 for(const alt of [{cid:'two'},{epochAt:epochAt+50},{generation:3}]){
  assert.notEqual(await lifeScope('a',{...subject,...alt}),first);
 }
 assert.notEqual(await lifeScope('b',subject),first);
});
run('original shell, cache, auth, origin, weak cache failures and rollback',async t=>{
 const {pin,send,app,bundle,call,db,damage,stop}=await setup(t);
 const res=await send(url);
 assert.equal(res.status,200);
 assert.equal(res.headers.get('X-World63-Map'),pin.revision);
 assert.equal(res.headers.has('ETag'),false);
 assert(res.headers.get('Content-Security-Policy').includes(origin+bundle.prefix));
 const html=await res.text();
 assert.equal(html.split('id="nationalMapBinding"').length,2);
 for(const link of bundle.browser.links)assert(html.includes(link));
 assert.equal((await send(url,{user:null})).status,302);
 assert.equal((await send(url,{user:'unborn'})).headers.has('X-World63-Map'),false);
 assert.equal(app.scheduled(),37);
 assert.equal(await (await send('/news')).text(),'original /news');
 assert.equal(await (await send(bundle.browser.prefix+'city2d-grid.js')).text(),'original /world63-assets/city2d-grid.js');
 assert((await (await send(bundle.browser.prefix+'city2d-rebuild-game.js')).text()).includes('prepareRebuildGame'));
 assert.equal((await send(bundle.browser.prefix+'open-world.html')).status,404);
 const file=bundle.prefix+'manifest.json';
 assert.equal((await send(file,{user:null})).status,401);
 assert.equal((await send(file+'?new')).status,404);
 assert.equal((await send(file)).headers.get('ETag'),'"'+pin.manifestDigest+'"');
 await call('pose',null,{user:'missing',status:401});
 await call('pose',null,{headers:{'If-Match':'invalid'},status:412});
 await call('pose',{action:'enter'},{headers:{Origin:'https://example.invalid'},status:403});
 damage();assert.equal((await send(file)).status,503);
 stop();assert.equal((await send(file)).status,404);
 assert.equal((await send(url)).headers.has('X-World63-Map'),false);
 assert.equal(db.prepare('SELECT COUNT(*) n FROM world63_map_journeys_v1').get().n,0);
});
run('official actor starts once, private rights and destination survive cold workers, old tables unchanged',async t=>{
 const {db,call,clock,appReset,pin}=await setup(t);
 const before=()=>db.prepare("SELECT * FROM society_entities ORDER BY entity_id").all();
 const original=before();
 const p=await call('pose');
 assert(p.ok&&p.scope&&p.journey.ok);assert.equal(p.pose.scene,'street');
 assert.equal(p.scope,sha(JSON.stringify(['xile-world63-visual-return:v1',epochId,epochAt,'one',1])));
 assert.equal(p.pose.seq,0);
 const key='xlb-yd-jc-01-village-0235-1s';
 const ref=await call('search',{term:key});
 assert.equal(ref.rows[0].id,key);
 assert.equal((await call('search',{term:ref.rows[0].name})).rows[0].id,key);
 assert.equal((await call('search',{term:'我的产权人'})).rows.length,0);
 assert.equal((await call('guide',{door:key})).door,key);
 const move={action:'move',pin,seq:0,points:[[p.pose.point[0]+30000,p.pose.point[1]+20000]]};
 const denied=await call('pose',move);
 assert(!denied.ok);
 assert.equal(denied.pose.seq,0);
 clock.motionMs+=100;
 appReset();
 const resumed=await call('pose');
 assert.equal(resumed.guide,key);
 assert.deepEqual(resumed.pose,p.pose);
 const q=await call('pose',null,{user:'two'});
 assert.notEqual(q.scope,p.scope);
 assert.equal(q.guide,null);
 const rows=db.prepare("SELECT * FROM world63_map_journeys_v1").all();
 assert.equal(rows.length,2);
 for(const row of rows){
  assert.notEqual(row.scope,p.scope);
  assert.equal(JSON.parse(row.state_json).subject,undefined);
  assert(!row.state_json.includes('person-one'));
 }
 assert.deepEqual(before(),original);
});
run('concurrent entry, life change and inactive stale commands stay isolated',async t=>{
 const {db,call,set,clock,appReset}=await setup(t);
 const [a,b]=await Promise.all([call('pose'),call('pose')]);
 assert.equal(a.scope,b.scope);
 assert.equal(db.prepare('SELECT seq FROM world63_map_journeys_v1').get().seq,1);
 const rows=await Promise.all(['shop','school'].map(door=>call('guide',{door}).catch(()=>null)));
 assert(rows.some(x=>x?.ok));
 const current=await call('pose');
 assert(['shop','school'].includes(current.guide));
 set('one',{generation:2});
 appReset();clock.motionMs+=30;
 const next=await call('pose');
 assert.notEqual(current.scope,next.scope);
 assert.equal(next.guide,null);
 set('one',{generation:2,lifeStatus:'deceased'});
 await call('pose',null,{status:503});
 assert.equal(db.prepare('SELECT COUNT(*) n FROM world63_map_journeys_v1').get().n,2);
});
run('old indoor key restores a real floor and expired rights never open a new home',async t=>{
 const {db,call,set,appReset,pin}=await setup(t);
 db.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?)').run('one','shop:1',40,80,0,1);
 const p=await call('pose');
 assert.equal(p.pose.scene,'indoor');assert.equal(p.pose.door,'shop');
 appReset();
 assert.deepEqual((await call('pose')).pose,p.pose);
 set('two',{lease:{until:1,door:'home',room:'101',home:'home#101',floor:1}});
 const other=await call('pose',null,{user:'two'});
 const denied=await call('pose',{pin,action:'enter',door:'home',seq:other.pose.seq,points:[]},{user:'two'});
 assert.equal(denied.ok,false);
 assert.equal(denied.pose.scene,'street');
});

// A single synthetic record is created and positioned in :memory: before
// each scenario. Neither the worker nor a public command has a setter.
function placeTestActor(db,point,district){
 assert.equal(db.prepare('SELECT COUNT(*) n FROM world63_map_journeys_v1').get().n,1);
 const record=JSON.parse(db.prepare('SELECT state_json FROM world63_map_journeys_v1').get().state_json);
 Object.assign(record.ground.pose,{point,district});
 db.prepare('UPDATE world63_map_journeys_v1 SET state_json=?').run(JSON.stringify(record));
}
function progress(clock,time){
 assert(Number.isSafeInteger(time)&&time>=clock.motionMs);
 clock.motionMs=time;clock.worldMs=time*50;
}

run('one pedestrian or passenger per life, cold rotorcraft exit and original street confirmation',async t=>{
 const {db,call,appReset,clock,pin}=await setup(t);
 const {helicopterSites}=await import('../../../../site/city2d-rebuild-air-sites.js');
 const site=helicopterSites.find(s=>!s.reserve);
 const start=await call('pose'),headers={'X-Map-Actor':start.scope};
 assert(start.air.ok&&start.link.ok);
 placeTestActor(db,site.point,site.district);
 await call('air',null,{status:409});
 await call('air',null,{headers,user:'two',status:409});
 const request=(body=null)=>call('air',body,{headers});
 const menu=await request();
 const entry=menu.actions.find(a=>a.id==='enter');
 assert.equal(entry?.fields.siteId,site.id);
 const command={seq:menu.seq,id:entry.id,...entry.fields};
 assert.equal((await request({...command,seat:2})).ok,false);
 const begun=await request(command);
 assert(begun.ok,begun.reason);
 assert.equal((await request(command)).reason,'out-of-date');
 assert.equal((await call('pose',{action:'move',pin,seq:0,points:[]})).reason,'journey-active');
 assert.equal((await call('metro',{id:'enter',seq:0})).reason,'journey-active');
 assert.equal((await call('link',{id:'wait',seq:0,siteId:'tram-0',to:'a',service:'b'},{headers})).reason,'busy');
 await call('guide',{door:site.door});
 appReset();
 const reboot=await call('pose');
 assert(reboot.air.held);assert.deepEqual(reboot.air.pose,begun.pose);
 assert.equal(reboot.guide,site.door);
 progress(clock,begun.nowMs+begun.pose.remainingMs);
 const desk=await request();assert.equal(desk.pose.stage,'desk');
 const exit=await request({id:'exit',seq:desk.seq});
 assert.equal(exit.pose.stage,'exit');
 assert.equal((await request({id:'ack',seq:exit.seq})).ok,false);
 progress(clock,exit.nowMs+exit.pose.remainingMs);
 assert.equal((await request({id:'ack',seq:exit.seq})).settled,true);
 appReset();
 const finish=await call('pose');
 assert.deepEqual(finish.pose.point,site.point);
 assert.equal(finish.pose.seq,start.pose.seq+1);assert.equal(finish.air.pose,null);
 const row=db.prepare('SELECT state_json FROM world63_map_journeys_v1').get();
 assert(!row.state_json.includes('person-one'));assert(!row.state_json.includes(start.scope));
});

run('real K102 gate, confirmed free trial, wrong offers, cold resumption and arrival on a different street',async t=>{
 const {db,call,appReset,clock}=await setup(t);
 const {railOptions}=await import('../../../../site/city2d-rebuild-link-rail.js');
 const start=await call('pose'),headers={'X-Map-Actor':start.scope};
 const request=(body=null)=>call('link',body,{headers});
 const get=await request({id:'nearby',seq:0});
 assert(get.ok,get.reason);assert.equal(get.railway.length,10);
 const station=get.railway.find(s=>railOptions(s.siteId).some(a=>a.service==='K102'));
 const leg=railOptions(station.siteId).find(a=>a.service==='K102');
 const {siteId,to,service}=leg;
 const district=(await call('search',{term:siteId.slice(8)})).rows[0].district;
 placeTestActor(db,station.point,district);
 const before=await request({id:'plan',seq:0,siteId,to,service});
 assert(before.plan.canStart);
 assert.equal(before.plan.fare.amount,0);assert.equal(before.plan.fare.payable,true);
 const begun=await request({id:'wait',seq:0,siteId,to,service});
 assert(begun.ok,begun.reason);
 const {readyMs,run}=begun.pose;progress(clock,Math.max(run.openMs,readyMs));
 const menu=await request(),board=menu.actions.find(a=>a.id==='board');
 assert.equal(board.disabled,false);
 const ticket={id:'board',seq:menu.seq,runId:board.runId,offer:board.offer};
 assert.equal((await request({...ticket,offer:'f'.repeat(64)})).reason,'fare-changed');
 const seat=await request(ticket);assert(seat.ok,seat.reason);assert.equal(seat.receipt.amount,0);
 assert.equal((await request(ticket)).reason,'stale-visit');
 appReset();progress(clock,Math.floor((run.departMs+run.arriveMs)/2));
 const mid=await call('pose');
 assert.equal(mid.link.pose.stage,'ride');assert.equal(mid.link.receipt.id,seat.receipt.id);
 assert.deepEqual(mid.pose.point,station.point);
 assert.equal((await call('air',{id:'enter',seq:0},{headers})).reason,'journey-active');
 progress(clock,run.alightMs);
 const out=await request({id:'alight',seq:seat.seq});
 assert.equal(out.pose.stage,'alight');progress(clock,out.pose.stageEndsMs);
 const exit=await request({id:'exit',seq:out.seq});
 assert.equal(exit.pose.stage,'exit');progress(clock,exit.pose.stageEndsMs);
 const done=await request({id:'ack',seq:exit.seq});assert.equal(done.settled,true);
 appReset();
 const end=await call('pose');
 assert.equal(end.link.pose,null);assert.deepEqual(end.pose.point,before.plan.toPoint);
 assert.equal(end.pose.seq,start.pose.seq+1);
 assert.equal(db.prepare('SELECT COUNT(*) n FROM society_receipts WHERE delta!=0').get().n,0);
});

run('paid metro checks the exact offer, commits once in the child branch and survives reload',async t=>{
 const {db,call,clock,appReset}=await setup(t,{commercial:true});
 const district='YD-XL-XLC-YX';
 const {metro}=JSON.parse(read('worker-r912/map/districts/'+district+'.json'));
 const line=metro.lines.find(l=>l.stations.length===20);
 const [from]=line.stations,to=line.stations.at(-1);
 const balance=()=>db.prepare("SELECT deposit FROM bank_accounts WHERE user_id='one'").get().deposit;
 await call('pose');placeTestActor(db,from.point,district);
 const entry=await call('metro',{id:'enter',lineId:line.id,stationId:from.id,exitId:from.id,seq:0});
 assert(entry.ok&&entry.metered,entry.reason);
 progress(clock,entry.saved.proof.readyMs+10);
 const platform=await call('metro');
 assert.equal(platform.pose.stage,'platform');
 assert(platform.fare?.payable,JSON.stringify(platform.fare));
 const choose=await call('metro',{id:'choose:'+to.id,seq:platform.seq});
 assert.equal(choose.fare.amount,2);
 const waiting=await call('metro',{id:'wait',seq:choose.seq});
 assert(waiting.ok&&waiting.fare.offer);
 progress(clock,Math.max(clock.motionMs,waiting.pose.openMs+20));
 const bad=await call('metro',{id:'board',seq:waiting.seq});
 assert.equal(bad.reason,'fare-changed');
 const board={id:'board',seq:waiting.seq,offer:waiting.fare.offer};
 assert.equal((await call('metro',{...board,offer:'0'.repeat(64)})).reason,'fare-changed');
 assert.equal((await call('metro',{...board,amount:1})).reason,'fare-changed');
 assert.equal(balance(),300);
 const result=await call('metro',board);
 assert(result.ok,result.reason);
 assert.equal(result.pose.stage,'ride');
 assert.equal(balance(),298);
 assert.equal((await call('metro',board)).ok,false);
 appReset();
 const ride=await call('metro');
 assert.equal(ride.pose.runId,waiting.pose.runId);
 assert.equal(ride.card.spent,2);
 assert.equal(balance(),298);
 const ticket=db.prepare('SELECT * FROM world63_transit_tickets_v1').all();
 assert.equal(ticket.length,1);assert.equal(ticket[0].destination,to.id);assert.equal(ticket[0].paid,2);
 assert.equal(db.prepare('SELECT firm FROM world63_transit_operations_v1').get().firm,8);
 const check=await call('metro',{id:'statement',lineId:line.id});
 assert(check.ok);assert.equal(check.detail.rows[0].fares,2);
 assert.equal(check.detail.rows[0].passengerLegs,1);
 assert.equal(check.detail.tickets,undefined);
 const account=await call('metro',{id:'statement',lineId:null});
 assert.equal(account.detail.tickets[0].paid,2);
 const other=await call('metro',{id:'statement',lineId:null},{user:'two'});
 assert.equal(other.detail.tickets.length,0);
 assert.equal(balance(),298);
});

run('HSR uses the carrier on the verified journey with an explicit price; boarding never debits twice',async t=>{
 const {db,call,clock,appReset}=await setup(t,{commercial:true});
 const {railOptions}=await import('../../../../site/city2d-rebuild-link-rail.js');
 const start=await call('pose'),headers={'X-Map-Actor':start.scope};
 const request=body=>call('link',body,{headers});
 const get=await request({id:'nearby',seq:0});
 const station=get.railway.find(s=>railOptions(s.siteId).some(a=>a.service.startsWith('G')));
 const {siteId,to,service}=railOptions(station.siteId).find(a=>a.service.startsWith('G'));
 const district=(await call('search',{term:siteId.slice(8)})).rows[0].district;
 placeTestActor(db,station.point,district);
 const before=await request({id:'plan',seq:0,siteId,to,service});
 const q=before.plan.fare;
 assert(q.amount>=5&&q.payable,JSON.stringify(q));
 const begun=await request({id:'wait',seq:0,siteId,to,service});
 const {readyMs,run}=begun.pose;progress(clock,Math.max(run.openMs,readyMs));
 const menu=await request(),board=menu.actions.find(a=>a.id==='board');
 assert.equal(board.disabled,false);
 const ticket={id:'board',seq:menu.seq,runId:board.runId,offer:board.offer};
 const invalid=await request({...ticket,offer:'0'.repeat(64)});assert(!invalid.ok);
 const seat=await request(ticket);assert(seat.ok,seat.reason);assert.equal(seat.receipt.amount,q.amount);
 appReset();
 assert.equal((await request(ticket)).reason,'stale-visit');
 assert.equal(db.prepare("SELECT deposit FROM bank_accounts WHERE user_id='one'").get().deposit,300-q.amount);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_transit_tickets_v1').get().n,1);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_transit_cards_v1').get().n,0);
});

async function paidTerminal(t){
 const {call,clock,db,appReset}=await setup(t,{commercial:true});
 const {airports}=await import('../../../../site/city2d-rebuild-air-airport.js');
 const airport=airports[0],p=await call('pose'),headers={'X-Map-Actor':p.scope};
 placeTestActor(db,airport.point,airport.district);
 let state=await call('air',null,{headers});
 async function send(body=null){
  const reply=await call('air',body,{headers});
  assert(reply.ok,(body?.id??'query')+' '+reply.reason);
  state=reply;
  return state;
 }
 function command(id,match=()=>true){
  const candidate=state.actions.find(a=>a.id===id&&!a.disabled&&match(a.fields));
  assert(candidate,id+' unavailable: '+JSON.stringify(state.actions.map(a=>a.id)));
  return {id,seq:state.seq,...candidate.fields};
 }
 const step=(id,match)=>send(command(id,match));
 const at=time=>{progress(clock,Math.max(time,clock.motionMs));return send()};
 const ready=()=>state.pose?.remainingMs?at(clock.motionMs+state.pose.remainingMs):state;
 await step('enter-airport');await ready();
 assert.equal(state.pose.stage,'desk');
 async function apron(role=null){
  if(role)await step('duty-list',v=>v.role===role);else await step('flight-list');
  const expected=state.departures[0].run;
  await step('select-flight',v=>v.runId===expected.runId);
  const {transfer,run}=state.connection;
  await step('to-apron');
  await at(Math.max(transfer.endMs,run.boardOpenMs));
  assert.equal(state.pose.phase,'gate-open');
  return run;
 }
 async function arrive(plan){
  await at(plan.returning.endMs+15000);
  assert.equal(state.pose.stage,'outside');
  await step('ack');
  assert(state.settled);
 }
 return {db,appReset,at,ready,step,command,send,apron,arrive,call,get q(){return state},
  balance:()=>db.prepare("SELECT deposit FROM bank_accounts WHERE user_id='one'").get().deposit};
}
run('air ticket, seat, flight and income survive a cold scene without moving the old clock',async t=>{
 const f=await paidTerminal(t);
 const {airJourney}=await import('../../../../site/city2d-rebuild-air-journey.js');
 const run=await f.apron();
 const ticket=f.command('admit');
 const seat=await f.send(ticket);
 const row=f.db.prepare('SELECT * FROM world63_transit_tickets_v1').get();
 assert.equal(row.seat,1);assert.equal(row.run,run.runId);
 assert.equal(f.balance(),300-row.paid);assert(row.paid>40);
 const plan=airJourney(seat.itinerary);
 f.appReset();await f.send();assert.equal(f.q.itinerary.seat,1);
 await f.arrive(plan);
 assert.equal(f.balance(),300-row.paid);
});
for(const held of [false,true])run('air job applies, signs in, flies required tasks and posts one wage '+(held?'after an account hold':'to the original account'),async t=>{
 const f=await paidTerminal(t);
 const {airJourney}=await import('../../../../site/city2d-rebuild-air-journey.js');
 const {dutyTasks}=await import('../air/mission.mjs');
 await f.step('train-cabin');await f.ready();await f.step('jet-brief');await f.ready();
 const row=Math.ceil(f.q.lesson.attention/2);
 for(const id of ['jet-row-'+row,'jet-verify','jet-arm','jet-secure','jet-respond','jet-stash',
  'jet-ready','jet-disarm','finish-training']){
  await f.ready();await f.step(id);
 }
 await f.step('jobs');await f.step('apply-cabin');await f.step('accept-job');
 const run=await f.apron('cabin');
 const duty=await f.step('sign-duty');
 const plan=airJourney(duty.itinerary);
 const rolePay=f.db.prepare('SELECT wage,held FROM world63_transit_crews_v1 WHERE run=?').get(run.runId);
 assert.equal(rolePay.wage,211); // 银杏区 714625 分 × 1.3 / 44 班
 assert.equal(f.balance(),300);
 f.appReset();
 for(const q of dutyTasks(plan.carriage)){await f.at(q.openMs+1);await f.step(q.answer)}
 const lastAction=dutyTasks(plan.carriage).at(-1).openMs+1;
 const interval=(lastAction-duty.itinerary.at)*50;
 const due=Math.floor(rolePay.wage*interval/14400000);assert(due>0&&due<=rolePay.held);
 if(held)f.db.exec("UPDATE bank_accounts SET frozen=1 WHERE user_id='one'");
 await f.arrive(plan);
 if(held){
  assert.equal(f.balance(),300);
  const q=await f.call('metro',{id:'statement',lineId:null});
  assert.equal(q.detail.pending,due);
  const claim={id:'claim',receipt:q.detail.claim};
  assert.equal((await f.call('metro',claim)).ok,false);
  f.db.exec("UPDATE bank_accounts SET frozen=0 WHERE user_id='one'");
  assert.equal((await f.call('metro',claim,{user:'two'})).ok,false);
  assert.equal((await f.call('metro',claim)).ok,true);
  assert.equal((await f.call('metro',claim)).ok,false);
 }
 assert.equal(f.balance(),300+due);
 const payout=f.db.prepare('SELECT worked_ms,carry,earned FROM world63_transit_crews_v1 WHERE run=?').get(run.runId);
 assert.deepEqual(Object.values(payout),[interval,rolePay.wage*interval%14400000,due]);
 assert.equal(f.db.prepare('SELECT paid FROM world63_transit_crews_v1 WHERE run=?').get(run.runId).paid!=null,true);
 f.appReset();await f.send();assert.equal(f.q.staff.last.status,'paid');
 assert.equal(f.q.staff.last.amount,due);
 assert.equal(f.balance(),300+due);assert.equal(f.db.prepare('SELECT SUM(wages) n FROM world63_transit_operations_v1').get().n,due);
 assert.equal(f.db.prepare('SELECT SUM(reserve) n FROM world63_transit_operations_v1').get().n,0);
});

run('sealed street observer rejects foreign, invented, first-open and unsupported data without saving',async t=>{
 const {call,db,env}=await setup(t,{commercial:true});
 const snap=()=>JSON.stringify(db.prepare('SELECT * FROM world63_map_journeys_v1 ORDER BY scope').all());
 const before=snap();
 const mode='historical-v1',body={mode};
 await call('crowd',body,{status:403});
 await call('crowd',null,{status:405});
 const scope=sha(JSON.stringify(['xile-world63-visual-return:v1',epochId,epochAt,'one',1]));
 const headers={'X-Map-Actor':scope},opts={headers};
 assert.equal((await call('crowd',body,opts)).ok,false);
 assert.equal(snap(),before);
 const p=await call('pose');
 assert.equal(p.scope,scope);
 const saved=snap();
 await call('crowd',body,{user:'two',headers,status:403});
 assert.equal((await call('crowd',body,opts)).reason,'not-enabled');
 let reads=0;
 const bucket={get:async()=>{reads++;return null}};
 Object.assign(env,{WORLD63_ANONYMOUS_STREET_PROJECTION:'owner-approved-read-v1',
  WORLD63_CURRENT_ACTIVITY_SCENE_READ:'owner-approved-read-v1',
  WORLD63_CURRENT_ACTIVITY_SCENE_LAYOUT:'wide-v1',XILE_CURRENT_LIFE_R2:bucket,WORLD63_NATIONAL_LIFE_INPUTS:bucket});
 for(const bad of [{mode:'invented'},{mode,x:0,y:0},{mode,district:p.pose.district},{mode,ordinal:7}]){
  const q=await call('crowd',bad,opts);
  assert.equal(q.ok,false);assert.deepEqual(q.plans,[]);
 }
 const r=await call('crowd',body,opts);
 // This local test clock predates the sealed epoch. Never read a frame
 // from an unrelated generation or claim a current national result.
 assert.equal(r.available,false);assert.equal(r.reason,'not-authorized');assert.deepEqual(r.plans,[]);
 assert.equal(snap(),saved);assert.equal(reads,0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from '../development/society/preview.mjs';
import {processWorld} from '../development/society/worker.mjs';
import {activeDepotTitle} from '../site/city2d-depot-title.js';
import {expressLinks,motorway,verifiedRoadMouth} from '../site/city2d-highway.js';
import {seats} from '../site/city2d-nation-data.js';
import {models} from '../site/city2d-vehicles.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {driveSurface,clearDriveHull} from '../site/city2d-drive-ground.js';
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const start=source.indexOf('function highwayCommandClaim('),end=source.indexOf('function activateHighway',start);
assert.ok(start>=0&&end>start);
const block=source.slice(start,end);
const societySource=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8');
function harness({snapshot,post,read,initial,scope,vehicle,present=true,denied=()=>false}){
 let roadTrip=initial,roadPosting=false,drivingRegistered=vehicle,throttle=10,posts=0,reads=0,leaves=0;
 let currentScope=scope,current=snapshot;
 const ids=new WeakMap();
 let initialPoint=initial.point?.(initial.at,initial.side),x=initialPoint?.x??initial.at,y=initialPoint?.y??initial.side;
 const cityNames=['起点','终点'],messages=[],tell=v=>messages.push(v),refreshToll=()=>{},online={refresh:async()=>present};
 function leaveRoad(){leaves++;roadTrip=null}
 const society={tradeSnapshot:()=>current,visualReturnScope:()=>currentScope,sessionRejected:()=>false,
  highwayTerminalRequestId:c=>ids.get(c),highwayTerminalDenied:denied,
  compete:async c=>{posts++;const request=crypto.randomUUID();ids.set(c,request);const r=await post({...c,request});if(r?.me)current=r;return r},
  refreshResidents:async()=>{reads++;const r=await read();if(r?.me)current=r;return r}};
 const api=eval(block+';({sync:syncHighway,read:readHighwayReceipt})');
 return {...api,messages,counts:()=>({posts,reads,leaves}),held:()=>!!initial.commandHold,body:()=>({x,y}),throttle:()=>throttle,setScope:v=>currentScope=v,setBody:(a,b)=>{x=a;y=b}}
}
async function fixture(t){
 t.mock.timers.enable({apis:['Date'],now:1700000000000});
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 env.WORLD63_HIGHWAY_TOLL='isolated';env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:3600000,rate:50,paused:false});
 const {id}=await guest(env.db,2);
 await processWorld(env,id,{type:'introduce',resident:0,request:'intro-fixture'});
 const person=JSON.parse(env.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(id).body);
 person.caravan={city:0,model:0,plate:'喜·00001',purchased:3600000,insuredUntil:3600000+365*86400000};
 person.cid='isolated-highway-character';person.generation=1;
 env.db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(JSON.stringify(person),id);
 const title=activeDepotTitle({me:person,now:3600000},()=>true);
 const road=expressLinks()[0],q=motorway(...seats[road.from].center.map(n=>n*24000),road.to,{surveyOnly:true,expressId:road.id});
 const map=expand(region(simulate(0)),0,()=>{});
 const canEnter=p=>driveSurface(map.at(p.x,p.y),p.x,p.y)==='paved'&&clearDriveHull(map,models.sedan,p.x,p.y,p.heading);
 const mouth=verifiedRoadMouth(q,{x:0,y:0,heading:0},()=>true,{canEnter});assert.ok(mouth.target);
 let serial=0;
 function pose(at,side=q.side){
  const point=q.point(at,side);
  env.db.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,?,?)').run(id,'road-alias','street',Math.round(point.x),Math.round(point.y),1,Date.now());
  env.db.prepare('INSERT OR REPLACE INTO society_outfits VALUES(?,?)').run(id,JSON.stringify({angle:point.heading}));
 }
 pose(mouth.at);
 const begin=await processWorld(env,id,{type:'highwayJourney',op:'begin',vehicle:title.key,request:'road-begin-fixture',to:road.to,expressId:road.id,at:mouth.at});
 const j=begin.me.highwayJourney;
 // The isolated original owner produces the journey scope. Adapt the
 // authenticated envelope that the ordinary deployed GET adds, never the
 // actual route/paid/last/receipt fields.
 const expose=r=>({...r,visualReturnScope:j.scope,me:{...r.me,cid:person.cid,generation:person.generation}});
 const trip={official:true,journey:j.id,destination:1,at:j.at,side:j.side,speed:10,cruise:true,gates:q.gates.map(g=>({...g})),point:q.point.bind(q)};
 const post=c=>processWorld(env,id,{...c,request:c.request??'road-command-fixture-'+(++serial)}).then(expose);
 const read=()=>processWorld(env,id).then(expose);
 const count=()=>env.db.prepare("SELECT COUNT(*) n FROM society_receipts WHERE actor=? AND json_extract(command,'$.type')='highwayJourney'").get(id).n;
 return {trip,post,read,pose,begin:expose(begin),scope:j.scope,vehicle:title.key,count,env,id,q};
}
test('actual same-owner abort commits once but dropped acknowledgement never pretends arrival or reposts', {skip:process.env.CITY_NATIONAL!=='1'},async t=>{
 const f=await fixture(t);
 const h=harness({snapshot:f.begin,scope:f.scope,vehicle:f.vehicle,initial:f.trip,post:async c=>{await f.post(c);return {error:'lost'}},read:async()=>{const r=await f.read();return {...r,me:{...r.me,verifiedHighwayEnd:undefined}}}});
 await h.sync(f.trip,'abort');assert.equal(f.count(),2);assert.equal(h.held(),true);assert.equal(h.throttle(),0);
 assert.equal((await f.read()).me.highwayJourney,undefined);
 await h.sync(f.trip,'abort');await h.sync(f.trip,'checkpoint');await h.read(f.trip);
 assert.deepEqual(h.counts(),{posts:1,reads:1,leaves:0});assert.equal(f.count(),2);
 assert.equal(h.held(),true);assert.match(h.messages.at(-1),/没有可核实的原结束回执/);const foot=f.trip.point(f.trip.at,f.trip.side);assert.deepEqual(h.body(),{x:foot.x,y:foot.y});
});
test('real positive checkpoint recovers after an exact owner read, while wrong role or a failed read cannot', {skip:process.env.CITY_NATIONAL!=='1'},async t=>{
 const f=await fixture(t);t.mock.timers.tick(1000);f.trip.at+=100;f.pose(f.trip.at);
 let kind='wrong';
 const h=harness({snapshot:f.begin,scope:f.scope,vehicle:f.vehicle,initial:f.trip,post:async c=>{await f.post(c);return {error:'lost'}},
  read:async()=>{const r=await f.read();if(kind==='wrong')return {...r,me:{...r.me,generation:undefined},life:{generation:2}};if(kind==='down')throw Error('down');return {...r,me:{...r.me,generation:undefined},life:{generation:1}}}});
 assert.equal(await h.sync(f.trip),false);assert.equal(f.count(),2);
 assert.equal(await h.read(f.trip),false);kind='down';assert.equal(await h.read(f.trip),false);
 kind='ready';assert.equal(await h.read(f.trip),true);
 assert.equal(h.held(),false);assert.equal(h.throttle(),0);assert.deepEqual(h.counts(),{posts:1,reads:3,leaves:0});assert.equal(f.count(),2);
 assert.equal((await f.read()).me.highwayJourney.at,f.trip.at)
});
test('an actual acknowledged abort takes normal departure path; no read or repeated ending', {skip:process.env.CITY_NATIONAL!=='1'},async t=>{
 const f=await fixture(t);const h=harness({snapshot:f.begin,scope:f.scope,vehicle:f.vehicle,initial:f.trip,
  post:async c=>{const {visualReturnScope,...posted}=await f.post(c);return posted},read:f.read});
 assert.equal(await h.sync(f.trip,'abort'),true);assert.equal(h.held(),false);
 assert.deepEqual(h.counts(),{posts:1,reads:0,leaves:1});assert.equal(f.count(),2)
});
test('known original toll refusal preserves explicit ordinary retry; generic uncertainty does not claim refusal',()=>{
 const a=societySource.indexOf('const highwayRejectedReasons='),b=societySource.indexOf('// An original highway begin may carry',a);
 const c=societySource.indexOf('function societyCommandFailure(',b),d=societySource.indexOf('\n}',c)+2;
 assert.ok(a>=0&&b>a&&c>b&&d>c);
 const responseFormat=r=>r.format;
 const {classify,failure}=eval(societySource.slice(a,b)+societySource.slice(c,d)+';({classify:highwayCommandDefiniteRejection,failure:societyCommandFailure})');
 const command={type:'highwayJourney',op:'toll'},error='请检查银行开户、冻结状态和存款余额';
 assert.equal(classify(command,{status:409,redirected:false,format:'JSON'},{error}),true);
 for(const r of [{status:503,redirected:false,format:'JSON'},{status:409,redirected:true,format:'JSON'},{status:409,redirected:false,format:'HTML'}])assert.equal(classify(command,r,{error}),false);
 assert.equal(failure(command,error,true).commandOutcome,'rejected');assert.equal(failure(command,error,false).commandOutcome,'unconfirmed');
 const j={scope:'s',vehicle:'v',id:'j',x:1,y:2,to:1,expressId:null,at:3,side:4,last:10,paid:[],etc:false};
 const snapshot={visualReturnScope:'s',me:{cid:'c',generation:1,highwayJourney:j}};
 const trip={official:true,journey:'j',at:3,side:4,gates:[],speed:2,cruise:true};
 return (async()=>{const h=harness({snapshot,scope:'s',vehicle:'v',initial:trip,post:async()=>({error,commandOutcome:'rejected'}),read:async()=>snapshot});
 assert.equal(await h.sync(trip,'toll',{gate:'g'}),false);assert.equal(h.held(),false);assert.equal(h.counts().posts,1)})();
});
test('real frame and original toll/guide entry points cannot reissue unresolved action',()=>{
 assert.match(source,/if\(roadPosting\|\|trip\.commandHold\)\{streetTransmission\.reset\(\);throttle=0;return\}/);
 assert.match(source,/if\(trip!==roadTrip\|\|trip\.waitingGate!==gate\|\|roadPosting\|\|trip\.commandHold\)return false/);
 assert.match(source,/if\(trip\?\.commandHold\)\{[\s\S]{0,650}只读核对正式道路记录/);
 assert.match(source,/if\(roadPosting\|\|trip!==roadTrip\|\|!trip\.official\|\|trip\.commandHold\)return false/);
});
test('real gate fee committed once with lost ACK only releases the exact originally paid gate', {skip:process.env.CITY_NATIONAL!=='1'},async t=>{
 const f=await fixture(t),gate=f.q.gates[0];assert.ok(gate);
 // Accelerated, explicit isolated original test clock; actual presence and
 // checkpoint geometry remain checked by the original owner every step.
 while(f.trip.at<gate.at){
  t.mock.timers.tick(8000);f.trip.at=Math.min(f.trip.at+6000,gate.at);f.pose(f.trip.at);
  await f.post({type:'highwayJourney',op:'checkpoint',vehicle:f.vehicle,journey:f.trip.journey,at:f.trip.at,side:f.trip.side});
 }
 t.mock.timers.tick(1000);f.pose(gate.at);
 await f.post({type:'highwayJourney',op:'checkpoint',vehicle:f.vehicle,journey:f.trip.journey,at:f.trip.at,side:f.trip.side});
 const initial=await f.read();f.trip.waitingGate=f.trip.gates[0];
 f.env.db.prepare('UPDATE bank_accounts SET deposit=2 WHERE user_id=?').run(f.id);
 t.mock.timers.tick(1000);f.pose(gate.at);
 const h=harness({snapshot:initial,scope:f.scope,vehicle:f.vehicle,initial:f.trip,post:async c=>{await f.post(c);return {error:'lost'}},read:f.read});
 assert.equal(await h.sync(f.trip,'toll',{gate:gate.id,method:'人工'}),false);
 assert.equal(f.trip.waitingGate.paid,false);await h.sync(f.trip,'toll',{gate:gate.id,method:'人工'});
 assert.equal(await h.read(f.trip),true);assert.equal(f.trip.waitingGate,undefined);
 const db=f.env.db;assert.equal(db.prepare("SELECT COUNT(*) n FROM society_receipts WHERE actor=? AND delta=-2").get(f.id).n,1);
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(f.id).deposit,0);
 assert.deepEqual(h.counts(),{posts:1,reads:1,leaves:0});
});
test('definite old terminal refusal remains a reversible route, not an unknown receipt or per-frame repeated completion',async()=>{
 const j={scope:'s',vehicle:'v',id:'j',x:1,y:2,to:1,expressId:null,at:3,side:4,last:10,paid:[],etc:false};
 const snapshot={visualReturnScope:'s',me:{cid:'c',generation:1,highwayJourney:j}};
 const trip={official:true,journey:'j',at:3,side:4,gates:[],speed:2,cruise:true};
 const h=harness({snapshot,scope:'s',vehicle:'v',initial:trip,post:async()=>({error:'尚未抵达真实道路终点',commandOutcome:'rejected'}),read:async()=>snapshot});
 assert.equal(await h.sync(trip,'finish'),false);assert.equal(h.held(),false);assert.deepEqual(trip.terminalRefusal,{at:3,op:'finish'});
 assert.match(source,/if\(trip\.official\)\{if\(!trip\.terminalRefusal\)void syncHighway\(trip,'finish'\);return\}/);
 assert.match(source,/if\(!roadPosting&&!trip\.terminalRefusal\)void syncHighway\(trip\).then\(ok=>ok&&syncHighway\(trip,'abort'\)\)/);
 assert.match(source,/if\(trip\.terminalRefusal&&Math\.abs\(trip\.at-trip\.terminalRefusal\.at\)>1\)delete trip\.terminalRefusal/);
});

test('real new original terminal receipt releases only the still-held exact active car endpoint with no second POST', {skip:process.env.CITY_NATIONAL!=='1'},async t=>{
 const f=await fixture(t);let variant='other';
 const h=harness({snapshot:f.begin,scope:f.scope,vehicle:f.vehicle,initial:f.trip,post:async c=>{await f.post(c);return {error:'lost'}},
  read:async()=>{const r=await f.read(),q=r.me.verifiedHighwayEnd;
   assert.ok(q);
   if(variant==='other')return {...r,me:{...r.me,verifiedHighwayEnd:{...q,cid:'other'}}};
   if(variant==='wrongPoint')return {...r,me:{...r.me,verifiedHighwayEnd:{...q,point:{...q.point,x:q.point.x+8}}}};
   if(variant==='wrongRequest')return {...r,me:{...r.me,verifiedHighwayEnd:{...q,receiptId:crypto.randomUUID()}}};
   return r}});
 assert.equal(await h.sync(f.trip,'abort'),false);assert.equal(h.held(),true);
 for(const kind of ['other','wrongPoint','wrongRequest']){variant=kind;assert.equal(await h.read(f.trip),false);assert.equal(h.held(),true)}
 const point=f.trip.point(f.trip.at,f.trip.side);variant='ready';
 h.setBody(point.x+10,point.y);
 assert.equal(await h.read(f.trip),false);assert.equal(h.held(),true);
 h.setBody(point.x,point.y);
 assert.equal(await h.read(f.trip),true);assert.equal(h.held(),false);
 assert.deepEqual(h.counts(),{posts:1,reads:5,leaves:1});assert.equal(f.count(),2);
 assert.match(h.messages.at(-1),/原入口退出回执已核对/);
});

test('missing current claim or failed presence never submits a terminal action',async()=>{
 const j={scope:'s',vehicle:'v',id:'j',x:1,y:2,to:1,expressId:null,entryAt:3,at:3,side:44,last:10,paid:[],etc:false};
 for(const present of [true,false]){
  const snapshot={visualReturnScope:'s',me:{cid:'c',generation:1,highwayJourney:present?null:j}};
  const trip={official:true,journey:'j',at:3,side:44,gates:[],speed:2,cruise:true};
  const h=harness({snapshot,scope:'s',vehicle:'v',initial:trip,present,post:async()=>assert.fail(),read:async()=>assert.fail()});
  assert.equal(await h.sync(trip,'abort'),false);assert.equal(h.held(),false);
  assert.deepEqual(h.counts(),{posts:0,reads:0,leaves:0});
 }
});
test('a 200 without the exact terminal proof cannot clear a held trip',async()=>{
 const j={scope:'s',vehicle:'v',id:'j',x:1,y:2,to:1,expressId:null,entryAt:3,at:3,side:44,last:10,paid:[],etc:false};
 const snapshot={visualReturnScope:'s',me:{cid:'c',generation:1,highwayJourney:j}};
 const trip={official:true,journey:'j',at:3,side:44,gates:[],speed:2,cruise:true};
 const h=harness({snapshot,scope:'s',vehicle:'v',initial:trip,post:async()=>({me:{cid:'c',generation:1}}),read:async()=>snapshot});
 assert.equal(await h.sync(trip,'abort'),false);assert.equal(h.held(),true);
 assert.deepEqual(h.counts(),{posts:1,reads:0,leaves:0});
});
test('the authorized GET uses the real receipt reader and the terminal serializer retains its original request',()=>{
 const auth=readFileSync(new URL('../development/society/world63-auth-entry.mjs',import.meta.url),'utf8');
 assert.ok(auth.includes('ownerVisualReturn&&ownerCommunications&&visualReturnScope&&highwayEnabled(env,true)&&player?.privateHighwayEnd'));
 assert.ok(auth.includes('await verifiedHighwayEnd(state,user,visualReturnScope,version,query)'));
 assert.ok(auth.includes('if(proof)projected.me.verifiedHighwayEnd=proof'));
 assert.ok(societySource.includes('terminalRequestIds.set(command,JSON.parse(pending.body).request)'));
 assert.ok(societySource.includes('await waitTerminal(fetch('));
 assert.ok(societySource.includes('await waitTerminal(readSocietyResponse('));
});

test('a negative arriving during an old read requires another unchanged owner check',async()=>{
 let rejected=false;
 const j={scope:'s',vehicle:'v',id:'j',x:1,y:2,to:1,expressId:null,entryAt:3,at:3,side:44,last:10,paid:[],etc:false};
 const snapshot={visualReturnScope:'s',me:{cid:'c',generation:1,highwayJourney:j}};
 const trip={official:true,journey:'j',at:3,side:44,gates:[],speed:2,cruise:true};
 const h=harness({snapshot,scope:'s',vehicle:'v',initial:trip,post:async()=>({error:'timeout'}),
  denied:()=>rejected,read:async()=>{rejected=true;return snapshot}});
 await h.sync(trip,'abort');await h.read(trip);assert.equal(h.held(),true);
 await h.read(trip);assert.equal(h.held(),false);assert.deepEqual(trip.terminalRefusal,{at:3,op:'abort'});
 assert.deepEqual(h.counts(),{posts:1,reads:2,leaves:0});
});

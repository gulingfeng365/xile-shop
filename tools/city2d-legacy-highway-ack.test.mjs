import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {sandbox,guest} from '../development/society/preview.mjs';
import {processWorld} from '../development/society/worker.mjs';
import {activeDepotTitle} from '../site/city2d-depot-title.js';
import {expressLinks,motorway,verifiedRoadMouth} from '../site/city2d-highway.js';
import {seats} from '../site/city2d-nation-data.js';
import {models} from '../site/city2d-vehicles.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {driveSurface,clearDriveHull} from '../site/city2d-drive-ground.js';
assert.equal(process.env.CITY_NATIONAL,'1');assert.ok(process.env.XILE_LEGACY_HIGHWAY_ACK_PUBLIC_ROOT,'require captured actual old public assets');
const root=resolve(process.env.XILE_LEGACY_HIGHWAY_ACK_PUBLIC_ROOT);
const manifest=JSON.parse(readFileSync(new URL('../development/world63-legacy-highway-ack-packed-patch.json',import.meta.url),'utf8'));
const sig=b=>createHash('sha256').update(b).digest('hex');
for(const [p,h]of Object.entries(manifest.originalOwnerSourceBlobs)){
 const bytes=readFileSync(new URL('../'+p,import.meta.url)),blob=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
 assert.equal(blob,h,'exact unchanged original owner '+p);
}
assert.ok(!readFileSync(new URL('../development/society/highway-authority.mjs',import.meta.url),'utf8').includes('verifiedHighwayEnd'),'no unauthorized new private terminal proof');
function patch(before,pairs){
 let s=before;for(const [a,b]of pairs){assert.equal(s.split(a).length,2);s=s.replace(a,()=>b);}
 let reverse=s;for(const [a,b]of [...pairs].reverse()){assert.equal(reverse.split(b).length,2);reverse=reverse.replace(b,()=>a);}assert.equal(reverse,before);return s
}
const alt=manifest.predecessorAlternate,postVariant=manifest.variants.find(v=>v.n==='city2d.js'),oldHost=readFileSync(resolve(root,'site/city2d.js'),'utf8');
let preHost,postHost;
if(sig(oldHost)===alt.before){preHost=oldHost;postHost=patch(preHost,alt.predecessor2081);}
else {assert.equal(sig(oldHost),postVariant.before);postHost=oldHost;preHost=patch(postHost,alt.predecessor2081.map(([a,b])=>[b,a]).reverse());}
assert.equal(sig(preHost),alt.before);assert.equal(sig(postHost),postVariant.before);
const preCandidate=patch(preHost,manifest.legacyHost),source=patch(postHost,manifest.legacyHost);
assert.equal(sig(preCandidate),alt.after);assert.equal(sig(source),postVariant.after);
assert.equal(patch(preCandidate,alt.predecessor2081),source,'the independent current underpass host entry and ACK source commute exactly');
const start=source.indexOf('function highwayCommandClaim('),end=source.indexOf('function activateHighway',start);assert.ok(start>=0&&end>start);
const block=source.slice(start,end);
const oldSocial=readFileSync(resolve(root,'site/city2d-society.js'),'utf8'),socialVariant=manifest.variants.find(v=>v.n==='city2d-society.js');
assert.equal(sig(oldSocial),socialVariant.before);
const societySource=patch(oldSocial,manifest.legacySociety);assert.equal(sig(societySource),socialVariant.after);
function harness({snapshot,post,read,initial,scope,vehicle}){
 let roadTrip=initial,roadPosting=false,drivingRegistered=vehicle,throttle=10,posts=0,reads=0,leaves=0;
 let currentScope=scope,current=snapshot,body={x:initial.at,y:initial.side};
 const cityNames=['起点','终点'],messages=[],tell=v=>messages.push(v),refreshToll=()=>{},online={refresh:async()=>{}};
 function leaveRoad(){leaves++;roadTrip=null}
 const society={tradeSnapshot:()=>current,visualReturnScope:()=>currentScope,sessionRejected:()=>false,
  compete:async c=>{posts++;const r=await post(c);if(r?.me)current=r;return r},
  refreshResidents:async()=>{reads++;const r=await read();if(r?.me)current=r;return r}};
 const api=eval(block+';({sync:syncHighway,read:readHighwayReceipt})');
 return {...api,messages,counts:()=>({posts,reads,leaves}),held:()=>!!initial.commandHold,body:()=>body,throttle:()=>throttle,setScope:v=>currentScope=v}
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
 const trip={official:true,journey:j.id,destination:1,at:j.at,side:j.side,speed:10,cruise:true,gates:q.gates.map(g=>({...g}))};
 const post=c=>processWorld(env,id,{...c,request:'road-command-fixture-'+(++serial)}).then(expose);
 const read=()=>processWorld(env,id).then(expose);
 const count=()=>env.db.prepare("SELECT COUNT(*) n FROM society_receipts WHERE actor=? AND json_extract(command,'$.type')='highwayJourney'").get(id).n;
 return {trip,post,read,pose,begin:expose(begin),scope:j.scope,vehicle:title.key,count,env,id,q};
}
test('actual same-owner abort commits once but dropped acknowledgement never pretends arrival or reposts', {skip:process.env.CITY_NATIONAL!=='1'},async t=>{
 const f=await fixture(t);
 const h=harness({snapshot:f.begin,scope:f.scope,vehicle:f.vehicle,initial:f.trip,post:async c=>{await f.post(c);return {error:'lost'}},read:f.read});
 await h.sync(f.trip,'abort');assert.equal(f.count(),2);assert.equal(h.held(),true);assert.equal(h.throttle(),0);
 assert.equal((await f.read()).me.highwayJourney,undefined);
 await h.sync(f.trip,'abort');await h.sync(f.trip,'checkpoint');await h.read(f.trip);
 assert.deepEqual(h.counts(),{posts:1,reads:1,leaves:0});assert.equal(f.count(),2);
 assert.equal(h.held(),true);assert.match(h.messages.at(-1),/没有可核实的原结束回执/);assert.deepEqual(h.body(),{x:f.trip.at,y:f.trip.side});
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
 const f=await fixture(t);const h=harness({snapshot:f.begin,scope:f.scope,vehicle:f.vehicle,initial:f.trip,post:f.post,read:f.read});
 assert.equal(await h.sync(f.trip,'abort'),true);assert.equal(h.held(),false);
 assert.deepEqual(h.counts(),{posts:1,reads:0,leaves:1});assert.equal(f.count(),2)
});
test('known original toll refusal preserves explicit ordinary retry; generic uncertainty does not claim refusal',()=>{
 const a=societySource.indexOf('const highwayRejectedReasons='),b=societySource.indexOf('// A malformed/redirected edge response',a);
 const responseFormat=r=>r.format;
 const {classify,failure}=eval(societySource.slice(a,b)+';({classify:highwayCommandDefiniteRejection,failure:highwayCommandFailure})');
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

test('no original scoped current identity or active journey means the old client cannot submit or automatically retry',async t=>{
 const f=await fixture(t),snapshot={...f.begin,me:{...f.begin.me,cid:null}};
 const h=harness({snapshot,scope:f.scope,vehicle:f.vehicle,initial:f.trip,post:f.post,read:f.read});
 assert.equal(await h.sync(f.trip,'abort'),false);assert.ok(h.held());
 assert.equal(await h.sync(f.trip,'abort'),false);assert.equal(await h.read(f.trip),false);
 assert.deepEqual(h.counts(),{posts:0,reads:0,leaves:0});assert.equal(h.throttle(),0);
});
test('direct apparent terminal success from another CID, generation, or original scope cannot drop the existing old journey',async t=>{
 const f=await fixture(t);
 const cases=[{...f.begin,me:{...f.begin.me,cid:f.begin.me.cid+'-other',highwayJourney:null}},
  {...f.begin,me:{...f.begin.me,generation:f.begin.me.generation+1,highwayJourney:null}},
  {...f.begin,visualReturnScope:f.scope+'-other',me:{...f.begin.me,highwayJourney:null}}];
 for(const response of cases){
  const trip={...f.trip,gates:f.trip.gates.map(g=>({...g}))};
  const h=harness({snapshot:f.begin,scope:f.scope,vehicle:f.vehicle,initial:trip,post:async()=>response,read:f.read});
  assert.equal(await h.sync(trip,'abort'),false);assert.ok(h.held());assert.equal(h.throttle(),0);
  assert.equal(await h.sync(trip,'abort'),false);assert.equal(await h.read(trip),false);
  assert.deepEqual(h.counts(),{posts:1,reads:1,leaves:0});
 }
});
test('direct apparently positive original active journey with wrong route or position does not apply an old browser checkpoint',async t=>{
 const f=await fixture(t),j=f.begin.me.highwayJourney;
 for(const changed of [{...j,x:j.x+1},{...j,side:j.side+1}]){
  const trip={...f.trip,gates:f.trip.gates.map(g=>({...g}))};
  const response={...f.begin,me:{...f.begin.me,highwayJourney:changed}};
  const h=harness({snapshot:f.begin,scope:f.scope,vehicle:f.vehicle,initial:trip,post:async()=>response,read:f.read});
  assert.equal(await h.sync(trip,'checkpoint'),false);assert.ok(h.held());
  assert.equal(await h.sync(trip,'checkpoint'),false);assert.deepEqual(h.counts(),{posts:1,reads:0,leaves:0});
 }
});
test('real old social decoder classifies only an existing original HTTP 409 JSON refusal, never a malformed or redirected response',async()=>{
 const a=societySource.indexOf('function responseFormat(response)'),b=societySource.indexOf('// Use the clock from the same society response',a);assert.ok(a>=0&&b>a);
 const pendingCommandWarning='操作结果未确认，请先刷新记录核对，勿重复提交。';
 const api=eval(societySource.slice(a,b).replace('export async function readSocietyResponse','async function readSocietyResponse')+';({parse:readSocietyResponse,classify:highwayCommandDefiniteRejection,fail:highwayCommandFailure,ackFormat:highwayCommandAckFormat})');
 const cmd={type:'highwayJourney',op:'toll'},error='请检查银行开户、冻结状态和存款余额';
 const known=new Response(JSON.stringify({error}),{status:409,headers:{'Content-Type':'application/json'}});assert.equal(api.classify(cmd,known,await api.parse(known,true)),true);
 const unknown=new Response(JSON.stringify({error:'其他未知结果'}),{status:409,headers:{'Content-Type':'application/json'}});assert.equal(api.classify(cmd,unknown,await api.parse(unknown,true)),false);
 const html=new Response('<html>not game</html>',{status:503,headers:{'Content-Type':'text/html'}});await assert.rejects(()=>api.parse(html,true),/未确认/);
 assert.equal(api.classify(cmd,{status:409,redirected:true,headers:new Headers({'content-type':'application/json'})},{error}),false);
 assert.deepEqual(api.fail(cmd,error,true),{error,commandOutcome:'rejected'});assert.deepEqual(api.fail(cmd,error,false),{error,commandOutcome:'unconfirmed'});
 assert.deepEqual(api.fail({type:'ordinary'},error,true),{error});
 assert.equal(api.ackFormat(cmd,{status:200,redirected:true,headers:new Headers({'content-type':'application/json'})}),false);
 assert.equal(api.ackFormat(cmd,new Response('{"me":{}}',{status:200,headers:{'content-type':'text/plain'}})),false);
 assert.equal(api.ackFormat({type:'ordinary'},{redirected:true}),true);
 assert.match(societySource,/if\(!highwayCommandAckFormat\(command,res\)\)throw Error/);
});

test('a stale apparent direct ACK cannot discard the original paid-gate history or terminate on a different receipt sequence',async t=>{
 const f=await fixture(t),j=f.begin.me.highwayJourney,gate=f.q.gates[0].id;
 // Synthetic stale browser envelope on the actual original validated route:
 // an old paid prefix may not vanish from the same-role direct response.
 const snapshot={...f.begin,me:{...f.begin.me,highwayJourney:{...j,paid:[gate]}}};
 const h=harness({snapshot,scope:f.scope,vehicle:f.vehicle,initial:f.trip,post:async()=>f.begin,read:f.read});
 assert.equal(await h.sync(f.trip,'checkpoint'),false);assert.ok(h.held());assert.equal(h.throttle(),0);
 assert.equal(await h.sync(f.trip,'checkpoint'),false);assert.deepEqual(h.counts(),{posts:1,reads:0,leaves:0});
});

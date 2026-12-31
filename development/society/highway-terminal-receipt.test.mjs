import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from './preview.mjs';
import {processWorld} from './worker.mjs';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {expressLinks,motorway,verifiedRoadMouth} from '../../site/city2d-highway.js';
import {seats} from '../../site/city2d-nation-data.js';
import {models} from '../../site/city2d-vehicles.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {driveSurface,clearDriveHull} from '../../site/city2d-drive-ground.js';

async function fixture(t){
 t.mock.timers.enable({apis:['Date'],now:1700000000000});
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 env.WORLD63_HIGHWAY_TOLL='isolated';env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:3600000,rate:50,paused:false});
 const {id}=await guest(env.db,2),other=(await guest(env.db,2)).id;
 await processWorld(env,id,{type:'introduce',resident:0,request:'intro-owner'});
 await processWorld(env,other,{type:'introduce',resident:1,request:'intro-other'});
 const SQL="SELECT body FROM society_entities WHERE kind='people' AND entity_id=?";
 const get=()=>JSON.parse(env.db.prepare(SQL).get(id).body);
 const put=p=>env.db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(JSON.stringify(p),id);
 const person=get();person.caravan={city:0,model:0,plate:'喜·00001',purchased:3600000,insuredUntil:3600000+365*86400000};
 person.cid='isolated-highway-character';person.generation=1;put(person);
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
 const post=(op,extra,request='road-command-'+(++serial))=>processWorld(env,id,{type:'highwayJourney',op,vehicle:title.key,request,...extra});
 const begin=await post('begin',{to:road.to,expressId:road.id,at:mouth.at},'road-begin-fixture');
 const j=begin.me.highwayJourney;
 const read=()=>processWorld(env,id),body=()=>({journey:j.id,at:j.at,side:j.side});
 return {env,id,other,get,put,post,read,pose,body,q,j,title,person};
}
function exact(q,proof){
 const p=q.point(proof.at,proof.side);assert.deepEqual(proof.point,{x:p.x,y:p.y,heading:p.heading});
}
test('original real abort creates exact private terminal and original zero-delta receipt, no extra write or cross-actor exposure', {skip:process.env.CITY_NATIONAL!=='1'},async t=>{
 const f=await fixture(t),body=f.body();
 assert.equal((await f.read()).me.verifiedHighwayEnd,undefined);
 const before=f.env.db.prepare("SELECT COUNT(*) n FROM society_receipts WHERE actor=? AND request_id=?").get(f.id,'rejected-finish').n;
 await assert.rejects(f.post('finish',body,'rejected-finish'),/尚未抵达真实道路终点/);
 assert.equal(f.env.db.prepare("SELECT COUNT(*) n FROM society_receipts WHERE actor=? AND request_id=?").get(f.id,'rejected-finish').n,before);
 assert.equal(f.get().privateHighwayEnd,undefined);
 const ended=await f.post('abort',body,'abort-exact');
 assert.equal(ended.me.highwayJourney,undefined);assert.equal(ended.me.privateHighwayEnd,undefined);
 const proof=ended.me.verifiedHighwayEnd;assert.ok(proof);assert.equal(proof.op,'abort');assert.equal(proof.journey,f.j.id);assert.equal(proof.receiptId,'abort-exact');assert.equal(proof.cid,f.person.cid);assert.equal(proof.generation,1);assert.equal(proof.vehicle,f.title.key);exact(f.q,proof);
 const {env,id}=f;const rows=env.db.prepare("SELECT * FROM society_receipts WHERE actor=? AND request_id=?").all(id,'abort-exact');
 assert.equal(rows.length,1);assert.equal(rows[0].delta,0);assert.equal(rows[0].version,proof.receiptVersion);assert.equal(rows[0].world_ms,proof.worldMs);
 assert.deepEqual((await f.read()).me.verifiedHighwayEnd,proof);
 const replay=await f.post('abort',body,'abort-exact');assert.equal(replay.replay,true);assert.deepEqual(replay.me.verifiedHighwayEnd,proof);
 const other=await processWorld(env,f.other);assert.equal(other.me.verifiedHighwayEnd,undefined);
 assert.equal(other.me.privateHighwayEnd,undefined);
 assert.equal(JSON.stringify(other).includes('abort-exact'),false);
 assert.equal(JSON.stringify(other).includes('privateHighwayEnd'),false);
 const stored=f.get();assert.ok(stored.privateHighwayEnd);
 // No movement/parking/ground record was introduced by this terminal receipt.
 assert.deepEqual(stored.caravan.vehicleParking,f.person.caravan.vehicleParking);
 const newJourney=await f.post('begin',{to:f.j.to,expressId:f.j.expressId,at:f.j.entryAt},'new-exact-road');
 assert.equal(newJourney.me.highwayJourney.id,'new-exact-road');assert.equal(newJourney.me.verifiedHighwayEnd,undefined);assert.equal(f.get().privateHighwayEnd,undefined);
});
test('terminal receipt rejects old absence, altered receipt, other role/generation/vehicle/scope, and changed endpoint', {skip:process.env.CITY_NATIONAL!=='1'},async t=>{
 const f=await fixture(t);await f.post('abort',f.body(),'abort-exact');const original=f.get();
 const variants=[p=>delete p.privateHighwayEnd,p=>p.privateHighwayEnd.receiptId='road-begin-fixture',
  p=>p.privateHighwayEnd.scope='wrong',p=>p.cid='other-role',p=>p.generation=2,p=>p.caravan.plate='喜·00002',
  p=>p.privateHighwayEnd.point.x+=1,p=>p.privateHighwayEnd.at+=5,p=>p.privateHighwayEnd.worldMs+=1];
 for(const apply of variants){
  const p=structuredClone(original);apply(p);f.put(p);
  const read=await f.read();assert.equal(read.me.verifiedHighwayEnd,undefined);assert.equal(read.me.privateHighwayEnd,undefined)
 }
 f.put(original);assert.ok((await f.read()).me.verifiedHighwayEnd);
 f.env.db.prepare("UPDATE society_receipts SET delta=2 WHERE actor=? AND request_id=?").run(f.id,'abort-exact');
 assert.equal((await f.read()).me.verifiedHighwayEnd,undefined);
});
test('actual full original route, real checkpoint sequence and each paid gate produce exactly one actual finish receipt and no fabricated fee', {skip:process.env.CITY_NATIONAL!=='1'},async t=>{
 const f=await fixture(t),{q,j,env,id}=f;let at=j.at;
 env.db.prepare('UPDATE bank_accounts SET deposit=? WHERE user_id=?').run(q.gates.length*2,id);
 async function advance(target){
  while(at<target){t.mock.timers.tick(8000);at=Math.min(at+6000,target);f.pose(at);await f.post('checkpoint',{journey:j.id,at,side:j.side})}
 }
 for(const gate of q.gates){
  await advance(gate.at);t.mock.timers.tick(1000);f.pose(at);await f.post('checkpoint',{journey:j.id,at,side:j.side});
  t.mock.timers.tick(1000);f.pose(at);await f.post('toll',{journey:j.id,at,side:j.side,gate:gate.id,method:'人工'})
 }
 await advance(q.length);t.mock.timers.tick(1000);f.pose(at);
 // Run the actual current client against this committed full-route owner: the
 // response is lost only after the original finish transaction completed.
 const client=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
 const start=client.indexOf('function highwayCommandClaim('),finish=client.indexOf('function activateHighway',start);
 const body=client.slice(start,finish);
 const endpoint=q.point(at,j.side);
 let x=endpoint.x,y=endpoint.y,roadPosting=false,throttle=0,drivingRegistered=f.title.key;
 let posts=0,reads=0,leaves=0,ended;
 const trip={official:true,journey:j.id,at,side:j.side,gates:q.gates.map(g=>({...g})),point:q.point.bind(q),speed:0,cruise:false,destination:1};
 let roadTrip=trip;
 const notice=[],tell=m=>notice.push(m),refreshToll=()=>{},online={refresh:async()=>{}},cityNames=['起点','终点'];
 function leaveRoad(){leaves++;roadTrip=null}
 const exposed=r=>({...r,visualReturnScope:j.scope});
 const initial=exposed(await f.read());
 const society={tradeSnapshot:()=>initial,sessionRejected:()=>false,visualReturnScope:()=>j.scope,
  compete:async command=>{posts++;ended=await f.post(command.op,{journey:command.journey,at:command.at,side:command.side},'finish-exact');return {error:'lost'}},
  refreshResidents:async()=>{reads++;return exposed(await f.read())}};
 const api=eval(body+';({sync:syncHighway,read:readHighwayReceipt})');
 assert.equal(await api.sync(trip,'finish'),false);assert.ok(trip.commandHold);
 assert.equal(await api.sync(trip,'finish'),false);assert.equal(posts,1);
 assert.equal(await api.read(trip),true);assert.equal(trip.commandHold,undefined);
 assert.equal(leaves,1);assert.equal(reads,1);assert.equal(posts,1);
 assert.equal(x,endpoint.x);assert.equal(y,endpoint.y);assert.match(notice.at(-1),/正式结束回执已核对/);
 const proof=ended.me.verifiedHighwayEnd;
 assert.ok(proof);assert.equal(proof.op,'finish');assert.equal(proof.at,q.length);assert.equal(proof.receiptId,'finish-exact');exact(q,proof);
 assert.equal(env.db.prepare("SELECT COUNT(*) n FROM society_receipts WHERE actor=? AND delta=-2").get(id).n,q.gates.length);
 assert.equal(env.db.prepare("SELECT delta FROM society_receipts WHERE actor=? AND request_id=?").get(id,'finish-exact').delta,0);
 assert.equal(env.db.prepare("SELECT deposit FROM bank_accounts WHERE user_id=?").get(id).deposit,0);
 assert.deepEqual((await f.read()).me.verifiedHighwayEnd,proof);
});

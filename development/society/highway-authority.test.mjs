import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from './preview.mjs';
import {processWorld} from './worker.mjs';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {expressLinks,motorway,verifiedRoadMouth} from '../../site/city2d-highway.js';
import {seats} from '../../site/city2d-nation-data.js';
import {models} from '../../site/city2d-vehicles.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {driveSurface,clearDriveHull} from '../../site/city2d-drive-ground.js';

for(const method of ['人工','ETC'])test('actual road mouth, '+method+' checkpoints and formal bank receipt; rejected teleport, insufficient balance and duplicate', {skip:process.env.CITY_NATIONAL!=='1'},async t=>{
 t.mock.timers.enable({apis:['Date'],now:1700000000000});
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 env.WORLD63_HIGHWAY_TOLL='isolated';
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:3600000,rate:50,paused:false});
 const {id}=await guest(env.db,2);
 // initialize ordinary fixture account via existing operation, then seed only
 // the synthetic registered vehicle for the independent road regression.
 await processWorld(env,id,{type:'introduce',resident:0,request:'intro-fixture'});
 let row=env.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(id);
 const person=JSON.parse(row.body);
 person.caravan={city:0,model:0,plate:'喜·00001',purchased:3600000,insuredUntil:3600000+365*86400000};
 env.db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(JSON.stringify(person),id);
 const title=activeDepotTitle({me:person,now:3600000},()=>true);
 const road=expressLinks()[0],q=motorway(...seats[road.from].center.map(n=>n*24000),road.to,{surveyOnly:true,expressId:road.id});
 const map=expand(region(simulate(0)),0,()=>{});
 const canEnter=p=>driveSurface(map.at(p.x,p.y),p.x,p.y)==='paved'&&clearDriveHull(map,models.sedan,p.x,p.y,p.heading);
 const mouth=verifiedRoadMouth(q,{x:0,y:0,heading:0},()=>true,{canEnter});
 assert.ok(mouth.target);
 let serial=0;
 const post=(op,more={},request='road-fixture-'+(++serial))=>processWorld(env,id,{type:'highwayJourney',op,vehicle:title.key,request,...more});
 function pose(at,side=q.side,vehicle=1){
  const point=q.point(at,side);
  env.db.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,?,?)').run(id,'road-alias','street',Math.round(point.x),Math.round(point.y),vehicle,Date.now());
  env.db.prepare('INSERT OR REPLACE INTO society_outfits VALUES(?,?)').run(id,JSON.stringify({angle:point.heading}));
 }
 pose(mouth.at, q.side,0);
 await assert.rejects(post('begin',{to:road.to,expressId:road.id,at:mouth.at}),/现场/);
 pose(mouth.at);
 env.WORLD63_HIGHWAY_TOLL=undefined;
 await assert.rejects(post('begin',{to:road.to,expressId:road.id,at:mouth.at}),/尚未获准/);
 env.WORLD63_HIGHWAY_TOLL='isolated';
 const begin=await post('begin',{to:road.to,expressId:road.id,at:mouth.at});
 const journey=begin.me.highwayJourney.id;
 const gate=q.gates[0];
 pose(gate.at);
 await assert.rejects(post('checkpoint',{journey,at:gate.at,side:q.side}),/不能瞬移/);
 let at=mouth.at;
 while(at<gate.at){
  t.mock.timers.tick(1000);
  at=Math.min(at+400,gate.at);
  pose(at);
  await post('checkpoint',{journey,at,side:q.side});
 }
 t.mock.timers.tick(1000);pose(gate.at);
 await post('checkpoint',{journey,at:gate.at,side:q.side});
 const cmd={journey,at:gate.at,side:q.side,gate:gate.id,method};
 if(method==='ETC'){
  await assert.rejects(post('toll',cmd),/低速通过/);
  await post('etc',{journey,etc:true});
 }
 await assert.rejects(post('checkpoint',{journey,at:gate.at+100,side:q.side}),/实际车辆/);
 env.db.prepare('UPDATE bank_accounts SET deposit=1 WHERE user_id=?').run(id);
 await assert.rejects(post('toll',cmd,'toll-fixture'),/余额/);
 const before=await processWorld(env,id);
 assert.deepEqual(before.me.highwayJourney.paid,[]);
 env.db.prepare('UPDATE bank_accounts SET deposit=2 WHERE user_id=?').run(id);
 const results=await Promise.all(Array.from({length:3},()=>post('toll',cmd,'toll-fixture')));
 assert.ok(results.every(r=>r.account.deposit===0));
 assert.equal(results.filter(r=>r.replay).length,2);
 assert.equal(env.db.prepare("SELECT COUNT(*) n FROM society_receipts WHERE actor=? AND delta=-2").get(id).n,1);
 const resumed=await processWorld(env,id);
 assert.deepEqual(resumed.me.highwayJourney.paid,[gate.id]);
 await assert.rejects(post('toll',cmd),/当前未缴费/);
 t.mock.timers.tick(1000);pose(gate.at+100);
 await post('checkpoint',{journey,at:gate.at+100,side:q.side});
});

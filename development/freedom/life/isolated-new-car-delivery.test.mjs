import assert from 'node:assert/strict';
import {test} from 'node:test';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {create} from '../../society/model.mjs';
import {newBlankPlayer} from '../../society/player-shape.mjs';
import {readState,writeState} from '../../society/storage.mjs';
import {world63VisualReturnScope} from '../../society/world63-visual-return.mjs';
import {readRecordedParking} from '../../society/world63-parking-read.mjs';
import {planIsolatedNewCarDelivery} from '../../society/world63-trial-new-car-delivery.mjs';
import {isolatedParkingInstanceKey} from '../../society/world63-parking-instance-key.mjs';
import {region,simulate} from '../../../site/city2d-region.js';
import {expand} from '../../../site/city2d-roam.js';
import {streetStops} from '../../../site/city2d-geometry.js';
import {chooseRegisteredDepotBay} from '../../../site/city2d-depot-bays.js';
import {activeDepotTitle} from '../../../site/city2d-depot-title.js';
import {fleet,quoteCar,parseFleetPlate} from '../../../site/city2d-fleet.js';

test('actual buy, paid invoice, title and one initial existing depot reservation settle atomically in the isolated Worker',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 const [one,two,frozen]=await Promise.all([guest(env.db,500000),guest(env.db,500000),guest(env.db,500000)]);
 const now=3600000,model=fleet.findIndex(v=>v[4]==='sedan'),city=0,price=quoteCar(model).total;
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
 const existing=chooseRegisteredDepotBay(world,{city,model});
 assert.equal(existing.ok,true);assert.equal(existing.pickup.source,'freight-apron');
 Object.assign(env,{SOCIETY_NEW_CAR_DELIVERY:'isolated',ISOLATED_NEW_CAR_DEPOT_WORLD:world,
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,rate:50,paused:false})}});
 const state=create(now);
 for(const [i,who] of [one,two,frozen].entries()){
  state.people[who.id]={...newBlankPlayer(),cid:'isolated-new-car-role-'+i,generation:1};
 }
 const epoch={request_id:'national-initial-world.formal.v1',world_ms:now};
 await env.XILE_DB.batch([env.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('',epoch.request_id,'initial-national-world',0,1,now),
  ...writeState(env.XILE_DB,state,1)]);
 env.db.exec(`CREATE TABLE world63_parked_pose_fixture (
 actor TEXT NOT NULL,scope TEXT NOT NULL,title_key TEXT NOT NULL,x INTEGER NOT NULL,y INTEGER NOT NULL,heading REAL NOT NULL,
 record_version INTEGER NOT NULL,world_ms INTEGER NOT NULL,epoch_key TEXT NOT NULL,bay_key TEXT NOT NULL,
 occupied INTEGER NOT NULL CHECK(occupied IN (0,1)),PRIMARY KEY(actor,scope,title_key,bay_key));
 CREATE UNIQUE INDEX fixture_one_occupant_per_bay ON world63_parked_pose_fixture(epoch_key,bay_key) WHERE occupied=1;
 CREATE UNIQUE INDEX fixture_one_bay_per_title ON world63_parked_pose_fixture(actor,scope,title_key) WHERE occupied=1;`);
 const origin='http://127.0.0.1';
 async function send(who,command){
  const res=await worker.fetch(new Request(origin+'/api/world/society',{
   ...(command?{method:'POST',body:JSON.stringify(command)}:{}),
   headers:{origin,'content-type':'application/json',cookie:'trial_id='+who.token}
  }),env);
  return {status:res.status,body:await res.json()};
 }
 const buy=(who,request)=>send(who,{type:'registerCar',request,model,city,price});
 const parked=()=>env.db.prepare('SELECT * FROM world63_parked_pose_fixture WHERE occupied=1').all();
 const receipts=who=>env.db.prepare('SELECT request_id,delta,version FROM society_receipts WHERE actor=? AND delta!=0 ORDER BY version').all(who.id);
 env.db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(frozen.id);
 const blocked=await buy(frozen,'delivery-frozen');
 assert.equal(blocked.status,409);assert.match(blocked.body.error,/冻结/);
 assert.equal(parked().length,0);assert.deepEqual(receipts(frozen),[]);
 assert.ok((await send(frozen)).body.me.caravan==null);
 const results=await Promise.all([buy(one,'delivery-first'),buy(two,'delivery-second')]);
 const winnerIndex=results.findIndex(x=>x.status===200);assert.ok(winnerIndex>=0);
 const winner=[one,two][winnerIndex],loser=[two,one][winnerIndex],won=results[winnerIndex],lost=results[1-winnerIndex];
 assert.equal(lost.status,409);assert.match(lost.body.error,/未核实本城现有车位，未付款/);
 assert.equal(won.body.account.deposit,500000-price);assert.equal((await send(loser)).body.account.deposit,500000);
 assert.deepEqual(receipts(loser),[]);assert.ok((await send(loser)).body.me.caravan==null);
 const [p]=parked();assert.equal(parked().length,1);assert.equal(p.actor,winner.id);
 assert.deepEqual([p.bay_key,p.x,p.y,p.heading],[existing.pickup.key,existing.pickup.x,existing.pickup.y,existing.pickup.heading]);
 const snapshot=await readState(env.XILE_DB),me=snapshot.state.people[winner.id];
 const title=activeDepotTitle({me,now},()=>true),scope=await world63VisualReturnScope(env.XILE_DB,winner.id,me,epoch);
 assert.ok(title);assert.equal(me.caravan.invoice.total,price);assert.equal(parseFleetPlate(me.caravan.plate).city,city);
 assert.equal(p.scope,scope);assert.equal(p.title_key,isolatedParkingInstanceKey(me,title));
 const [receipt]=receipts(winner);
 assert.equal(receipts(winner).length,1);assert.equal(receipt.delta,-price);assert.equal(receipt.version,p.record_version);
 const inputs={user:winner.id,scope,me,clock:{worldMs:now},version:snapshot.version,requireVehicleInstance:true};
 const view=await readRecordedParking(env.XILE_DB,inputs);
 assert.deepEqual(view.pose,{x:p.x,y:p.y,heading:p.heading});
 assert.equal((await readRecordedParking(env.XILE_DB,{...inputs,user:loser.id})).pose,null);
 assert.equal((await readRecordedParking(env.XILE_DB,{...inputs,me:{...me,cid:'different-role'}})).pose,null);
 const repeat=await buy(winner,receipt.request_id);
 assert.equal(repeat.status,200);assert.equal(repeat.body.replay,true);
 assert.deepEqual(parked(),[p]);assert.deepEqual(receipts(winner),[receipt]);
 assert.equal(repeat.body.account.deposit,500000-price);
 const sell=(request,minimum)=>send(winner,{type:'sellCar',plate:me.caravan.plate,minimum,request});
 const invalid=await sell('delivery-invalid-resale',Number.MAX_SAFE_INTEGER);
 assert.equal(invalid.status,409);
 assert.deepEqual(parked(),[p]);assert.deepEqual(receipts(winner),[receipt]);
 // Rollback of the shared original sale receipt, funds and title when the
 // isolated pose release cannot be committed.
 env.db.exec("CREATE TRIGGER fixture_release_failure BEFORE UPDATE ON world63_parked_pose_fixture WHEN NEW.occupied=0 BEGIN SELECT RAISE(ABORT, 'test cannot free bay'); END");
 const refused=await sell('delivery-resale-with-bay',0);
 assert.equal(refused.status,503);assert.deepEqual(parked(),[p]);assert.deepEqual(receipts(winner),[receipt]);
 const held=(await send(winner)).body;
 assert.equal(held.account.deposit,500000-price);assert.equal(held.me.caravan.plate,me.caravan.plate);
 env.db.exec('DROP TRIGGER fixture_release_failure');
 const sold=await sell('delivery-resale-with-bay',0);
 assert.equal(sold.status,200);assert.equal(sold.body.me.caravan??null,null);
 const sellerRows=receipts(winner);
 assert.equal(sellerRows.length,2);assert.ok(sellerRows[1].delta>0);
 assert.equal(sold.body.account.deposit,500000-price+sellerRows[1].delta);
 assert.deepEqual(parked(),[]);
 assert.equal(env.db.prepare('SELECT occupied FROM world63_parked_pose_fixture WHERE actor=? AND title_key=?').get(winner.id,p.title_key).occupied,0);
 assert.equal((await readRecordedParking(env.XILE_DB,inputs)).pose,null,'even an old in-flight buyer lookup cannot revive the former bay');
 assert.equal((await sell('delivery-resale-with-bay',0)).body.replay,true);
 assert.deepEqual(receipts(winner),sellerRows);
 const noClaim=await readRecordedParking(env.XILE_DB,{...inputs,user:loser.id});
 assert.equal(noClaim.pose,null);
 const next=await buy(loser,'delivery-next-valid-purchase');
 assert.equal(next.status,200);assert.equal(next.body.account.deposit,500000-price);
 assert.equal(parked()[0].actor,loser.id);assert.equal(parked()[0].bay_key,p.bay_key);
 assert.notEqual(parked()[0].title_key,p.title_key);
});

test('formal settings, bare sandbox and rental never probe the fixture parking table',async()=>{
 const noRead={prepare(){throw Error('parking read outside allowed pilot purchase')}};
 for(const [env,type] of [[{SOCIETY:'enabled',SOCIETY_NEW_CAR_DELIVERY:'isolated'},'registerCar'],
  [{SOCIETY:'sandbox'},'registerCar'],[{SOCIETY:'sandbox',SOCIETY_NEW_CAR_DELIVERY:'isolated'},'rentCar']]){
  assert.equal(await planIsolatedNewCarDelivery(env,noRead,'fixture-actor',{}, {type}),null);
 }
});

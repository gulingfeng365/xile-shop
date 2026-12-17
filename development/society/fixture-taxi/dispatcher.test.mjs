import assert from 'node:assert/strict';
import test from 'node:test';
import {isolatedTaxiFixture} from './dispatcher.mjs';
import {sandbox,guest} from '../preview.mjs';
import worker,{processWorld} from '../worker.mjs';
import {readState} from '../storage.mjs';
import {newBlankPlayer} from '../player-shape.mjs';
import {fleet,quoteCar} from '../../../site/city2d-fleet.js';
import {streetStops} from '../../../site/city2d-geometry.js';
import {region,simulate} from '../../../site/city2d-region.js';
import {expand} from '../../../site/city2d-roam.js';
const url='https://taxi.fixture.invalid/api/world/society';
async function setup(){
 assert.equal(process.env.CITY_NATIONAL,'1');
 const env=sandbox();
 const c={worldMs:1802480205842,paused:false,rate:50,revision:2};
 env.WORLD_CLOCK={fetch:()=>Response.json(c)};
 const op=await guest(env.db,300000),a=await guest(env.db),b=await guest(env.db);
 await processWorld(env);
 const {version}=await readState(env.XILE_DB);
 for(const p of [op,a,b])env.db.prepare("INSERT INTO society_entities VALUES('people',?,?,?)")
  .run(p.id,version,JSON.stringify(newBlankPlayer()));
 const model=fleet.findIndex(v=>v[4]==='v-sun');
 assert.ok(model>=0);
 const registered=await worker.fetch(new Request(url,{method:'POST',
  headers:{Cookie:'trial_id='+op.token,Origin:'https://taxi.fixture.invalid','Content-Type':'application/json'},
  body:JSON.stringify({type:'registerCar',city:0,model,price:quoteCar(model).total,request:'register-private-taxi'})}),env);
 assert.equal(registered.status,200,await registered.clone().text());
 const {me}=await registered.json();assert.ok(me.caravan.plate);
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
 const taxi=isolatedTaxiFixture({env,world,driver:op.id,plate:me.caravan.plate});
 const wallet=id=>env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(id).deposit;
 const ledger=()=>env.db.prepare('SELECT COUNT(*) n FROM society_receipts').get().n;
 return {env,c,taxi,a,b,op,wallet,ledger,plate:me.caravan.plate};
}
test('private taxi bought through original Worker drives to the actual curb, boards one actor, and issues only an audited motion receipt',async()=>{
 const {env,c,taxi,a,b,op,wallet,ledger,plate}=await setup();
 try{
  const before=ledger(),driverBalance=wallet(op.id),riderBalance=wallet(a.id),request='rider-one-trip';
  const [from,to]=taxi.stations;
  taxi.standFixtureRider(a.id,1);
  assert.equal((await taxi.order({uid:a.id,request,destination:to.name})).ok,true);
  assert.equal((await taxi.order({uid:b.id,request:'rider-two-trip',destination:to.name})).code,'vehicle-not-available');
  assert.equal((await taxi.order({uid:a.id,request,destination:to.name})).replay,true);
  const approaching=await taxi.frame(a.id,request);
  assert.equal(approaching.phase,'approaching');assert.equal(approaching.plate,plate);
  assert.equal(approaching.shape,'v-sun');assert.equal(approaching.bus,false);
  assert.equal((await taxi.board(a.id,request)).code,'not-at-verified-door');
  c.worldMs+=Math.ceil(taxi.duration.approach*50);
  const at=await taxi.frame(a.id,request);
  assert.equal(at.atStop,from.name);assert.equal(at.phase,'at-pickup');
  assert.equal((await taxi.board(a.id,request)).code,'not-at-verified-door');
  assert.equal((await taxi.board(b.id,request)).code,'wrong-rider');
  taxi.standFixtureRider(a.id,0);
  assert.equal((await taxi.board(a.id,request)).ok,true);
  assert.equal((await taxi.board(a.id,request)).replay,true);
  const begin=c.worldMs;
  c.worldMs+=500*50;
  const moving=await taxi.frame(a.id,request);
  assert.equal(moving.phase,'riding');assert.equal(moving.plate,plate);
  assert.ok(Math.hypot(moving.x-at.x,moving.y-at.y)>30);
  assert.equal((await taxi.finish(a.id,request)).code,'not-arrived');
  c.worldMs=begin+Math.ceil(taxi.duration.ride*50);
  const finish=await taxi.finish(a.id,request);
  assert.equal(finish.ok,true);assert.equal(finish.receipt.to_stop,to.name);
  assert.equal(finish.receipt.settlement,'tariff-unconfigured');
  assert.ok(finish.receipt.distance_units>5000);
  assert.equal((await taxi.finish(a.id,request)).replay,true);
  assert.equal(ledger(),before);
  assert.equal(wallet(a.id),riderBalance);
  assert.equal(wallet(op.id),driverBalance);
 }finally{taxi.close();env.db.close()}
});
test('pause, fake payload coordinates and a world-clock revision change cannot make a real pickup available',async()=>{
 const {env,c,taxi,a,ledger}=await setup();
 try{
  const before=ledger(),[from,to]=taxi.stations;
  c.paused=true;c.rate=0;
  assert.equal((await taxi.order({uid:a.id,request:'trace',destination:to.name})).code,'paused');
  c.paused=false;c.rate=50;
  assert.equal((await taxi.order({uid:a.id,request:'trace',destination:to.name,x:from.footX,y:from.footY,station:from.name})).ok,true);
  c.worldMs+=Math.ceil(taxi.duration.approach*50);
  assert.equal((await taxi.board(a.id,'trace')).code,'not-at-verified-door');
  c.revision++;
  assert.equal(await taxi.frame(a.id,'trace'),null);
  assert.equal((await taxi.finish(a.id,'trace')).code,'not-arrived');
  assert.equal(ledger(),before);
 }finally{taxi.close();env.db.close()}
});

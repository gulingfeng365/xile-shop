import assert from 'node:assert/strict';
import {readFileSync} from "node:fs";
import test from 'node:test';
import {guest,sandbox} from './preview.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {fleet,quoteCar,usedValue,secondHand} from '../../site/city2d-fleet.js';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
const origin='https://example.invalid',path='/api/world/world63/society';
test('vehicle access follows authoritative current holder after resale and lease return',async t=>{
 const env=sandbox(),clock={worldMs:1802480205842,paused:true,rate:0,revision:1};
 env.db.exec(readFileSync(new URL("../../database/migrations/nutrition.sql",import.meta.url),"utf8"));
 const a=await guest(env.db,1000000),b=await guest(env.db,1000000);t.after(()=>env.db.close());
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)},XILE_OWNER_UID:a.id});
 for(const who of [a,b])env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(who.id,JSON.stringify(newBlankPlayer()));
 assert.equal((await initializePausedNationalWorld(env,clock)).ok,true);
 Object.assign(clock,{paused:false,rate:50,revision:2});
 const app=world63OwnerEntry([]);
 const client=token=>async(suffix='',body)=>app.fetch(new Request(origin+path+suffix,{
  method:body?'POST':'GET',headers:{'X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+token,Origin:origin,'Content-Type':'application/json'},
  ...(body?{body:JSON.stringify(body)}:{})}),env);
 const callA=client(a.token),callB=client(b.token);
 async function json(call,suffix='',body){const r=await call(suffix,body);assert.equal(r.status,200,await r.clone().text());return r.json()}


 const model=fleet.findIndex(o=>o[4]==='sedan'),invoice=quoteCar(model);
 const car=await json(callA,'',{type:'registerCar',city:0,model,price:invoice.total,request:'key-life-buy'});
 const title=car.me.caravan,plate=title.plate,key=activeDepotTitle(car,()=>true,model).key;
 assert.equal(activeDepotTitle(await json(callB),()=>true),null);
 const sold=await json(callA,'',{type:'sellCar',plate,minimum:usedValue(title,car.now),request:'key-life-sell'});
 assert.equal(activeDepotTitle(sold,()=>true),null);
 assert.equal(activeDepotTitle(await json(client(a.token)),()=>true),null);
 const d=JSON.parse(env.db.prepare('SELECT body FROM society_world WHERE singleton=1').get().body).districts[0];
 const stock=d.preowned.find(x=>x.plate===plate);
 assert.ok(stock);
 const bought=await json(callB,'',{type:'buyUsed',city:0,listing:stock.listing,price:secondHand(stock,sold.now).total,request:'key-life-transfer'});
 assert.equal(bought.me.caravan.plate,plate);
 // UI title key describes the car, not the driver. Same exact key after
 // resale is proof it cannot be a bearer token or independently transferable.
 assert.equal(activeDepotTitle(bought,()=>true,model).key,key);
 assert.equal(activeDepotTitle(await json(client(a.token)),()=>true),null);
 const lease=await json(callA,'',{type:'rentCar',city:0,model,price:invoice.daily,request:'key-life-rent'});
 assert.notEqual(lease.me.caravan.plate,plate);
 assert.ok(activeDepotTitle(lease,()=>true,model));
 assert.equal(activeDepotTitle({...lease,now:lease.me.caravan.rentedUntil},()=>true),null);
 const returned=await json(callA,'',{type:'returnCar',plate:lease.me.caravan.plate,request:'key-life-return'});
 assert.equal(activeDepotTitle(returned,()=>true),null);
 for(const client of [callA,callB])assert.deepEqual((await json(client,'/official-backpack')).items,[]);
});

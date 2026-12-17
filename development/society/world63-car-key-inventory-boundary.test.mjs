import assert from 'node:assert/strict';
import {readFileSync} from "node:fs";
import test from 'node:test';
import {guest,sandbox} from './preview.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {fleet,quoteCar} from '../../site/city2d-fleet.js';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
const origin='https://example.invalid',path='/api/world/world63/society';
test('private registered car is not an official backpack key or a license for other actors',async t=>{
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

 const model=fleet.findIndex(o=>o[4]==='sedan'),fee=quoteCar(model).total;
 const title=await json(callA,'',{type:'registerCar',city:0,model,price:fee,request:'isolated-key-boundary'});
 const plate=title.me.caravan.plate;
 assert.ok(activeDepotTitle(title,()=>true,model));
 assert.equal(title.account.deposit,1000000-fee);
 assert.equal(activeDepotTitle(await json(callB),()=>true),null);
 // Existing checkout-shaped order fixture only; it must remain account inventory.
 env.db.prepare('INSERT INTO orders(id,user_id,request_id,total,created_at) VALUES(?,?,?,?,?)').run('test-order',a.id,'isolated-item-order',24,'2026-01-01');
 env.db.prepare('INSERT INTO order_items VALUES(?,?,?,?,?,?,?)').run('test-line','test-order','notes','纸上旅行笔记本',24,1,24);
 const read=await json(client(a.token),'/official-backpack');
 assert.deepEqual(read.items.map(row=>[row.id,row.quantity]),[['notes',1]]);
 assert.equal(read.source,'official-owned-sku');
 assert.deepEqual((await json(callB,'/official-backpack')).items,[]);
 assert.equal((await callA('/official-backpack?sku='+encodeURIComponent(plate))).status,400);
 assert.equal((await callA('/official-backpack?sku=car-key')).status,400);
 assert.equal((await callB('/official-backpack',{type:'equipCarKey',plate})).status,405);
 const reloaded=await json(client(a.token));
 assert.equal(reloaded.me.caravan.plate,plate);
 assert.equal(activeDepotTitle(reloaded,()=>false,model),null);
 assert.ok(activeDepotTitle(reloaded,()=>true,model));
 assert.equal(env.db.prepare('SELECT COUNT(*) n FROM society_receipts WHERE delta !=0').get().n,1);
});

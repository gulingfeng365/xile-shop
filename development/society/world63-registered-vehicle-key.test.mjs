import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {sandbox,guest} from './preview.mjs';
import {processWorld} from './worker.mjs';
import {writeState} from './storage.mjs';
import {create} from './model.mjs';
import {quoteCar,secondHand} from '../../site/city2d-fleet.js';
import {vehicleInstanceId,readRegisteredVehicleKey} from './world63-registered-vehicle-key.mjs';
const now=1810000000000;
const body=(db,id)=>JSON.parse(db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(id).body);
const clock=()=>Response.json({worldMs:now,rate:1.5,paused:false,revision:1,motionMs:now,protocol:'world63-dual-phase-v1'});
const config=e=>{e.WORLD63_DUAL_PHASE='isolated-v1';e.WORLD_CLOCK.fetch=clock;return e};
const quote=kind=>({type:kind,city:0,model:0,price:quoteCar(0)[kind==='rentCar'?'daily':'total']});
test('opt-in real SQLite issue, nonce replay, concurrent resale and reopened storage preserve a private exact vehicle; no pose',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'xile-vehicle-')),path=join(dir,'test.sqlite');t.after(()=>rmSync(dir,{recursive:true,force:true}));
 let e=config(sandbox(path));t.after(()=>e.db.close());e.WORLD63_VEHICLE_INSTANCE='new-issues-v1';
 const db=e.XILE_DB;
 await db.batch([db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('','national-initial-world.formal.v1','initial-national-world',0,1,now-1000),
  ...writeState(db,create(now-1000),1)]);
 const users=await Promise.all([1,2,3].map(()=>guest(e.db,500000)));
 const send=(i,a)=>processWorld(e,users[i].id,{request:crypto.randomUUID(),...a});
 const fake=crypto.randomUUID(),action={...quote('registerCar'),request:'same-order',vehicleInstanceId:fake,x:24,y:13};
 let first=await send(0,action);const title=body(e.db,users[0].id).caravan,id=title.vehicleInstanceId;
 assert.ok(vehicleInstanceId(id));assert.notEqual(id,fake);assert.equal(first.me.caravan.vehicleInstanceId,undefined);
 await send(0,action);assert.equal(body(e.db,users[0].id).caravan.vehicleInstanceId,id);
 let sold=await send(0,{type:'sellCar',plate:title.plate,minimum:0});
 const listing=sold.districts[0].preowned[0];assert.equal(listing.vehicleInstanceId,undefined);
 const buy={type:'buyUsed',city:0,listing:listing.listing,price:secondHand(listing,now).total};
 let result;const second=config(sandbox(path));
 try{result=await Promise.allSettled([send(1,buy),processWorld(second,users[2].id,{request:crypto.randomUUID(),...buy})])}finally{second.db.close()}
 assert.equal(result.filter(x=>x.status==='fulfilled').length,1);
 const uid=users[result[0].status==='fulfilled'?1:2].id;
 e.db.close();e=config(sandbox(path));const car=body(e.db,uid).caravan;assert.equal(car.vehicleInstanceId,id);
 assert.equal(body(e.db,users[0].id).caravan,undefined);assert.equal(car.plate,title.plate);
 // Attach the isolated player's generation; exercise the normal persisted national head.
 e.db.prepare("UPDATE society_entities SET body=json_set(body,'$.cid',?,'$.generation',2) WHERE kind='people' AND entity_id=?").run('fresh-cid',uid);
 const frame={ok:true,actor:{uid,cid:'fresh-cid',generation:2},expectedVersion:e.db.prepare('SELECT version FROM society_world').get().version,
 epoch:{id:'national-initial-world.formal.v1',at:now-1000},clock:{paused:false,worldMs:now}};
 const key=await readRegisteredVehicleKey(e.XILE_DB,frame);
 assert.equal(key?.vehicleInstanceId,id);assert.equal(key.tenure,'owned');assert.equal('x' in key,false);
 for(const alter of [{actor:{...frame.actor,uid:users[0].id}},{actor:{...frame.actor,cid:'other'}},
 {actor:{...frame.actor,generation:1}},{expectedVersion:frame.expectedVersion-1},{epoch:{...frame.epoch,at:now-1}}])
  assert.equal(await readRegisteredVehicleKey(e.XILE_DB,{...frame,...alter}),null);
});
test('disabled gate never backfills; client IDs ignored; later rentals receive new instances',async t=>{
 const e=config(sandbox());t.after(()=>e.db.close());const u=await guest(e.db,500000);
 const send=a=>processWorld(e,u.id,{request:crypto.randomUUID(),...a});const rent={...quote('rentCar'),vehicleInstanceId:crypto.randomUUID()};
 let a=await send(rent);assert.equal(body(e.db,u.id).caravan.vehicleInstanceId,undefined);
 e.WORLD63_VEHICLE_INSTANCE='new-issues-v1';await send({type:'returnCar',plate:a.me.caravan.plate});
 a=await send(rent);let id=body(e.db,u.id).caravan.vehicleInstanceId;assert.ok(vehicleInstanceId(id));assert.notEqual(id,rent.vehicleInstanceId);
 await send({type:'returnCar',plate:a.me.caravan.plate});await send(rent);assert.notEqual(body(e.db,u.id).caravan.vehicleInstanceId,id);
});

import assert from 'node:assert/strict';
import {readFileSync} from "node:fs";
import test from 'node:test';
import {guest,sandbox} from './preview.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {fleet,fleetPlate,quoteCar} from '../../site/city2d-fleet.js';
import {registeredVehicleReadiness} from '../../site/city2d-depot-title.js';
const origin='https://example.invalid',path='/api/world/world63/society';
test('read-only navigation hint uses current official role and never exposes the plate',async t=>{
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

 const good='a'.repeat(64),other='b'.repeat(64),scope={snapshotScope:good,currentScope:good,model};
 const ready=registeredVehicleReadiness(await json(client(a.token)),()=>true,scope);
 assert.deepEqual(ready,{state:'ready',text:'可导航到登记提车点'});
 assert.ok(!JSON.stringify(ready).includes(plate));
 assert.equal(registeredVehicleReadiness(title,()=>true,{...scope,currentScope:other}).state,'pending');
 assert.equal(registeredVehicleReadiness(title,()=>false,scope).state,'unavailable');
 assert.equal(registeredVehicleReadiness(await json(callB),()=>true,{snapshotScope:other,currentScope:other}).state,'unavailable');
 assert.equal(registeredVehicleReadiness({...title,now:title.me.caravan.insuredUntil},()=>true,scope).state,'unavailable');
 const stale={...title,me:{...title.me,caravan:{...title.me.caravan,plate:'undefined·10000'}}};
 assert.equal(registeredVehicleReadiness(stale,()=>true,scope).state,'pending');
 assert.equal(registeredVehicleReadiness({...title,me:{...title.me,caravan:{...title.me.caravan,plate:fleetPlate(1,1)}}},()=>true,scope).state,'pending');
 assert.equal(env.db.prepare('SELECT COUNT(*) n FROM society_receipts WHERE delta !=0').get().n,1);
});
